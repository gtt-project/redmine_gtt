# Threat model: redmine_gtt

## 1.1 Header

- **Project**: redmine_gtt, version 7.1.0 (`init.rb` `version`), repository
  <https://github.com/gtt-project/redmine_gtt>. A Redmine plugin.
- **Version binding**: commit `903cd3b017174447bd89a5590fbbb005bd2e9bf0` on `next`.
  A report against version *N* is triaged against the model as it stood at
  *N*. The first model also covers older versions, taking into account how
  the code differs.
- **Date**: 2026-12-24.
- **Authors**: drafted with AI assistance for the maintainers, in draft-first
  mode. No maintainer has confirmed it yet.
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
- **Status**: unratified draft. Any disposition that closes a report against
  the reporter must be licensed by a **documented** or **maintainer** claim.
  An **inferred** claim may escalate a report but never close it, and an
  **assumption** closes only what the triage policy below permits.
- **Triage policy**: `strict`. An **assumption** behaves like an **inferred**
  claim: it escalates and never closes.
- **Provenance legend**: *(documented, source)* = stated in the named source
  written by the maintainers; *(maintainer, YYYY-MM)* = confirmed by a
  maintainer in answer to a question from this process, not used yet;
  *(assumption, QN)* = a careful default that waits for question `QN`;
  *(inferred, QN)* = the contract we believe is intended, open as `QN`.
- **Glossary**: at the end of this document.
- **Confidence**: 30 documented / 0 maintainer / 27 inferred / 109 assumption. One tag
  is counted per provenance marker from §1.2 onward.
- **Backtest note**: the git history holds no vulnerability report with a
  recorded outcome, so a 10-item set of ten made-up (synthesized) cases was
  used. Results: 4 `VALID`, 2 `KNOWN-NON-FINDING`, 2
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

The people who call it are Redmine administrators, Redmine users in their browser, and API clients *(assumption, Q1)*.

| Component family | What it is | Touches outside the process | In scope? | Provenance |
| --- | --- | --- | --- | --- |
| `geo-output` | the `geojson`, `rotation`, `distance` and `layers` fields in Redmine's REST API, the GeoJSON formats, and the data that views put into pages (`lib/redmine_gtt/patches/`, `app/helpers/`, `app/views/`) | database reads | yes | *(assumption, Q18)* |
| `geo-input` | GeoJSON written to issues, projects and users, the `bbox`, `distance` and `contains` filters, and the nearby watchers (`conversions.rb`, `issue_query_patch.rb`, `spatial_projects_query.rb`, `nearby_watchers.rb` in `lib/redmine_gtt/`) | database reads and writes | yes | *(assumption, Q18)* |
| `configuration` | map layer administration, plugin settings, project settings, `GET /gtt/settings.json` and the tracker icon sanitizer (`app/controllers/`, `lib/redmine_gtt/svg_sanitizer.rb`) | database reads and writes | yes | *(assumption, Q18)* |
| `map-client` | the TypeScript bundle `main.js`: map, editing, geocoder search, popups and icon picker (`src/`) | browser: network requests, cookies, local storage, clipboard, device position | yes | *(assumption, Q18)* |
| `release-archive` | the archive `redmine_gtt-vX.Y.Z.tar.gz` and the workflow that builds it (`.github/workflows/release.yml`) | network and file system of the build runner | yes | *(assumption, Q18)* |
| `redmine-core` | sign-in, permissions, visibility rules, REST API and page rendering, as implemented by Redmine itself | network, database | no | *(assumption, Q18)* |
| `consumer-plugins` | other plugins that call this plugin's helpers or JavaScript extension points | varies | no | *(assumption, Q16)* |
| `external-services` | tile and style servers, geocoders and the Iconify API | network | no | *(assumption, Q18)* |
| `tests-and-ci` | `test/`, the `*.test.ts` files and `.github/workflows/test-postgis.yml` | n/a | no | *(assumption, Q18)* |

## 1.3 Out of scope (explicit non-goals)

- `redmine-core`: sign-in, permissions, visibility rules, REST API and page rendering, as implemented by Redmine itself. Reason: a separate project that this plugin extends *(assumption, Q18)*.
- `consumer-plugins`: other plugins that call this plugin's helpers or JavaScript extension points. Reason: separate projects with their own contracts *(assumption, Q16)*.
- `external-services`: tile and style servers, geocoders and the Iconify API. Reason: run by third parties *(assumption, Q18)*.
- `tests-and-ci`: `test/`, the `*.test.ts` files and `.github/workflows/test-postgis.yml`. Reason: development tooling that no production request reaches *(assumption, Q18)*.
- Actors who already hold administrator, host or release rights (§1.10) *(assumption, Q1)*.

