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
            before_update :ignore_small_geom_change, if: :geom_changed?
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
      def gtt_subscribe_nearby_watchers
        RedmineGtt::NearbyWatchers.subscribe(self)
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

      # Check if geometry change aren't small and ignore it
      # (i.e. [140.1250590699026,35.6097256061325] vs [140.1250590699026,35.60972560613251])

      def ignore_small_geom_change
        unless geom_change[0].nil? || geom_change[1].nil?
          if geom_change[0].geometry_type == geom_change[1].geometry_type
            old_value = geom_change[0].coordinates
            new_value = geom_change[1].coordinates
            if old_value.instance_of?(Array)
              old_value = old_value.flatten
              new_value = new_value.flatten
              if old_value.length != new_value.length
                return true
              end
            end
            self.geom = geom_change[0] if new_value.zip(old_value).map { |a, b| (a-b).abs }.map {|x| x < 0.00000001}.all?
          end
        end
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

