require_relative '../test_helper'

class IssueFilterApiTest < Redmine::ApiTest::Base
  fixtures :projects,
    :users,
    :roles,
    :members,
    :member_roles,
    :issues,
    :issue_statuses,
    :issue_relations,
    :versions,
    :trackers,
    :projects_trackers,
    :issue_categories,
    :enabled_modules,
    :enumerations,
    :attachments,
    :workflows,
    :custom_fields,
    :custom_values,
    :custom_fields_projects,
    :custom_fields_trackers,
    :time_entries,
    :journals,
    :journal_details,
    :queries,
    :attachments

  setup do
    @project = Project.find 'ecookbook'
    @project.enabled_modules.create name: 'gtt'
  end

  POINT_OUT = {
    'type' => 'Feature',
    'geometry' => {
      'type' => 'Point',
      'coordinates' => [123.324966,9.425016,0.0]
    }
  }

  POINT_IN = {
    'type' => 'Feature',
    'geometry' => {
      'type' => 'Point',
      'coordinates' => [123.269691,9.305099,0.0]
    }
  }

  # meters from 123.3 / 9.3 to POINT_IN and POINT_OUT
  NEAR_DISTANCE = 3373.9
  FAR_DISTANCE = 14168.5

  POLY_IN = {
    'type' => 'Feature',
    'geometry' => {
      'type' => 'Polygon',
      'coordinates' => [
        [[123.269691,9.305099,0.0], [123.279691,9.305099,0.0],[123.279691,9.405099,0.0],[123.269691,9.405099,0.0]]
      ]
    }
  }

  # x1,y1,x2,y2 (Lng1,Lat1,...)
  BBOX = '123.193645|9.256139|123.331833|9.364216'


  test 'should filter by distance' do

    get '/projects/ecookbook/issues.json', params: {
      status_id: 'o',
    }

    assert_response :success
    assert data = JSON.parse(response.body)
    assert_equal 6, data['issues'].size

    issue_in = @project.issues.find 1
    issue_in.update_attribute :geojson, POINT_IN.to_json

    issue_out = @project.issues.find 2
    issue_out.update_attribute :geojson, POINT_OUT.to_json

    # find everyting inside 1km radius
    # using the 'short' parameter format

    get '/projects/ecookbook/issues.json', params: {
      status_id: 'o',
      distance: '<=1000|123.2696|9.3050',
    }
    assert_response :success
    assert data = JSON.parse(response.body)
    assert_equal 1, data['issues'].size
    assert_equal issue_in.id, data['issues'][0]['id']
    assert dist = data['issues'][0]['distance'].to_i
    assert dist > 0
    assert dist < 1000


    # filter and sort by distance
    #
    get '/projects/ecookbook/issues.json', params: {
      status_id: 'o',
      distance: '<=100000|123.2696|9.3050',
      sort: 'distance'
    }
    assert_response :success
    assert data = JSON.parse(response.body)
    assert_equal 2, data['issues'].size
    assert_equal issue_in.id, data['issues'][0]['id']
    assert_equal issue_out.id, data['issues'][1]['id']

    get '/projects/ecookbook/issues.json', params: {
      status_id: 'o',
      distance: '<=100000|123.2696|9.3050',
      sort: 'distance:desc'
    }
    assert_response :success
    assert data = JSON.parse(response.body)
    assert_equal 2, data['issues'].size
    assert_equal issue_out.id, data['issues'][0]['id']
    assert_equal issue_in.id, data['issues'][1]['id']


    # find everyting outside 1km radius
    # this is using the url params as they come from the web ui just ot make
    # sure this works as well

    get '/projects/ecookbook/issues.json', params: {
      set_filter: 1,
      f: %w(status_id distance),
      op: { status_id: 'o', distance: '>=' },
      v:  { distance: ['1000', '123.2696', '9.3050'] }
    }
    assert_response :success
    assert data = JSON.parse(response.body)
    assert_equal 1, data['issues'].size
    assert_equal issue_out.id, data['issues'][0]['id']

    # find everyting on the 1km radius
    # more of a theoretical use case...
    get '/projects/ecookbook/issues.json', params: {
      status_id: 'o',
      distance: '=1000|123.2696|9.3050'
    }
    assert_response :success
    assert data = JSON.parse(response.body)
    assert_equal 0, data['issues'].size

    # find everyting with a distance between 10 and 1000m
    get '/projects/ecookbook/issues.json', params: {
      status_id: 'o',
      distance: '><10|1000|123.2696|9.3050'
    }
    assert_response :success
    assert data = JSON.parse(response.body)
    assert_equal 1, data['issues'].size
    assert_equal issue_in.id, data['issues'][0]['id']

    # find everyting having any distance (finds anything with a geometry set)
    get '/projects/ecookbook/issues.json', params: {
      status_id: 'o', distance: '*'
    }
    assert_response :success
    assert data = JSON.parse(response.body)
    assert_equal 2, data['issues'].size

    # find everyting having no distance (finds anything with no geometry set)
    get '/projects/ecookbook/issues.json', params: {
      status_id: 'o', distance: '!*'
    }
    assert_response :success
    assert data = JSON.parse(response.body)
    assert_equal 4, data['issues'].size
  end


  test 'should measure from the project center without a distance filter' do
    # a square around 123.3 / 9.3
    @project.update_attribute :geojson, {
      'type' => 'Feature',
      'geometry' => {
        'type' => 'Polygon',
        'coordinates' => [[[123.2, 9.2], [123.4, 9.2], [123.4, 9.4], [123.2, 9.4], [123.2, 9.2]]]
      }
    }.to_json
    near = @project.issues.find 1
    near.update_attribute :geojson, POINT_IN.to_json
    far = @project.issues.find 2
    far.update_attribute :geojson, POINT_OUT.to_json

    issues = lambda do |params|
      get '/projects/ecookbook/issues.json', params: { status_id: 'o' }.merge(params)
      assert_response :success
      JSON.parse(response.body)['issues']
    end

    # not part of the response unless asked for
    assert issues.call({}).none? { |i| i.key?('distance') }

    sorted = issues.call(sort: 'distance')
    assert_equal [near.id, far.id], sorted.first(2).map { |i| i['id'] }
    # SELECT ST_DistanceSphere(ST_MakePoint(123.3, 9.3), ST_MakePoint(...))
    assert_in_delta NEAR_DISTANCE, sorted[0]['distance'], 1
    assert_in_delta FAR_DISTANCE, sorted[1]['distance'], 1
    # issues without a location have no distance
    assert sorted.drop(2).none? { |i| i.key?('distance') }

    # the column of the list and its exports
    get '/projects/ecookbook/issues.csv', params: { set_filter: 1, c: %w(distance) }
    assert_response :success
    rows = CSV.parse(response.body, headers: true).to_h { |row| row.fields.first(2) }
    assert_in_delta NEAR_DISTANCE, rows[near.id.to_s].to_f, 1
    assert_in_delta FAR_DISTANCE, rows[far.id.to_s].to_f, 1

    # the center of a distance filter comes first
    filtered = issues.call(distance: '<=100000|123.269691|9.305099', sort: 'distance')
    assert_in_delta 0, filtered[0]['distance'], 1
  end

  test 'should leave the distance empty without a center' do
    issue = @project.issues.find 1
    issue.update_attribute :geojson, POINT_IN.to_json

    # neither the project without a geometry nor the list of all projects
    %w(/projects/ecookbook/issues /issues).each do |path|
      %w(distance distance:desc).each do |sort|
        get "#{path}.json", params: { set_filter: 1, c: %w(subject distance), sort: sort }
        assert_response :success
        issues = JSON.parse(response.body)['issues']
        assert issues.any?
        assert issues.none? { |i| i.key?('distance') }
      end
    end
  end


  test 'should filter by bounding box' do

    get '/projects/ecookbook/issues.json', params: { status_id: 'o' }

    assert_response :success
    assert data = JSON.parse(response.body)
    assert_equal 6, data['issues'].size

    issue_in = @project.issues.find 1
    issue_in.update_attribute :geojson, POINT_IN.to_json

    issue_out = @project.issues.find 2
    issue_out.update_attribute :geojson, POINT_OUT.to_json

    # find everyting inside the given box
    # using the shorter API parameter format

    get '/projects/ecookbook/issues.json', params: {
      status_id: 'o', bbox: "=#{BBOX}"
    }
    assert_response :success
    assert data = JSON.parse(response.body)
    assert_equal 1, data['issues'].size
    assert_equal issue_in.id, data['issues'][0]['id']


    # find everyting *outside* the given box
    # using the parameter format used by the web UI

    get '/projects/ecookbook/issues.json', params: {
      set_filter: 1,
      f: %w(status_id bbox),
      op: { status_id: 'o', bbox: '!' },
      v:  { bbox: [BBOX] }
    }
    assert_response :success
    assert data = JSON.parse(response.body)
    assert_equal 1, data['issues'].size
    assert_equal issue_out.id, data['issues'][0]['id']
  end


  test 'should accept the marker of a selected area behind the bounding box' do
    issue_in = @project.issues.find 1
    issue_in.update_attribute :geojson, POINT_IN.to_json
    issue_out = @project.issues.find 2
    issue_out.update_attribute :geojson, POINT_OUT.to_json

    { '=' => issue_in, '!' => issue_out }.each do |operator, issue|
      get '/projects/ecookbook/issues.json', params: {
        set_filter: 1, f: %w(bbox), op: { bbox: operator }, v: { bbox: ["#{BBOX}|box"] }
      }
      assert_response :success
      assert_equal [issue.id], JSON.parse(response.body)['issues'].map { |i| i['id'] }
    end
  end


  test 'should find polygon included in bounding box' do

    get '/projects/ecookbook/issues.json', params: { status_id: 'o' }

    assert_response :success
    assert data = JSON.parse(response.body)
    assert_equal 6, data['issues'].size

    issue_in = @project.issues.find 1
    issue_in.update_attribute :geojson, POLY_IN.to_json

    issue_out = @project.issues.find 2
    issue_out.update_attribute :geojson, POINT_OUT.to_json

    # find everyting inside the given box
    # using the shorter API parameter format

    get '/projects/ecookbook/issues.json', params: {
      status_id: 'o', bbox: "=#{BBOX}"
    }
    assert_response :success
    assert data = JSON.parse(response.body)
    assert_equal 1, data['issues'].size
    assert_equal issue_in.id, data['issues'][0]['id']
  end


end
