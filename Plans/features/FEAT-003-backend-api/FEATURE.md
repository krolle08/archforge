# FEAT-003 — Express Backend API

## What / Why

ArchForge is currently a **pure frontend SPA** — all logic runs in the browser, secrets are exposed via Vite proxy, and there's no server-side coordination. Adding an Express/TypeScript backend enables:

1. Keeping LLM API keys (Ollama URL, future providers) server-side and out of browser bundles
2. Serving SSE streaming responses (FEAT-002)
3. Persisting sessions to a real database (FEAT-004)
4. Enabling multi-user or multi-device access (future)

This is the **foundational feature** that unlocks FEAT-001, FEAT-002, FEAT-004, and FEAT-005.

## What ArchForge Already Has

- Vite dev proxy in `vite.config.js` that forwards `/anthropic` → Claude API (effectively a basic proxy)
- `callAI()` function in the frontend that constructs API calls
- No dedicated backend server

## What's New

A full Express + TypeScript backend with:
- REST endpoints for session and phase management
- LLM call proxying (Ollama or Claude) with SSE streaming
- Request validation via Zod
- Structured logging via Pino
- Prisma ORM ready for PostgreSQL (FEAT-004)

## Required Implementation Files

```
server/
  package.json              ← Bun + Express + TypeScript dependencies
  tsconfig.json             ← TypeScript compiler config
  .env.example              ← OLLAMA_URL, DATABASE_URL, PORT
  prisma/
    schema.prisma           ← Database schema (Session, PhaseOutput)
  src/
    index.ts                ← Express app setup + server start
    routes/
      index.ts              ← Route registration
    handlers/
      sessions.ts           ← Session CRUD (create, list, get, pause, resume)
      phases.ts             ← Phase execution with SSE streaming
    middleware/
      logger.ts             ← Pino request logging
      validate.ts           ← Zod schema validation middleware
    data/
      phases.ts             ← Phase definitions (id, name, agentRole, systemPrompt)
    types/
      index.ts              ← SessionStatus, PhaseStatus, CreateSessionBody, etc.
    config/
      index.ts              ← Env var loading + validation
```

## API Endpoints

```
POST   /api/sessions                          Create new SDD session
GET    /api/sessions                          List all sessions (newest first)
GET    /api/sessions/:id                      Get session + all phase outputs
PATCH  /api/sessions/:id/pause               Pause session
PATCH  /api/sessions/:id/resume              Resume session
POST   /api/sessions/:id/phases/:phaseId/run  Run phase (SSE stream)
```

## Source Files in ai_process_app

| File | What to port |
|------|-------------|
| `server/src/index.ts` | Express setup, CORS, middleware wiring |
| `server/src/routes/index.ts` | Route definitions |
| `server/src/handlers/sessions.ts` | Session CRUD handlers |
| `server/src/handlers/phases.ts` | Phase execution + SSE |
| `server/src/middleware/logger.ts` | Pino logger |
| `server/src/middleware/validate.ts` | Zod validation middleware |
| `server/src/types/index.ts` | TypeScript types |
| `server/package.json` | Dependencies list |
| `server/tsconfig.json` | TypeScript config |

## Technology Stack Additions

| Package | Purpose |
|---------|---------|
| `express` 4.x | HTTP server framework |
| `typescript` 5.x | Type safety |
| `pino` + `pino-pretty` | Structured logging |
| `zod` 3.x | Runtime validation |
| `prisma` 6.x | Database ORM (for FEAT-004) |
| `@types/express` | TypeScript types for Express |
| `cors` | Cross-origin requests from Vite frontend |

## Dependencies

- None — this is the foundation feature

## Effort Estimate

**L (Large)** — 2-3 days

- Project scaffold + package.json: 1 hour
- Express setup + routes: 2-3 hours
- Session handlers (CRUD): 3-4 hours
- Phase handler + SSE: 3-4 hours (see FEAT-002)
- Middleware (logger, validate): 1-2 hours
- Phase definitions port from archforge: 2-3 hours
- Integration with Vite proxy: 30 min
- Total: 2-3 days

## Notes

- Port the 15 SpecForge step system prompts from `SF_PROMPTS` (archforge.jsx) into `server/src/data/phases.ts` — this is the most time-consuming mapping task
- Workbench tools can remain frontend-only initially; only SpecForge pipeline needs backend
- Vite config update: change proxy from `/anthropic → Claude` to `/api → http://localhost:3001`
- Development command: run backend and frontend in separate terminals (or use `concurrently`)
