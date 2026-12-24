require_relative '../test_helper'

class UpdateProjectSettingsTest < GttTest
  fixtures :projects

  test 'should save map layer' do
    p = Project.find 'ecookbook'
    ts = GttMapLayer.create! name: 'test', layer: 'Tile'
    form = GttConfiguration.from_params gtt_map_layer_ids: [ ts.id ]
    form.project = p
    r = RedmineGtt::Actions::UpdateProjectSettings.( form )

    assert r.settings_saved?

    p.reload
    assert_equal [ts], p.gtt_map_layers.to_a
  end

  # test 'should validate invalid multipolygon geometry' do
  #   p = Project.find 'ecookbook'
  #   coordinates = [
  #     [
  #       [[135.0, 35.0], [136.0, 35.0], [136.0, 36.0], [135.0, 36.0], [135.0, 35.0]]
  #     ],
  #     [
  #       [[136.0, 35.0], [137.0, 35.0], [137.0, 36.0], [136.0, 36.0], [136.0, 35.0]]
  #     ]
  #   ]

  #   form = GttConfiguration.from_params geojson: multipolygon_geojson(coordinates)
  #   form.project = p
  #   r = RedmineGtt::Actions::UpdateProjectSettings.( form )

  #   assert_not r.settings_saved?

  #   p.reload
  #   assert_include 'Geometry is invalid', p.errors.full_messages
  # end

  test 'should save valid multipolygon geometry' do
    p = Project.find 'ecookbook'
    coordinates = [
      [
        [[135.0, 35.0, 0.0], [136.0, 35.0, 0.0], [136.0, 36.0, 0.0], [135.0, 36.0, 0.0], [135.0, 35.0, 0.0]]
      ],
      [
        [[137.0, 35.0, 0.0], [138.0, 35.0, 0.0], [138.0, 36.0, 0.0], [137.0, 36.0, 0.0], [137.0, 35.0, 0.0]]
      ]
    ]

    form = GttConfiguration.from_params geojson: multipolygon_geojson(coordinates)
    form.project = p
    r = RedmineGtt::Actions::UpdateProjectSettings.( form )

    assert r.settings_saved?

    p.reload
    assert_equal coordinates, p.geojson['geometry']['coordinates']
  end

  test 'should save nothing when the geometry is invalid' do
    p = Project.find 'ecookbook'
    old = GttMapLayer.create! name: 'old', layer: 'Tile'
    new = GttMapLayer.create! name: 'new', layer: 'Tile'
    p.gtt_map_layers = [old]

    form = GttConfiguration.from_params gtt_map_layer_ids: [new.id], geojson: 'nonsense'
    form.project = p
    r = RedmineGtt::Actions::UpdateProjectSettings.( form )

    assert_not r.settings_saved?
    assert_equal ['Geometry is invalid'], r.error
    assert_equal [old], Project.find(p.id).gtt_map_layers.to_a
  end

end
