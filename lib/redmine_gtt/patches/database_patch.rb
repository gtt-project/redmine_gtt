# frozen_string_literal: true

module RedmineGtt
  module Patches
    # Redmine recognizes PostgreSQL by the name of the database adapter. The
    # PostGIS adapter is a PostgreSQL adapter, but it is named "PostGIS", so
    # Redmine treated it as an unknown database: text search and filters were
    # case-sensitive, and grouping by a timestamp did not work by date.
    module DatabasePatch
      def self.apply
        Redmine::Database.singleton_class.prepend(self) unless Redmine::Database.singleton_class < self
      end

      def postgresql?
        super || /postgis/i.match?(ActiveRecord::Base.connection.adapter_name)
      end
    end
  end
end
