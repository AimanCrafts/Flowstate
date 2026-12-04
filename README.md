# FlowState — The Workflow Builder

> **Glitch the Forkship 5-Hour Online Hackathon — Problem 15**  
> *Automate the boring stuff. Connect simple triggers and actions into repeatable workflows people can understand and run.*

---

## Brief Solution Overview

**FlowState** is a browser-based, form-driven workflow automation builder. Users name a workflow, select a trigger (`Manual run` or `New sample record`), chain safe built-in actions (`Format title`, `Create task`, `Show notification`, and `Condition`), run the workflow against sample input, and inspect step-by-step inputs, outputs, and errors. All execution happens safely in-browser using deterministic built-in actions, and workflows persist locally via `localStorage` or JSON import/export.

---

## Problem & Solution

**The Problem:** Students, creators, and small teams repeat small digital tasks—such as cleaning up note titles, creating reminders, or filtering records—yet existing automation tools often require accounts, API keys, and complex setup.

**The Solution:** FlowState offers a clean, accessible three-column workspace with zero backend or login friction:
1. **Workflows & Templates (Left Sidebar):** Create new workflows, manage locally saved workflows, load ready-made templates (`Note to task` and `Urgent filter`), or import a `.json` workflow.
2. **Workflow Builder (Center):** Define workflow name, description, trigger, enabled/paused state, and ordered action steps with up/down reordering and inline validation.
3. **Test & Run (Right Panel):** Supply sample input, execute the workflow on an isolated copy of the context, view simulated tasks and notifications, and inspect input/output snapshots for every step.

---

## Features

- **Workflow Management:** Create, edit, save, reload, and delete workflows persisted in `localStorage` (with graceful recovery if storage is unavailable or corrupted).
- **Two Trigger Types:**
  - `Manual run` — accepts a single text `title` input.
  - `New sample record` — accepts editable `title` and `body` fields.
- **Four Built-in Sandboxed Actions:**
  - **Format title (`format_title`):** Always trims whitespace, then applies `trim`, `uppercase`, or `titlecase`. Fails clearly if the input title is empty.
  - **Create task (`create_task`):** Adds `{ name, done: false }` to simulated session tasks; supports `{{title}}` and `{{body}}` placeholders.
  - **Show notification (`notify`):** Adds a simulated notification message; supports `{{title}}` and `{{body}}` placeholders.
  - **Condition (`condition`):** Performs a case-insensitive substring check on `title` or `body`. When false, marks the run `Stopped` and skips all remaining steps.
- **Clear Validation & Error Reporting:** Validates workflow name, trigger, at least one step, action configs, and allowed placeholders (`{{title}}`, `{{body}}`) before execution, naming the exact step and field.
- **Step Reordering:** Move steps up and down with automatic order reindexing.
- **Ready-Made Templates:** **Note to task** and **Urgent filter**.
- **JSON Import & Export:** Export any workflow to `.json` (or copy to clipboard) and import JSON workflows with schema validation that keeps existing saved workflows intact if malformed JSON is provided.

---

## Live Demo & Local Setup

> **Deployment status:** Not deployed yet — run locally using the commands below.

### Prerequisites
- Node.js 18+ and npm

### Run Locally
```bash
npm install
npm run dev
```

### Run Acceptance Tests & Production Build
```bash
npm test
npm run build
```

---

## Architecture & Data Model

```text
src/
  App.jsx                  # Application state and three-column responsive layout
  storage.js               # Safe localStorage persistence and JSON import/export
  data/
    templates.js           # Ready-made templates ("Note to task", "Urgent filter")
  engine/
    actions.js             # Sandboxed built-in actions and {{title}}/{{body}} interpolation
    validate.js            # Pre-run workflow, step, config, and placeholder validation
    run.js                 # Step-by-step execution engine with isolated context snapshots
  components/
    Sidebar.jsx            # Saved workflows list, templates, and JSON import trigger
    Builder.jsx            # Workflow metadata, ordered step cards, add-step menu
    StepCard.jsx           # Action configuration form, up/down reordering, inline errors
    RunPanel.jsx           # Sample input form, run status, simulated outputs, step logs
    JsonModal.jsx          # Export and import workflow JSON dialogs
tests/
  flowstate.test.js        # Vitest suite covering all acceptance criteria
```

### Core Data Shapes
- **Workflow:** `{ id, name, description, triggerType: "manual" | "sample_record", enabled, steps }`
- **Step:** `{ id, workflowId, order, actionType, config }`
- **Run:** `{ id, workflowId, input, status: "success" | "failed" | "stopped", logs }`
- **Log:** `{ stepId, actionType, status: "passed" | "failed" | "skipped", input, output, message }`
- **Context:** `{ title, body, tasks, notifications }`

---

## Safety & Privacy

- **No arbitrary code execution:** Uses only built-in demo actions. Never uses `eval`, `new Function`, or user-supplied scripts.
- **No backend or credentials:** Runs 100% locally in the browser without API keys, OAuth tokens, or external network requests.
- **Safe rendering:** All user-supplied text and execution outputs are rendered as plain text via React, never as raw HTML.

---

## AI Tools Used

- Built with AI coding assistance (Gemini / Antigravity) for UI scaffolding, engine/validation implementation, test authoring, and documentation.

---

## Limitations & Simulated Features

- **Simulated Actions:** Tasks created by `Create task` and alerts from `Show notification` exist only inside the app's in-memory run state and are not connected to external task managers or OS notifications.
- **Browser-Local Persistence:** Saved workflows live in the current browser's `localStorage` and do not sync across devices (use **Export JSON** to back up or share workflows).
- **On-Demand Execution:** Workflows execute when triggered manually in the **Test & Run** panel; background cron/webhook triggers are not included in this MVP.

---

## Next Steps

- Add more triggers (interval simulation, sample webhook JSON payload) and actions.
- Support conditional `if / else` branching paths.
- Add an optional visual node canvas alongside the form-based builder.
- Connect optional external integrations with explicit user consent.

---

## License

MIT — see [LICENSE](./LICENSE).
