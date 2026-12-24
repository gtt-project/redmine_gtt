# Threat model: questions and answers

The draft of [`threat-model.md`](../threat-model.md) asked the maintainers 22
questions in four waves. Each one had a proposed answer.

## Answers

A maintainer answered all questions in December 2026 and accepted every
proposed answer. Some answers go further than the question:

- **Q5**: the stored location of a user is an exception to "whoever may see the
  record". Only that user and administrators get it. Nearby watching stays as
  it is, although watchers can hint at a location; the text next to the setting
  says so (`nearby-watch-location-hint`).
- **Q8**: the operator sets the limits, but the GeoJSON issue export follows
  Redmine's export limit (`issue-export-limited`).
- **Q10**: attributions are cleaned before they are shown, wherever they come
  from. Links, images and simple formatting stay.

## The questions as asked

These are the texts of section 1.18 of the draft. The numbers do not
run in order inside a wave.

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
