# Security policy

## Supported versions

Only the latest version on `main`, which is the version deployed to the [live demo](https://aimancrafts.github.io/Flowstate/), receives security fixes.

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private reporting form instead: [Report a vulnerability](https://github.com/AimanCrafts/Flowstate/security/advisories/new).

Include the steps to reproduce it, the browser you used and, if relevant, the workflow JSON that triggers it. Remove any personal data first.

## Scope

FlowState runs entirely in the browser, with no backend, accounts or network integrations. Useful reports include:

- script or HTML injection through workflow fields, sample input, imported JSON or stored data
- imported JSON that bypasses validation or the documented limits, or freezes the app
- problems in the build, CI or deployment workflows

Known limitations:

- Workflows are stored unencrypted in `localStorage`. Anyone with access to the browser profile can read them, and so can other pages on the same origin.
- GitHub Pages cannot send custom headers, so the live demo can be embedded in a frame by another site.
