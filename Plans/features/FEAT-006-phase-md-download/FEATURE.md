# FEAT-006 — Per-Step Markdown Download

## What / Why

ArchForge generates rich markdown outputs for each of its 15 SpecForge steps (requirements, C4 diagrams, user stories, BDD scenarios, etc.) but provides no way to save them. Adding a "Download .md" button on each completed step lets users export individual outputs for use in their project documentation, wikis, or version control.

## What ArchForge Already Has

- Step output panels in `src/archforge.jsx` that display rendered markdown
- Copy button per step output (`navigator.clipboard.writeText`)
- No download functionality

## What's New

A "Download .md" button on each completed step output panel that triggers a browser file download of the step's markdown content as `{step-name}.md`.

## Required Implementation Files

```
frontend/
  src/
    utils/
      download.js           ← downloadStepAsMd(stepName, content) utility
    components/
      StepOutput.jsx        ← Add download button (or inline in archforge.jsx)
```

## Download Utility

```javascript
// frontend/src/utils/download.js

export function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
}

export function downloadStepAsMd(stepName, content) {
  const blob = new Blob([content], { type: "text/markdown" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `${slugify(stepName)}.md`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
```

## Button Placement

Add to each step output panel when `stepStatus[stepId] === "done"`:

```jsx
<button
  onClick={() => downloadStepAsMd(step.label, outputs[step.id])}
  title="Download as Markdown"
>
  ↓ .md
</button>
```

## Source Files in ai_process_app

| File | What to port |
|------|-------------|
| `frontend/src/utils/download.js` | `downloadPhaseAsMd()`, `slugify()` functions |
| `frontend/src/components/PhaseStep.jsx` | Button placement and conditional visibility |

## Technology Stack Additions

None — uses built-in browser APIs only (`Blob`, `URL.createObjectURL`).

## Dependencies

- None — this is a standalone frontend feature
- FEAT-007 (ZIP Export) depends on this feature's `slugify()` utility

## Effort Estimate

**S (Small)** — 2-4 hours

- Download utility function: 30 min
- Button in step output panel: 30 min
- Styling (consistent with existing UI): 30 min
- Testing across browsers: 30 min
- Total: ~2 hours

## Notes

- Only show the download button when step status is `"done"` — not for pending or running steps
- Filename example: "requirements-engineer.md", "c4-container-diagram.md"
- The downloaded file contains raw markdown (not rendered HTML) — this is intentional for portability
- Consider adding a tooltip showing the filename before download
