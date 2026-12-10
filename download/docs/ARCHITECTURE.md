# Architecture

How g4f, the API server, and this repo fit together.

## Big picture

```
                     +------------------+
                     |  Your client app |
                     |  (curl, Python,  |
                     |   JS, etc.)      |
                     +--------+---------+
                              |
                              |  HTTP (OpenAI-compatible REST)
                              v
                     +--------+---------+
                     | g4f API server   |  ← uvicorn + FastAPI
                     | (this repo)      |     bound to 0.0.0.0:8080
                     +--------+---------+
                              |
                              |  Python call (in-process)
                              v
                     +--------+---------+
                     | g4f Client       |  ← g4f.client.Client
                     | (RotatedProvider)|     picks a provider
                     +--------+---------+
                              |
                              |  HTTP (provider-specific)
                              v
                     +--------+---------+
                     | Provider adapter |  ← Pollinations, Gemini,
                     | (one of 95)      |     DuckDuckGo, ...
                     +--------+---------+
                              |
                              v
                     +------------------+
                     | Upstream API     |  ← duckduckgo.com,
                     | (the free LLM)   |     gemini.google.com,
                     +------------------+      image.pollinations.ai
```

## Component breakdown

### 1. Client app

Anything that speaks OpenAI's REST API. Doesn't have to know about
g4f at all — just point its `base_url` at the server.

### 2. g4f API server (`g4f.api`)

A FastAPI app exposing `/v1/models`, `/v1/chat/completions`,
`/v1/images/generations`, `/api-docs`, plus g4f-specific extensions.
Runs on uvicorn. This repo's `scripts/serve.sh` boots it in
background; `download/app.py serve` boots it in foreground.

The server itself is **stateless**: no database, no shared cache,
no persisted conversation history. Restart-safe — kill and restart
anytime without losing user data (there is none to lose).

Per-request state lives in `AppConfig` (a class-level singleton)
and in `Api.conversations` (a dict of conversation_id → messages,
in-memory, cleared on restart).

### 3. g4f Client (`g4f.client.Client` / `AsyncClient`)

An OpenAI-shaped client the server uses internally. You can also
use it directly in Python without the server (see
[USAGE.md](USAGE.md)). It handles:

- Provider selection (`RotatedProvider` tries providers in order)
- Async I/O (aiohttp + curl_cffi)
- Streaming (yielding chunks as they arrive)
- Tool calls (passed through to providers that support them)
- Image generation (`client.images.generate`)
- Vision input (multipart message content)
- Conversation memory (optional, opt-in via `conversation_id`)

### 4. Provider adapters (`g4f.Provider.*`)

One class per upstream API. Each adapter knows:

- The endpoint URL(s)
- The auth method (none, API key, browser cookie)
- The request shape (OpenAI-compatible? custom?)
- The response parsing (stream chunks? full JSON?)
- The model list (which models the provider offers)

The adapter inherits from one of these templates:

| Template | Use case |
| --- | --- |
| `OpenaiTemplate` | Provider exposes an OpenAI-compatible endpoint (just need URL + auth) |
| `AsyncGeneratorProvider` | Provider streams via async generator (custom parsing) |
| `AsyncProvider` | Provider returns full response (no streaming) |
| `Provider` (sync) | Synchronous provider (rare; mostly legacy) |

`Pollinations`, `Gemini`, `DuckDuckGo`, `Perplexity` all use custom
async generator providers because their APIs aren't OpenAI-shaped.

### 5. Upstream APIs

The actual LLM/image backends. g4f talks to them like a browser
would: same HTTP headers, same session cookies, same rate limits.
They're free services intended for human use; g4f automates the
browser interaction.

## Request lifecycle (chat completion)

```
1. Client sends POST /v1/chat/completions
   ↓
2. FastAPI routes to Api.chat_completions()
   ↓
3. Api parses ChatCompletionsConfig from JSON body
   ↓
4. Api picks provider:
   - From ?provider= query param (per-request)
   - Else from AppConfig.provider (server-wide default)
   - Else from "auto" (g4f rotates through all working providers)
   ↓
5. Api creates a Client(provider=...) and calls
   client.chat.completions.create(...)
   ↓
6. Client calls provider.create_async_generator(...)
   ↓
7. Provider adapter makes HTTP request to upstream
   ↓
8. Upstream returns stream chunks
   ↓
9. Provider adapter parses them into OpenAI-shaped chunks
   ↓
10. Client yields chunks to Api
    ↓
11. Api either:
    - Streams them as SSE: data: {chunk}\n\n
    - Aggregates them into a single response object
    ↓
12. Client receives final response
```

