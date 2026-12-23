module RedmineGtt
  module Actions
    class UpdateProjectSettings < Base

      Result = ImmutableStruct.new(:settings_saved?, :error)

      def initialize(form)
        @form = form
        @project = form.project
      end

      # Saves everything or nothing: assigning the layer ids writes them right
      # away, so they have to be rolled back when the project is not valid.
      def call
        saved = false
        @project.transaction(requires_new: true) do
          saved = update_project
          raise ActiveRecord::Rollback unless saved
        end

        if saved
          Result.new settings_saved: true
        else
          Result.new settings_saved: false,
                     error: @project.errors.full_messages
        end
      end

      private

      def update_project
        if map_layer_ids = @form.gtt_map_layer_ids
          @project.gtt_map_layer_ids = map_layer_ids
        end

        @project.geojson = @form.geojson
        @project.map_rotation = @form.map_rotation
        @project.save
      end

    end
  end
end
