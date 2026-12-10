# Streaming completions

Streaming lets you display tokens to the user as soon as the model
produces them, instead of waiting for the full response. g4f exposes
streaming via the OpenAI-standard `stream: true` parameter — both on
the REST API server and in the Python client.

## How it works

When you pass `stream: true`, the server keeps the HTTP connection
open and writes Server-Sent Events (SSE) chunks. Each chunk has the
shape of an OpenAI `chat.completion.chunk` object with a `delta` field
holding the incremental content. The final chunk has
`finish_reason: "stop"` and (often) an empty `delta.content`. The
stream ends with `data: [DONE]`.

## REST API — curl

```bash
curl -N http://localhost:8080/v1/chat/completions \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{
        "model": "auto",
        "stream": true,
        "messages": [{"role": "user", "content": "Count 1 to 5."}]
      }'
```

`-N` (`--no-buffer`) is essential — without it, curl waits to buffer
the whole response and you lose the streaming UX.

Sample output (truncated):

```
data: {"id":"chatcmpl-abc","object":"chat.completion.chunk","created":1796848972,"model":"auto","provider":"DuckDuckGo","choices":[{"index":0,"delta":{"role":"assistant","content":"1"},"finish_reason":null}]}

data: {"id":"chatcmpl-abc","object":"chat.completion.chunk","created":1796848972,"model":"auto","provider":"DuckDuckGo","choices":[{"index":0,"delta":{"content":","},"finish_reason":null}]}

data: {"id":"chatcmpl-abc","object":"chat.completion.chunk","created":1796848972,"model":"auto","provider":"DuckDuckGo","choices":[{"index":0,"delta":{"content":"2"},"finish_reason":null}]}

...

data: {"id":"chatcmpl-abc","object":"chat.completion.chunk","created":1796848972,"model":"auto","provider":"DuckDuckGo","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}

data: [DONE]
```

## Python — OpenAI SDK

```python
from openai import OpenAI

client = OpenAI(base_url="http://localhost:8080/v1", api_key="any")

stream = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "Tell me a short story."}],
    stream=True,
)
for chunk in stream:
    delta = chunk.choices[0].delta.content
    if delta:
        print(delta, end="", flush=True)
print()
```

The SDK handles SSE parsing and `data: [DONE]` detection for you.

## Python — g4f client directly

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

## Async Python — g4f AsyncClient

```python
import asyncio
from g4f.client import AsyncClient

async def main():
    client = AsyncClient()
    stream = await client.chat.completions.create(
        model="auto",
        messages=[{"role": "user", "content": "hi"}],
        stream=True,
    )
    async for chunk in stream:
        delta = chunk.choices[0].delta.content
        if delta:
            print(delta, end="", flush=True)
    print()

asyncio.run(main())
```

## JavaScript / Node.js

```js
import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "http://localhost:8080/v1",
  apiKey: "any",
});

const stream = await client.chat.completions.create({
  model: "auto",
  messages: [{ role: "user", content: "Tell me a story." }],
  stream: true,
});

for await (const chunk of stream) {
  const delta = chunk.choices[0]?.delta?.content;
  if (delta) process.stdout.write(delta);
}
console.log();
```

## Browser — fetch + ReadableStream

```html
<!doctype html>
<html><body>
<pre id="out"></pre>
<script>
const body = {
  model: "auto",
  stream: true,
  messages: [{ role: "user", content: "Tell me a story." }],
};
fetch("http://localhost:8080/v1/chat/completions", {
  method: "POST",
  headers: { "Authorization": "Bearer any", "Content-Type": "application/json" },
  body: JSON.stringify(body),
}).then(async (resp) => {
  const reader = resp.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop();
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const data = line.slice(6);
      if (data === "[DONE]") return;
      try {
        const chunk = JSON.parse(data);
        const delta = chunk.choices[0]?.delta?.content;
        if (delta) document.getElementById("out").textContent += delta;
      } catch (e) { /* ignore */ }
    }
  }
});
</script>
</body></html>
```

## Server-sent events wire format

Each line of the response body is either:

- `data: <json>\n\n` — a chunk
- `data: [DONE]\n\n` — end of stream

The JSON shape (OpenAI-compatible):

```json
{
  "id": "chatcmpl-...",
  "object": "chat.completion.chunk",
  "created": 1796848972,
  "model": "auto",
  "provider": "DuckDuckGo",
  "choices": [{
    "index": 0,
    "delta": {
      "role": "assistant",
      "content": "Hello"
    },
    "finish_reason": null
  }]
}
```

The first chunk usually has `role: "assistant"` and an empty or
short `content`. Subsequent chunks have only `content` deltas. The
last chunk has `finish_reason: "stop"` and an empty `delta`.

## Provider support

| Provider | Streaming support |
| --- | --- |
| `DuckDuckGo` | yes (token-by-token) |
| `Gemini` | yes |
| `Perplexity` | yes |
| `Pollinations` | partial (some endpoints return full text) |
| `Yqcloud` | yes |
| `G4FSpace` | yes |

If a provider doesn't natively stream, g4f wraps its response into
a single-chunk stream so the API surface stays consistent.

## Timeouts

Streaming requests can stay open for a long time. Set
`stream_timeout` (server-side) or pass `timeout` to the client:

```python
stream = client.chat.completions.create(
    model="auto",
    messages=[...],
    stream=True,
    timeout=120,  # seconds
)
```

The default `stream_timeout` is 120s. Override server-wide with:

```bash
export G4F_STREAM_TIMEOUT=300   # 5 minutes
bash scripts/serve.sh restart
```

## Common gotchas

- **`curl` buffers by default.** Always use `curl -N` (or
  `--no-buffer`) for streaming requests.
- **The first chunk can be slow.** Some providers (Gemini, DuckDuckGo)
  take 5-30s to produce the first token, then stream quickly.
- **`data: [DONE]` is not always sent.** Some providers close the
  stream without a sentinel; rely on `finish_reason: "stop"` and
  connection close instead.
- **Empty deltas are normal.** Some chunks have `delta: {}` with no
  content — they're keepalives or signal-only chunks. Filter them
  out with `if delta.content:`.
- **One chunk can contain multiple tokens.** Don't assume one chunk =
  one token; treat `delta.content` as a string of zero or more tokens.
