# FEAT-001 — Ollama Local LLM Integration

## What / Why

Replace (or supplement) the Claude API subscription with **Ollama**, a local LLM inference server that runs open-source models (llama3, mistral, qwen, etc.) entirely on the user's machine inside a Docker container. No cloud account, no API key, no per-token cost.

ArchForge currently calls `https://api.anthropic.com/v1/messages` for every agent step. Implementing this feature routes those calls to `http://localhost:11434/api/chat` instead, making the app fully offline-capable.

## What ArchForge Already Has

- `callAI()` in `src/archforge.jsx` — central AI call function (proxied Claude API call)
- System prompt + user prompt pattern — matches Ollama's message format exactly
- Vite proxy in `vite.config.js` that forwards `/anthropic` to Claude

## What's New

The new call path is identical in shape (system + user message → text response) but targets Ollama instead of Claude. The main difference: Ollama uses a streaming `/api/chat` endpoint and does **not** support Anthropic's `banthropic-beta` headers or `thinking` blocks.

## Required Implementation Files

```
server/
  src/
    services/
      llm.ts            ← LLM abstraction layer (Ollama | Claude | future)
    config/
      llm.config.ts     ← OLLAMA_URL, OLLAMA_MODEL, fallback settings
.env
  OLLAMA_URL=http://localhost:11434
  OLLAMA_MODEL=llama3
docker/
  docker-compose.infra.yml  ← Ollama service definition
```

> If implementing without a backend (FEAT-003), Ollama can alternatively be called directly from the frontend via a local proxy, but this requires either disabling CORS or a lightweight proxy server (e.g., Caddy/Nginx).

## Source Files in ai_process_app

| File | What to port |
|------|-------------|
| `server/src/handlers/phases.ts` | Ollama streaming call implementation (lines ~40-90) |
| `server/.env.example` | Environment variable names |
| `docker/docker-compose.infra.yml` | Ollama Docker service definition |
| `server/src/data/phases.ts` | System prompt structure (role-based) |

## Ollama API Call Pattern

```typescript
// POST http://localhost:11434/api/chat
const response = await fetch(`${OLLAMA_URL}/api/chat`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    model: OLLAMA_MODEL,         // e.g. "llama3"
    stream: true,                // token-by-token streaming
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage }
    ]
  })
})
```

Response is NDJSON (one JSON object per line): `{"message":{"content":"token"},"done":false}`

## Technology Stack Additions

| Package | Version | Purpose |
|---------|---------|---------|
| `ollama` (optional SDK) | latest | Type-safe Ollama client (or use raw fetch) |
| Docker | existing | Ollama container runtime |
| `ollama/ollama` image | latest | Local LLM inference server |

## Dependencies

- **FEAT-003 (Backend API)** — recommended: Ollama calls should go through the backend to keep the API key/URL server-side and avoid CORS. Can be done without it via Vite proxy, but less clean.
- FEAT-002 (SSE Streaming) — pairs naturally with Ollama's streaming API

## Effort Estimate

**M (Medium)** — 1-2 days

- Docker Compose addition: 30 min
- LLM abstraction service: 2-3 hours
- Replacing `callAI()` or wiring new backend handler: 2-3 hours
- Testing with local model: 1-2 hours
- Total: ~1 day focused work

## Model Recommendations

| Model | Size | Good for |
|-------|------|---------|
| `llama3` | 4.7 GB | General SDD content, reliable |
| `llama3:8b-instruct` | 4.7 GB | Instruction-following (recommended) |
| `mistral` | 4.1 GB | Faster, good for shorter outputs |
| `qwen2.5-coder` | 4.7 GB | Technical/architecture tasks |
| `deepseek-r1:8b` | 4.9 GB | Reasoning-heavy phases |

Pull model before running: `docker exec -it ollama ollama pull llama3`

## Notes

- Ollama does **not** support interleaved thinking (Anthropic beta feature) — remove `banthropic-beta` headers
- Context window varies by model (llama3: 8192 tokens) — may need to trim cumulative context for later phases
- Ollama must be running before the app starts; add a health check in startup script
