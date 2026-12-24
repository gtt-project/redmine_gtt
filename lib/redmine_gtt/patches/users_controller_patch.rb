module RedmineGtt
  module Patches

    module UsersControllerPatch
      include ApiGeometryInjection

      def self.apply
        return if UsersController < self

        UsersController.prepend self
        # Inject geojson into core's rendered REST API response instead of
        # shadowing users/index|show.api.rsb (whose stale copy had also lost
        # core's OAuth guard on the api_key field).
        UsersController.after_action :gtt_inject_user_geometry, only: %i[show index]
      end

      def gtt_inject_user_geometry
        return unless gtt_api_response?

        if action_name == 'show' && @user
          gtt_inject_api_fields('user', 'users',
            @user.id => { geojson: gtt_user_location(@user) })
        elsif action_name == 'index' && @users
          extra = @users.each_with_object({}) do |user, hash|
            hash[user.id] = { geojson: gtt_user_location(user) }
          end
          gtt_inject_api_fields('user', 'users', extra)
        end
      end

      def show
        # core checks this in the action that the geojson format bypasses
        return render_404 unless @user.visible?

        respond_to do |format|
          format.geojson {
            next render_404 unless @user.location_visible?

            send_data(
              @user.as_geojson(include_properties: true).to_json,
              :type => 'application/json; header=present',
              :filename => "#{@user.login}.geojson"
            )
          }
          format.any { super }
        end
      end

      private

      # The key is always there, null also stands for "not visible to you".
      def gtt_user_location(user)
        gtt_geojson_value(user) if user.location_visible?
      end
    end

  end
end