The `redmine-core` entry covers only Redmine's own code. How this plugin uses Redmine's permission and visibility checks **is in scope** *(assumption, Q18)*.

## 1.4 Trust boundaries and data flow

Requests enter through Redmine, which signs the user in and knows the user's
roles. The plugin then reads or writes geometry in the database. In the
browser, the map client combines data from the page with answers from
external services *(assumption, Q1)*.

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
  client treats both as input *(assumption, Q1)*.
- Plugin code becomes trusted when the operator installs it
  *(assumption, Q15)*.

Reachability precondition per component. A finding in code that does not meet
it is out of the model:

- `geo-output`: reachable from any request for a Redmine page or API answer that the plugin extends *(assumption, Q1)*.
- `geo-input`: reachable from request parameters and bodies, and from geometry that a Redmine user saved earlier *(assumption, Q1)*.
- `configuration`: reachable from accounts that hold the matching administrator right or project permission *(assumption, Q1)*.
- `map-client`: reachable from data in the page, from files and text the user enters, and from answers of the configured services *(assumption, Q1)*.
- `release-archive`: reachable only when a maintainer publishes a release *(assumption, Q1)*.

## 1.5 Assumptions about the environment

- **Host**: the versions of Redmine, Ruby, PostgreSQL and PostGIS that the README lists *(documented, README.md, Requirements)*.
- **Transport**: Redmine is served over https, which the operator sets up *(assumption, Q2)*.
- **Concurrency**: requests may run in parallel in several threads or processes, as in any Redmine *(assumption, Q3)*.

What the plugin does to its host:

- **No child processes** (absent): no process is started by the Ruby code in `app/`, `lib/`, `config/`, `db/` or `init.rb` *(assumption, Q3)*.
- **No server connections** (absent): the Ruby code opens no outbound connection *(assumption, Q3)*.
- **Browser requests** (present): the browser contacts the configured map and geocoder services; the icon search in the plugin settings contacts the Iconify API, whose address is fixed in the code *(assumption, Q3)*.
- **Environment** (conditional): only the `Gemfile` reads `GEM_*` variables, at `bundle install`, to pin geometry gems *(documented, `Gemfile` opening comment)*.
- **Database writes** (present): geometry columns on issues, projects and users, map layers and their project links, project map rotation, plugin settings, a user preference and issue watchers *(assumption, Q3)*.
- **Files** (absent): no file is written at run time; one route reads a fixed source map path *(assumption, Q3)*.
- **Browser storage** (present): cookies remember the last map view and base map; the search control may keep recent searches in local storage *(assumption, Q3)*.
- **Process-wide state** (present): the plugin patches Redmine classes, registers the `geojson` MIME alias and sets the RGeo factory for geometry columns *(assumption, Q3)*.

## 1.6 Build-time and configuration variants

| Knob | Default | Effect | Stance | Provenance |
| --- | --- | --- | --- | --- |
| GTT project module | off per project | shows maps and spatial filters in the project | supported | *(assumption, Q2)* |
| Redmine REST web service | off in Redmine | needed for API clients; browser use works without it | supported | *(assumption, Q2)* |
| `enable_geocoding_on_map` | off | adds search; sends geocoder options to the browser and search text to the provider | supported | *(assumption, Q2)* |
| `enable_geojson_upload_on_issue_map` | off | controls the upload button on the issue map only; it is not a server-side permission | supported | *(assumption, Q2)* |
| `geojson_precision` | 6 | decimal places in output; clamped | supported | *(documented, `lib/redmine_gtt.rb` `DEFAULT_GEOJSON_PRECISION` comment)* |

This table is a selection. It lists the settings that matter most for this model; the other plugin settings change how the map looks and behaves *(assumption, Q2)*.

No setting turns off a §1.11 property *(assumption, Q2)*.

## 1.7 Assumptions about inputs

The table has 18 rows. They cover the plugin's own routes and the parameters it adds to Redmine's routes. Input that only Redmine handles is not listed.

