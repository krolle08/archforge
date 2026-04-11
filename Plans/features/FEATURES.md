# ArchForge — Feature Backlog (sourced from ai_process_app)

These features are documented from analysis of `D:\Projekter\claude\ai_process_app`, a sister SDD application that runs fully locally via Ollama instead of requiring a Claude API subscription. Each FEATURE.md is self-contained and can be implemented independently (respecting dependencies).

## Feature Index

| ID | Feature | Effort | Depends On | Status |
|----|---------|--------|-----------|--------|
| [FEAT-001](./FEAT-001-ollama-local-llm/FEATURE.md) | Ollama Local LLM | M | FEAT-003 | Candidate |
| [FEAT-002](./FEAT-002-sse-streaming/FEATURE.md) | SSE Streaming | M | FEAT-003 | Candidate |
| [FEAT-003](./FEAT-003-backend-api/FEATURE.md) | Express Backend API | L | — | Candidate |
| [FEAT-004](./FEAT-004-postgresql-persistence/FEATURE.md) | PostgreSQL Persistence | L | FEAT-003 | Candidate |
| [FEAT-005](./FEAT-005-session-management/FEATURE.md) | Session Management UI | M | FEAT-003, FEAT-004 | Candidate |
| [FEAT-006](./FEAT-006-phase-md-download/FEATURE.md) | Per-Phase Markdown Download | S | — | Candidate |
| [FEAT-007](./FEAT-007-zip-export/FEATURE.md) | ZIP Export All Phases | S | FEAT-006 | Candidate |
| [FEAT-008](./FEAT-008-mermaid-export/FEATURE.md) | Mermaid (.mmd) Export | S | — | Candidate |
| [FEAT-009](./FEAT-009-agent-visualization/FEATURE.md) | Agent Visualization Diagram | M | — | Candidate |

## Dependency Graph

```
FEAT-003 (Backend API)
  └── FEAT-001 (Ollama LLM)
  └── FEAT-002 (SSE Streaming)
  └── FEAT-004 (PostgreSQL)
        └── FEAT-005 (Session Management UI)

FEAT-006 (Phase MD Download) ─── standalone
  └── FEAT-007 (ZIP Export)

FEAT-008 (Mermaid Export) ─── standalone
FEAT-009 (Agent Visualization) ─── standalone
```

## What ArchForge Already Has

To avoid duplicating what's already implemented:

| Capability | ai_process_app | archforge | Gap |
|-----------|---------------|-----------|-----|
| SDD pipeline phases | 13 phases | 15 steps (3 phases) | Different structure, not a gap |
| AI agent system prompts | Per-phase in data/phases.ts | SF_PROMPTS in archforge.jsx | Already equivalent |
| Markdown rendering | react-markdown + remark-gfm | Custom renderMd() function | Minor quality gap |
| Pause/resume pipeline | Session status flag | stepStatus in localStorage | Already equivalent |
| Context injection across phases | Cumulative previous outputs | Cumulative previous outputs | Already equivalent |
| Multi-tool workbench | Not present | 7 Workbench tools | archforge has MORE here |
| Meta-intelligence agent | Not present | META_SYS prompt + panel | archforge has MORE here |
| LLM provider | Ollama (local) | Claude API (subscription) | **Gap: FEAT-001** |
| Response delivery | SSE streaming | Awaits full response | **Gap: FEAT-002** |
| Persistence | PostgreSQL | localStorage | **Gap: FEAT-003/004** |
| Session history | Sessions page | None | **Gap: FEAT-005** |
| Phase download | .md per phase | None | **Gap: FEAT-006** |
| ZIP export | JSZip all phases | None | **Gap: FEAT-007** |
| Diagram export | .mmd per block | None | **Gap: FEAT-008** |
| Agent visualization | Diagram page | None | **Gap: FEAT-009** |

## Recommended Implementation Order

For minimum viable "subscription-free" ArchForge:
1. **FEAT-003** (Backend API) — foundation for everything
2. **FEAT-001** (Ollama) — primary motivation, removes subscription dependency
3. **FEAT-002** (SSE Streaming) — pairs with Ollama, much better UX
4. **FEAT-004** (PostgreSQL) — reliable persistence beyond localStorage limits

Nice-to-have (can be done independently):
5. **FEAT-005** (Session Management) — history/resume UI
6. **FEAT-006** (Phase Download) — simple, high value
7. **FEAT-007** (ZIP Export) — depends on FEAT-006
8. **FEAT-008** (Mermaid Export) — standalone, low effort
9. **FEAT-009** (Agent Visualization) — visualization, low priority
