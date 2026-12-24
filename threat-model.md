# Threat model: redmine_gtt

## 1.1 Header

- **Project**: redmine_gtt, version 7.2.0 and the changes for the next release, repository
  <https://github.com/gtt-project/redmine_gtt>. A Redmine plugin.
- **Version binding**: commit `b56a91db70b77f2d8db94dad7c0421c57fdf444b`.
  A report against version *N* is triaged against the model as it stood at
  *N*. The first model also covers older versions, taking into account how
  the code differs.
- **Date**: 2026-12-24.
- **Authors**: drafted with AI assistance. A maintainer answered all 22 questions
  of the draft in December 2026.
- **Generation metadata**:
  - Model/agent: Claude Opus 5.6 (`claude-opus-5-6`), run inside Claude Code.
  - Effort level: session default (not pinned by the run).
  - Plugins/skills: the Alpha-Omega `threat-model` plugin, version 1.2.1 at
    commit `192fd60cd0afe8851128ce4c68ed68c174c11948`, with an additional
    question bank for hosted services. Redmine behaviour was read from the
    source of Redmine 6.0, 6.1 and 7.0.
- **Reporting cross-reference**: findings against §1.11 go to the maintainers
  privately, as `SECURITY.md` describes. Findings under §1.3 and §1.12 are
  answered by citing this document.
- **Status**: accepted. Any disposition that closes a report against
  the reporter must be licensed by a **documented** or **maintainer** claim.
  An **inferred** claim may escalate a report but never close it, and an
  **assumption** closes only what the triage policy below permits.
- **Triage policy**: `strict`. An **assumption** behaves like an **inferred**
  claim: it escalates and never closes.
- **Provenance legend**: *(documented, source)* = stated in the named source
  written by the maintainers; *(maintainer, YYYY-MM)* = confirmed by a
  maintainer in answer to a question from this process. A later change may add
  *(assumption, QN)* = a careful default that waits for question `QN`, or
  *(inferred, QN)* = the contract we believe is intended, open as `QN`. There
  are none now.
- **Glossary**: at the end of this document.
- **Confidence**: 29 documented / 151 maintainer / 0 inferred / 0 assumption. One tag
  is counted per provenance marker from §1.2 onward.
- **Backtest note**: the git history holds no vulnerability report with a
  recorded outcome, so a 10-item set of ten made-up (synthesized) cases was
  used for the draft. Results: 4 `VALID`, 2 `KNOWN-NON-FINDING`, 2
  `BY-DESIGN: property-disclaimed`, 1 `OUT-OF-MODEL: trusted-input` and 1
  `OUT-OF-MODEL: unsupported-component`. None of them is a historically fixed
  problem.
- **Sibling models**: none.

redmine_gtt adds maps and locations to Redmine. It stores geometry on issues,
projects and users, draws maps in the browser, adds spatial filters, and
extends Redmine's REST API with GeoJSON. The people who install and run
Redmine with this plugin, and the authors of API clients, are the integrators.

> **Triager quick-start.** Given an inbound finding:
>
> 1. Read the triage policy above (`strict`).
> 2. Find the input in the §1.7 table, or the output in the §1.8 table.
> 3. Check that the component is in scope (§1.2, §1.3) and that the
>    reachability precondition (§1.4) holds.
> 4. Check the configuration against §1.6.
> 5. Check the attacker's capabilities against §1.10.
> 6. Read the contract dimension row in §1.7. An unresolved row escalates.
> 7. Look for the property in §1.11, §1.12 and §1.15.
> 8. Apply the precedence list in §1.17; the first matching rule wins.
> 9. Check the tag of the claim that licenses the result. Only
>    **documented** and **maintainer** claims close a report.

## 1.2 Scope and intended use

redmine_gtt is a Redmine plugin that adds maps, geometry on issues, projects and users, spatial filters and GeoJSON in the REST API. It runs inside a Redmine 6.0 to 7.0 server with a PostGIS database, and its map client runs in the user's browser *(documented, README.md, Requirements)*.

The people who call it are Redmine administrators, Redmine users in their browser, and API clients *(maintainer, 2026-12)*.

| Component family | What it is | Touches outside the process | In scope? | Provenance |
| --- | --- | --- | --- | --- |
| `geo-output` | the `geojson`, `rotation`, `distance` and `layers` fields in Redmine's REST API, the GeoJSON formats, and the data that views put into pages (`lib/redmine_gtt/patches/`, `app/helpers/`, `app/views/`) | database reads | yes | *(maintainer, 2026-12)* |
| `geo-input` | GeoJSON written to issues, projects and users, the `bbox`, `distance` and `contains` filters, and the nearby watchers (`conversions.rb`, `issue_query_patch.rb`, `spatial_projects_query.rb`, `nearby_watchers.rb` in `lib/redmine_gtt/`) | database reads and writes | yes | *(maintainer, 2026-12)* |
| `configuration` | map layer administration, plugin settings, project settings, `GET /gtt/settings.json` and the tracker icon sanitizer (`app/controllers/`, `lib/redmine_gtt/svg_sanitizer.rb`) | database reads and writes | yes | *(maintainer, 2026-12)* |
| `map-client` | the TypeScript bundle `main.js`: map, editing, geocoder search, popups and icon picker (`src/`) | browser: network requests, cookies, local storage, clipboard, device position | yes | *(maintainer, 2026-12)* |
| `release-archive` | the archive `redmine_gtt-vX.Y.Z.tar.gz` and the workflow that builds it (`.github/workflows/release.yml`) | network and file system of the build runner | yes | *(maintainer, 2026-12)* |
| `redmine-core` | sign-in, permissions, visibility rules, REST API and page rendering, as implemented by Redmine itself | network, database | no | *(maintainer, 2026-12)* |
| `consumer-plugins` | other plugins that call this plugin's helpers or JavaScript extension points | varies | no | *(maintainer, 2026-12)* |
| `external-services` | tile and style servers, geocoders and the Iconify API | network | no | *(maintainer, 2026-12)* |
| `tests-and-ci` | `test/`, the `*.test.ts` files and `.github/workflows/test-postgis.yml` | n/a | no | *(maintainer, 2026-12)* |