| Entry point | Input operand | Attacker-controllable? | Control kind | Caller must enforce | Provenance |
| --- | --- | --- | --- | --- | --- |
| REST and page reads | record, format and `include` list | yes | data, resource-name | grant permissions only to roles that need them (`grant-permissions-deliberately`) | *(inferred, Q5)* |
| issue create and update | `geojson` attribute, as text or object | yes | data, size, object-topology | set request limits in front of Redmine (`apply-request-limits`) | *(inferred, Q6)* |
| project create, update and `PUT /projects/:id/settings/gtt` | `geojson` boundary | yes | data, size, object-topology | set request limits in front of Redmine (`apply-request-limits`) | *(inferred, Q6)* |
| user account forms | `geojson` location, nearby opt-in and radius | yes | data, size | none: `nearby-watch-bounded` | *(documented, `lib/redmine_gtt/patches/user_preference_patch.rb` `NEARBY_WATCH_MAX_RADIUS_M` comment)* |
| project issue list | `distance` filter: operator, meters, longitude, latitude | yes | data | none: `spatial-sql-values-quoted` | *(documented, `lib/redmine_gtt/patches/issue_query_patch.rb` `DISTANCE_OPERATORS` and `distance_query` comments)* |
| project issue list | `bbox` filter: four coordinates | yes | data | set request limits in front of Redmine (`apply-request-limits`) | *(inferred, Q9)* |
| project list REST | `contains` geometry in WKT | yes | data, size | set request limits in front of Redmine (`apply-request-limits`) | *(inferred, Q9)* |
| project GTT settings | map layer ids and map rotation | yes | data | grant permissions only to roles that need them (`grant-permissions-deliberately`) | *(inferred, Q7)* |
| `GET /gtt/settings.json` | optional `project_id` | yes | data, resource-name | grant permissions only to roles that need them (`grant-permissions-deliberately`) | *(inferred, Q7)* |
| `/gtt_map_layers` routes | layer name, type, classes and option JSON | no | data, resource-name | enter only what the administrator trusts (`review-configuration`) | *(assumption, Q1)* |
| plugin settings page | SVG given to the tracker icon sanitizer | yes | data | none: `svg-static-allowlist` | *(documented, `lib/redmine_gtt/svg_sanitizer.rb` module comment)* |
| plugin settings page | geocoder provider and options, status colors, map defaults | no | data, resource-name | enter only what the administrator trusts (`review-configuration`) | *(assumption, Q1)* |
| map in a page | issue subject and id shown in a popup | yes | data | none: `popup-subject-escaped` | *(documented, `src/components/gtt-client/openlayers/popover.ts` escaping comment)* |
| map in a page | layer options in the page | no | data, resource-name | enter only what the administrator trusts (`review-configuration`) | *(assumption, Q1)* |
| GeoJSON upload dialog | file or text chosen by the signed-in user | yes | data, size | set request limits in front of Redmine (`apply-request-limits`) | *(inferred, Q8)* |
| answers of configured services | tiles, styles, capabilities, search and icon results | yes | data, size | enter only what the administrator trusts (`review-configuration`) | *(assumption, Q1)* |
| release event | tag and tracked files | no | data, resource-name | limit who can publish releases (`protect-release-rights`) | *(assumption, Q1)* |
| `GET /plugin_assets/redmine_gtt/javascripts/index.js.map` | none: the path is fixed | no | resource-name | none: `fixed-path` | *(assumption, Q3)* |

- **Size and rate**: the plugin documents no limit of its own *(inferred, Q8)*.
- **After an error**: Redmine's validation decides whether a record is saved
  *(assumption, Q14)*.

### Contract dimensions

"Unresolved" means that nobody has decided the promise yet. It says nothing
about how the code behaves. Such a row never closes a report.

