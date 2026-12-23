# Threat model: notes on the first draft

These notes explain how [`threat-model.md`](../threat-model.md) was made and
how to continue. The model describes the contract of the plugin. It is not a
review of the code and not a list of problems.

## How the draft was made

- Method: the
  [Alpha-Omega threat-model plugin](https://github.com/alpha-omega-security/threat-model),
  version 1.2.1 at commit `192fd60`, in draft-first mode, with an additional
  question bank for hosted services.
- Modeled commit: `903cd3b` on `next` (version 7.1.0).
- Read: the Ruby code, the TypeScript sources, the documentation, the
  workflows, and the parts of Redmine 6.0, 6.1 and 7.0 that the plugin
  extends.
- Not done: no Redmine instance was started and no test was run for this
  draft.
- Result: 22 open questions in four waves.

## How to read the tags

- **documented**: the README, a file in `doc/` or a code comment already says
  so.
- **assumption** and **inferred**: a proposed contract that waits for an
  answer.
- **maintainer**: not used yet. Only a maintainer's answer creates it.

A contract dimension marked "unresolved" means that nobody has decided the
promise yet. It says nothing about how the code behaves.

## What did not fit the method

- Several of the eight standard contract dimensions are made for libraries and
  do not apply to a Redmine plugin. Nine extra dimensions were added, for
  example `x-record-visibility` and `x-outbound-requests`.
- The plugin has two runtimes, the Redmine server and the browser. They are
  separate component families, because they trust different things.
- An external service is both a dependency and a source of untrusted data. The
  model lists it as an actor and as an out-of-scope component.
- The backtest used ten made-up cases, because the repository has no
  history of reports with a recorded outcome.

## Next steps

1. Answer the questions in
   [`threat-model-questions.md`](threat-model-questions.md), wave by wave.
2. Change the tags in the model, and move each "unresolved" row to a claimed
   or disclaimed property.
3. Run the backtest again, then generate the YAML and JSON files again.
4. Remove the word "draft" when no open question is left.
5. Bind the model to the next release.

The plugin's validator checks the three files together:

```sh
python3 tests/harness/validate_model.py threat-model.md threat-model.yaml \
  --json-report threat-model.json --source-root .
```

The path of the validator is relative to a checkout of the threat-model
plugin.
