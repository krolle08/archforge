# FEAT-002 — Server-Sent Events (SSE) Streaming

## What / Why

ArchForge currently calls the LLM and waits for the **complete response** before displaying anything. For a phase that generates 2000+ tokens of architecture documentation, that's a 15-30 second blank wait. SSE streaming delivers each token to the UI as it's generated, showing a "typewriter" effect that makes the app feel alive and responsive.

This feature adds real-time streaming output from the backend (or Ollama directly) to the frontend phase output panels.

## What ArchForge Already Has

- Phase output panels in `src/archforge.jsx` that render markdown
- `callAI()` function — **no streaming** (awaits full response via `response.json()`)
- No streaming cursor or animated output

## What's New

### Backend: SSE Response Endpoint

Replace `response.json()` with a streaming `text/event-stream` response that forwards Ollama tokens as they arrive.

### Frontend: SSE Consumer

Replace the current `await callAI()` pattern with a streaming client that appends chunks to the phase output state as they arrive.

## Required Implementation Files

```
server/
  src/
    handlers/
      phases.ts           ← SSE headers + chunked stream forwarding

frontend/
  src/
    api/
      sessions.js         ← runPhase() with EventSource / fetch ReadableStream
    components/
      PhaseOutput.jsx     ← Streaming cursor animation (blinking |)
```

## Source Files in ai_process_app

| File | What to port |
|------|-------------|
| `server/src/handlers/phases.ts` | Full SSE implementation — response headers, chunk forwarding, `[DONE]` terminator |
| `frontend/src/api/sessions.js` | `runPhase()` function — SSE consumer with onChunk/onDone/onError callbacks |
| `frontend/src/components/PhaseOutput.jsx` | Streaming cursor CSS + animation |

## SSE Backend Pattern

```typescript
// Set SSE headers
res.setHeader("Content-Type", "text/event-stream")
res.setHeader("Cache-Control", "no-cache")
res.setHeader("Connection", "keep-alive")

// Stream Ollama response
for await (const chunk of ollamaStream) {
  const text = chunk.message?.content ?? ""
  if (text) {
    res.write(`data: ${JSON.stringify({ text })}\n\n`)
  }
}
res.write("data: [DONE]\n\n")
res.end()
```

## SSE Frontend Pattern

```javascript
// Using fetch + ReadableStream (works with Vite proxy, avoids EventSource limitations)
export async function runPhase(sessionId, phaseId, onChunk, onDone, onError) {
  const response = await fetch(`/api/sessions/${sessionId}/phases/${phaseId}/run`, {
    method: "POST"
  })
  const reader = response.body.getReader()
  const decoder = new TextDecoder()

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    const lines = decoder.decode(value).split("\n")
    for (const line of lines) {
      if (line.startsWith("data: ")) {
        const payload = line.slice(6)
        if (payload === "[DONE]") { onDone(); return }
        const { text } = JSON.parse(payload)
        onChunk(text)
      }
    }
  }
}
```

## Technology Stack Additions

No new packages required if using native `fetch` + `ReadableStream`. Both are built into modern browsers and Bun/Node.

Optional: `eventsource` npm package for a cleaner EventSource abstraction.

## Dependencies

- **FEAT-003 (Backend API)** — SSE must be served from an HTTP server (cannot stream directly from frontend)
- **FEAT-001 (Ollama)** — Ollama's streaming API is what makes this valuable; works with Claude API streaming too

## Effort Estimate

**M (Medium)** — 1 day

- Backend SSE handler: 2-3 hours
- Frontend SSE consumer: 2-3 hours
- Streaming cursor CSS: 30 min
- Integration testing: 1-2 hours
- Total: ~1 day

## Notes

- Vite dev proxy must not buffer SSE — add `proxy: { '/api': { target: 'http://localhost:3001', changeOrigin: true } }` in `vite.config.js`
- React state updates must be batched carefully during streaming to avoid excessive re-renders — use `useRef` for accumulating chunks, then flush to state on `[DONE]`
- SSE connections do not support POST bodies via `EventSource` — use `fetch` with `ReadableStream` instead (as shown above)