| Component | Dimension | Status | Conditions / boundary | Routes to | Provenance |
| --- | --- | --- | --- | --- | --- |
| `geo-output` | numeric domain | claimed | precision setting clamped to 0 to 15 | `precision-clamped` | *(documented, `lib/redmine_gtt.rb` `DEFAULT_GEOJSON_PRECISION` comment)* |
| `geo-output` | failure atomicity | claimed | inserting the prepared fields into Redmine's answer | `core-response-preserved` | *(documented, `lib/redmine_gtt/patches/api_geometry_injection.rb` module comment)* |
| `geo-output` | recursive/cyclic topology | not-applicable | output is a tree built from one record or list | none | *(assumption, Q19)* |
| `geo-output` | callback execution | not-applicable | takes no code | none | *(assumption, Q19)* |
| `geo-output` | serialization/reconstruction | not-applicable | writes GeoJSON, rebuilds no objects | none | *(assumption, Q19)* |
| `geo-output` | reference lifecycle | not-applicable | managed runtime, no handles | none | *(assumption, Q19)* |
| `geo-output` | concurrency/reentrancy | not-applicable | no state shared between requests | none | *(assumption, Q19)* |
| `geo-output` | resource complexity | unresolved | proposed: limits are left to Redmine and the web server | Q8 | *(inferred, Q8)* |
| `geo-output` | `x-record-visibility` | unresolved | proposed: output follows Redmine's visibility rules | Q5 | *(inferred, Q5)* |
| `geo-input` | numeric domain | claimed | watch radius at most 1,000 km | `nearby-watch-bounded` | *(documented, `lib/redmine_gtt/patches/user_preference_patch.rb` `NEARBY_WATCH_MAX_RADIUS_M` comment)* |
| `geo-input` | failure atomicity | claimed | adding nearby watchers is a side step of saving an issue | `nearby-watch-nonfatal` | *(inferred, Q20)* |
| `geo-input` | recursive/cyclic topology | unresolved | proposed: limits are left to Redmine and the parsers | Q8 | *(inferred, Q8)* |
| `geo-input` | callback execution | not-applicable | takes no code | none | *(assumption, Q19)* |
| `geo-input` | serialization/reconstruction | not-applicable | GeoJSON is read as data; no Ruby object format is accepted | none | *(assumption, Q19)* |
| `geo-input` | reference lifecycle | not-applicable | managed runtime, no handles | none | *(assumption, Q19)* |
| `geo-input` | concurrency/reentrancy | not-applicable | geometry is saved with the record, under Redmine's own locking | none | *(assumption, Q19)* |
| `geo-input` | resource complexity | unresolved | proposed: limits are left to Redmine and the web server | Q8 | *(inferred, Q8)* |
| `geo-input` | `x-sql-construction` | claimed | `distance` values | `spatial-sql-values-quoted` | *(documented, `lib/redmine_gtt/patches/issue_query_patch.rb` `DISTANCE_OPERATORS` and `distance_query` comments)* |
| `geo-input` | `x-write-authorization` | unresolved | proposed: writing geometry needs the right to edit the record | Q6 | *(inferred, Q6)* |
| `configuration` | numeric domain | not-applicable | numbers here are map defaults | none | *(assumption, Q19)* |
| `configuration` | failure atomicity | unresolved | proposed: a settings form is saved as a whole | Q22 | *(inferred, Q22)* |
| `configuration` | recursive/cyclic topology | not-applicable | option JSON is stored as data | none | *(assumption, Q19)* |
| `configuration` | callback execution | not-applicable | takes no code | none | *(assumption, Q19)* |
| `configuration` | serialization/reconstruction | not-applicable | options are JSON; no Ruby object format is accepted | none | *(assumption, Q19)* |
| `configuration` | reference lifecycle | not-applicable | managed runtime, no handles | none | *(assumption, Q19)* |
| `configuration` | concurrency/reentrancy | not-applicable | no state shared between requests | none | *(assumption, Q19)* |
| `configuration` | resource complexity | not-applicable | written by trusted roles, small in size | none | *(assumption, Q19)* |
| `configuration` | `x-authorization` | unresolved | proposed: administrator for layers and settings, project permission for project settings and the settings endpoint | Q7 | *(inferred, Q7)* |
| `configuration` | `x-markup-sanitization` | claimed | the SVG sanitizer keeps static vector content only | `svg-static-allowlist` | *(documented, `lib/redmine_gtt/svg_sanitizer.rb` module comment)* |
| `map-client` | numeric domain | not-applicable | coordinates are display and form values | none | *(assumption, Q19)* |
| `map-client` | failure atomicity | claimed | one broken layer does not stop the map | `broken-layer-isolated` | *(documented, `src/components/gtt-client/layers/registry.ts` `createLayer` comment)* |
| `map-client` | recursive/cyclic topology | not-applicable | GeoJSON is a tree | none | *(assumption, Q19)* |
| `map-client` | callback execution | not-applicable | registries take code only from scripts already in the page | none | *(assumption, Q16)* |
| `map-client` | serialization/reconstruction | not-applicable | reads GeoJSON, WMTS capabilities in XML, vector tiles and, when a layer is set up for them, other OpenLayers formats such as KML and GPX; all of them are data formats | none | *(assumption, Q19)* |
| `map-client` | reference lifecycle | not-applicable | managed runtime, no handles | none | *(assumption, Q19)* |
| `map-client` | concurrency/reentrancy | not-applicable | single browser thread | none | *(assumption, Q19)* |
| `map-client` | resource complexity | unresolved | proposed: limits are left to the browser | Q8 | *(inferred, Q8)* |
| `map-client` | `x-popup-text` | claimed | issue subject in the popup | `popup-subject-escaped` | *(documented, `src/components/gtt-client/openlayers/popover.ts` escaping comment)* |
| `map-client` | `x-content-as-data` | unresolved | proposed: text is shown as text | Q10 | *(inferred, Q10)* |
| `map-client` | `x-outbound-requests` | disclaimed | requests to configured services | `third-party-request-privacy` | *(inferred, Q12)* |
| `release-archive` | numeric domain | not-applicable | files only | none | *(assumption, Q19)* |
| `release-archive` | failure atomicity | not-applicable | a failed job attaches nothing or can be run again | none | *(assumption, Q19)* |
| `release-archive` | recursive/cyclic topology | not-applicable | files only | none | *(assumption, Q19)* |
| `release-archive` | callback execution | not-applicable | runs only the repository's own build | none | *(assumption, Q19)* |
| `release-archive` | serialization/reconstruction | not-applicable | files only | none | *(assumption, Q19)* |
| `release-archive` | reference lifecycle | not-applicable | files only | none | *(assumption, Q19)* |
| `release-archive` | concurrency/reentrancy | not-applicable | one job per release | none | *(assumption, Q19)* |
| `release-archive` | resource complexity | not-applicable | runs once per release | none | *(assumption, Q19)* |
| `release-archive` | `x-archive-contents` | claimed | tracked files plus built assets | `release-archive-contents` | *(documented, `.github/workflows/release.yml` header comment)* |

