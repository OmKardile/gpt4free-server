# gpt4free (g4f) — implementation

Working implementation of [xtekky/gpt4free](https://github.com/xtekky/gpt4free)
v9.2.2 — the community-maintained aggregator that exposes many free
LLM and media-generation backends behind an OpenAI-compatible Python
client and FastAPI server.

## What is g4f

`g4f` aggregates 95+ provider adapters (Pollinations, Gemini,
DuckDuckGo, Perplexity, KiloCode, Yqcloud, BlackForestLabs Flux,
BingCreateImages, HuggingFace Spaces, ...). You call them all through
one OpenAI-style surface (`g4f.client.Client`) and the library handles
provider selection, retry, browser-cookie auth for providers that
need it, and OpenAI-compatible REST serving.

## Install

```bash
pip install -U "g4f[all]"      # already done in this project
```

Verified with `g4f==9.2.2` on Python 3.12.

## Files in this implementation

| File | What it does |
| --- | --- |
| `app.py` | Unified launcher CLI — see subcommands below. |
| `demo_chat_sync.py` | One synchronous chat completion via `Client`. |
| `demo_chat_async.py` | `AsyncClient` running several prompts concurrently. |
| `demo_chat_stream.py` | Streaming completion (`stream=True`). |
| `demo_image.py` | Image generation via `PollinationsImage` (flux), saved as PNG. |
| `demo_providers.py` | Probes every installed provider, reports which ones actually work. |
| `demo_api_server.py` | Boots g4f's FastAPI app — OpenAI-compatible REST server. |

## Quick start

```bash
# Single chat completion (auto picks a working provider)
python app.py chat "Reply in 6 words: what is python?"

# Run three prompts concurrently with the AsyncClient
python app.py async "q1: 2+2?" "q2: capital of Japan?" "q3: largest planet?"

# Stream a completion as the model produces tokens
python app.py stream "List 3 colors, comma-separated, on one line."

# Generate an image (Pollinations free tier: 1 image / 45s / IP)
python app.py image "a white siamese cat sitting on a windowsill"

# See which providers actually work from this environment
python app.py providers --quick

# Boot the OpenAI-compatible REST API on port 8080
python app.py serve --port 8080
```

Each demo can also be run standalone: `python demo_chat_sync.py`,
`python demo_image.py --prompt "..."`, etc.

## Using the REST API server

```bash
python app.py serve --port 8080
```

Point any OpenAI-compatible client at `http://localhost:8080/v1`:

```bash
# List models
curl http://localhost:8080/v1/models -H "Authorization: Bearer any"

# Chat completion
curl http://localhost:8080/v1/chat/completions \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{"model":"auto","messages":[{"role":"user","content":"hi"}]}'
```

Swagger docs at `http://localhost:8080/api-docs`.

## Code patterns

### Synchronous

```python
from g4f.client import Client

client = Client()
response = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "Hello, how are you?"}],
)
print(response.choices[0].message.content)
print(response.model, getattr(response, "provider", None))
```

### Async (concurrent requests)

```python
import asyncio
from g4f.client import AsyncClient

async def main():
    client = AsyncClient()
    resp = await client.chat.completions.create(
        model="auto",
        messages=[{"role": "user", "content": "Explain entropy briefly."}],
    )
    print(resp.choices[0].message.content)

asyncio.run(main())
```

### Streaming

```python
from g4f.client import Client

client = Client()
stream = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "Write a haiku about Linux."}],
    stream=True,
)
for chunk in stream:
    delta = chunk.choices[0].delta.content
    if delta:
        print(delta, end="", flush=True)
```

### Pinning a specific provider

```python
import g4f
from g4f.client import Client

client = Client(provider=g4f.Provider.Pollinations)
response = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "ping"}],
)
```

### Image generation

```python
import base64
import g4f
from g4f.client import Client

client = Client(provider=g4f.Provider.PollinationsImage)
resp = client.images.generate(
    model="flux",
    prompt="a white siamese cat",
    response_format="b64_json",
)
with open("cat.png", "wb") as f:
    f.write(base64.b64decode(resp.data[0].b64_json))
```

## What actually works in this sandbox

Tested 2026-12-10. From a sandboxed Python 3.12 environment without
a Chrome browser and without third-party API keys, the working
chat providers are:

- `Pollinations` (fast, 0.1s)
- `Yqcloud` (0.4s)
- `Perplexity` (3.7s)
- `Gemini` (~33s, full response)
- `DuckDuckGo` (~47s)
- `G4FSpace` (g4f.dev routed — sometimes rate-limited)

`auto` mode rotates through these. Other providers fail because they
need a Chrome browser (ChatGPT, GLM, DeepInfra, Pi), a third-party
API key (OpenRouter, MiniMax, Puter, CohereForAI), Hugging Face auth
(BlackForestLabs Flux), or browser-cookie extraction
(MetaAIAccount, WhiteRabbitNeo).

For images, `PollinationsImage` is the only no-auth image provider
currently working, and it enforces a 1-image-per-45-seconds-per-IP
rate limit. The `demo_image.py` script retries through that limit.

## Notes & caveats

- g4f's free providers come and go; if `auto` fails, run
  `python demo_providers.py` to see what's live.
- For production use, get a [Pollinations API key](https://pollinations.ai)
  or a [g4f.dev membership](https://g4f.dev/members.html) and pass it
  via the `api_key` argument to `Client(...)` or as `G4F_API_KEY`.
- Many providers want Chrome/Chromium for browser-based auth — install
  it (or set `BROWSER_USER_DATA_DIR` to a profile dir with cookies)
  to unlock ChatGPT, GLM, Bing, etc.
- This implementation focuses on the public, no-auth paths so the
  demos run out of the box.

## Reference

- Source: <https://github.com/xtekky/gpt4free>
- Package: <https://pypi.org/project/g4f/> (`pip install g4f[all]`)
- Docs / playground: <https://g4f.dev>
