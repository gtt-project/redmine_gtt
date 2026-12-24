module RedmineGtt
  module Patches

    module UserPatch
      def self.apply
        unless User < self
          User.prepend GeojsonAttribute
          User.prepend self
          User.class_eval do
            safe_attributes "geojson"
          end
        end
      end

      def map
        GttMap.new json: as_geojson, layers: GttMapLayer.global.sorted
      end

      # Where somebody is, or lives, is more sensitive than the profile, so it
      # is not enough that the viewer may see the user.
      def location_visible?(viewer = User.current)
        viewer.admin? || (viewer.logged? && viewer == self)
      end

      # The properties core's REST API gives to everybody who may see the user.
      GEOJSON_PROPERTIES = %i(
        id login firstname lastname created_on updated_on last_login_on
      ).freeze

      # An allowlist on purpose: the users table holds credentials and account
      # settings, and core or other plugins may add more columns at any time.
      def geojson_additional_properties(include_properties = false)
        return {} unless include_properties

        names = GEOJSON_PROPERTIES.dup
        names << :admin if User.current.admin? || User.current == self
        names << :status if User.current.admin?

        if include_properties.is_a?(Hash)
          names &= Array(include_properties[:only]).map(&:to_sym) if include_properties[:only]
          names -= Array(include_properties[:except]).map(&:to_sym) if include_properties[:except]
        end

        as_json only: names
      end

    end

  end
end
