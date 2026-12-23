require_relative '../test_helper'

class GeojsonInputTest < GttTest
  fixtures :projects, :users, :email_addresses, :trackers, :projects_trackers,
           :issue_statuses, :issues, :enumerations

  PRECISE = [135.123456789012, 34.123456789012, 1.5].freeze
  ROUNDED = [135.123457, 34.123457, 1.5].freeze

  UNUSABLE = {
    'text that is not JSON'   => 'POINT(1 2)',
    'null'                    => 'null',
    'an empty object'         => '{}',
    'a bare geometry'         => '{"type":"Point","coordinates":[1,2]}',
    'a feature collection'    => '{"type":"FeatureCollection","features":[]}',
    'missing coordinates'     => '{"type":"Feature","geometry":{"type":"Point","coordinates":[]}}',
    'an unknown type'         => '{"type":"Feature","geometry":{"type":"Circle","coordinates":[1,2]}}',
    'a list as geometry'      => '{"type":"Feature","geometry":[1]}',
    'a number as geometry'    => '{"type":"Feature","geometry":5}',
    'true as geometry'        => '{"type":"Feature","geometry":true}',
    'a string in a string'    => '"\\"x\\""',
    'text as coordinates'     => '{"type":"Feature","geometry":{"type":"Point","coordinates":["a","b"]}}',
    'null as coordinates'     => '{"type":"Feature","geometry":{"type":"Point","coordinates":[null,null]}}',
    'one unusable vertex'     => '{"type":"Feature","geometry":{"type":"Polygon","coordinates":[[[0,0],[1,0],[1,null],[0,1],[0,0]]]}}',
    'an unusable collection'  => '{"type":"Feature","geometry":{"type":"GeometryCollection","geometries":[5]}}',
    'a line with one point'   => '{"type":"Feature","geometry":{"type":"LineString","coordinates":[[1,2]]}}'
  }.freeze

  setup do
    @issue = Issue.find 1
    @issue.update_attribute :geojson, point_geojson(PRECISE)
    @issue.reload
  end

  UNUSABLE.each do |description, input|
    test "should report #{description} as a validation error" do
      [@issue, Project.find(1), User.find(2)].each do |record|
        geom = record.geom
        record.geojson = input
        assert_not record.valid?, record.class.name
        assert record.errors[:geom].present?, record.class.name
        geom.nil? ? assert_nil(record.geom) : assert_equal(geom, record.geom)
      end
    end
  end

  test 'should be valid again after correcting the input' do
    @issue.geojson = 'nonsense'
    assert_not @issue.valid?
    @issue.geojson = point_geojson([1.0, 2.0, 0.0])
    assert @issue.valid?, @issue.errors.full_messages.inspect
  end

  test 'should show the stored geometry on the map after unusable input' do
    @issue.geojson = 'nonsense'
    assert_equal 'nonsense', @issue.geojson
    assert_equal 'Point', @issue.map.json['geometry']['type']
  end

  test 'should be valid after setting the geometry directly' do
    geom = @issue.geom
    @issue.geojson = 'nonsense'
    @issue.geom = geom
    assert @issue.valid?
  end

  test 'should accept numbers from form-encoded requests' do
    @issue.geojson = { 'type' => 'Feature', 'geometry' => { 'type' => 'Point', 'coordinates' => ['1.5', '2.5'] } }
    assert @issue.save
    assert_equal [1.5, 2.5], @issue.reload.geom.coordinates.first(2)
  end

  test 'conversions should raise a geometry error for unusable JSON' do
    assert_raises(RGeo::Error::InvalidGeometry) do
      RedmineGtt::Conversions.to_geom('{"type":"Point","coordinates":[1,2]}')
    end
  end

  test 'should not serve the previous geojson after a change' do
    assert_equal 'Point', @issue.geojson['geometry']['type']
    @issue.geom = nil
    assert_nil @issue.geojson

    @issue.reload
    assert @issue.geojson
    Issue.where(id: @issue.id).update_all(geom: nil)
    assert_nil @issue.reload.geojson
  end

  test 'should keep the stored precision when rounded coordinates come back' do
    [@issue, Project.find(1), User.find(2)].each do |record|
      record.update_attribute :geojson, point_geojson(PRECISE)
      record.reload
      record.geojson = point_geojson(ROUNDED)
      assert record.save, record.errors.full_messages.inspect
      assert_equal PRECISE, record.reload.geom.coordinates, record.class.name
    end
  end

  test 'should not journal a location change for rounded coordinates' do
    @issue.init_journal User.find(2), 'only a comment'
    @issue.geojson = point_geojson(ROUNDED)
    assert @issue.save
    journal = @issue.journals.find_by! notes: 'only a comment'
    assert_empty journal.details
  end

  test 'should save small moves' do
    moved = [PRECISE[0] + 0.000001, PRECISE[1], PRECISE[2]]
    @issue.geojson = point_geojson(moved)
    assert @issue.save
    assert_equal moved, @issue.reload.geom.coordinates

    # on the grid of rounded values, but not the rounded stored value
    moved = [135.123460, 34.123457, 1.5]
    @issue.geojson = point_geojson(moved)
    assert @issue.save
    assert_equal moved, @issue.reload.geom.coordinates
  end

  test 'should update geometry collections' do
    collection = ->(x) {
      { type: 'Feature', geometry: { type: 'GeometryCollection',
        geometries: [{ type: 'Point', coordinates: [x, 2.0] }] } }.to_json
    }
    @issue.update_attribute :geojson, collection.(1.0)
    @issue.reload
    @issue.geojson = collection.(3.0)
    assert @issue.save
    assert_equal 3.0, @issue.reload.geom.geometry_n(0).x
  end
end
