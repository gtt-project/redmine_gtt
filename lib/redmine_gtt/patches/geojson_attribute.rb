module RedmineGtt
  module Patches

    # adds wkb/geojson conversion logic to the class it's included in
    module GeojsonAttribute

      def self.prepended(base)
        base.extend ClassMethods
        base.class_eval do
          validate :gtt_validate_geojson_input
          before_update :ignore_small_geom_change, if: :geom_changed?

          # if this wouldnt break count, this would be really nice:
          #default_scope ->{ select "#{table_name}.*, ST_AsGeoJson(#{table_name}.geom) as geojson" }
          scope :geojson, ->(include_properties: false){
            data = []
            where.not(geom: nil).
              select("#{table_name}.*, #{geojson_attribute_select}").
              find_each{|o|
                data << o.geojson_params(include_properties)
              }
            Conversions::GeomToJson.new.collection_to_json data
          }
        end
      end

      module ClassMethods

        def geojson_attribute_select
          # maxdecimaldigits keeps coordinate precision (and payload size) in
          # check; RedmineGtt.geojson_precision returns a clamped Integer so
          # the interpolation is injection-safe.
          "ST_AsGeoJson(#{table_name}.geom, #{RedmineGtt.geojson_precision}) as db_geojson"
        end

        def array_to_geojson(array, include_properties: false)
          Conversions::GeomToJson.new.collection_to_json(
            array.map{ |o|
              o.geojson_params(include_properties) if o.geom
            }.compact
          )
        end
      end

      def geojson_additional_properties(include_properties = false)
        case include_properties
        when Hash
          if only = include_properties[:only]
            as_json only: only
          else
            except = include_properties[:except] || []
            except << :geom
            as_json except: except
          end
        when TrueClass
          as_json except: [:geom]
        else
          {}
        end
      end

      # returns the geojson attribute for reading / writing to the DB
      def geojson
        @geojson ||= if respond_to?(:db_geojson) && db_geojson.present?
                       # use the value returned by ST_AsGeoJson
                       Conversions.to_feature db_geojson
                     elsif geom.present?
                       Conversions.geom_to_json geom
                     end
      end

      # returns a hash with two values:
      # :geojson  is the feature with coordinates transformed to EPS 3857
      # :center   is the geometric center of the geometry as computed by
      #           ST_Centroid, in EPS 3857 as well.
      #
      # TODO for printing of multiple issues this should be optimized to avoid
      # doing a single select for each issue
      def geodata_for_print
        if row = self.class.where(id: id).where.not(geom: nil).
                   pluck(Arel.sql("ST_AsGeoJson(ST_Transform(geom, 3857), 9, 0) as geojson, ST_Transform(ST_Centroid(geom), 3857) as center")).
                   first
          json, center = *row
          {
            geojson: Conversions.to_feature(json),
            center: [center.x, center.y]
          }
        end
      end

      # Sets the geojson attribute for reading / writing to the DB.
      #
      # Input that cannot be read as a GeoJSON Feature leaves the stored
      # geometry alone and makes the record invalid, so that it surfaces as a
      # validation error instead of an exception.
      def geojson=(geometry)
        self.geom = geometry.present? ? Conversions.to_geom(geometry) : nil
      rescue *Conversions::INPUT_ERRORS
        @gtt_geojson_invalid = true
      ensure
        # what was entered, for showing the form again
        @geojson = geometry
      end

      # The memoized geojson must not outlive the geometry it was built from.
      def geom=(*)
        @geojson = nil
        @gtt_geojson_invalid = false
        super
      end

      def reload(*)
        @geojson = nil
        @gtt_geojson_invalid = false
        super
      end

      # returns a GeoJSON representation of this record.
      #
      # Use include_properties: true to include all of the record's properties
      # use include_properties: { only: [ :id, :subject ] } for a specific
      # subset of properties
      #
      # Use this method and not #geojson for rendering maps
      def as_geojson(include_properties: false)
        # rejected input goes back into the form field, but not onto the map
        return geojson unless include_properties || @gtt_geojson_invalid

        if geom.present?
          Conversions.geom_to_json(
            geom,
            id: id,
            properties: geojson_additional_properties(include_properties)
          )
        end
      end

      def geojson_params(include_properties)
        [ geom, id, geojson_additional_properties(include_properties) ]
      end

      private

      def gtt_validate_geojson_input
        errors.add :geom, :invalid if @gtt_geojson_invalid
      end

      # Keeps the stored geometry when the new one is the same apart from
      # rounding. Forms and API clients receive coordinates rounded to
      # RedmineGtt.geojson_precision and send them back with every save;
      # without this check editing any other field would reduce the precision
      # of the stored geometry and record a location change.
      def ignore_small_geom_change
        old_geom, new_geom = geom_change
        self.geom = old_geom if GeometryComparison.same?(old_geom, new_geom)
      end

    end
  end
end
