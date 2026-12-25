# frozen_string_literal: true

module RedmineGtt
  module Patches
    module IssueQueryPatch

      def self.apply
        unless IssueQuery < self
          IssueQuery.prepend self
        end
      end

      def self.prepended(base)
      end

      def issues(*_)
        super.tap do |issues|
          if load_geojson? || has_column?(:geom)
            Issue.load_geojson(issues)
          end
          load_distances(issues) if load_distances?
        end
      rescue ::ActiveRecord::StatementInvalid => e
        raise ::Query::StatementInvalid.new(e.message)
      end

      def load_geojson
        @load_geojson = true
      end
      def load_geojson?
        !!@load_geojson
      end

      def available_columns
        return @available_columns if @available_columns

        super.tap do |columns|

          if project.nil? or project.module_enabled?('gtt')
            columns << QueryColumn.new(:geom,
              caption: :field_geom
            )
            columns << QueryColumn.new(:distance,
              # header shows the configured display unit, e.g. "Distance (km)"
              caption: -> { "#{l(:label_gtt_distance)} (#{DistanceUnit.current})" },
              sortable: lambda { distance_from_center }
            )
          end

        end
      end


      def initialize_available_filters()
        super
        if project and project.module_enabled?('gtt')
          add_available_filter(
            'bbox',
            name: l(:label_gtt_bbox_filter),
            type: :list,
            # filled in by the map, see bbox-row.ts
            values: [[l(:label_gtt_bbox_on_map), ''], [l(:label_gtt_bbox_selected_area), '']]
          )
          add_available_filter(
            'distance',
            name: l(:label_gtt_distance),
            type: :float,
          )
        end
      end


      # Comparison operators accepted for the distance filter besides the
      # specially handled *, !* and ><. Mirrors the operators Redmine offers
      # for :float filters; anything else must not end up in SQL.
      DISTANCE_OPERATORS = %w(= >= <=).freeze

      def sql_for_distance_field(field, operator, value)
        case operator
        when '*'
          "#{Issue.table_name}.geom IS NOT NULL"
        when '!*'
          "#{Issue.table_name}.geom IS NULL"
        when '><'
          # value has to be ['meters_min', 'meters_max', 'lng', 'lat']
          lng, lat = value.last(2).map(&:to_f)
          Issue.send(:sanitize_sql_array, [
            "#{distance_query(lng, lat)} BETWEEN ? AND ?",
            value.first.to_i, value[1].to_i
          ])
        when *DISTANCE_OPERATORS
          # value has to be ['meters', 'lng', 'lat']
          lng, lat = value.last(2).map(&:to_f)
          Issue.send(:sanitize_sql_array, [
            "#{distance_query(lng, lat)} #{operator} ?",
            value.first.to_i
          ])
        else
          raise ::Query::StatementInvalid, "Unknown distance operator #{operator.inspect}"
        end
      end


      def sql_for_bbox_field(field, operator, value)
        not_in = "not " if operator == '!'

        # value should be ['lng1|lat1|lng2|lat2'] or 'lng1|lat1|lng2|lat2' or
        # ['lng1','lat1','lng2','lat2']. Anything behind the four numbers is
        # ignored: the issue list marks a selected area with '|box'.
        if value.is_a?(Array) && value.size == 1
          value = value.first
        end

        if value.is_a?(String)
          value = value.split('|')
        end

        lng1, lat1, lng2, lat2 = value.map(&:to_f)

        # ST_Intersects (rather than envelope containment) also matches
        # geometries that are not simple points.
        envelope = Issue.send(:sanitize_sql_array, [
          "ST_MakeEnvelope(?, ?, ?, ?, 4326)", lng1, lat1, lng2, lat2
        ])
        "#{not_in} ST_Intersects(#{Issue.table_name}.geom, #{envelope})"
      end

      private

      # The center of the distance filter as [lng, lat], nil without one.
      def filter_center
        if v = values_for('distance') and v.size > 2
          v.last(2).map(&:to_f)
        end
      end

      # Distances cost a query, so without a distance filter they are only
      # loaded when they are asked for.
      def load_distances?
        filter_center || has_column?(:distance) ||
          sort_criteria.to_a.any? { |key, _| key == 'distance' }
      end

      # SQL for the distance of an issue from the center of the distance
      # filter, or else from the center of the project whose issues are listed
      # (#11). Nothing is measured in lists of all projects, or when the
      # project has no geometry.
      def distance_from_center
        if center = filter_center
          distance_query(*center)
        elsif project
          distance_sql(Issue.send(:sanitize_sql_array, [
            "(SELECT ST_Centroid(center.geom) FROM #{Project.table_name} center WHERE center.id = ?)",
            project.id
          ]))
        else
          Arel.sql('NULL::float')
        end
      end

      def distance_query(lng, lat)
        # ST_MakePoint instead of ST_GeomFromText: no textual geometry to
        # assemble. sanitize_sql_array quotes the coordinates as SQL literals
        # (it does not create prepared-statement bind parameters).
        distance_sql(Issue.send(:sanitize_sql_array, [
          "ST_SetSRID(ST_MakePoint(?, ?), 4326)", lng.to_f, lat.to_f
        ]))
      end

      # point_sql must be sanitized
      def distance_sql(point_sql)
        Arel.sql("ST_DistanceSphere(#{Issue.table_name}.geom, #{point_sql})")
      end

      def load_distances(issues)
        distances = Issue.where(id: issues.map(&:id)).pluck(:id, distance_from_center).to_h
        issues.each { |i| i.instance_variable_set :@distance, distances[i.id] }
      end

    end
  end
end
