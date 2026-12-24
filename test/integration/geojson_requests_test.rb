require_relative '../test_helper'

class GeojsonRequestsTest < Redmine::IntegrationTest
  include GttTestData

  fixtures :projects, :users, :email_addresses, :roles, :members, :member_roles,
           :trackers, :projects_trackers, :enabled_modules, :issue_statuses,
           :issues, :journals, :journal_details, :enumerations, :workflows,
           :custom_fields, :custom_values, :custom_fields_trackers,
           :custom_fields_projects, :issue_categories, :versions, :queries,
           :user_preferences

  setup do
    User.current = nil
    Setting.rest_api_enabled = '1'
    @project = Project.find 'ecookbook'
    @project.enabled_modules.create name: 'gtt'
    @issue = @project.issues.find 1
    @issue.update_attribute :geojson, point_geojson([135.123456789012, 34.123456789012, 0.0])
  end

  test 'API should answer unusable geojson with a validation error' do
    headers = { 'X-Redmine-API-Key' => User.find_by_login('jsmith').api_key }

    assert_no_difference 'Issue.count' do
      post '/issues.json', headers: headers, params: { issue: {
        project_id: 1, tracker_id: 1, priority_id: 4, subject: 'x', geojson: '{"type":"Point"}'
      } }
    end
    assert_response 422
    assert_equal ['Geometry is invalid'], JSON.parse(response.body)['errors']

    put '/issues/1.json', headers: headers, params: { issue: { geojson: 'POINT(1 2)' } }
    assert_response 422
    assert @issue.reload.geom
  end

  test 'issue form should carry the geometry as JSON' do
    log_user 'jsmith', 'jsmith'
    get '/issues/1/edit'
    assert_response :success
    value = css_select('input#geom').first['value']
    assert_equal [135.123457, 34.123457, 0.0], JSON.parse(value).dig('geometry', 'coordinates')

    # what a browser without JavaScript sends back
    put '/issues/1', params: { issue: { notes: 'a comment', geojson: value } }
    assert_redirected_to '/issues/1'
    assert_equal 135.123456789012, @issue.reload.geom.x
  end

  test 'issue list should apply the default query' do
    query = IssueQuery.create! name: 'gtt default', visibility: Query::VISIBILITY_PUBLIC,
      filters: { 'issue_id' => { operator: '=', values: ['1'] } }

    with_settings default_issue_query: query.id.to_s do
      get '/issues'
      assert_response :success
      assert_select 'h2', text: 'gtt default'
      assert_select 'table.issues tr.issue', 1

      # the GeoJSON link exports what the list shows
      get '/issues.geojson'
      assert_response :success
      assert_equal [1], JSON.parse(response.body)['features'].map { |f| f['id'] }
    end
  end

  test 'CSV export should not replace the query in the session' do
    get '/issues', params: { set_filter: 1, f: ['issue_id'], op: { issue_id: '=' }, v: { issue_id: ['1'] } }
    assert_select 'table.issues tr.issue', 1

    get '/issues.csv', params: { set_filter: 1 }
    assert_response :success

    get '/issues'
    assert_select 'table.issues tr.issue', 1
  end

  test 'geojson export should honour filters and reject invalid ones' do
    get '/projects/ecookbook/issues.geojson', params: { set_filter: 1 }
    assert_response :success
    assert_equal [1], JSON.parse(response.body)['features'].map { |f| f['id'] }

    get '/projects/ecookbook/issues.geojson',
      params: { set_filter: 1, f: ['due_date'], op: { due_date: '=' }, v: { due_date: ['nonsense'] } }
    assert_response 422
  end

  test 'geojson export should respect the export limit' do
    @project.issues.find(2).update_attribute :geojson, point_geojson([135.2, 34.2, 0.0])
    params = { set_filter: 1, f: ['issue_id'], op: { issue_id: '=' }, v: { issue_id: ['1,2,3'] }, sort: 'id:desc' }

    get '/projects/ecookbook/issues.geojson', params: params
    assert_equal [2, 1], JSON.parse(response.body)['features'].map { |f| f['id'] }

    # issue 3 comes first, but has no geometry and does not count
    with_settings issues_export_limit: '1' do
      get '/projects/ecookbook/issues.geojson', params: params
      assert_response :success
      assert_equal [2], JSON.parse(response.body)['features'].map { |f| f['id'] }
    end
  end

  test 'issue API should still include the geometry' do
    get '/projects/ecookbook/issues.json'
    assert_response :success
    issue = JSON.parse(response.body)['issues'].detect { |i| i['id'] == 1 }
    assert_equal [135.123457, 34.123457, 0.0], issue.dig('geojson', 'geometry', 'coordinates')
  end

  test 'issue popup link should include the relative URL root' do
    with_relative_url_root '/redmine' do
      get '/projects/ecookbook/issues'
      popup = css_select('#location .ol-map').first['data-popup']
      assert_equal '/redmine/issues/[id]', JSON.parse(popup)['href']
    end
  end

  test 'projects API should report an unusable contains parameter' do
    get '/projects.json', params: { contains: 'nonsense' }
    assert_response 422
    assert_equal ['contains is invalid'], JSON.parse(response.body)['errors']
  end

  test 'projects API should not hide other database errors' do
    error = ActiveRecord::StatementInvalid.new('connection lost')
    RedmineGtt::SpatialProjectsQuery.any_instance.stubs(:count).raises(error)
    get '/projects.json', params: { contains: 'POINT(1 2)' }
    assert_response 500
  end

  test 'project settings should show the stored boundary after unusable input' do
    @project.update_attribute :geojson, point_geojson([135.0, 34.0, 0.0])
    log_user 'admin', 'admin'
    put '/projects/ecookbook/settings/gtt', params: { gtt_configuration: { geojson: 'nonsense' } }
    assert_response :success
    assert_equal 'nonsense', css_select('input#geom').first['value']
    assert_equal 'Point', JSON.parse(css_select('.ol-map').last['data-geom'])['geometry']['type']
  end

  test 'project settings without parameters should be a bad request' do
    log_user 'admin', 'admin'
    put '/projects/ecookbook/settings/gtt'
    assert_response 400
  end

  private

  def with_relative_url_root(path)
    old = Redmine::Utils.relative_url_root
    Redmine::Utils.relative_url_root = path
    yield
  ensure
    Redmine::Utils.relative_url_root = old
  end
end
