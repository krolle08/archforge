# FEAT-004 — PostgreSQL Persistence

## What / Why

ArchForge currently stores all session data in **localStorage** — a browser-local, size-limited (~5 MB), single-device store. This means:
- Sessions are lost when clearing browser data
- No access from another device or browser
- Large phase outputs (10+ KB each × 15 phases) may hit storage limits
- No server-side querying, filtering, or analytics

Replacing localStorage with PostgreSQL gives reliable, queryable, multi-device persistence. Combined with the backend (FEAT-003), sessions become durable records.

## What ArchForge Already Has

- localStorage-based persistence in `src/archforge.jsx`:
  - `window.storage.setItem(`af_sf:${projectId}`, JSON.stringify(data))`
  - `window.storage.getItem()` for loading
  - Project structure: `{ id, name, description, outputs, stepStatus, metaInsights, activePhase, activeStep, created, updated }`

## What's New

Two PostgreSQL tables replace the localStorage project structure:
- `Session` — top-level project (id, title, description, status, currentStep, timestamps)
- `PhaseOutput` — one row per completed step (sessionId, stepId, stepName, output, status)

## Database Schema (Prisma)

```prisma
// server/prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Session {
  id           String        @id @default(cuid())
  title        String
  description  String
  status       String        @default("pending")  // pending|running|paused|completed|failed
  currentStep  Int           @default(0)           // 0-14 (15 SpecForge steps)
  activePhase  Int           @default(0)           // 0-2 (3 phases)
  createdAt    DateTime      @default(now())
  updatedAt    DateTime      @updatedAt
  steps        StepOutput[]
}

model StepOutput {
  id        String   @id @default(cuid())
  sessionId String
  stepId    String                           // e.g. "business-context"
  stepName  String                           // e.g. "Business Context"
  output    String                           // Full markdown output from LLM
  status    String   @default("pending")     // pending|running|done|failed
  createdAt DateTime @default(now())
  session   Session  @relation(fields: [sessionId], references: [id], onDelete: Cascade)

  @@unique([sessionId, stepId])
}
```

Note: Naming uses `Step`/`StepOutput` to match ArchForge's "steps" vocabulary (vs. ai_process_app's "phases").

## Required Implementation Files

```
server/
  prisma/
    schema.prisma           ← Schema above
  src/
    lib/
      prisma.ts             ← Prisma client singleton
docker/
  docker-compose.infra.yml  ← PostgreSQL 16 service
.env
  DATABASE_URL=postgresql://app:app@localhost:5432/archforge
```

## Source Files in ai_process_app

| File | What to port |
|------|-------------|
| `server/prisma/schema.prisma` | Schema structure (adapt field names to archforge vocabulary) |
| `server/src/lib/prisma.ts` (if exists) or handlers import | Prisma client usage pattern |
| `docker/docker-compose.infra.yml` | PostgreSQL service definition |
| `server/src/handlers/sessions.ts` | DB query patterns (findMany, findUnique, upsert, update) |

## Docker Compose Addition

```yaml
# docker/docker-compose.infra.yml
services:
  postgres:
    image: postgres:16
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: app
      POSTGRES_DB: archforge
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app -d archforge"]
      interval: 5s
      timeout: 5s
      retries: 5

volumes:
  pgdata:
```

## Migration from localStorage

When implementing, the backend should expose an `importSession` endpoint or migration script that reads the localStorage structure and imports existing projects into PostgreSQL. This prevents data loss for current users.

localStorage key pattern: `af_sf:{projectId}` → Session + StepOutput records

## Technology Stack Additions

| Package | Purpose |
|---------|---------|
| `prisma` 6.x | ORM + migration runner |
| `@prisma/client` | Generated type-safe DB client |
| `postgresql:16` (Docker) | Database server |

## Dependencies

- **FEAT-003 (Backend API)** — Prisma runs server-side; the backend is where DB queries happen

## Effort Estimate

**L (Large)** — 1.5-2 days (once backend exists)

- Schema design + Prisma setup: 2-3 hours
- Docker Compose PostgreSQL service: 30 min
- DB query integration in handlers: 3-4 hours
- Frontend: replace localStorage calls with API calls: 3-4 hours
- Migration script for existing localStorage data: 1-2 hours
- Total: 1.5-2 days

## Notes

- Run `bunx prisma db push` to apply schema to a local DB during development
- Run `bunx prisma generate` after schema changes to regenerate the client
- Use `@@unique([sessionId, stepId])` constraint to safely upsert step outputs
- PostgreSQL must be healthy before backend starts — add `depends_on` with `condition: service_healthy` in docker-compose if running full stack in Docker
