module RedmineGtt
  module Patches

    module IssuePatch

      def self.apply
        unless Issue < self
          Issue.prepend self
          Issue.prepend GeojsonAttribute
          Issue.extend ClassMethods
          Issue.class_eval do
            attr_reader :distance
            safe_attributes "geojson",
              if: ->(issue, user){
                if issue.new_record?
                  user.allowed_to? :add_issues, issue.project
                else
                  # covers edit_own_issues and permissions limited to trackers
                  issue.attributes_editable? user
                end
              }
            # Runs inside the save transaction, so the watchers are in place
            # before core's after_create_commit notification collects its
            # recipients. Covers creation with geometry as well as geometry
            # added or moved later (add_watcher is idempotent).
            after_save :gtt_subscribe_nearby_watchers,
              if: -> { saved_change_to_geom? && geom.present? }
          end
        end
      end

      # A failure here must never roll back the issue itself: log and move on.
      # The savepoint keeps the surrounding transaction usable after a database
      # error, which rescuing the exception alone does not.
      def gtt_subscribe_nearby_watchers
        self.class.transaction(requires_new: true) do
          RedmineGtt::NearbyWatchers.subscribe(self)
        end
      rescue StandardError => e
        Rails.logger.error(
          "[GTT] Nearby watcher subscription failed for issue ##{id}: " \
          "#{e.class}: #{e.message}"
        )
      end

      def map
        json = as_geojson
        GttMap.new json: json, layers: project.gtt_map_layers.sorted, bounds: project.map.json
      end

      module ClassMethods
        def load_geojson(issues)
          if issues.any?
            geometries_by_id = Hash[
              Issue.
              where(id: issues.map(&:id)).
              pluck(:id, Arel.sql(Issue.geojson_attribute_select))
            ]
            issues.each do |issue|
              issue.instance_variable_set(
                "@geojson", Conversions.to_feature(geometries_by_id[issue.id])
              )
            end
          end
        end
      end

    end

  end
end

