# Usage guide

Full Python API for the g4f client. All examples assume
`pip install -U "g4f[all]"`.

## 1. Synchronous client

The simplest path. `Client` exposes an OpenAI-style surface.

```python
from g4f.client import Client

client = Client()
response = client.chat.completions.create(
    model="auto",
    messages=[
        {"role": "system", "content": "You answer in 10 words or less."},
        {"role": "user", "content": "What is entropy?"},
    ],
)
print(response.choices[0].message.content)
print(f"model={response.model} provider={getattr(response, 'provider', None)}")
```

`model="auto"` asks g4f to pick a working provider. To pin a model
string instead, pass e.g. `model="gpt-4o-mini"` or
`model="gemini-3-flash"`. To pin a **provider** (more reliable), pass
`provider=`:

```python
import g4f
from g4f.client import Client

client = Client(provider=g4f.Provider.DuckDuckGo)
response = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "ping"}],
)
```

## 2. Async client

`AsyncClient` is the non-blocking variant. Use `await` on every call
and run multiple prompts concurrently with `asyncio.gather`.

```python
import asyncio
from g4f.client import AsyncClient

async def one(client, prompt):
    resp = await client.chat.completions.create(
        model="auto",
        messages=[{"role": "user", "content": prompt}],
    )
    return resp.choices[0].message.content

async def main():
    client = AsyncClient()
    prompts = ["What is 2+2?", "Capital of Japan?", "Largest planet?"]
    results = await asyncio.gather(*[one(client, p) for p in prompts])
    for p, r in zip(prompts, results):
        print(p, "→", r)

asyncio.run(main())
```

Throughput tip: g4f providers each have their own rate limits. With
async, you can hit several providers concurrently — e.g. one request
to DuckDuckGo, one to Gemini, one to Pollinations in parallel.

## 3. Streaming

Pass `stream=True` to get an async generator that yields token
chunks as they arrive. Same shape as OpenAI's streaming response.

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
print()
```

Each `chunk` is an object with `.choices[0].delta.content` and
`.choices[0].finish_reason` (the last chunk has `finish_reason="stop"`).

See [STREAMING.md](STREAMING.md) for the full streaming guide.

## 4. Multi-turn conversations

g4f is stateless — the server doesn't remember previous turns. You
send the entire conversation every time, just like the OpenAI API:

```python
messages = [
    {"role": "system", "content": "You are a helpful coding assistant."},
    {"role": "user", "content": "What is Python?"},
    {"role": "assistant", "content": "Python is a high-level programming language."},
    {"role": "user", "content": "Show me a hello world."},
]
response = client.chat.completions.create(model="auto", messages=messages)
print(response.choices[0].message.content)
```

## 5. Choosing a model vs choosing a provider

- **`model="auto"`** — let g4f route. It tries providers in a
  priority order and falls back on failure. Default for most users.
- **`model="gpt-4o-mini"`** (or any model string) — g4f routes to
  providers that expose that model. May still rotate among them.
- **`provider=g4f.Provider.X`** — pin a single backend. Most reliable
  for predictable behaviour. Combine with `model="auto"` to use the
  provider's default model, or pin both.

See [PROVIDERS.md](PROVIDERS.md) for the full list and which to use
when.

## 6. Tool calls (function calling)

Some providers (OpenAI-compatible ones, GLM, Gemini, etc.) support
function calling through the `tools` parameter:

```python
tools = [{
    "type": "function",
    "function": {
        "name": "get_weather",
        "description": "Get the weather for a city",
        "parameters": {
            "type": "object",
            "properties": {"city": {"type": "string"}},
            "required": ["city"],
        },
    },
}]
response = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "What's the weather in Tokyo?"}],
    tools=tools,
)
# response.choices[0].message.tool_calls[0].function.name == "get_weather"
```

Tool support is provider-specific — not every backend implements it.
The `auto` router picks a provider that supports tools if available.

## 7. Vision / image input

Some providers (Gemini, Nvidia Nemotron) accept images in the
message content:

```python
import base64, requests

img_url = "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Cat03.jpg/240px-Cat03.jpg"
img_b64 = base64.b64encode(requests.get(img_url).content).decode()

response = client.chat.completions.create(
    model="auto",
    messages=[{
        "role": "user",
        "content": [
            {"type": "text", "text": "What's in this image?"},
            {"type": "image_url",
             "image_url": {"url": f"data:image/jpeg;base64,{img_b64}"}},
        ],
    }],
)
print(response.choices[0].message.content)
```

See [PROVIDERS.md](PROVIDERS.md) for which providers support vision.

## 8. Error handling

g4f providers fail frequently (rate limits, network, captcha). Wrap
calls in try/except and fall back to another provider:

```python
import g4f
from g4f.client import Client

providers = [g4f.Provider.DuckDuckGo, g4f.Provider.Gemini, g4f.Provider.Perplexity]
for p in providers:
    try:
        client = Client(provider=p)
        resp = client.chat.completions.create(
            model="auto",
            messages=[{"role": "user", "content": "hi"}],
            timeout=30,
        )
        text = resp.choices[0].message.content
        if text:
            print(f"[{p.__name__}] {text}")
            break
    except Exception as exc:
        print(f"[{p.__name__}] failed: {exc}")
```

Common exceptions:

| Exception | Meaning |
| --- | --- |
| `MissingAuthError` | provider needs an API key or browser cookie |
| `PaymentRequiredError` | free quota exhausted |
| `RateLimitError` | too many requests; back off |
| `ResponseStatusError` | upstream returned non-2xx |
| `CloudflareError` | provider has a captcha; needs browser auth |
| `RuntimeError: Google Chrome / Chromium / Edge executable not found` | install Chrome or skip this provider |

## 9. Logging / debugging

Set the `G4F_DEBUG=1` env var to enable verbose g4f logs:

```bash
G4F_DEBUG=1 python download/app.py chat "hi"
```

Or in Python:

```python
import logging
logging.basicConfig(level=logging.DEBUG)
```