## 1.8 Assumptions and guarantees about outputs

| Output channel | Component | Taint | Downstream must not assume | Provenance |
| --- | --- | --- | --- | --- |
| REST answers and GeoJSON exports | `geo-output` | same as the stored record | that a location is correct, or that text is ready for use in HTML | *(inferred, Q5)* |
| `GET /gtt/settings.json` | `configuration` | settings and global layers as entered | that option values are secrets | *(assumption, Q11)* |
| map data in page attributes | `geo-output` | record data, layers, map and geocoder settings | that values in the page are hidden from the reader | *(inferred, Q11)* |
| result of the tracker icon sanitizer | `configuration` | static SVG | more than `svg-static-allowlist` says | *(documented, `lib/redmine_gtt/svg_sanitizer.rb` module comment)* |
| popup in the map | `map-client` | issue subject, escaped | more than `popup-subject-escaped` says | *(documented, `src/components/gtt-client/openlayers/popover.ts` escaping comment)* |
| browser requests to services | `map-client` | map view, search text, key and usual request data | that the service learns nothing about the user | *(inferred, Q12)* |
| release archive | `release-archive` | tracked files and built bundle | that the archive carries a project signature | *(assumption, Q15)* |

## 1.9 Assumptions about dependencies

| Dependency | Relied on for | Where a defect goes | Provenance |
| --- | --- | --- | --- |
| `redmine-core` | sign-in, permissions, visibility scopes, safe attributes, CSRF protection, HTML escaping in views | upstream | *(assumption, Q14)* |
| `postgresql-postgis` | geometry storage and correct, memory-safe spatial functions | upstream | *(assumption, Q14)* |
| `rgeo-gems` | `rgeo`, `rgeo-geojson`, `rgeo-activerecord` and the PostGIS adapter parse and store geometry | upstream | *(assumption, Q14)* |
| `nokogiri-deface` | XML parsing for icons and answers; view changes | upstream | *(assumption, Q14)* |
| `openlayers-libraries` | `ol`, `ol-ext` and `ol-mapbox-style` draw maps and controls | upstream for the library, here for how it is used and for shipping an update | *(assumption, Q14)* |
| `dompurify` | sanitizing SVG before the icon picker shows it | upstream for the library, here for shipping an update | *(assumption, Q14)* |

If the plugin uses a dependency as documented and the dependency breaks its own promise, the report goes upstream. If the plugin uses it wrongly, the report is judged here *(assumption, Q14)*.

## 1.10 Adversary model

| Actor | In scope? | Capabilities held | Capabilities excluded | Goals | Provenance |
| --- | --- | --- | --- | --- | --- |
| Anonymous visitor | yes | send any request the instance accepts without sign-in | no account; sees only what Redmine shows to anonymous users | read data that Redmine hides from anonymous users | *(assumption, Q1)* |
| Signed-in Redmine user | yes | write issues, geometry, their own location and preferences, as roles allow | no administrator right; sees only the projects that Redmine shows to them | read or change more than the role allows; slow the server | *(assumption, Q1)* |
| Project manager with `manage_gtt_settings` | yes | set the boundary, rotation and layers of every project where they hold the permission | cannot create or edit map layers or plugin settings | affect projects where they do not hold the permission | *(assumption, Q1)* |
| Operator of a configured service | yes | choose the content of its answers; see the requests it gets | no Redmine account by this role; no control over which service is configured | learn about users | *(assumption, Q1)* |
| Redmine administrator, operator and host | no | everything in the instance | not applicable: trusted | none | *(assumption, Q1)* |
| Maintainer who can publish releases | no | tags, releases, workflow | not applicable: trusted | none | *(assumption, Q1)* |

## 1.11 Security properties the project provides

This list holds the promises that are already written down, and one proposal. Other promises are still to be decided (§1.18). An open question means that nobody has decided the promise yet; it says nothing about how the code behaves.