## 1.3 Out of scope (explicit non-goals)

- `redmine-core`: sign-in, permissions, visibility rules, REST API and page rendering, as implemented by Redmine itself. Reason: a separate project that this plugin extends *(maintainer, 2026-12)*.
- `consumer-plugins`: other plugins that call this plugin's helpers or JavaScript extension points. Reason: separate projects with their own contracts *(maintainer, 2026-12)*.
- `external-services`: tile and style servers, geocoders and the Iconify API. Reason: run by third parties *(maintainer, 2026-12)*.
- `tests-and-ci`: `test/`, the `*.test.ts` files and `.github/workflows/test-postgis.yml`. Reason: development tooling that no production request reaches *(maintainer, 2026-12)*.
- Actors who already hold administrator, host or release rights (§1.10) *(maintainer, 2026-12)*.

The `redmine-core` entry covers only Redmine's own code. How this plugin uses Redmine's permission and visibility checks **is in scope** *(maintainer, 2026-12)*.

## 1.4 Trust boundaries and data flow

Requests enter through Redmine, which signs the user in and knows the user's
roles. The plugin then reads or writes geometry in the database. In the
browser, the map client combines data from the page with answers from
external services *(maintainer, 2026-12)*.

```mermaid
flowchart LR
  subgraph outside["Untrusted"]
    User["Visitors, users, API clients"]
    Services["Tile, style, geocoder and icon services"]
  end
  subgraph browser["User's browser"]
    Client["map-client"]
  end
  subgraph server["Redmine process"]
    Core["Redmine: sign-in, permissions, visibility"]
    Input["geo-input"]
    Output["geo-output"]
    Config["configuration"]
  end
  Db[("PostgreSQL and PostGIS")]
  Admin["Administrator (trusted)"]
  Release["release-archive"]
  User --> Core
  Core --> Input --> Db
  Db --> Output --> Client
  Admin --> Core --> Config --> Db
  Client <--> Services
  Release -->|"installed by the operator"| server
```

Trust changes at three places:

- A request becomes a request of user U when Redmine has signed U in; the
  REST API uses the same authentication as Redmine *(documented, `doc/api.md`, GTT API)*.
- Data enters the page from Redmine and from the configured services. The map
  client treats both as input *(maintainer, 2026-12)*.
- Plugin code becomes trusted when the operator installs it
  *(maintainer, 2026-12)*.

Reachability precondition per component. A finding in code that does not meet
it is out of the model:

- `geo-output`: reachable from any request for a Redmine page or API answer that the plugin extends *(maintainer, 2026-12)*.
- `geo-input`: reachable from request parameters and bodies, and from geometry that a Redmine user saved earlier *(maintainer, 2026-12)*.
- `configuration`: reachable from accounts that hold the matching administrator right or project permission *(maintainer, 2026-12)*.
- `map-client`: reachable from data in the page, from files and text the user enters, and from answers of the configured services *(maintainer, 2026-12)*.
- `release-archive`: reachable only when a maintainer publishes a release *(maintainer, 2026-12)*.

## 1.5 Assumptions about the environment

- **Host**: the versions of Redmine, Ruby, PostgreSQL and PostGIS that the README lists *(documented, README.md, Requirements)*.
- **Transport**: Redmine is served over https, which the operator sets up *(maintainer, 2026-12)*.
- **Concurrency**: requests may run in parallel in several threads or processes, as in any Redmine *(maintainer, 2026-12)*.

What the plugin does to its host:

- **No child processes** (absent): no process is started by the Ruby code in `app/`, `lib/`, `config/`, `db/` or `init.rb` *(maintainer, 2026-12)*.
- **No server connections** (absent): the Ruby code opens no outbound connection *(maintainer, 2026-12)*.
- **Browser requests** (present): the browser contacts the configured map and geocoder services; the icon search in the plugin settings contacts the Iconify API, whose address is fixed in the code *(maintainer, 2026-12)*.
- **Environment** (conditional): only the `Gemfile` reads `GEM_*` variables, at `bundle install`, to pin geometry gems *(documented, `Gemfile` opening comment)*.
- **Database writes** (present): geometry columns on issues, projects and users, map layers and their project links, project map rotation, plugin settings, a user preference and issue watchers *(maintainer, 2026-12)*.
- **Files** (absent): no file is written at run time; one route reads a fixed source map path *(maintainer, 2026-12)*.
- **Browser storage** (present): cookies remember the last map view and base map; the search control may keep recent searches in local storage *(maintainer, 2026-12)*.
- **Process-wide state** (present): the plugin patches Redmine classes, registers the `geojson` MIME alias and sets the RGeo factory for geometry columns *(maintainer, 2026-12)*.

## 1.6 Build-time and configuration variants

| Knob | Default | Effect | Stance | Provenance |
| --- | --- | --- | --- | --- |
| GTT project module | off per project | shows maps and spatial filters in the project | supported | *(maintainer, 2026-12)* |
| Redmine REST web service | off in Redmine | needed for API clients; browser use works without it | supported | *(maintainer, 2026-12)* |
| `enable_geocoding_on_map` | off | adds search; sends geocoder options to the browser and search text to the provider | supported | *(maintainer, 2026-12)* |
| `enable_geojson_upload_on_issue_map` | off | controls the upload button on the issue map only; it is not a server-side permission | supported | *(maintainer, 2026-12)* |
| `geojson_precision` | 6 | decimal places in output; clamped | supported | *(documented, `lib/redmine_gtt.rb` `DEFAULT_GEOJSON_PRECISION` comment)* |

