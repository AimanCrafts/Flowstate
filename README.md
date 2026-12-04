# FlowState — The Workflow Builder

> **Glitch the Forkship 5-Hour Online Hackathon — Problem 15**  
> *Automate the boring stuff. Connect simple triggers and actions into repeatable workflows people can understand and run.*

---

## Brief Solution Overview

**FlowState** is a browser-based, form-driven workflow automation builder. Users name a workflow, select a trigger (`Manual run` or `New sample record`), chain safe built-in actions (`Format title`, `Create task`, `Show notification`, and `Condition`), run the workflow against sample input, and inspect step-by-step inputs, outputs, and errors. All execution runs locally in the browser using deterministic built-in actions, and workflows persist via `localStorage` or JSON import/export.

---

## Problem & Solution

**The Problem:** Students, creators, and small teams repeat small digital tasks—such as cleaning up note titles, creating reminders, or filtering records—yet existing automation tools often require accounts, API keys, and complex setup.

**The Solution:** FlowState offers a clean, accessible three-column workspace with zero backend or login friction:
1. **Workflows & Templates (Left Sidebar):** Create new workflows, manage locally saved workflows (with undo-on-delete), load ready-made templates (`Note to task` and `Urgent filter`), or import a `.json` workflow.
2. **Workflow Builder (Center):** Define workflow name, description, enabled/paused state, trigger card, and a connected pipeline of ordered action cards with up/down reordering, click-to-insert `{{title}}` / `{{body}}` pills, and inline validation.
3. **Test & Run (Right Panel):** Enter sample input (or use 1-click quick-fill examples), run the workflow on an isolated copy of the context, view simulated tasks and notifications, and inspect human-readable before/after summaries alongside full step input/output snapshots.

---

## Features

- **Workflow Management:** Create, edit, save, reload, and delete workflows (up to 50) persisted in `localStorage`, with graceful recovery if storage is unavailable or corrupted.
- **Two Trigger Types:**
  - `Manual run` — accepts a single text `title` input.
  - `New sample record` — accepts editable `title` and `body` fields.
- **Four Built-in Sandboxed Actions:**
  - **Format title (`format_title`):** Always trims whitespace, then applies `trim`, `uppercase`, or `titlecase`. Fails clearly if the input title is empty.
  - **Create task (`create_task`):** Adds `{ name, done: false }` to simulated session tasks; supports `{{title}}` and `{{body}}` placeholders.
  - **Show notification (`notify`):** Adds a simulated notification message; supports `{{title}}` and `{{body}}` placeholders.
  - **Condition (`condition`):** Performs a case-insensitive substring check on `title` or `body`. When false, marks the run `Stopped` and skips all remaining steps.
- **Clear Validation & Error Reporting:** Validates workflow name, trigger, steps, action configs, length/capacity limits, and allowed placeholders (`{{title}}`, `{{body}}`) before execution, naming the exact step and field (with click-to-focus).
- **Step Reordering:** Move steps up and down with automatic order reindexing.
- **Ready-Made Templates:** **Note to task** and **Urgent filter**.
- **JSON Import & Export:** Export any workflow to `.json` (or copy to clipboard) and import JSON workflows (up to 100 KB) with strict schema validation that preserves existing saved workflows if malformed JSON is provided.

---

## Live Demo & Local Setup

> **Deployment status:** Not deployed yet — run locally using the commands below. (`vercel.json` is pre-configured with strict CSP, `X-Content-Type-Options`, and `Referrer-Policy` security headers for deployment.)

### Prerequisites
- Node.js 18+ and npm

### Run Locally
```bash
npm install
npm run dev
```

### Run Acceptance Tests, Security Audit & Production Build
```bash
npm test
npm run build
npm run preview
npm audit
```

---

## Architecture & Data Model

```text
src/
  App.jsx                  # Root layout, keyboard shortcuts (Ctrl+S / Ctrl+Enter), useReducer state
  limits.js                # Safety & resource caps (50 workflows, 20 steps, 5,000 chars, 100 KB)
  storage.js               # Safe localStorage persistence and strict JSON import/export
  state/
    workflowReducer.js     # Pure React useReducer state transitions & undo-delete support
  data/
    templates.js           # Ready-made templates ("Note to task", "Urgent filter")
  engine/
    actions.js             # Sandboxed actions (own-property lookup, single-pass interpolation)
    validate.js            # Hand-written workflow, step, input, and limit validation
    run.js                 # Pure step-by-step execution engine with isolated context snapshots
  components/
    Sidebar.jsx            # Saved workflows list, templates, JSON import trigger, privacy notice
    Builder.jsx            # Workflow metadata, trigger card, connected step cards, add-step menu
    StepCard.jsx           # Action configuration form, placeholder insertion pills, inline errors
    RunPanel.jsx           # Sample input, quick-fill chips, run status, simulated outputs, step logs
    JsonModal.jsx          # Export and import workflow JSON dialogs
tests/
  flowstate.test.js        # Vitest suite covering acceptance, security, limits, and reducer flows
vercel.json                # Security headers (CSP, nosniff, no-referrer)
```

### Core Data Shapes
- **Workflow:** `{ id, name, description, triggerType: "manual" | "sample_record", enabled, steps }`
- **Step:** `{ id, workflowId, order, actionType, config }`
- **Run:** `{ id, workflowId, input, status: "success" | "failed" | "stopped", logs }`
- **Log:** `{ stepId, actionType, status: "passed" | "failed" | "skipped", input, output, message }`
- **Context:** `{ title, body, tasks, notifications }`

---

## Safety & Privacy

- **No arbitrary code execution:** Actions are looked up via `Object.hasOwn(...)` in a fixed built-in map. Never uses `eval`, `new Function`, or user-supplied code.
- **No HTML injection:** All user-supplied text and execution outputs are rendered as plain text via React, never injected via `dangerouslySetInnerHTML`.
- **Single-pass placeholders:** Only `{{title}}` and `{{body}}` are substituted, in a single pass, so substituted content is never re-evaluated.
- **Untrusted JSON & limits:** Imported and stored JSON is validated for shape/types and copies only known fields; enforces caps of 50 saved workflows, 20 steps per workflow, 5,000 characters per input, and 100 KB per JSON import.
- **No credentials or backend:** Zero API keys, analytics, or external requests. `localStorage` is unencrypted—do not enter passwords or personal secrets.

---

## AI Tools Used

- Built with AI coding assistance (Gemini / Antigravity) for React UI/UX design, pure engine/validation/reducer implementation, security hardening, test authoring, and documentation.

---

## Limitations & Simulated Features

- **Simulated Actions:** Tasks created by `Create task` and alerts from `Show notification` exist only inside the app's in-memory run state and are not connected to external task managers or OS notifications.
- **Browser-Local Persistence:** Saved workflows live in the current browser's unencrypted `localStorage` and do not sync across devices (use **Export JSON** to back up or share workflows).
- **On-Demand Execution:** Workflows execute when triggered manually in the **Test & Run** panel; background scheduling or webhook triggers are not included in this MVP.

---

## Next Steps

- Add more triggers (interval simulation, sample webhook JSON payload) and actions.
- Support conditional `if / else` branching paths.
- Add an optional visual node canvas alongside the form-based builder.
- Connect optional external integrations with explicit user consent and server-side validation.

---

## License

MIT — see [LICENSE](./LICENSE).
