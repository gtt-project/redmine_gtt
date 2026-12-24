require_relative '../test_helper'

class DatabasePatchTest < GttTest
  fixtures :projects, :users, :email_addresses, :user_preferences,
           :roles, :members, :member_roles,
           :issues, :issue_statuses, :enumerations,
           :trackers, :projects_trackers, :enabled_modules,
           :workflows, :journals, :journal_details,
           :custom_fields, :custom_fields_projects, :custom_fields_trackers

  setup do
    User.current = User.find(1)
    @issue = Issue.generate!(project_id: 1, subject: 'Broken StreetLight')
  end

  teardown do
    User.current = nil
  end

  test 'treats the PostGIS adapter as PostgreSQL' do
    assert_equal 'PostGIS', ActiveRecord::Base.connection.adapter_name
    assert Redmine::Database.postgresql?
    assert_operator Redmine::Database.postgresql_version, :>, 90000
    assert_not Redmine::Database.mysql?
    assert_not Redmine::Database.sqlite?
  end

  test 'filters text without regard to case' do
    assert_includes filter('subject', '~', 'STREETlight'), @issue
    assert_not_includes filter('subject', '!~', 'STREETlight'), @issue
    assert_includes filter('subject', '^', 'broken'), @issue
    assert_includes filter('subject', '$', 'LIGHT'), @issue
    assert_not_includes filter('subject', '~', 'streetlamp'), @issue
  end

  test 'searches without regard to case' do
    ids = Issue.search_result_ranks_and_ids(['streetlight'], User.current).map(&:last)
    assert_includes ids, @issue.id
  end

  test 'groups by the date of a timestamp in the time zone of the user' do
    @issue.update_columns(created_on: Time.utc(2026, 1, 1, 20, 0))
    User.current.pref.update!(time_zone: 'Tokyo')
    User.current = User.find(1)

    query = IssueQuery.new(name: '_', group_by: 'created_on')
    query.filters = {}
    query.add_filter('subject', '~', ['streetlight'])
    assert_equal({ Date.new(2026, 1, 2) => 1 }, query.result_count_by_group)
  end

  private

  def filter(field, operator, value)
    query = IssueQuery.new(name: '_')
    query.filters = {}
    query.add_filter(field, operator, [value])
    query.issues
  end
end
