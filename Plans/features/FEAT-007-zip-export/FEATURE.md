# FEAT-007 — ZIP Export (All Steps)

## What / Why

After completing a full SpecForge pipeline run (15 steps), users want to export the entire SDD as a package — not click 15 individual download buttons. A single "Download SDD as ZIP" button at the session level creates a ZIP archive containing one `.md` file per completed step, named and organized for easy consumption.

## What ArchForge Already Has

- Per-step outputs in state/localStorage
- No bulk export capability

## What's New

A "Download SDD as ZIP" button on the session/runner page that:
1. Collects all completed step outputs
2. Creates a ZIP archive with one `.md` file per step
3. Triggers a browser download as `{session-title}.zip`

## Required Implementation Files

```
frontend/
  src/
    utils/
      download.js           ← downloadAllAsZip(steps, sessionTitle) function
package.json
  dependencies:
    jszip: ^3.10.1          ← ZIP creation library
```

## Implementation

```javascript
// frontend/src/utils/download.js (extends FEAT-006 file)
import JSZip from "jszip"

export async function downloadAllAsZip(steps, outputs, sessionTitle) {
  const zip = new JSZip()
  const folder = zip.folder(slugify(sessionTitle))

  for (const step of steps) {
    if (outputs[step.id]) {
      folder.file(`${String(steps.indexOf(step) + 1).padStart(2, "0")}-${slugify(step.label)}.md`, outputs[step.id])
    }
  }

  const blob = await zip.generateAsync({ type: "blob" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `${slugify(sessionTitle)}-sdd.zip`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
```

## ZIP Contents Example

For a session titled "My SaaS Platform":

```
my-saas-platform-sdd.zip
└── my-saas-platform/
    ├── 01-business-context.md
    ├── 02-stakeholder-analysis.md
    ├── 03-functional-requirements.md
    ├── 04-non-functional-requirements.md
    ├── 05-use-cases.md
    ├── 06-risk-assessment.md
    ├── 07-c4-context-diagram.md
    ├── 08-c4-container-diagram.md
    ├── 09-c4-component-diagram.md
    ├── 10-archimatebpmn-models.md
    ├── 11-technology-roadmap.md
    ├── 12-epics-breakdown.md
    ├── 13-user-stories.md
    ├── 14-bdd-scenarios.md
    └── 15-technical-tasks.md
```

## Button Placement

Add to the SpecForge session header/footer — visible once at least one step is completed, most useful when all are done:

```jsx
{completedCount > 0 && (
  <button onClick={() => downloadAllAsZip(SF_PHASES_FLAT, outputs, projectName)}>
    ↓ Download SDD (.zip)
  </button>
)}
```

## Source Files in ai_process_app

| File | What to port |
|------|-------------|
| `frontend/src/utils/download.js` | `downloadAllAsZip()` function |
| `frontend/src/pages/RunnerPage.jsx` | Button placement + conditional visibility |
| `frontend/package.json` | `jszip` dependency |

## Technology Stack Additions

| Package | Version | Purpose |
|---------|---------|---------|
| `jszip` | ^3.10.1 | In-browser ZIP file creation |

## Dependencies

- **FEAT-006 (Per-Step MD Download)** — reuses `slugify()` utility from that feature

## Effort Estimate

**S (Small)** — 2-4 hours

- Install JSZip: 5 min
- `downloadAllAsZip()` utility: 1 hour
- Button + conditional display: 30 min
- Testing with real data: 30 min
- Total: ~2-3 hours

## Notes

- Include only steps with `status === "done"` in the ZIP; skip pending/failed steps
- Prefix filenames with step number (`01-`, `02-`, etc.) so they sort correctly in file explorers
- JSZip runs entirely in the browser — no server needed
- Large outputs (many steps × 2000 tokens each) may create ZIP files of 500 KB - 2 MB, which is fine for browser download
