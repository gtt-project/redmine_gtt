require_relative '../../../../test/application_system_test_case'
require_relative '../test_helper'

# The selected area of the location filter on the map of the issue list (#417)
class BoxFilterMapTest < ApplicationSystemTestCase
  include GttTestData

  fixtures :projects, :users, :email_addresses, :roles, :members, :member_roles,
           :trackers, :projects_trackers, :enabled_modules, :issue_statuses, :issues,
           :enumerations, :custom_fields, :custom_values, :custom_fields_trackers,
           :watchers, :journals, :journal_details

  CENTER = [139.7, 35.69].freeze
  BOX = [139.69, 35.68, 139.71, 35.70].freeze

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

    @near = locate(1, 139.705)
    @far = locate(2, 139.72)
    Issue.find(3).update_columns(geom: nil)
    log_user('jsmith', 'jsmith')
  end

  test 'dragging a side of the selected area changes what is found' do
    visit_filtered("#{BOX.join('|')}|box")
    assert_equal 'Selected area', selected_entry
    assert_equal BOX, box
    assert_selector "#issue-#{@near.id}"
    assert_no_selector "#issue-#{@far.id}"

    drag_from_center([pixels(0.01), 0], [pixels(0.03), 0])

    assert_in_delta 139.73, box[2], 0.001
    assert_equal BOX.values_at(0, 1, 3), box.values_at(0, 1, 3)

    apply
    assert_equal 'Selected area', selected_entry
    assert_selector "#issue-#{@far.id}"
  end

  test 'the selected area stays when the map moves' do
    visit_filtered("#{BOX.join('|')}|box")
    move_map
    assert_equal BOX, box

    select 'On map', from: 'values_bbox_1'
    assert_operator box[0], :<, BOX[0]
    assert_operator box[2], :>, BOX[2]
  end

  test 'the map view follows the map and can be replaced by a selected area' do
    visit_filtered(BOX.join('|'))
    assert_equal 'On map', selected_entry
    move_map
    assert_not_equal BOX, box

    view = box
    select 'Selected area', from: 'values_bbox_1'
    west, south, east, north = box
    assert_operator west, :>, view[0]
    assert_operator south, :>, view[1]
    assert_operator east, :<, view[2]
    assert_operator north, :<, view[3]
  end

  private

  def locate(id, lng)
    Issue.find(id).tap do |issue|
      issue.geojson = point_geojson([lng, CENTER[1]])
      issue.save!
    end
  end

  # The permalink cookie makes the map open around the center
  def visit_filtered(value)
    path = '/projects/ecookbook/issues'
    page.execute_script("document.cookie = '_redmine_gtt_permalink=13/#{CENTER.join('/')}/0;path=#{path}'")
    visit "#{path}?" + { set_filter: 1, f: ['bbox'], op: { bbox: '=' }, v: { bbox: [value] } }.to_query
    assert_selector 'div.ol-map canvas'
  end

  # Pixels on the map for degrees of longitude, at zoom level 13
  def pixels(degrees)
    (degrees / 360.0 * 256 * 2**13).round
  end

  # Offsets are pixels from the middle of the map
  def drag_from_center(from, to)
    map = find('div.ol-map').native
    page.driver.browser.action
        .move_to(map, *from).click_and_hold
        .move_by((to[0] - from[0]) / 2, (to[1] - from[1]) / 2)
        .move_to(map, *to).release.perform
  end

  # Drags outside of the box, and waits for the end of the movement: the
  # cookie is written after the filter
  def move_map
    view = map_view
    drag_from_center([-150, 50], [-110, 90])
    Timeout.timeout(Capybara.default_max_wait_time) { sleep 0.1 while map_view == view }
  end

  def map_view
    page.evaluate_script('document.cookie')[/_redmine_gtt_permalink=([^;]+)/, 1]
  end

  def apply
    click_link 'Apply'
    assert_selector 'div.ol-map canvas'
  end

  def selected_entry
    find('#values_bbox_1 option:checked').text
  end

  def box
    find('#values_bbox_1').value.split('|').first(4).map(&:to_f)
  end
end