- **`spatial-sql-values-quoted`** (`geo-input`): request values in the `distance` filter reach SQL only as numbers that Rails has quoted, and only the operators `=`, `>=`, `<=`, between, any and none are accepted (`lib/redmine_gtt/patches/issue_query_patch.rb:80`, `lib/redmine_gtt/patches/issue_query_patch.rb:143`). *Violation symptom*: x-sql-injection. *Tier*: security-critical. *Voided by*: no setting changes this. *(documented, `lib/redmine_gtt/patches/issue_query_patch.rb` `DISTANCE_OPERATORS` and `distance_query` comments)*
- **`nearby-watch-visible-only`** (`geo-input`): a user becomes a nearby watcher only when the user opted in, is active, and may see the issue at that moment (`lib/redmine_gtt/nearby_watchers.rb:25`). *Violation symptom*: info-leak. *Tier*: security-critical. *Voided by*: no setting changes this; later changes of visibility are handled by Redmine. *(documented, `lib/redmine_gtt/nearby_watchers.rb` module comment)*
- **`nearby-watch-bounded`** (`geo-input`): the watch radius never exceeds 1,000 km, whatever the form sends (`lib/redmine_gtt/patches/user_preference_patch.rb:48`). The threshold is that distance, not a number of users. *Violation symptom*: x-excess-work. *Tier*: correctness-only. *Voided by*: no setting changes this. *(documented, `lib/redmine_gtt/patches/user_preference_patch.rb` `NEARBY_WATCH_MAX_RADIUS_M` comment)*
- **`nearby-watch-nonfatal`** (`geo-input`): adding nearby watchers is a side step: a problem in it is logged and does not decide whether the issue is saved. *Violation symptom*: wrong-output. *Tier*: correctness-only. *Voided by*: no setting changes this. *(inferred, Q20)*
- **`core-response-preserved`** (`geo-output`): REST fields are added to the answer that Redmine rendered; Redmine's templates are not replaced, and an error while the prepared fields are inserted leaves the original answer (`lib/redmine_gtt/patches/api_geometry_injection.rb:59`). *Violation symptom*: wrong-output. *Tier*: correctness-only. *Voided by*: another plugin that replaces the same templates. *(documented, `lib/redmine_gtt/patches/api_geometry_injection.rb` module comment)*
- **`precision-clamped`** (`geo-output`): the coordinate precision used in SQL and output is always a whole number from 0 to 15 (`lib/redmine_gtt.rb:19`). *Violation symptom*: wrong-output. *Tier*: correctness-only. *Voided by*: no setting changes this. *(documented, `lib/redmine_gtt.rb` `DEFAULT_GEOJSON_PRECISION` comment)*
- **`svg-static-allowlist`** (`configuration`): when used as XML or as an image, what the tracker icon sanitizer returns contains only listed drawing elements and attributes: no script, event handler, external reference, CSS or embedded raster image (`lib/redmine_gtt/svg_sanitizer.rb:49`, `lib/redmine_gtt/svg_sanitizer.rb:64`). *Violation symptom*: x-active-content. *Tier*: security-critical. *Voided by*: no setting changes this. *(documented, `lib/redmine_gtt/svg_sanitizer.rb` module comment)*
- **`popup-subject-escaped`** (`map-client`): the issue subject and link are HTML-escaped before they are placed in the map popup (`src/components/gtt-client/openlayers/popover.ts:66`). *Violation symptom*: x-script-injection. *Tier*: security-critical. *Voided by*: no setting changes this; page scripts that replace the popup are outside it. *(documented, `src/components/gtt-client/openlayers/popover.ts` escaping comment)*
- **`broken-layer-isolated`** (`map-client`): an unknown layer type or a layer that cannot be built is logged and skipped, and the rest of the map loads (`src/components/gtt-client/layers/registry.ts:106`). *Violation symptom*: wrong-output. *Tier*: correctness-only. *Voided by*: no setting changes this. *(documented, `src/components/gtt-client/layers/registry.ts` `createLayer` comment)*
- **`release-archive-contents`** (`release-archive`): the archive holds the tracked files of the release tag plus the assets built from them with the locked dependencies (workflow steps Build assets and Create plugin archive). *Violation symptom*: wrong-output. *Tier*: correctness-only. *Voided by*: replacing the attached file by hand after the workflow ran. *(documented, `.github/workflows/release.yml` header comment)*

### Worked routing examples

| Reported | Sink | Attacker needs | Symptom | Routes to | Licensed by |
| --- | --- | --- | --- | --- | --- |
| A crafted `distance` value changes the SQL query | project issue list | view issues in a project | x-sql-injection | `VALID` | `spatial-sql-values-quoted` |
| A user who did not opt in becomes a nearby watcher | issue create | create issues | info-leak | `VALID` | `nearby-watch-visible-only` |
| A scanner reports string interpolation in the `distance` filter, with no value that gets through | `issue_query_patch.rb` | nothing shown | x-sql-injection | `KNOWN-NON-FINDING` **(closed)** | `distance-sql-fragment` |
| A client-side API key can be read in the browser | page data | open a page with a map | info-leak | `BY-DESIGN: property-disclaimed` **(escalated)** | `client-configuration-secrecy`, waits for Q11 |

