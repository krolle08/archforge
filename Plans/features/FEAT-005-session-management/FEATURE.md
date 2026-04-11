# FEAT-005 — Session Management UI

## What / Why

ArchForge has a project-resume flow (SfHome shows saved localStorage projects) but no dedicated session history page. Adding a Sessions page gives users:
- A list of all past SDD sessions (newest first)
- Status at a glance (pending, running, paused, completed, failed)
- One-click resume of paused or in-progress sessions
- View completed sessions and their outputs without re-running

## What ArchForge Already Has

- `SfHome` component — shows up to N recent projects from localStorage, allows resuming by clicking
- Project status stored as `stepStatus` map per step
- No list/filter/search of sessions

## What's New

A dedicated `SessionsPage` (or panel within ArchForge) that:
1. Fetches sessions from the backend API (`GET /api/sessions`)
2. Displays them in a list with status badges, timestamps, and step progress
3. Allows resuming paused sessions (`PATCH /api/sessions/:id/resume`)
4. Links to the runner page with the session pre-loaded

## Required Implementation Files

```
frontend/
  src/
    pages/
      SessionsPage.jsx        ← New sessions list page
    components/
      SessionCard.jsx         ← Single session list item
      StatusBadge.jsx         ← Colored badge: pending|running|paused|completed|failed
    api/
      sessions.js             ← API client functions (listSessions, getSession, resumeSession)
```

## Session List API Response Shape

```json
[
  {
    "id": "clx...",
    "title": "My SaaS Platform",
    "description": "A multi-tenant SaaS...",
    "status": "paused",
    "currentStep": 7,
    "activePhase": 1,
    "createdAt": "2026-04-08T10:00:00Z",
    "updatedAt": "2026-04-08T14:30:00Z",
    "_count": { "steps": 7 }
  }
]
```

## Source Files in ai_process_app

| File | What to port |
|------|-------------|
| `frontend/src/pages/SessionsPage.jsx` | Sessions list + resume logic |
| `frontend/src/api/sessions.js` | `listSessions()`, `getSession()`, `pauseSession()`, `resumeSession()` |
| `server/src/handlers/sessions.ts` | Backend: listSessions (newest first), pauseSession, resumeSession |

## Component Breakdown

### SessionsPage
- Fetches `GET /api/sessions` on mount
- Renders list of `SessionCard` components
- Empty state: "No sessions yet. Start a new SDD session."
- Loading state: skeleton or spinner

### SessionCard
- Title + description (truncated)
- Status badge (color-coded)
- Step progress: "7 / 15 steps complete"
- Created/updated timestamps (relative: "2 hours ago")
- Actions: "Resume" (if paused/running), "View" (if completed)

### StatusBadge Colors (from ai_process_app palette)
```
pending   → gray
running   → blue (animated pulse)
paused    → amber
completed → green
failed    → red
```

## Navigation Integration

Add navigation tab/link to existing ArchForge top bar:
- "New" → SfHome (project creation)
- **"Sessions"** → SessionsPage (new)
- "Workbench" → existing workbench tools

## Technology Stack Additions

No new packages required — uses existing React + fetch.

## Dependencies

- **FEAT-003 (Backend API)** — Sessions are served from the backend
- **FEAT-004 (PostgreSQL)** — Sessions must be persisted server-side

## Effort Estimate

**M (Medium)** — 1-1.5 days

- SessionsPage component: 3-4 hours
- SessionCard + StatusBadge components: 1-2 hours
- API client functions: 1 hour
- Navigation integration: 1 hour
- Total: 1-1.5 days

## Notes

- The `SfHome` project-resume functionality becomes redundant once this feature is implemented — consider replacing it rather than keeping both
- Add pagination or virtual scrolling if expecting many sessions (50+)
- Session deletion is not in ai_process_app's implementation but worth adding: `DELETE /api/sessions/:id` (cascades to StepOutput via Prisma schema)
