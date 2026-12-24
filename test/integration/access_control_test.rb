require_relative '../test_helper'

class AccessControlTest < Redmine::IntegrationTest
  include GttTestData

  fixtures :projects, :users, :email_addresses, :user_preferences, :roles,
           :members, :member_roles, :trackers, :projects_trackers,
           :enabled_modules, :issue_statuses, :issues, :journals,
           :enumerations, :workflows, :issue_categories, :versions,
           :custom_fields, :custom_values, :custom_fields_trackers,
           :custom_fields_projects

  POINT = [135.5, 34.5, 0.0].freeze

  setup do
    User.current = nil
    Setting.rest_api_enabled = '1'
    @user = User.find_by_login 'jsmith'
    @user.update_attribute :geojson, point_geojson(POINT)
  end

  test 'users should see no credentials in their own geojson' do
    @user.update_columns twofa_scheme: 'totp'
    @user.update! twofa_totp_key: 'SEED'

    get "/users/#{@user.id}.geojson", headers: api_key(@user)
    assert_response :success
    feature = JSON.parse(response.body)
    assert_equal POINT, feature['geometry']['coordinates']
    assert_equal %w(admin created_on firstname id last_login_on lastname login updated_on),
      feature['properties'].keys.sort
    assert_not_includes response.body, 'SEED'
  end

  test 'admins should see account state but no credentials in user geojson' do
    log_user 'admin', 'admin'
    get "/users/#{@user.id}.geojson"
    properties = JSON.parse(response.body)['properties']
    assert_equal false, properties['admin']
    assert_equal User::STATUS_ACTIVE, properties['status']
    assert_empty properties.keys.grep(/twofa|passw|salt|auth/)
  end

  test 'user location should be visible to the user and to admins only' do
    other = User.find_by_login 'dlopper'
    [@user, User.find_by_login('admin')].each do |viewer|
      get "/users/#{@user.id}.geojson", headers: api_key(viewer)
      assert_response :success
      get "/users/#{@user.id}.json", headers: api_key(viewer)
      assert_equal POINT, JSON.parse(response.body).dig('user', 'geojson', 'geometry', 'coordinates')
    end

    [{}, api_key(other)].each do |headers|
      get "/users/#{@user.id}.geojson", headers: headers
      assert_response 404
      get "/users/#{@user.id}.json", headers: headers
      assert_response :success
      user = JSON.parse(response.body)['user']
      assert user.key?('geojson')
      assert_nil user['geojson']
      get "/users/#{@user.id}.xml", headers: headers
      assert_response :success
      assert_not_includes response.body, '135.5'
    end
  end

  test 'user profile should show the map to the user and to admins only' do
    get "/users/#{@user.id}"
    assert_response :success
    assert_select '.ol-map', 0
    assert_not_includes response.body, '135.5'

    log_user 'dlopper', 'foo'
    get "/users/#{@user.id}"
    assert_response :success
    assert_select '.ol-map', 0

    [%w(jsmith jsmith), %w(admin admin)].each do |login, password|
      reset!
      log_user login, password
      get "/users/#{@user.id}"
      assert_select '.ol-map', 1
    end
  end

  test 'map rotation should need the permission for the gtt settings' do
    project = Project.find 1
    project.enabled_module_names |= ['gtt']
    role = Role.find 1
    role.add_permission! :edit_project
    role.remove_permission! :manage_gtt_settings
    rotate = lambda do |degrees|
      put '/projects/1.json', params: { project: { map_rotation: degrees } }, headers: api_key(@user)
      assert_response 204
      project.reload.map_rotation
    end

    assert_not_equal 90, rotate.call(90)
    role.add_permission! :manage_gtt_settings
    assert_equal 90, rotate.call(90)
  end

  test 'map rotation of a new project should follow the role of its creator' do
    Role.non_member.add_permission! :add_project
    creators_role = Role.find 1
    with_settings new_project_user_role_id: creators_role.id.to_s do
      create = lambda do |identifier|
        post '/projects.json',
          params: { project: { name: identifier, identifier: identifier, map_rotation: 90 } },
          headers: api_key(@user)
        assert_response 201
        Project.find_by(identifier: identifier).map_rotation
      end

      creators_role.remove_permission! :manage_gtt_settings
      assert_not_equal 90, create.call('without-permission')
      creators_role.add_permission! :manage_gtt_settings
      assert_equal 90, create.call('with-permission')
    end
  end

  if User.method_defined?(:oauth_scope) # Redmine 6.1 and later
    test 'map rotation of a new project should respect the scope of an oauth token' do
      role = Role.find 1
      role.add_permission! :manage_gtt_settings
      with_settings new_project_user_role_id: role.id.to_s do
        @user.oauth_scope = [:add_project]
        assert_not Project.new.safe_attribute?('map_rotation', @user)
        @user.oauth_scope = [:add_project, :manage_gtt_settings]
        assert Project.new.safe_attribute?('map_rotation', @user)
      end
    end
  end

  test 'clients that accept anything should get the profile page' do
    [{}, api_key(@user)].each do |headers|
      get "/users/#{@user.id}", headers: headers.merge('Accept' => '*/*')
      assert_response :success
      assert_equal 'text/html', response.media_type
    end

    get "/users/#{@user.id}.unknown"
    assert_response 406
  end

  test 'geojson of users that are not visible should not be found' do
    [Role.anonymous, Role.non_member].each { |r| r.update! users_visibility: 'members_of_visible_projects' }
    hidden = User.generate!
    hidden.update_attribute :geojson, point_geojson(POINT)

    get "/users/#{hidden.id}"
    assert_response 404
    get "/users/#{hidden.id}.geojson"
    assert_response 404

    @user.lock!
    get "/users/#{@user.id}.geojson"
    assert_response 404
  end

  test 'geometry should follow the edit permission of the issue' do
    role = Role.find 1
    issue = Issue.find 1 # written by jsmith, tracker 1
    issue.project.enabled_modules.create name: 'gtt'
    role.remove_permission! :edit_issues, :edit_own_issues
    assert_not Issue.find(1).safe_attribute?('geojson', @user)

    role.add_permission! :edit_own_issues
    assert Issue.find(1).safe_attribute?('geojson', User.find(@user.id))
    log_user 'jsmith', 'jsmith'
    get '/issues/1/edit'
    assert_select 'input#geom'

    role.remove_permission! :edit_own_issues
    role.add_permission! :edit_issues
    role.set_permission_trackers 'edit_issues', [2]
    role.save!
    assert_not Issue.find(1).safe_attribute?('geojson', User.find(@user.id))
    get '/issues/1/edit'
    assert_select 'input#geom', 0
  end

  test 'coordinates that are not finite should be refused' do
    ['[1e999, 2]', '[1, -1e999]', '["1e999", 2]', "[#{'9' * 400}, 2]"].each do |coordinates|
      json = %({"type":"Feature","geometry":{"type":"Point","coordinates":#{coordinates}}})
      assert_raises(RGeo::Error::InvalidGeometry) { RedmineGtt::Conversions.to_geom(json) }
    end
  end

  test 'project geojson should name visible parents only' do
    child = Project.find 3
    child.update_attribute :geojson, point_geojson(POINT)
    parent = child.parent
    get "/projects/#{child.identifier}.geojson"
    assert_equal parent.id, JSON.parse(response.body)['properties']['parent_id']

    parent.update_columns is_public: false
    get "/projects/#{child.identifier}.geojson"
    assert_response :success
    assert_nil JSON.parse(response.body)['properties']['parent_id']
  end

  test 'icon values that are nested too deeply should be dropped' do
    value = %({"id":"x","svg":"<svg></svg>","n":#{'[' * 200}#{']' * 200}})
    assert_equal '', RedmineGtt::TrackerIcon.normalize(value)
  end

  test 'geocoder options should be escaped in the settings form' do
    log_user 'admin', 'admin'
    settings = Setting.plugin_redmine_gtt.merge('default_geocoder_options' => '</textarea><b id="escaped">')
    with_settings plugin_redmine_gtt: settings do
      get '/settings/plugin/redmine_gtt'
      assert_response :success
      assert_select 'b#escaped', 0
    end
  end

  private

  def api_key(user)
    { 'X-Redmine-API-Key' => user.api_key }
  end
end
