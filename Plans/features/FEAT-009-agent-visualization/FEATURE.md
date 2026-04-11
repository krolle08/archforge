# FEAT-009 — Agent Orchestration Visualization

## What / Why

ai_process_app has a dedicated "Diagram" page that visually maps all 30+ agents across their 13 phases, organized by crew (Analysis, Requirements, Design, Implementation, Quality, Strategy). It lets users understand the full agent ecosystem at a glance, click individual agents for details, and switch between views (Flow, Component Table, Infrastructure).

Adding a similar Visualization page to ArchForge would document its 23 AI agents (15 SpecForge specialists + 7 Workbench tools + Meta-Intelligence) and help users understand the pipeline before running it.

## What ArchForge Already Has

- 15 SpecForge step agents defined in `SF_PHASES` / `SF_PROMPTS` in archforge.jsx
- 7 Workbench tools defined in `WB_TOOLS`
- 1 Meta-Intelligence agent (`META_SYS`)
- No visual representation of agent relationships

## What's New

A "Diagram" or "Agents" page with three tabs:
1. **Flow** — Visual pipeline showing SpecForge phases as rows, steps as agent cards
2. **Agents** — Searchable table of all agents with name, phase, role description
3. **Infrastructure** — System topology (frontend → backend → Ollama/Claude → DB)

## Component Architecture

```
frontend/
  src/
    pages/
      DiagramPage.jsx         ← Container: tabs + data routing
    components/
      diagram/
        FlowDiagram.jsx       ← Phase-row layout with agent cards
        AgentNode.jsx         ← Single agent card (clickable)
        AgentDetailPanel.jsx  ← Slide-in detail panel on agent click
        AgentTable.jsx        ← Sortable/searchable agent reference table
        InfraDiagram.jsx      ← Static infrastructure topology
        TabBar.jsx            ← Flow | Agents | Infrastructure
        Legend.jsx            ← Phase/crew color guide
    constants/
      agents.js               ← Agent definitions (id, name, phase, group, description)
      groups.js               ← Group metadata (name, color, icon)
```

## Agent Data Structure

```javascript
// frontend/src/constants/agents.js
export const ARCHFORGE_AGENTS = [
  // SpecForge Phase 1: Requirements (6 steps)
  { id: "business-context",     name: "Business Analyst",       phase: 1, group: "requirements", description: "..." },
  { id: "stakeholder-analysis", name: "Stakeholder Analyst",    phase: 1, group: "requirements", description: "..." },
  { id: "functional-req",       name: "Requirements Engineer",  phase: 1, group: "requirements", description: "..." },
  { id: "non-functional-req",   name: "NFR Specialist",         phase: 1, group: "requirements", description: "..." },
  { id: "use-cases",            name: "UX Analyst",             phase: 1, group: "requirements", description: "..." },
  { id: "risk-assessment",      name: "Risk Manager",           phase: 1, group: "requirements", description: "..." },

  // SpecForge Phase 2: Design (6 steps)
  { id: "c4-context",           name: "System Architect",       phase: 2, group: "design", description: "..." },
  { id: "c4-container",         name: "Solution Architect",     phase: 2, group: "design", description: "..." },
  { id: "c4-component",         name: "Technical Architect",    phase: 2, group: "design", description: "..." },
  { id: "archimatebpmn",        name: "Enterprise Architect",   phase: 2, group: "design", description: "..." },
  { id: "adr-generator",        name: "ADR Specialist",         phase: 2, group: "design", description: "..." },
  { id: "tech-roadmap",         name: "Technology Strategist",  phase: 2, group: "design", description: "..." },

  // SpecForge Phase 3: Tasks (5 steps)
  { id: "epics",                name: "Product Manager",        phase: 3, group: "delivery", description: "..." },
  { id: "user-stories",         name: "Agile Coach",            phase: 3, group: "delivery", description: "..." },
  { id: "bdd-scenarios",        name: "QA Lead",                phase: 3, group: "delivery", description: "..." },
  { id: "tech-tasks",           name: "Lead Engineer",          phase: 3, group: "delivery", description: "..." },
  { id: "dependency-map",       name: "Delivery Manager",       phase: 3, group: "delivery", description: "..." },

  // Cross-cutting
  { id: "meta-intelligence",    name: "Meta-Intelligence",      phase: 0, group: "meta", description: "..." },

  // Workbench tools (7)
  { id: "wb-arch-diagrammer",   name: "Architecture Diagrammer", phase: null, group: "workbench", description: "..." },
  // ... etc
]
```

## Color Scheme by Group

```javascript
export const GROUPS = {
  requirements: { color: "#4A9EFF", icon: "📋", label: "Requirements" },
  design:       { color: "#9B59B6", icon: "🏗️", label: "Design" },
  delivery:     { color: "#F39C12", icon: "🚀", label: "Delivery" },
  meta:         { color: "#1ABC9C", icon: "🧠", label: "Meta-Intelligence" },
  workbench:    { color: "#E74C3C", icon: "🔧", label: "Workbench" }
}
```

## Source Files in ai_process_app

| File | What to port |
|------|-------------|
| `frontend/src/pages/DiagramPage.jsx` | Overall layout + tab switching logic |
| `frontend/src/components/FlowDiagram.jsx` | Phase-row + agent card layout |
| `frontend/src/components/AgentNode.jsx` | Individual agent card (clickable) |
| `frontend/src/components/AgentDetailPanel.jsx` | Detail slide-in panel |
| `frontend/src/components/ComponentTable.jsx` | Searchable agent table |
| `frontend/src/components/InfrastructureDiagram.jsx` | Topology diagram (adapt for archforge stack) |
| `frontend/src/components/TabBar.jsx` | Tab navigation |
| `frontend/src/components/Legend.jsx` | Color legend |
| `frontend/src/constants/agents.js` | Agent data (adapt to archforge's 23 agents) |
| `frontend/src/constants/crews.js` | Crew/group metadata |

## Technology Stack Additions

No new packages required — pure React + inline CSS, same as existing ArchForge style.

## Dependencies

- None — this is a standalone frontend feature
- Benefits from FEAT-001 (Ollama) being in place, so the "Infrastructure" tab accurately reflects the stack

## Effort Estimate

**M (Medium)** — 1.5-2 days

- Agent data constants (23 agents): 2-3 hours
- FlowDiagram + AgentNode components: 3-4 hours
- AgentDetailPanel: 1-2 hours
- AgentTable (searchable): 2-3 hours
- InfraDiagram (adapt topology for archforge): 1-2 hours
- TabBar + Legend: 1 hour
- DiagramPage routing + navigation integration: 1 hour
- Total: 1.5-2 days

## Notes

- The Infrastructure diagram needs to reflect archforge's actual stack (React SPA → Vite proxy → Claude API for current, or React → Express → Ollama → PostgreSQL for future stack)
- Agent descriptions should be extracted from the existing `SF_PROMPTS` constants — the first sentence of each system prompt makes a good description
- Click-outside-to-close behavior on AgentDetailPanel is a UX requirement from ai_process_app
- This page is primarily documentation/discovery value — low implementation priority compared to FEAT-001 through FEAT-005
