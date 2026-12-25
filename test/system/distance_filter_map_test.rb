require_relative '../../../../test/application_system_test_case'
require_relative '../test_helper'

# The search circle of the distance filter on the map of the issue list (#417)
class DistanceFilterMapTest < ApplicationSystemTestCase
  include GttTestData

  fixtures :projects, :users, :email_addresses, :roles, :members, :member_roles,
           :trackers, :projects_trackers, :enabled_modules, :issue_statuses, :issues,
           :enumerations, :custom_fields, :custom_values, :custom_fields_trackers,
           :watchers, :journals, :journal_details

  CENTER = [139.7, 35.69].freeze

  setup do
    User.current = nil
    # No requests to a tile server: the tests only need the vector layers
    maplayer = RedmineGtt::Actions::CreateMapLayer.(
      name: 'Empty', layer: 'Tile', source: 'XYZ',
      source_options_string: '{"url":"data:image/gif;base64,R0lGODlhAQABAAAAACw="}'
    ).map_layer
    @project = Project.find 'ecookbook'
    @project.enabled_modules.create name: 'gtt'
    @project.gtt_map_layers << maplayer

    # about 904 m and 2,711 m to the east of the center
    @near = locate(1, 139.71)
    @far = locate(2, 139.73)
    Issue.find(3).update_columns(geom: nil)
    log_user('jsmith', 'jsmith')
  end

  test 'dragging the edge of the circle sets the distance' do
    visit_filtered(1000)
    assert_selector "#issue-#{@near.id}"
    assert_no_selector "#issue-#{@far.id}"

    drag_from_center([pixels(1000), 0], [pixels(3000), 0])

    assert_in_delta 3000, distance, 100
    assert_center CENTER
    assert_no_selector "#issue-#{@far.id}"

    apply
    assert_selector "#issue-#{@far.id}"
  end

  test 'dragging the center moves the search point and keeps the distance' do
    visit_filtered(1000)

    drag_from_center([0, 0], [pixels(3000), 0])

    assert_equal 1000, distance
    lng, lat = center
    assert_in_delta 139.7332, lng, 0.002
    assert_in_delta CENTER[1], lat, 0.001

    apply
    assert_selector "#issue-#{@far.id}"
    assert_no_selector "#issue-#{@near.id}"

    # The point stays where the user put it when the map moves
    placed = center
    view = map_view
    drag_from_center([-100, 100], [-40, 140])
    # The cookie is written at the end of the movement, after the filter
    Timeout.timeout(Capybara.default_max_wait_time) { sleep 0.1 while map_view == view }
    assert_equal placed, center
  end

  test 'a new filter starts with a circle and follows the typed distance' do
    visit '/projects/ecookbook/issues?set_filter=1'
    assert_selector 'div.ol-map canvas'
    select 'Distance', from: 'add_filter_select'

    assert_operator distance, :>, 0
    assert center.all?(&:finite?)

    fill_in 'values_distance_1', with: '700'
    assert_equal 700, distance
    select 'between', from: 'operators_distance'
    assert_equal '1400', find('#values_distance_2').value
  end

  private

  def locate(id, lng)
    Issue.find(id).tap do |issue|
      issue.geojson = point_geojson([lng, CENTER[1]])
      issue.save!
    end
  end

  # The permalink cookie makes the map open at the search center
  def visit_filtered(meters)
    path = '/projects/ecookbook/issues'
    page.execute_script("document.cookie = '_redmine_gtt_permalink=13/#{CENTER.join('/')}/0;path=#{path}'")
    visit "#{path}?" + {
      set_filter: 1, f: ['distance'], op: { distance: '<=' }, v: { distance: [meters, *CENTER] }
    }.to_query
    assert_selector 'div.ol-map canvas'
    assert_equal meters, distance
  end

  # Pixels on the map for a distance on the ground, at zoom level 13
  def pixels(meters)
    resolution = 2 * Math::PI * 6378137 / 256 / 2**13
    (meters / (resolution * Math.cos(CENTER[1] * Math::PI / 180))).round
  end

  # Offsets are pixels from the middle of the map
  def drag_from_center(from, to)
    map = find('div.ol-map').native
    page.driver.browser.action
        .move_to(map, *from).click_and_hold
        .move_by((to[0] - from[0]) / 2, (to[1] - from[1]) / 2)
        .move_to(map, *to).release.perform
  end

  def map_view
    page.evaluate_script('document.cookie')[/_redmine_gtt_permalink=([^;]+)/, 1]
  end

  def apply
    click_link 'Apply'
    assert_selector 'div.ol-map canvas'
  end

  def distance
    find('#values_distance_1').value.to_i
  end

  def center
    [3, 4].map { |n| find("#values_distance_#{n}", visible: false).value.to_f }
  end

  def assert_center(expected)
    expected.zip(center).each { |a, b| assert_in_delta a, b, 0.000001 }
  end
end