## Why so many providers fail in a clean sandbox

The default `auto` rotation includes:

- **Browser-cookie providers** (ChatGPT, GLM, Bing, DeepInfra, Pi)
  → require Chrome + cookies → fail without setup
- **API-key providers** (OpenRouter, MiniMax, Puter, Cohere)
  → require paid keys → fail without setup
- **Cloudflare-protected** (Qwen, MetaAI)
  → trigger captcha on headless access → fail intermittently
- **GPU-quota** (HuggingFace Spaces like BlackForestLabs_Flux1Dev)
  → free tier exhausted by other users → fail

So `auto` fails fast and gives you a 500. The fix is to pin a
no-auth provider explicitly. See [PROVIDERS.md](PROVIDERS.md).

## Conversation state

g4f can keep server-side conversation state per `conversation_id`:

```bash
# First request — server stores the messages
curl .../v1/chat/completions \
  -d '{"conversation_id":"abc","messages":[{"role":"user","content":"hi"}]}'

# Second request — server re-sends prior messages for you
curl .../v1/chat/completions \
  -d '{"conversation_id":"abc","messages":[{"role":"user","content":"now reply in 5 words"}]}'
```

State is in-memory only, keyed by `(conversation_id, provider)`.
Restart wipes it. Don't rely on it for production — send the full
conversation every request instead.

## Streaming implementation

For non-streaming providers, g4f wraps the full response into a
single-chunk stream so the API surface stays consistent:

```python
# pseudo-code
def create_async_generator(...):
    if provider.supports_streaming:
        async for chunk in provider.stream_upstream(...):
            yield chunk
    else:
        full = provider.full_request(...)
        yield ChatCompletionChunk(content=full, finish_reason="stop")
```

This is why streaming "always works" even when the upstream doesn't
natively stream.

## Image generation

A separate path. `client.images.generate()` calls the provider's
`create_async_generator` with `prompt=...` and the provider yields
image data:

- `PollinationsImage` returns a URL or base64 from
  `image.pollinations.ai/prompt/<encoded>?<params>`.
- `BlackForestLabs_Flux1Dev` posts to HuggingFace Spaces and waits
  for the generated image.
- `BingCreateImages` uses the Bing Image Creator with a `_U` cookie.

The client wraps the result in an OpenAI-shaped `images.generate`
response object.

## Why this repo isn't just g4f

g4f is a **library**. This repo is a **deployment of that library**
as a runnable OpenAI-compatible server. Specifically:

- g4f gives you the `Client` and the provider adapters.
- g4f ships a FastAPI app (`g4f.api.create_app`).
- This repo wraps that with:
  - A process manager (`scripts/serve.sh`) for the sandbox
  - A unified CLI launcher (`download/app.py`)
  - Curated demos (`download/demo_*.py`)
  - Comprehensive docs (`download/docs/`)
  - A live-status updater (`scripts/status_check.sh`)
  - Sensible defaults (DuckDuckGo as the no-auth provider)

You don't need this repo to use g4f — `pip install g4f[all]` gives
you everything. But this repo gives you a working, documented
deployment out of the box.

## Versioning

This repo pins `g4f==9.2.2` (verified working). When upgrading:

1. Read g4f's changelog at <https://github.com/xtekky/gpt4free/releases>.
2. Bump the version in any deployment scripts.
3. Run `python download/app.py providers --quick` to confirm providers
   still work.
4. Run `python download/remote_test.py` against the running server.
5. If anything breaks, file an issue at
   <https://github.com/OmKardile/gpt4free-server/issues>.

## Extension points

Want to extend this repo? Good places to start:

- **Add a custom provider** — see "Adding your own provider" in
  [PROVIDERS.md](PROVIDERS.md).
- **Add auth middleware** — extend `Api.security` in `g4f.api`, or
  put a custom FastAPI middleware in `download/app.py serve`.
- **Add metrics** — wrap uvicorn with `prometheus-fastapi-instrumentator`.
- **Add a web UI** — g4f ships `g4f.gui.run_gui()` for a Flask-based
  chat UI on port 8080. You can run it alongside the API server on
  a different port.

## Further reading

- g4f source: <https://github.com/xtekky/gpt4free>
- g4f docs site: <https://g4f.dev>
- g4f community Discord: see the g4f repo for the invite link
- OpenAI API reference (the spec we mirror):
  <https://platform.openai.com/docs/api-reference>
