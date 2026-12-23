# Security policy

## Reporting a vulnerability

Please do not report a suspected vulnerability in a public issue, discussion
or pull request.

Use GitHub's private vulnerability reporting instead: open the **Security**
tab of this repository and choose **Report a vulnerability**. Only you and the
maintainers can see the report. If you cannot use GitHub, the
[security policy of the GTT Project](https://github.com/gtt-project/.github/blob/main/SECURITY.md)
names an email address.

Please include:

- the plugin version or commit, and the Redmine version;
- the page or API endpoint;
- the roles and permissions of the accounts you used;
- the steps to reproduce the problem and what it allows.

Problems in Redmine itself, or in another plugin, belong to those projects.

## What the project considers in scope

[`threat-model.md`](threat-model.md) describes what the plugin promises, what
it does not promise, and which input it treats as untrusted. It is a **draft**:
the maintainers have not confirmed it yet, and the open questions are in
[`doc/threat-model-questions.md`](doc/threat-model-questions.md).

Please report a problem even if the draft does not mention it, or if you are
not sure that it is in scope.

`threat-model.yaml` and `threat-model.json` are machine-readable copies. If
they differ from the text, the text wins.

## How a report is handled

Each report gets one of these results. Section 1.17 of the model has the
details.

- **Vulnerability**: it breaks a protection that the model claims.
- **Hardening**: nothing claimed is broken, but a mistake is easy to make.
- **Intended behaviour**: the model says that the plugin does not protect
  against this.
- **Outside the project**: it concerns Redmine, another plugin, a dependency
  or an external service.
- **Outside the assumptions**: it needs rights or a configuration that the
  model excludes, such as administrator access.
- **Known false alarm**: it matches an entry in section 1.15.
- **Not covered yet**: the model is updated first, then the report is
  answered.

While the model is a draft, a claim that is still an open question is never
used to close a report.
