# Contributing to Gramatic

A useful language report fits in a few lines. Use a made-up example and include the expected correction, the actual result and a similar sentence that should stay unchanged. For editor problems, mention your Chrome version, the field type and the steps that trigger the problem.

## Test a change

1. Follow [the development instructions](README.md#develop-and-test).
2. Add a regression case in [the rule tests](test/engine.test.cjs) or [the browser tests](test/browser.cjs). Check that it fails on the current version.
3. Keep corrections local and reviewable. Preserve UTF-16 offsets, capitalization, undo and text outside the intended range. Include counterexamples for real words, identifiers and URLs.
4. Run `npm test`, `npm run test:browser` and `npm run build`. For a UI change, try typing, selecting, scrolling, applying and undoing in a disposable browser profile.
5. Open a focused pull request. Describe the example, the fix and the checks you ran.

Use synthetic text in tests and issue reports. Leave out credentials, private repositories, real customer messages, local browser profiles and generated ZIP archives.
