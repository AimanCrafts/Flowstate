# FlowState

[![CI & Deploy](https://github.com/AimanCrafts/Flowstate/actions/workflows/ci.yml/badge.svg)](https://github.com/AimanCrafts/Flowstate/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

A browser-based workflow builder. Connect a trigger to a few simple actions, run the workflow on sample input, and inspect every step and error.

**[Try the Live Demo](https://aimancrafts.github.io/Flowstate/)** · Glitch the Forkship hackathon, Problem 15: FlowState, The Workflow Builder.

[![Watch the FlowState demo video](docs/screenshots/demo-preview.jpg)](https://aimancrafts.github.io/Flowstate/demo.mp4)

_Click to watch the demo (1 min 13 s, captioned, no sound)._

## Problem and solution

People repeat small digital tasks, such as cleaning up note titles or turning notes into reminders. Most automation tools need an account, API keys and setup before you can try anything.

FlowState runs entirely in the browser. You name a workflow, pick a trigger, chain built-in actions, and press Run. The run log shows what each step received, what it produced, and why it failed, stopped or was skipped.

## Features

- **Workflows:** create, edit, save, delete (with undo), and reload from `localStorage`. Saved workflows sync across open tabs, and the last opened one is remembered.
- **Triggers:** _Manual run_ (one text input, used as `{{title}}`) and _New sample record_ (title and body).
- **Actions:**
  - _Format title_: trims, then applies Trim only, UPPERCASE or Title Case. Fails if the title is empty.
  - _Create task_: adds `{ name, done: false }` to the task list. Supports `{{title}}` and `{{body}}`.
  - _Show notification_: adds and shows a message. Supports `{{title}}` and `{{body}}`.
  - _Condition_: continues only if the title or body contains some text (case-insensitive). Otherwise the run stops and later steps are skipped.
- **Validation before running:** a missing name, no steps, a blank required field or an unknown placeholder is listed by step and field, and nothing runs. Each error links to its field and clears as soon as it is fixed.
- **Run log:** one card per step with status (icon and text), message, title before and after, and the full input and output.
- **Step reordering** with up and down buttons.
- **Templates:** _Note to task_ and _Urgent filter_.
- **JSON import and export**, with strict checks on imported files.
- **Quick testing:** one-click _Try_ chips fill sample input and run it. A banner warns when results are out of date.
- **Placeholder buttons:** insert `{{title}}` or `{{body}}` at the cursor. A warning appears if `{{body}}` is used with _Manual run_.
- **Shortcuts:** Ctrl+S (or Cmd+S) saves, Ctrl+Enter (or Cmd+Enter) runs.

### Layout and accessibility

- Three columns on desktop; a stacked layout with a quick-jump bar (Workflows, Build, Run) on mobile.
- Labelled inputs with linked error messages, and statuses shown with both icon and text.
- Focus follows steps as you add, reorder or remove them.
- Native `<dialog>` modals, and live announcements for run results and notices.

### Screenshots

A successful run of the _Note to task_ template:

![Note to task run with three passed steps](docs/screenshots/run-success.png)

_Urgent filter_ with "weekly report": the condition stops the run and the later steps are skipped.

![Urgent filter run stopped at the condition](docs/screenshots/run-stopped.png)

Validation errors: nothing runs, and each error links to its field.

![Validation errors listed by step and field](docs/screenshots/validation-errors.png)

## Live demo and setup

Live demo: https://aimancrafts.github.io/Flowstate/ (deployed via GitHub Pages; `vercel.json` is also included for Vercel).

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Other scripts:

| Command                | What it does                                                                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm test`             | Vitest: acceptance, security and state tests                                                                                                     |
| `npm run test:browser` | Playwright tests of the production build (run `npm run build` first; needs Google Chrome; CI also runs them in WebKit, the engine behind Safari) |
| `npm run lint`         | ESLint                                                                                                                                           |
| `npm run format:check` | Prettier                                                                                                                                         |
| `npm run build`        | Production build in `dist/`                                                                                                                      |
| `npm run preview`      | Serve the production build                                                                                                                       |
| `npm run check`        | Lint, format check, tests and build                                                                                                              |

## Architecture

There is no backend. State lives in a single `useReducer`.

| Area           | Technology                   |
| -------------- | ---------------------------- |
| Language       | JavaScript (ES modules)      |
| UI             | React 19, Lucide icons       |
| Styling        | Tailwind CSS 4               |
| Build          | Vite 8                       |
| Validation     | Hand-written                 |
| Storage        | `localStorage`               |
| Testing        | Vitest, Playwright           |
| Code quality   | ESLint, Prettier             |
| CI and hosting | GitHub Actions, GitHub Pages |

```text
src/
  App.jsx                  Layout, persistence, shortcuts, focus handling
  main.jsx                 App entry point
  index.css                Tailwind CSS styles
  storage.js               localStorage load/save, JSON import/export
  components/              Sidebar, Builder, StepCard, RunPanel, JsonModal, Toast
    shared/                Shared UI primitives, styles, action icons
  data/templates.js        Ready-made templates
  engine/
    actions.js             The four built-in actions
    validate.js            Pre-run and pre-save validation
    run.js                 Runs steps in order on a copy of the input
  state/workflowReducer.js Reducer and selectors (no side effects)
  utils/
    ids.js                 Unique ID generator
    limits.js              Workflow, step, input length, and import caps
tests/flowstate.test.js    Vitest suite
e2e/app.spec.js            Playwright browser tests
docs/screenshots/          README UI screenshots
public/                    App icon and demo video
.github/                   CI, deployment, CodeQL and Dependabot config
vercel.json                Security headers, also the source of the built-in CSP
SECURITY.md                How to report a vulnerability
```

The engine, validation and reducer are plain functions with no DOM access, so they are tested directly. `localStorage` is written by one effect in `App.jsx`, and saved workflows are written only when the saved list changes (Save, Delete, Undo, Import), never on keystrokes.

### Data model

```text
Workflow { id, name, description, triggerType: "manual" | "sample_record", enabled, steps: Step[] }
Step     { id, workflowId, order, actionType, config }
Run      { id, workflowId, input, status: "success" | "failed" | "stopped", logs: Log[] }
Log      { stepId, actionType, status: "passed" | "failed" | "skipped", input, output, message }
Context  { title, body, tasks: [], notifications: [] }
```

## Safety

- **No code execution.** Actions come from a fixed list and are looked up with an own-property check. There is no `eval`, `new Function` or user-supplied code.
- **No HTML injection.** All user text is rendered as React text; `dangerouslySetInnerHTML` is never used.
- **Untrusted data is checked.** Imported and stored JSON is validated for shape and types, and only known fields are copied.
- **Limits:** 50 saved workflows, 20 steps per workflow, 5,000 characters per text field or input, 10,000 characters per generated task or notification, and 100 KB per import. Going over a limit shows a message.
- **Placeholders:** only `{{title}}` and `{{body}}` are replaced, in a single pass.
- **No credentials or tracking.** No API keys, analytics or network requests. `localStorage` is not encrypted, and the app tells users not to enter passwords or personal data.
- **Content-Security-Policy:** production builds carry a policy in a `<meta>` tag that allows scripts, styles and connections only from the app's own origin, and the page sends no referrer. This covers the GitHub Pages demo, which cannot set custom headers.
- **Headers (Vercel only):** `vercel.json` sets the same policy as a header, plus `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`. These extras do not apply to the GitHub Pages demo, so another site can embed it in a frame.
- **Shared origin:** every GitHub Pages project of one account shares an origin, and so its `localStorage`.
- **CI:** `npm audit` (fails on high severity or above), lint, format check, tests, build and browser tests run on pushes and pull requests to `main`. Pushes to `main` then deploy to GitHub Pages. Only the deploy job has permission to publish, and actions are pinned to commit hashes.
- **Monitoring:** CodeQL scans the code, and Dependabot proposes dependency updates.

To report a vulnerability, see [SECURITY.md](./SECURITY.md).

## AI tools used

Planned with Claude (roadmap and build specification). Built with AI coding assistants: Gemini in Antigravity for the first version, and Claude Code for the UX redesign, bug fixes, tests and review.

## Limitations and simulated features

- **Tasks and notifications are simulated.** They exist only inside the app for the current run. Nothing is sent to a task manager or to system notifications.
- **Triggers are simulated.** _Manual run_ and _New sample record_ both run when you press Run. There are no background, scheduled or webhook triggers.
- **Enabled/Paused is a saved label only.** It is stored and shown in the list, but because nothing runs automatically it does not block test runs.
- **Storage is per browser.** Workflows are not synced between devices. Use Export to back them up.

## Next steps

- More triggers and actions, such as a scheduled trigger or a "replace text" action.
- If/else branches.
- An optional visual canvas next to the form builder.
- Real integrations, with user consent and server-side validation.

## License

MIT. See [LICENSE](./LICENSE).
