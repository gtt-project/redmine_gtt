# GTT API

The plugin extends Redmine's REST API. Authentication works as in core
Redmine (API key via `key=` parameter or `X-Redmine-API-Key` header).

## Spatial filters and sorting (issues API)

Issues can be filtered and sorted spatially through the standard issues API.
The filters are available on **project-scoped** queries when the GTT module
is enabled in that project:

```text
GET /projects/:project_id/issues.json
```

The global `/issues.json` endpoint does not offer them. Coordinates are
WGS84 (EPSG:4326) longitude/latitude; distances are meters.

### Filter by distance

Short parameter format: `distance=<operator><meters>|<lng>|<lat>`

```text
# issues within 1 km of a point
GET /projects/demo/issues.json?distance=<=1000|139.7|35.69

# issues farther than 1 km from a point
GET /projects/demo/issues.json?distance=>=1000|139.7|35.69

# issues between 10 m and 1 km (between operator; min|max|lng|lat)
GET /projects/demo/issues.json?distance=><10|1000|139.7|35.69

# issues with any geometry / with no geometry
GET /projects/demo/issues.json?distance=*
GET /projects/demo/issues.json?distance=!*
```

(Remember to URL-encode the operator characters: `<=` → `%3C%3D`, `|` → `%7C`.)

While a distance filter is active, each issue in the response carries a
`distance` attribute (meters from the filter's center point).

### Filter by bounding box

Short parameter format: `bbox==<lng1>|<lat1>|<lng2>|<lat2>` (two corners of
the box; the leading `=` is the operator). Matching uses intersection, so
lines and polygons crossing the box are found too. `!` instead of `=`
inverts the filter (everything outside the box).

```text
GET /projects/demo/issues.json?bbox==123.19|9.25|123.33|9.36
```

### Web-UI parameter format

The explicit filter syntax used by the web UI works as well, e.g. the
"outside the box" query:

```text
GET /projects/demo/issues.json?set_filter=1&f[]=bbox&op[bbox]=!&v[bbox][]=123.19|9.25|123.33|9.36
```

### Sort by distance

With an active distance filter, `sort=distance` (or `sort=distance:desc`)
orders the result by distance from the filter's center point:

```text
GET /projects/demo/issues.json?distance=<=100000|139.7|35.69&sort=distance
```

## Writing geometry

Issues, projects and users accept their geometry in the `geojson` attribute,
as an object or as a JSON string. It has to be a GeoJSON `Feature` in WGS84
(EPSG:4326); a `null` or empty value removes the geometry.

```text
PUT /issues/:id.json
{"issue": {"geojson": {"type": "Feature", "geometry": {"type": "Point", "coordinates": [139.7, 35.69]}}}}
```

- Anything else, such as a bare geometry or a `FeatureCollection`, is answered
  with `422` and the message "Geometry is invalid".
- Responses contain coordinates rounded to the configured precision. Sending
  them back unchanged keeps the stored geometry and its full precision. A move
  that is smaller than the rounding is not stored.

## Location of users

Only the user and administrators get the stored location of a user. For
everybody else `geojson` is empty in `/users/:id.json` and `/users/:id.xml`, as
if no location was set, and `/users/:id.geojson` is answered with `404`. The
list `/users.json` is for administrators only.

## GeoJSON export of the issue list

`/issues.geojson` and `/projects/:project_id/issues.geojson` return what the
issue list shows. As in the list, a default query applies unless the request
has a `query_id` or `set_filter=1`.

The export leaves out issues without a geometry. It contains at most as many
issues as Redmine's setting "Issues export limit" allows (500 by default), like
the CSV and PDF exports. Issues beyond the limit are left out without a notice;
use filters, or `/issues.json` with `offset` and `limit`, to read more.

## Global Level API Endpoint

### Plugin settings API Endpoint

```text
GET /gtt/settings.json
```

Get all the GTT default settings and also all the global GTT layers data.

***Request***

```text
http://localhost:3000/gtt/settings.json
```

***Response***

```json
{
    "gttDefaultSetting": {
        "defaultTrackerIcon": [
            {
                "trackerID": 1,
                "trackerName": "Task",
                "icon": "{\"id\":\"shape:square\",\"svg\":\"<svg viewBox=\\\"0 0 24 24\\\">...</svg>\"}"
            },
        ],
        "defaultStatusColor": [
            {
                "statusID": 1,
                "statusName": "New",
                "color": "#00ff00"
            },
        ],
        "defaultMapSetting": {
            "centerLng": "135.35740",
            "centerLat": "34.74701"
        },
        "geometrySetting": {
            "geometryTypes": [
                "Point",
                "LineString",
                "Polygon"
            ],
            "GeoJsonUpload": false
        },
        "geocoderSetting": {
            "enableGeocodingOnMap": true,
            "geocoderOptions": "{}"
        }
    },
    "gttLayer": [
      {
         "id": 1,
         "name": "OSM",
         "type": "ol.source.OSM",
         "options": {
             "url": "https://tile.openstreetmap.jp/{z}/{x}/{y}.png",
             "custom": "17/34.74701/135.35740",
             "crossOrigin": null,
             "attributions": "<a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a>"
         },
      },
      {
         "id": 2,
         "name": "Satellite Map",
         "type": "ol.source.XYZ",
         "options": {
             "url": "https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg",
             "maxZoom": 18,
             "minZoom": 0,
             "attributions": "<a href=\"https://portal.cyberjapan.jp/help/termsofuse.html\" target=\"_blank\">GISSateliteMap</a>"
         },
       }
    ]
}
```