This table is a selection. It lists the settings that matter most for this model; the other plugin settings change how the map looks and behaves *(maintainer, 2026-12)*.

No setting turns off a §1.11 property *(maintainer, 2026-12)*.

## 1.7 Assumptions about inputs

The table has 19 rows. They cover the plugin's own routes and the parameters it adds to Redmine's routes. Input that only Redmine handles is not listed.

| Entry point | Input operand | Attacker-controllable? | Control kind | Caller must enforce | Provenance |
| --- | --- | --- | --- | --- | --- |
| REST and page reads | record, format and `include` list | yes | data, resource-name | none: `record-visibility` | *(maintainer, 2026-12)* |
| GeoJSON issue export | filters and format | yes | data, size | none: `issue-export-limited` | *(documented, `doc/api.md`, GeoJSON export of the issue list)* |
| issue create and update | `geojson` attribute, as text or object | yes | data, size, object-topology | set request limits in front of Redmine (`apply-request-limits`) | *(maintainer, 2026-12)* |
| project create, update and `PUT /projects/:id/settings/gtt` | `geojson` boundary | yes | data, size, object-topology | set request limits in front of Redmine (`apply-request-limits`) | *(maintainer, 2026-12)* |
| user account forms | `geojson` location, nearby opt-in and radius | yes | data, size | none: `nearby-watch-bounded` | *(documented, `lib/redmine_gtt/patches/user_preference_patch.rb` `NEARBY_WATCH_MAX_RADIUS_M` comment)* |
| project issue list | `distance` filter: operator, meters, longitude, latitude | yes | data | none: `spatial-sql-values-quoted` | *(documented, `lib/redmine_gtt/patches/issue_query_patch.rb` `DISTANCE_OPERATORS` and `distance_query` comments)* |
| project issue list | `bbox` filter: four coordinates | yes | data | none: `spatial-sql-values-quoted` | *(maintainer, 2026-12)* |
| project list REST | `contains` geometry in WKT | yes | data, size | none: `spatial-sql-values-quoted` | *(maintainer, 2026-12)* |
| project GTT settings | map layer ids and map rotation | yes | data | grant permissions only to roles that need them (`grant-permissions-deliberately`) | *(maintainer, 2026-12)* |
| `GET /gtt/settings.json` | optional `project_id` | yes | data, resource-name | grant permissions only to roles that need them (`grant-permissions-deliberately`) | *(maintainer, 2026-12)* |
| `/gtt_map_layers` routes | layer name, type, classes and option JSON | no | data, resource-name | enter only what the administrator trusts (`review-configuration`) | *(maintainer, 2026-12)* |
| plugin settings page | SVG given to the tracker icon sanitizer | yes | data | none: `svg-static-allowlist` | *(documented, `lib/redmine_gtt/svg_sanitizer.rb` module comment)* |
| plugin settings page | geocoder provider and options, status colors, map defaults | no | data, resource-name | enter only what the administrator trusts (`review-configuration`) | *(maintainer, 2026-12)* |
| map in a page | issue subject and id shown in a popup | yes | data | none: `popup-subject-escaped` | *(documented, `src/components/gtt-client/openlayers/popover.ts` escaping comment)* |
| map in a page | layer options in the page | no | data, resource-name | enter only what the administrator trusts (`review-configuration`) | *(maintainer, 2026-12)* |
| GeoJSON upload dialog | file or text chosen by the signed-in user | yes | data, size | set request limits in front of Redmine (`apply-request-limits`) | *(maintainer, 2026-12)* |
| answers of configured services | tiles, styles, capabilities, search and icon results | yes | data, size | enter only what the administrator trusts (`review-configuration`) | *(maintainer, 2026-12)* |
| release event | tag and tracked files | no | data, resource-name | limit who can publish releases (`protect-release-rights`) | *(maintainer, 2026-12)* |
| `GET /plugin_assets/redmine_gtt/javascripts/index.js.map` | none: the path is fixed | no | resource-name | none: `source-map-path-fixed` | *(maintainer, 2026-12)* |

- **Size and rate**: the plugin sets no limit of its own, except for the number of issues in the GeoJSON export *(maintainer, 2026-12)*.
- **After an error**: Redmine's validation decides whether a record is saved
  *(maintainer, 2026-12)*.

### Contract dimensions

"Claimed" rows are promises of §1.11, "disclaimed" rows are in §1.12.