## 1.12 Security properties the project does *not* provide

| ID | The project does not provide | Conditions / boundary | Tier | False friend? | Provenance |
| --- | --- | --- | --- | --- | --- |
| `precision-is-not-anonymity` | Hiding of exact locations through the precision setting. It keeps payloads small; stored geometry keeps full precision. | covers the `geojson_precision` setting only | security-critical | **yes**: rounding looks like blurring | *(assumption, Q13)* |
| `client-configuration-secrecy` | Secrecy of map layer options and geocoder options, API keys included. The browser needs them to draw maps and search. | covers values an administrator enters for use in the browser; not Redmine's own secrets | security-critical | no | *(inferred, Q11)* |
| `third-party-request-privacy` | Privacy towards configured services. A browser that shows a map sends tile requests; a search sends the typed text or the clicked position. | covers only services that are configured, and the Iconify search in the settings page | security-critical | no | *(inferred, Q12)* |
| `location-truth` | Proof that a location is correct or that the user was there. | any location a user or client enters | correctness-only | no | *(assumption, Q13)* |
| `boundary-is-not-access-control` | Access control by area. A project boundary is drawn on the map; it does not limit who sees an issue or where an issue may be placed. | the boundary and the spatial filters | correctness-only | **yes**: a boundary looks like a fence | *(assumption, Q13)* |
| `service-quality` | Correctness or availability of tiles, styles, geocoder results and icons. | content quality and uptime only | correctness-only | no | *(assumption, Q12)* |
| `archive-signature` | A project signature on release archives. | absence-based: no document promises one | security-critical | no | *(assumption, Q15)* |

Well-known attack classes that stay with someone else:

- Password guessing, session theft and cross-site request forgery: Redmine
  handles them *(assumption, Q14)*.
- Flooding with many valid requests: the operator sets limits
  *(inferred, Q8)*.

## 1.13 Downstream responsibilities

- **Grant permissions deliberately.** `manage_gtt_settings`, `view_gtt_settings` and Redmine's own issue and user visibility settings decide who sees and edits locations (`grant-permissions-deliberately`) *(assumption, Q7)*.
- **Set limits in front of Redmine**: request size, time and rate (`apply-request-limits`) *(assumption, Q8)*.
- **Restrict every API key at the provider** (allowed sites, allowed API, quota) and use a key made only for the browser (`restrict-client-keys`) *(assumption, Q11)*.
- **Choose services you trust**, or run your own, and tell users which services their browser contacts (`review-configuration`) *(assumption, Q12)*.
- **Update the plugin, Redmine and PostGIS.** The JavaScript libraries are inside the plugin bundle, so they are updated with the plugin (`keep-versions-current`) *(assumption, Q14)*.
- **Download archives only from the project's GitHub release page** (`download-from-the-release-page`) *(assumption, Q15)*.
- **API clients: escape text and check geometry** before use; treat a location as a claim (`treat-output-as-untrusted`) *(assumption, Q13)*.
- **Maintainers: limit who can publish releases** (`protect-release-rights`) *(assumption, Q15)*.

## 1.14 Known misuse patterns

- **`server-key-in-the-browser`** (`configuration`, `map-client`): Entering a server-side API key in geocoder or layer options. *Why it is unsafe*: The option is sent to browsers, so the key can be copied. *Instead*: use a browser key restricted at the provider *(assumption, Q11)*.
- **`precision-as-privacy`** (`geo-output`): Lowering `geojson_precision` to protect a sensitive place. *Why it is unsafe*: Stored geometry keeps full precision. *Instead*: do not store the exact place, or limit who sees the record *(assumption, Q13)*.
- **`boundary-as-permission`** (`geo-input`): Using a project boundary to separate teams. *Why it is unsafe*: A boundary is a drawing, not a permission. *Instead*: use separate projects and roles *(assumption, Q13)*.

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
- an answer to a question in §1.18;
- a report that does not fit exactly one disposition in §1.17.

The model is bound again at each release *(assumption, Q17)*.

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
report keeps its disposition and goes to the maintainers. Until the questions
in §1.18 are answered, most reports escalate, which is intended.

## 1.18 Open questions for the maintainers

Each question has a proposed answer. A short reply is enough, for example
"Q1 yes, Q2 no, because ...". The numbers do not run in order inside a wave.

### Wave 1: scope, configuration, side effects, reporting

- **Q1**: We believe that Redmine administrators, the operator and release maintainers are trusted, that anonymous visitors, signed-in users, project managers and external services are not, and that no role is missing. Is this right?
  Proposed answer: yes.
  Lands in: §1.2, §1.7 and §1.10.
