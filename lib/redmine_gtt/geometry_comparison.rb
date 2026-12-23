# frozen_string_literal: true

module RedmineGtt
  # Tells whether two geometries are the same apart from rounding.
  module GeometryComparison

    # Float noise, e.g. from projecting coordinates back and forth in the
    # browser (140.1250590699026 vs. 140.12505906990261).
    TOLERANCE = 0.00000001

    def self.same?(old_geom, new_geom)
      return false if old_geom.nil? || new_geom.nil?
      return false unless old_geom.geometry_type == new_geom.geometry_type
      # geometry collections have no coordinates of their own
      return old_geom == new_geom unless old_geom.respond_to?(:coordinates)

      old_values = old_geom.coordinates.flatten
      new_values = new_geom.coordinates.flatten
      return false unless old_values.size == new_values.size

      pairs = old_values.zip(new_values)
      pairs.all? { |old, new| (old - new).abs < TOLERANCE } || rounded?(pairs)
    end

    # True if the new values are the old ones at the precision the plugin
    # hands out. Allowing half a unit instead of comparing with old.round
    # keeps this independent of how the database and Ruby round ties.
    def self.rounded?(pairs)
      precision = RedmineGtt.geojson_precision
      half_unit = 0.5 * 10**-precision

      pairs.all? do |old, new|
        (new - new.round(precision)).abs < TOLERANCE &&
          (new - old).abs <= half_unit + TOLERANCE
      end
    end
    private_class_method :rounded?

  end
end