| Component | Dimension | Status | Conditions / boundary | Routes to | Provenance |
| --- | --- | --- | --- | --- | --- |
| `geo-output` | numeric domain | claimed | precision setting clamped to 0 to 15 | `precision-clamped` | *(documented, `lib/redmine_gtt.rb` `DEFAULT_GEOJSON_PRECISION` comment)* |
| `geo-output` | failure atomicity | claimed | inserting the prepared fields into Redmine's answer | `core-response-preserved` | *(documented, `lib/redmine_gtt/patches/api_geometry_injection.rb` module comment)* |
| `geo-output` | recursive/cyclic topology | not-applicable | output is a tree built from one record or list | none | *(maintainer, 2026-12)* |
| `geo-output` | callback execution | not-applicable | takes no code | none | *(maintainer, 2026-12)* |
| `geo-output` | serialization/reconstruction | not-applicable | writes GeoJSON, rebuilds no objects | none | *(maintainer, 2026-12)* |
| `geo-output` | reference lifecycle | not-applicable | managed runtime, no handles | none | *(maintainer, 2026-12)* |
| `geo-output` | concurrency/reentrancy | not-applicable | no state shared between requests | none | *(maintainer, 2026-12)* |
| `geo-output` | resource complexity | disclaimed | limits are left to Redmine and the web server; only the GeoJSON issue export has one, see `issue-export-limited` | `plugin-request-limits` | *(maintainer, 2026-12)* |
| `geo-output` | `x-record-visibility` | claimed | output follows Redmine's visibility rules | `record-visibility` | *(maintainer, 2026-12)* |
| `geo-output` | `x-user-location` | claimed | only the user and administrators get the stored location | `user-location-restricted` | *(maintainer, 2026-12)* |
| `geo-input` | numeric domain | claimed | watch radius at most 1,000 km | `nearby-watch-bounded` | *(documented, `lib/redmine_gtt/patches/user_preference_patch.rb` `NEARBY_WATCH_MAX_RADIUS_M` comment)* |
| `geo-input` | failure atomicity | claimed | adding nearby watchers is a side step of saving an issue | `nearby-watch-nonfatal` | *(maintainer, 2026-12)* |
| `geo-input` | recursive/cyclic topology | disclaimed | limits are left to Redmine and the parsers | `plugin-request-limits` | *(maintainer, 2026-12)* |
| `geo-input` | callback execution | not-applicable | takes no code | none | *(maintainer, 2026-12)* |
| `geo-input` | serialization/reconstruction | not-applicable | GeoJSON is read as data; no Ruby object format is accepted | none | *(maintainer, 2026-12)* |
| `geo-input` | reference lifecycle | not-applicable | managed runtime, no handles | none | *(maintainer, 2026-12)* |
| `geo-input` | concurrency/reentrancy | not-applicable | geometry is saved with the record, under Redmine's own locking | none | *(maintainer, 2026-12)* |
| `geo-input` | resource complexity | disclaimed | limits are left to Redmine and the web server | `plugin-request-limits` | *(maintainer, 2026-12)* |
| `geo-input` | `x-sql-construction` | claimed | every query the plugin builds | `spatial-sql-values-quoted` | *(maintainer, 2026-12)* |
| `geo-input` | `x-write-authorization` | claimed | writing geometry needs the right to edit the record | `geometry-write-authorized` | *(maintainer, 2026-12)* |
| `geo-input` | `x-location-inference` | disclaimed | nearby watchers are visible like every other watcher | `nearby-watch-location-hint` | *(maintainer, 2026-12)* |
| `configuration` | numeric domain | not-applicable | numbers here are map defaults | none | *(maintainer, 2026-12)* |
| `configuration` | failure atomicity | claimed | a settings form is saved as a whole | `settings-saved-as-whole` | *(maintainer, 2026-12)* |
| `configuration` | recursive/cyclic topology | not-applicable | option JSON is stored as data | none | *(maintainer, 2026-12)* |
| `configuration` | callback execution | not-applicable | takes no code | none | *(maintainer, 2026-12)* |
| `configuration` | serialization/reconstruction | not-applicable | options are JSON; no Ruby object format is accepted | none | *(maintainer, 2026-12)* |
| `configuration` | reference lifecycle | not-applicable | managed runtime, no handles | none | *(maintainer, 2026-12)* |
| `configuration` | concurrency/reentrancy | not-applicable | no state shared between requests | none | *(maintainer, 2026-12)* |
| `configuration` | resource complexity | not-applicable | written by trusted roles, small in size | none | *(maintainer, 2026-12)* |
| `configuration` | `x-authorization` | claimed | administrator for layers and settings, project permission for project settings and the settings endpoint | `configuration-authorized` | *(maintainer, 2026-12)* |
| `configuration` | `x-markup-sanitization` | claimed | the SVG sanitizer keeps static vector content only | `svg-static-allowlist` | *(documented, `lib/redmine_gtt/svg_sanitizer.rb` module comment)* |
| `map-client` | numeric domain | not-applicable | coordinates are display and form values | none | *(maintainer, 2026-12)* |
| `map-client` | failure atomicity | claimed | one broken layer does not stop the map | `broken-layer-isolated` | *(documented, `src/components/gtt-client/layers/registry.ts` `createLayer` comment)* |
| `map-client` | recursive/cyclic topology | not-applicable | GeoJSON is a tree | none | *(maintainer, 2026-12)* |
| `map-client` | callback execution | not-applicable | registries take code only from scripts already in the page | none | *(maintainer, 2026-12)* |
| `map-client` | serialization/reconstruction | not-applicable | reads GeoJSON, WMTS capabilities in XML, vector tiles and, when a layer is set up for them, other OpenLayers formats such as KML and GPX; all of them are data formats | none | *(maintainer, 2026-12)* |
| `map-client` | reference lifecycle | not-applicable | managed runtime, no handles | none | *(maintainer, 2026-12)* |
| `map-client` | concurrency/reentrancy | not-applicable | single browser thread | none | *(maintainer, 2026-12)* |
| `map-client` | resource complexity | disclaimed | limits are left to the browser | `plugin-request-limits` | *(maintainer, 2026-12)* |
| `map-client` | `x-popup-text` | claimed | issue subject in the popup | `popup-subject-escaped` | *(documented, `src/components/gtt-client/openlayers/popover.ts` escaping comment)* |
| `map-client` | `x-content-as-data` | claimed | text is shown as text | `text-shown-as-text` | *(maintainer, 2026-12)* |
| `map-client` | `x-outbound-requests` | disclaimed | requests to configured services | `third-party-request-privacy` | *(maintainer, 2026-12)* |
| `release-archive` | numeric domain | not-applicable | files only | none | *(maintainer, 2026-12)* |
| `release-archive` | failure atomicity | not-applicable | a failed job attaches nothing or can be run again | none | *(maintainer, 2026-12)* |
| `release-archive` | recursive/cyclic topology | not-applicable | files only | none | *(maintainer, 2026-12)* |
| `release-archive` | callback execution | not-applicable | runs only the repository's own build | none | *(maintainer, 2026-12)* |
| `release-archive` | serialization/reconstruction | not-applicable | files only | none | *(maintainer, 2026-12)* |
| `release-archive` | reference lifecycle | not-applicable | files only | none | *(maintainer, 2026-12)* |
| `release-archive` | concurrency/reentrancy | not-applicable | one job per release | none | *(maintainer, 2026-12)* |
| `release-archive` | resource complexity | not-applicable | runs once per release | none | *(maintainer, 2026-12)* |
| `release-archive` | `x-archive-contents` | claimed | tracked files plus built assets | `release-archive-contents` | *(documented, `.github/workflows/release.yml` header comment)* |