- **Q2**: We believe that every plugin setting, including those not listed in §1.6, is supported in production on Redmine 6.0 to 7.0 served over https, and that none is for development only. Is this right?
  Proposed answer: yes.
  Lands in: §1.6.
- **Q3**: We believe that the list of side effects in §1.5 is complete. Is this right?
  Proposed answer: yes.
  Lands in: §1.5.
- **Q4**: We believe that `SECURITY.md` in this repository adds to the security policy of the organization and does not replace it. Is this right?
  Proposed answer: yes.
  Lands in: §1.1 and `SECURITY.md`.
- **Q18**: We believe that the scope in §1.2 and §1.3 is right: the plugin's own code, including the way it uses Redmine's permission checks, is in scope; Redmine itself, external services, tests and the test workflow are not. Is this right?
  Proposed answer: yes.
  Lands in: §1.2 and §1.3.
- **Q19**: We believe that the "not-applicable" rows in §1.7 do not apply to this plugin. Is this right?
  Proposed answer: yes.
  Lands in: §1.7.

### Wave 2: visibility, permissions, inputs

- **Q5**: We believe that all plugin output follows Redmine's visibility rules. Is this right?
  Proposed answer: yes; make it a security-critical property.
  Lands in: §1.8 and §1.11.
- **Q6**: We believe that writing geometry needs the right to edit the record: add or edit issues for an issue, edit project or `manage_gtt_settings` for a boundary, and the user or an administrator for a user location. Is this right?
  Proposed answer: yes; make it a security-critical property.
  Lands in: §1.7 and §1.11.
- **Q7**: We believe that map layers and plugin settings are for administrators only, that project map settings need `manage_gtt_settings`, and that `GET /gtt/settings.json` needs `view_gtt_settings`. Is this right?
  Proposed answer: yes; make it a security-critical property.
  Lands in: §1.7, §1.11 and §1.13.
- **Q8**: We believe that the plugin sets no limit of its own for geometry size, nesting and amount of work, and relies on Redmine, the parsers, the web server and the browser. Is this right?
  Proposed answer: yes; the operator sets the limits.
  Lands in: §1.12 and §1.13.
- **Q9**: We believe that the quoting promise for the `distance` filter also covers `bbox`, `contains` and every other query the plugin builds. Is this right?
  Proposed answer: yes; widen `spatial-sql-values-quoted`.
  Lands in: §1.11.
- **Q20**: We believe that adding nearby watchers is a side step that never decides whether an issue is saved. Is this right?
  Proposed answer: yes; keep it a correctness property.
  Lands in: §1.11.
- **Q22**: We believe that a settings form is saved as a whole or not at all. Is this right?
  Proposed answer: yes; make it a correctness property.
  Lands in: §1.7 and §1.11.

### Wave 3: the browser and external services

- **Q10**: We believe that the map client shows text as text, and that HTML which an administrator enters as a layer attribution is trusted. Is this right?
  Proposed answer: yes; make it a security-critical property.
  Lands in: §1.11.
- **Q11**: We believe that geocoder and layer options are visible to the browser by design, API keys included, and that the administrator restricts keys at the provider. Is this right?
  Proposed answer: yes; keep the disclaimer.
  Lands in: §1.12, §1.13 and §1.14.
- **Q12**: We believe that browser requests to the configured services and to Iconify are accepted, that the quality of the services is not promised, and that informing users is the operator's task. Is this right?
  Proposed answer: yes; keep both disclaimers.
  Lands in: §1.12 and §1.13.
- **Q13**: We believe that the plugin does not prove a location, that a project boundary is not an access rule, and that rounding coordinates does not hide a place. Is this right?
  Proposed answer: yes; keep the three disclaimers.
  Lands in: §1.12 and §1.14.

### Wave 4: dependencies, releases, maintenance

- **Q14**: We believe that a defect inside a dependency goes upstream, while wrong use of it, and shipping a fixed version in the bundle, is this project's work. Is this right?
  Proposed answer: yes.
  Lands in: §1.9 and §1.13.
- **Q15**: We believe that releases promise nothing beyond the archive contents, so no signature and no published build proof, and that GitHub's release page is the source of trust. Is this right?
  Proposed answer: yes; keep the disclaimer.
  Lands in: §1.12 and §1.13.
- **Q16**: We believe that other plugins and page scripts that use the Ruby helpers and JavaScript registries are trusted code with their own contracts. Is this right?
  Proposed answer: yes; the helpers have no separate security promise.
  Lands in: §1.3 and §1.7.
- **Q17**: We believe that the model is bound again at each release and that reports are judged with the `strict` triage policy. Is this right?
  Proposed answer: yes.
  Lands in: §1.1 and §1.16.
- **Q21**: We believe that security fixes go to the latest release line only. Is this right?
  Proposed answer: yes.
  Lands in: §1.16 and `SECURITY.md`.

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
