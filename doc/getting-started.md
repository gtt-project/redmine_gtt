# Getting Started with the GTT plugin

A walkthrough of the most important settings and features. The screenshots show
Redmine 7.0 with the default theme. Map data in the screenshots:
© [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

1. [Add a map layer](#1-add-a-map-layer)
2. [Check the plugin settings](#2-check-the-plugin-settings)
3. [Give roles the permissions](#3-give-roles-the-permissions)
4. [Prepare a project](#4-prepare-a-project)
5. [Work with issues](#5-work-with-issues)
6. [Set your own location](#6-set-your-own-location)

## 1. Add a map layer

Maps need at least one layer as a background. As an administrator, open
**Administration → Map layers** and add one:

![New map layer](images/map-layer.png)

For OpenStreetMap, enter a name, select the type *OpenStreetMap* and leave the
other fields empty. For public or busy servers, read the
[tile usage policy](https://operations.osmfoundation.org/policies/tiles/) first.

| Option | Meaning |
|---|---|
| BaseLayer | The layer is a background map. Only one of them is shown at a time. |
| Globally available | The layer is used on the map of a user's location, and is part of the [settings API](api.md#global-level-api-endpoint). |
| Default for new projects | Projects get the layer when the GTT module is enabled and they have no layers yet. |

These types are available:

| Type | Needs |
|---|---|
| OpenStreetMap | nothing |
| XYZ tiles | the URL template of the tiles |
| Vector tiles (MVT) | the URL of a style, or the URL template of the tiles |
| WMS | the service URL and the layer names |
| WMTS | the GetCapabilities URL and the layer identifier |

Many map services require a credit. Enter it in the field *Attributions*, for
example with a link. Links, images and simple formatting are kept, everything
else is removed.

### Advanced layers

For anything else, select *Advanced (OpenLayers classes)*. It takes the names and options of
[OpenLayers](https://openlayers.org/en/latest/apidoc/) classes. The links next to
*Examples* fill in the form.

## 2. Check the plugin settings

**Administration → Map settings** opens the settings of the plugin.

### General

![General settings](images/plugin-settings.png)

- **Default map settings**: the area that a map shows when it has nothing else to
  show, such as a project without a boundary.
- **Editable geometry types**: what users can draw for an issue. Only points are
  enabled at first.
- **Distance display unit**: the unit for distances in the user interface. The
  REST API always uses meters.

### Styling

Select an icon for each tracker and a color for each status. The map uses them
to show issues.

![Styling settings](images/plugin-settings-styling.png)

The icon search asks the public [Iconify](https://iconify.design/) service. You
can paste SVG markup instead.

### Geocoder

A geocoder finds places and addresses on the map. Enable it, select a provider
and save:

![Geocoder settings](images/plugin-settings-geocoder.png)

| Provider | Options |
|---|---|
| Nominatim (OSM) | none needed (`{}`) |
| Photon | none needed (`{}`) |
| Google | `{"apiKey": "YOUR_API_KEY"}` |

*Load example options* fills in the options for the selected provider. Other
options are passed on to the search control of
[ol-ext](https://viglino.github.io/ol-ext/doc/doc-pages/).

Please note:

- The browser sends searches directly to the provider. Check its usage policy and
  whether this is acceptable for your users.
- The options are visible to everybody who can open a map. Restrict an API key to
  the address of your Redmine server.

## 3. Give roles the permissions

**Administration → Roles and permissions** has two permissions for GTT:

- **Manage GTT settings**: change the map layers, rotation and boundary of a
  project.
- **View GTT settings**: read the [settings API](api.md#global-level-api-endpoint),
  for example with a mobile app.

There is no separate permission for issues. Users who may edit an issue may also
change its location.

## 4. Prepare a project

Enable the module *GTT* when you create a project, or later in the project
settings:

![GTT module](images/project-module.png)

The project settings then have a tab *GTT*. Select the map layers and draw the
boundary of the project as a polygon:

![Project settings](images/project-settings.jpg)

## 5. Work with issues

New issues have a map. Select a tool on the left side to draw a point, a line or a
polygon:

![New issue](images/new-issue.jpg)

The map is part of the issue, and the history shows changes of the location:

![Issue with history](images/issue-history.jpg)

The issue list shows all issues of the current filter on a map:

![Issue list](images/issue-list.jpg)

Inside a project, *Add filter* also offers *Distance* (from a point) and *Location*
(inside or outside a box). The same filters work in the
[REST API](api.md#spatial-filters-and-sorting-issues-api).

The map shows the point and the search circle of a distance filter. Drag the edge of
the circle to change the distance, or drag the point to search around another place.
You can also type the distance. The list changes when you select *Apply*:

![Distance filter](images/distance-filter.jpg)

To see and sort by distances in the list, add the *Distance* column under *Options*.
It is measured from the point of the distance filter. Without this filter, it is
measured from the center of the project boundary, and stays empty if the project has
no boundary.

A location filter has two choices. *On map* searches in the part of the map that you
see. *Selected area* shows a box on the map: drag its sides, corners or center.

![Selected area](images/selected-area.jpg)

## 6. Set your own location

Users can store their own location in **My account**. The map uses the globally
available layers.

![My account](images/my-account.jpg)

Only the user and administrators can see this location.

With *Watch new issues near my location*, you become a watcher of new issues
within the distance you enter. People who can see the watchers of issues may be
able to work out roughly where your location is.