## 1.8 Assumptions and guarantees about outputs

| Output channel | Component | Taint | Downstream must not assume | Provenance |
| --- | --- | --- | --- | --- |
| REST answers and GeoJSON exports | `geo-output` | same as the stored record | that a location is correct, or that text is ready for use in HTML | *(maintainer, 2026-12)* |
| `GET /gtt/settings.json` | `configuration` | settings and global layers as entered | that option values are secrets | *(maintainer, 2026-12)* |
| map data in page attributes | `geo-output` | record data, layers, map and geocoder settings | that values in the page are hidden from the reader | *(maintainer, 2026-12)* |
| result of the tracker icon sanitizer | `configuration` | static SVG | more than `svg-static-allowlist` says | *(documented, `lib/redmine_gtt/svg_sanitizer.rb` module comment)* |
| popup in the map | `map-client` | issue subject, escaped | more than `popup-subject-escaped` says | *(documented, `src/components/gtt-client/openlayers/popover.ts` escaping comment)* |
| browser requests to services | `map-client` | map view, search text, key and usual request data | that the service learns nothing about the user | *(maintainer, 2026-12)* |
| release archive | `release-archive` | tracked files and built bundle | that the archive carries a project signature | *(maintainer, 2026-12)* |

## 1.9 Assumptions about dependencies

| Dependency | Relied on for | Where a defect goes | Provenance |
| --- | --- | --- | --- |
| `redmine-core` | sign-in, permissions, visibility scopes, safe attributes, CSRF protection, HTML escaping in views | upstream | *(maintainer, 2026-12)* |
| `postgresql-postgis` | geometry storage and correct, memory-safe spatial functions | upstream | *(maintainer, 2026-12)* |
| `rgeo-gems` | `rgeo`, `rgeo-geojson`, `rgeo-activerecord` and the PostGIS adapter parse and store geometry | upstream | *(maintainer, 2026-12)* |
| `nokogiri-deface` | XML parsing for icons and answers; view changes | upstream | *(maintainer, 2026-12)* |
| `openlayers-libraries` | `ol`, `ol-ext` and `ol-mapbox-style` draw maps and controls | upstream for the library, here for how it is used and for shipping an update | *(maintainer, 2026-12)* |
| `dompurify` | sanitizing SVG before the icon picker shows it | upstream for the library, here for shipping an update | *(maintainer, 2026-12)* |

If the plugin uses a dependency as documented and the dependency breaks its own promise, the report goes upstream. If the plugin uses it wrongly, the report is judged here *(maintainer, 2026-12)*.

## 1.10 Adversary model

| Actor | In scope? | Capabilities held | Capabilities excluded | Goals | Provenance |
| --- | --- | --- | --- | --- | --- |
| Anonymous visitor | yes | send any request the instance accepts without sign-in | no account; sees only what Redmine shows to anonymous users | read data that Redmine hides from anonymous users | *(maintainer, 2026-12)* |
| Signed-in Redmine user | yes | write issues, geometry, their own location and preferences, as roles allow | no administrator right; sees only the projects that Redmine shows to them | read or change more than the role allows; slow the server | *(maintainer, 2026-12)* |
| Project manager with `manage_gtt_settings` | yes | set the boundary, rotation and layers of every project where they hold the permission | cannot create or edit map layers or plugin settings | affect projects where they do not hold the permission | *(maintainer, 2026-12)* |
| Operator of a configured service | yes | choose the content of its answers; see the requests it gets | no Redmine account by this role; no control over which service is configured | learn about users | *(maintainer, 2026-12)* |
| Redmine administrator, operator and host | no | everything in the instance | not applicable: trusted | none | *(maintainer, 2026-12)* |
| Maintainer who can publish releases | no | tags, releases, workflow | not applicable: trusted | none | *(maintainer, 2026-12)* |

## 1.11 Security properties the project provides

These are the promises of the plugin. A report that shows one of them broken is `VALID`.

