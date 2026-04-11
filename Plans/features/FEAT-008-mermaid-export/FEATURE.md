# FEAT-008 — Mermaid Diagram Export (.mmd)

## What / Why

Several ArchForge SpecForge steps generate Mermaid diagram definitions embedded in their markdown output (C4 Context, C4 Container, C4 Component, Sequence diagrams, BPMN flows). Mermaid code blocks (` ```mermaid ... ``` `) can be extracted and saved as `.mmd` files, which can then be opened directly in tools like:
- [Mermaid Live Editor](https://mermaid.live)
- VS Code with Mermaid extensions
- Confluence/Notion/GitHub (native Mermaid rendering)
- Draw.io (Mermaid import)

This feature adds a "Download .mmd" button alongside the "Download .md" button on steps that contain Mermaid blocks.

## What ArchForge Already Has

- Step outputs contain Mermaid blocks for diagram-heavy steps (C4 diagrams, BPMN)
- `SF_PHASES` has an optional `diagram: true` flag on diagram-producing steps
- No diagram extraction or export

## What's New

1. A `extractMermaidBlocks()` utility that parses Mermaid blocks from markdown
2. A "Download .mmd" button on each diagram-producing step (appears once per Mermaid block found)
3. Optionally: Mermaid blocks included in the ZIP export (FEAT-007)

## Required Implementation Files

```
frontend/
  src/
    utils/
      download.js           ← extractMermaidBlocks(), downloadMermaidAsMmd()
```

## Implementation

```javascript
// frontend/src/utils/download.js (extends FEAT-006/007 file)

export function extractMermaidBlocks(markdown) {
  const regex = /```mermaid\r?\n([\s\S]*?)```/g
  const blocks = []
  let match
  while ((match = regex.exec(markdown)) !== null) {
    blocks.push(match[1].trim())
  }
  return blocks
}

export function downloadMermaidAsMmd(stepName, mermaidContent, index = 0) {
  const blob = new Blob([mermaidContent], { type: "text/plain" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  const suffix = index > 0 ? `-diagram-${index + 1}` : "-diagram"
  a.download = `${slugify(stepName)}${suffix}.mmd`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
```

## Button Rendering Logic

```jsx
{stepStatus[step.id] === "done" && (() => {
  const blocks = extractMermaidBlocks(outputs[step.id] ?? "")
  return blocks.map((block, i) => (
    <button
      key={i}
      onClick={() => downloadMermaidAsMmd(step.label, block, i)}
      title={`Download Mermaid diagram ${i + 1}`}
    >
      ↓ .mmd{blocks.length > 1 ? ` (${i + 1})` : ""}
    </button>
  ))
})()}
```

## ArchForge Steps Likely to Produce Mermaid Blocks

Based on ArchForge's `SF_PHASES` and system prompts:

| Step | Expected Diagrams |
|------|-----------------|
| C4 Context Diagram | C4 context diagram |
| C4 Container Diagram | C4 container diagram |
| C4 Component Diagram | C4 component diagram |
| BPMN Process Flows | Flowchart or sequenceDiagram |
| Technology Roadmap | Timeline or Gantt chart |
| Dependency Maps | Graph diagram |

## Source Files in ai_process_app

| File | What to port |
|------|-------------|
| `frontend/src/utils/download.js` | `extractMermaidBlocks()`, `downloadMermaidAsMmd()` |
| `frontend/src/components/PhaseStep.jsx` | Button rendering per block |
| `frontend/tests/download.test.js` | Unit tests for Mermaid extraction edge cases |

## Technology Stack Additions

None — uses built-in browser APIs only.

## Dependencies

- **FEAT-006 (Per-Step MD Download)** — reuses `slugify()` from that utility file
- FEAT-007 (ZIP Export) — optionally include `.mmd` files alongside `.md` files in the ZIP

## Effort Estimate

**S (Small)** — 2-3 hours

- `extractMermaidBlocks()` utility: 30 min
- `downloadMermaidAsMmd()` utility: 30 min
- Button rendering (handles 0, 1, N blocks): 1 hour
- Unit tests for extraction: 30 min
- Total: ~2.5 hours

## Notes

- The CRLF edge case: Windows line endings (`\r\n`) inside Mermaid blocks must be handled in the regex — test with `\r?\n` pattern
- A step with no Mermaid blocks shows no `.mmd` button — don't show a disabled button
- A step with 2+ Mermaid blocks shows one button per block, labeled "↓ .mmd (1)", "↓ .mmd (2)"
- `.mmd` files are plain text — the Mermaid diagram definition without the ` ``` ` fences