- **`record-visibility`** (`geo-output`): geometry and the other fields the plugin adds to issues and projects reach only those who may see the record under Redmine's visibility rules. The formats the plugin adds follow the same rules as Redmine's own formats. *Violation symptom*: info-leak. *Tier*: security-critical. *Voided by*: no setting of the plugin changes this; Redmine's roles decide who may see a record. *(maintainer, 2026-12)*
- **`user-location-restricted`** (`geo-output`): the stored location of a user is given only to that user and to administrators, in pages, in the REST API and as GeoJSON (`lib/redmine_gtt/patches/user_patch.rb:21`). *Violation symptom*: info-leak. *Tier*: security-critical. *Voided by*: another plugin that reads the stored location and gives it to others. *(maintainer, 2026-12)*
- **`geometry-write-authorized`** (`geo-input`): writing geometry needs the right to edit the record: adding or editing issues for an issue, editing the project or `manage_gtt_settings` for a boundary, and being the user or an administrator for a user location. *Violation symptom*: privilege-escalation. *Tier*: security-critical. *Voided by*: no setting of the plugin changes this; Redmine's roles decide who may edit a record. *(maintainer, 2026-12)*
- **`configuration-authorized`** (`configuration`): only administrators change map layers and plugin settings; project map settings need `manage_gtt_settings`, and `GET /gtt/settings.json` needs `view_gtt_settings`. *Violation symptom*: privilege-escalation. *Tier*: security-critical. *Voided by*: no setting changes this; administrators decide which roles hold the permissions. *(maintainer, 2026-12)*
- **`spatial-sql-values-quoted`** (`geo-input`): request values reach the SQL of every query that the plugin builds (`distance`, `bbox`, `contains`, nearby watchers) only as values that Rails has quoted. The `distance` filter accepts only the operators `=`, `>=`, `<=`, between, any and none (`lib/redmine_gtt/patches/issue_query_patch.rb:80`, `lib/redmine_gtt/patches/issue_query_patch.rb:143`). *Violation symptom*: x-sql-injection. *Tier*: security-critical. *Voided by*: no setting changes this. *(maintainer, 2026-12)*
- **`nearby-watch-visible-only`** (`geo-input`): a user becomes a nearby watcher only when the user opted in, is active, and may see the issue at that moment (`lib/redmine_gtt/nearby_watchers.rb:25`). *Violation symptom*: info-leak. *Tier*: security-critical. *Voided by*: no setting changes this; later changes of visibility are handled by Redmine. *(documented, `lib/redmine_gtt/nearby_watchers.rb` module comment)*
- **`nearby-watch-bounded`** (`geo-input`): the watch radius never exceeds 1,000 km, whatever the form sends (`lib/redmine_gtt/patches/user_preference_patch.rb:48`). The threshold is that distance, not a number of users. *Violation symptom*: x-excess-work. *Tier*: correctness-only. *Voided by*: no setting changes this. *(documented, `lib/redmine_gtt/patches/user_preference_patch.rb` `NEARBY_WATCH_MAX_RADIUS_M` comment)*
- **`nearby-watch-nonfatal`** (`geo-input`): adding nearby watchers is a side step: a problem in it is logged and does not decide whether the issue is saved. *Violation symptom*: wrong-output. *Tier*: correctness-only. *Voided by*: no setting changes this. *(maintainer, 2026-12)*
- **`core-response-preserved`** (`geo-output`): REST fields are added to the answer that Redmine rendered; Redmine's templates are not replaced, and an error while the prepared fields are inserted leaves the original answer (`lib/redmine_gtt/patches/api_geometry_injection.rb:59`). *Violation symptom*: wrong-output. *Tier*: correctness-only. *Voided by*: another plugin that replaces the same templates. *(documented, `lib/redmine_gtt/patches/api_geometry_injection.rb` module comment)*
- **`precision-clamped`** (`geo-output`): the coordinate precision used in SQL and output is always a whole number from 0 to 15 (`lib/redmine_gtt.rb:19`). *Violation symptom*: wrong-output. *Tier*: correctness-only. *Voided by*: no setting changes this. *(documented, `lib/redmine_gtt.rb` `DEFAULT_GEOJSON_PRECISION` comment)*
- **`svg-static-allowlist`** (`configuration`): when used as XML or as an image, what the tracker icon sanitizer returns contains only listed drawing elements and attributes: no script, event handler, external reference, CSS or embedded raster image (`lib/redmine_gtt/svg_sanitizer.rb:49`, `lib/redmine_gtt/svg_sanitizer.rb:65`). *Violation symptom*: x-active-content. *Tier*: security-critical. *Voided by*: no setting changes this. *(documented, `lib/redmine_gtt/svg_sanitizer.rb` module comment)*
- **`popup-subject-escaped`** (`map-client`): the issue subject and link are HTML-escaped before they are placed in the map popup (`src/components/gtt-client/openlayers/popover.ts:61`). *Violation symptom*: x-script-injection. *Tier*: security-critical. *Voided by*: no setting changes this; page scripts that replace the popup are outside it. *(documented, `src/components/gtt-client/openlayers/popover.ts` escaping comment)*
- **`broken-layer-isolated`** (`map-client`): an unknown layer type or a layer that cannot be built is logged and skipped, and the rest of the map loads (`src/components/gtt-client/layers/registry.ts:106`). *Violation symptom*: wrong-output. *Tier*: correctness-only. *Voided by*: no setting changes this. *(documented, `src/components/gtt-client/layers/registry.ts` `createLayer` comment)*
- **`release-archive-contents`** (`release-archive`): the archive holds the tracked files of the release tag plus the assets built from them with the locked dependencies (workflow steps Build assets and Create plugin archive). *Violation symptom*: wrong-output. *Tier*: correctness-only. *Voided by*: replacing the attached file by hand after the workflow ran. *(documented, `.github/workflows/release.yml` header comment)*
- **`text-shown-as-text`** (`map-client`): text from records, files and external services is shown as text. Search results keep only simple formatting, and layer attributions keep only links, images and simple formatting (`src/components/gtt-client/openlayers/attribution.ts:10`). *Violation symptom*: x-script-injection. *Tier*: security-critical. *Voided by*: no setting changes this; page scripts of other plugins are outside it. *(maintainer, 2026-12)*
- **`settings-saved-as-whole`** (`configuration`): a settings form is saved as a whole or not at all. *Violation symptom*: wrong-output. *Tier*: correctness-only. *Voided by*: no setting changes this. *(maintainer, 2026-12)*
- **`issue-export-limited`** (`geo-output`): the GeoJSON issue export never holds more issues than Redmine's setting for the export limit allows. The threshold is that number of issues. *Violation symptom*: x-excess-work. *Tier*: correctness-only. *Voided by*: an administrator raises the limit. *(maintainer, 2026-12)*
- **`source-map-path-fixed`** (`geo-output`): the route for the source map reads one fixed file; no value from the request reaches the file system. *Violation symptom*: info-leak. *Tier*: security-critical. *Voided by*: no setting changes this. *(maintainer, 2026-12)*

### Worked routing examples

| Reported | Sink | Attacker needs | Symptom | Routes to | Licensed by |
| --- | --- | --- | --- | --- | --- |
| A crafted `distance` value changes the SQL query | project issue list | view issues in a project | x-sql-injection | `VALID` | `spatial-sql-values-quoted` |
| A user who did not opt in becomes a nearby watcher | issue create | create issues | info-leak | `VALID` | `nearby-watch-visible-only` |
| A scanner reports string interpolation in the `distance` filter, with no value that gets through | `issue_query_patch.rb` | nothing shown | x-sql-injection | `KNOWN-NON-FINDING` **(closed)** | `distance-sql-fragment` |
| A client-side API key can be read in the browser | page data | open a page with a map | info-leak | `BY-DESIGN: property-disclaimed` **(closed)** | `client-configuration-secrecy` |

## 1.12 Security properties the project does *not* provide

| ID | The project does not provide | Conditions / boundary | Tier | False friend? | Provenance |
| --- | --- | --- | --- | --- | --- |
| `precision-is-not-anonymity` | Hiding of exact locations through the precision setting. It keeps payloads small; stored geometry keeps full precision. | covers the `geojson_precision` setting only | security-critical | **yes**: rounding looks like blurring | *(maintainer, 2026-12)* |
| `client-configuration-secrecy` | Secrecy of map layer options and geocoder options, API keys included. The browser needs them to draw maps and search. | covers values an administrator enters for use in the browser; not Redmine's own secrets | security-critical | no | *(maintainer, 2026-12)* |
| `third-party-request-privacy` | Privacy towards configured services. A browser that shows a map sends tile requests; a search sends the typed text or the clicked position. | covers only services that are configured, and the Iconify search in the settings page | security-critical | no | *(maintainer, 2026-12)* |
| `location-truth` | Proof that a location is correct or that the user was there. | any location a user or client enters | correctness-only | no | *(maintainer, 2026-12)* |
| `boundary-is-not-access-control` | Access control by area. A project boundary is drawn on the map; it does not limit who sees an issue or where an issue may be placed. | the boundary and the spatial filters | correctness-only | **yes**: a boundary looks like a fence | *(maintainer, 2026-12)* |
| `service-quality` | Correctness or availability of tiles, styles, geocoder results and icons. | content quality and uptime only | correctness-only | no | *(maintainer, 2026-12)* |
| `archive-signature` | A project signature on release archives. | absence-based: no document promises one | security-critical | no | *(maintainer, 2026-12)* |
| `plugin-request-limits` | Limits of its own for the size and nesting of geometry and for the amount of work. Redmine, the parsers, the web server and the browser set them. | every input except the number of issues in the GeoJSON export, see `issue-export-limited` | security-critical | no | *(maintainer, 2026-12)* |
| `nearby-watch-location-hint` | Secrecy of the rough location of a user who turns on nearby watching. The user becomes a normal watcher, so people who can see watchers may work out roughly where the location is, especially if they can also create or move issues. | covers only users who turned it on; the text next to the setting says so. The stored location itself stays under `user-location-restricted` | security-critical | **yes**: the location is hidden, its effect is not | *(maintainer, 2026-12)* |

Well-known attack classes that stay with someone else:

- Password guessing, session theft and cross-site request forgery: Redmine
  handles them *(maintainer, 2026-12)*.
- Flooding with many valid requests: the operator sets limits
  *(maintainer, 2026-12)*.

## 1.13 Downstream responsibilities

- **Grant permissions deliberately.** `manage_gtt_settings`, `view_gtt_settings` and Redmine's own issue and user visibility settings decide who sees and edits locations (`grant-permissions-deliberately`) *(maintainer, 2026-12)*.
- **Set limits in front of Redmine**: request size, time and rate (`apply-request-limits`) *(maintainer, 2026-12)*.
- **Restrict every API key at the provider** (allowed sites, allowed API, quota) and use a key made only for the browser (`restrict-client-keys`) *(maintainer, 2026-12)*.
- **Choose services you trust**, or run your own, and tell users which services their browser contacts (`review-configuration`) *(maintainer, 2026-12)*.
- **Update the plugin, Redmine and PostGIS.** The JavaScript libraries are inside the plugin bundle, so they are updated with the plugin (`keep-versions-current`) *(maintainer, 2026-12)*.
- **Download archives only from the project's GitHub release page** (`download-from-the-release-page`) *(maintainer, 2026-12)*.
- **API clients: escape text and check geometry** before use; treat a location as a claim (`treat-output-as-untrusted`) *(maintainer, 2026-12)*.
- **Maintainers: limit who can publish releases** (`protect-release-rights`) *(maintainer, 2026-12)*.

## 1.14 Known misuse patterns

- **`server-key-in-the-browser`** (`configuration`, `map-client`): Entering a server-side API key in geocoder or layer options. *Why it is unsafe*: The option is sent to browsers, so the key can be copied. *Instead*: use a browser key restricted at the provider *(maintainer, 2026-12)*.
- **`precision-as-privacy`** (`geo-output`): Lowering `geojson_precision` to protect a sensitive place. *Why it is unsafe*: Stored geometry keeps full precision. *Instead*: do not store the exact place, or limit who sees the record *(maintainer, 2026-12)*.
- **`boundary-as-permission`** (`geo-input`): Using a project boundary to separate teams. *Why it is unsafe*: A boundary is a drawing, not a permission. *Instead*: use separate projects and roles *(maintainer, 2026-12)*.
- **`nearby-watch-at-a-private-place`** (`geo-input`): Turning on nearby watching with the exact position of a home. *Why it is unsafe*: Other people can see who watches an issue and may work out roughly where the location is. *Instead*: set a location near the place instead, or leave nearby watching off *(maintainer, 2026-12)*.

## 1.15 Known non-findings (recurring false positives)

| ID | Components | Symptom / attack class | What gets reported | Conditions for an exact match | Discharged by | Provenance |
| --- | --- | --- | --- | --- | --- | --- |
| `distance-sql-fragment` | `geo-input` | x-sql-injection | "string interpolation in SQL" in the `distance` filter code | the interpolated parts are the table name, an operator from the fixed list or a fragment whose values were already quoted | `spatial-sql-values-quoted` | *(documented, `lib/redmine_gtt/patches/issue_query_patch.rb` `DISTANCE_OPERATORS` and `distance_query` comments)* |
| `precision-sql-fragment` | `geo-output` | x-sql-injection | "string interpolation in SQL" in `geojson_attribute_select` | the interpolated parts are the table name and the clamped whole number | `precision-clamped` | *(documented, `lib/redmine_gtt/patches/geojson_attribute.rb` `geojson_attribute_select` comment)* |

A report that shows a request value reaching SQL unquoted does not match these
entries.

## 1.16 Conditions that would change this model

Revise this model when any of these happens:

- a new endpoint, output format, filter or write path;
- a new kind of personal data, such as a location history;
- a new geocoder provider or layer type that contacts another service;
- a new Redmine major version;
- an open question in §1.18;
- a report that does not fit exactly one disposition in §1.17.

The model is bound again at each release *(maintainer, 2026-12)*.

## 1.17 Triage dispositions

| Disposition | Meaning | Licensed by |
| --- | --- | --- |
| `VALID` | An in-scope adversary breaks a §1.11 property through an in-scope input. | §1.11, §1.7, §1.10 |
| `VALID-HARDENING` | No §1.11 property is broken, but a §1.14 misuse is easy enough to prevent. Private; the maintainers decide. | §1.14 |
| `OUT-OF-MODEL: trusted-input` | Needs control of an operand that §1.7 marks as trusted. | §1.7 |
| `OUT-OF-MODEL: adversary-not-in-scope` | Needs a capability that §1.10 excludes. | §1.10 |
| `OUT-OF-MODEL: unsupported-component` | Lands in code that §1.3 puts out of scope. | §1.3 |
| `OUT-OF-MODEL: non-default-build` | Needs a §1.6 configuration marked unsupported. Non-default alone is not enough. | §1.6 |
| `OUT-OF-MODEL: dependency-contract` | A dependency breaks its own promise while the plugin uses it correctly. Forward upstream. | §1.9 |
| `BY-DESIGN: property-disclaimed` | Concerns a property that §1.12 does not provide. | §1.12 |
| `KNOWN-NON-FINDING` | Matches a §1.15 entry exactly. | §1.15 |
| `MODEL-GAP` | Fits none of the above; triggers §1.16. | §1.16 |

**Precedence, first matching rule wins.** Several failed preconditions do not
make a `MODEL-GAP`.

1. Exact §1.15 match: `KNOWN-NON-FINDING`.
2. Out-of-scope §1.3 component: `OUT-OF-MODEL: unsupported-component`.
3. Unsupported §1.6 configuration: `OUT-OF-MODEL: non-default-build`.
4. A correctly used dependency broke its §1.9 contract:
   `OUT-OF-MODEL: dependency-contract`.
5. Needs control of a §1.7 trusted operand: `OUT-OF-MODEL: trusted-input`.
6. Needs an excluded §1.10 capability: `OUT-OF-MODEL: adversary-not-in-scope`.
7. Concerns a §1.12 property: `BY-DESIGN: property-disclaimed`.
8. Breaks a §1.11 property: `VALID`; otherwise an easy §1.14 misuse may be
   `VALID-HARDENING`.
9. No unique supported result: `MODEL-GAP`, which triggers §1.16.

**Closure constraint, all statuses.** A disposition that closes a report
against the reporter (`OUT-OF-MODEL: *`, `BY-DESIGN: *`, `KNOWN-NON-FINDING`)
must be licensed by a **documented** or **maintainer** claim.

- An **inferred** claim only escalates. Under the `strict` policy an
  **assumption** also only escalates.
- **Security-critical floor.** Under any policy, an **assumption** never
  licenses `KNOWN-NON-FINDING`, a security-critical `property-disclaimed` or
  `dependency-contract`.
- **Silence floor.** A §1.12 row whose conditions say "absence-based" never
  closes a security-critical report.
- `VALID` and `MODEL-GAP` are not closes.

Record each result as `closed`, `provisional` or `escalated`. An escalated
report keeps its disposition and goes to the maintainers.

## 1.18 Open questions for the maintainers

None. The 22 questions of the draft and their answers are in
[`doc/threat-model-questions.md`](doc/threat-model-questions.md). New questions
are added here when the model changes.

## 1.19 Machine-readable companions

`threat-model.yaml` is an index of this document, bound to its SHA-256.
`threat-model.json` is a flat export of the same model. If they disagree, this
document wins, then the YAML. Both are generated again after every change.

The JSON format has no value for `OUT-OF-MODEL: dependency-contract` and does
not carry the triage policy, so triage reads this document and the YAML. The
JSON description and trust boundaries were completed after the export.

## Glossary

- **Threat model**: the written security contract between the plugin and the
  people who run it. It is not a list of bugs.
- **Integrator**: the operator of the Redmine server, or the author of an API
  client.
- **Operand**: one piece of input, such as a parameter or a field.
- **Contract dimension**: one aspect that the model checks for each
  component, such as numbers, errors or limits (§1.7).
- **Tier**: how serious a broken promise is, either security-critical or
  correctness-only.
- **Triager**: the person who decides what a report is.
- **Disposition**: the one result a report gets (§1.17).
- **Provenance tag**: the note that says where a claim comes from.
- **Disclaimed property**: something the plugin openly does not promise.
- **False friend**: a feature that looks like protection but is not.
- **Taint**: whether output data is still as untrusted as the input.
