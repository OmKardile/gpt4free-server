# Troubleshooting

Common errors and how to fix them, ordered by frequency.

---

## Server won't start

### `Address already in use: 0.0.0.0:8080`

Another process is on port 8080.

```bash
# Find it
ss -tlnp | grep ':8080'   # or: lsof -i :8080
# Kill it or pick a different port:
G4F_PORT=8081 bash scripts/serve.sh start
```

### `ModuleNotFoundError: No module named 'g4f'`

You're not in the venv that has g4f installed.

```bash
source .venv/bin/activate    # or whichever venv has g4f
pip install -U "g4f[all]"
python download/app.py serve --port 8080
```

### `cannot import name 'create_app' from 'g4f.api'`

Old g4f version. The `create_app` factory was added in 0.3.x.

```bash
pip install -U "g4f[all]"
```

### `primp` / `curl_cffi` build error on install

These wheels need Rust to build from source. Either:

```bash
# Easy: upgrade pip + use only-binary
pip install -U pip
pip install --only-binary :all: curl_cffi primp

# Hard: install Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.sh | sh
source $HOME/.cargo/env
pip install -U "g4f[all]"
```

### `onnxruntime` wheel not found

Old glibc. Either upgrade your distro or:

```bash
pip install --only-binary :all: onnxruntime
```

---

## Chat returns `"Request execution failed"`

The most common error. It means **every** provider in the rotation
failed. Causes:

### All providers rate-limited

```json
{"error": {"message": "Request execution failed"}, "model": "auto"}
```

Check the server log (`scripts/g4f.err`):

```
RetryProviderError: RetryProvider failed:
ChatGPT: RuntimeError: Chrome not found
OpenRouterFree: PaymentRequiredError: Error 402: No cake credits
Pollinations: PaymentRequiredError: Error 402
...
```

**Fix**: pin a working provider explicitly.

```bash
curl "http://localhost:8080/v1/chat/completions?provider=DuckDuckGo" ...
```

Or set a default provider:

```bash
G4F_PROVIDER=DuckDuckGo bash scripts/serve.sh restart
```

### Provider needs auth

```
MissingAuthError: Add a "api_key"
```

Some providers (OpenRouter, MiniMax, Puter) need a real API key.

**Fix**: set `G4F_API_KEY` or use a no-auth provider (DuckDuckGo,
Gemini, Perplexity, Pollinations).

### Provider needs Chrome

```
RuntimeError: Google Chrome / Chromium / Edge executable not found
```

ChatGPT, GLM, Bing, DeepInfra, Pi need Chrome installed.

**Fix**: install Chrome, **or** stick with no-auth providers, **or**
use a [g4f.dev membership](https://g4f.dev/members.html).

---

## Image returns `"Unexpected content type: application/json"`

PollinationsImage rate limit (1 image / 45s / IP).

```
Exception: Unexpected content type: application/json; charset=utf-8
# or:
MissingAuthError: Response 402: Free limit reached: 1 image every 45
seconds per IP. Retry after 3s, or get unlimited images with a
Pollinations API key at https://enter.pollinations.ai/?ref=image
```

**Fix**:

1. Wait 45 seconds between requests, **or**
2. Get a Pollinations API key at <https://pollinations.ai> and set
   `G4F_API_KEY` before starting the server.

The bundled `demo_image.py` already retries through this with a 50s
sleep — copy that pattern in your own code.

---

## Streaming is not actually streaming (everything arrives at once)

Likely cause: `curl` is buffering the response.

**Fix**: use `curl -N` (or `--no-buffer`):

```bash
curl -N http://localhost:8080/v1/chat/completions ...
```

In Python with the OpenAI SDK, streaming "just works" — the SDK
handles SSE parsing natively.

In a browser with `fetch`, you must consume the `ReadableStream`
yourself; see the example in [STREAMING.md](STREAMING.md).

---

## Slow first token

Some providers (Gemini, DuckDuckGo) take 5-30s to emit the first
token, then stream the rest quickly. This is the provider warming up
— g4f can't fix it.

**Workarounds**:

- Pin a faster provider (`Pollinations` for sub-second first token,
  `Yqcloud` for sub-second full response).
- Increase the timeout if you're hitting it:
  ```bash
  G4F_TIMEOUT=300 G4F_STREAM_TIMEOUT=600 bash scripts/serve.sh restart
  ```
- For streaming, the connection stays open; the slow first token
  doesn't cause a timeout.

---

## Sandbox recycled — server is gone

If you're running in a sandbox that gets recycled between messages
(like this one), the **process** dies but the **scripts and code**
persist.

**Fix**: re-start the server with one command:

```bash
bash scripts/serve.sh start
```

If `g4f` itself is missing (sandbox wiped the venv):

```bash
pip install -U "g4f[all]" openai
bash scripts/serve.sh start
```

The bundled cron job (configured in this sandbox) re-runs the status
check every 10 minutes and also tries to restart the server if it's
down — see [CONFIGURATION.md](CONFIGURATION.md).

---

## Chinese-only or partial responses

`Yqcloud` sometimes returns responses in Chinese, or `DuckDuckGo`
returns search-result-style citations instead of clean prose.

**Fix**:

- Add a system message: `{"role": "system", "content": "Answer in English only, in clean prose."}`
- Switch provider: `?provider=Gemini` for clean prose, `?provider=Perplexity` for factual answers.

---

## `finish_reason: "length"` but content is empty

Some providers (OpenAIFM) truncate to zero tokens if `max_tokens` is
too small for the system prompt + reasoning.

**Fix**: increase `max_tokens` or omit it.

```python
client.chat.completions.create(
    model="auto",
    messages=[...],
    # max_tokens=1024,   # <- remove or increase
)
```

---

## `error: Provider not found`

You passed `?provider=BadName`.

```bash
# List all valid provider names:
python -c "
import g4f
names = [n for n in dir(g4f.Provider) if not n.startswith('_') and n[0].isupper()]
print(len(names), 'providers')
print(names)
"
```

Note: not every name in that list is loaded — some raise on `getattr`
(they're lazy-loaded). The names that work are the ones you'll see
in the `demo_providers.py` output.

---

## CORS error from a browser

```
Access to fetch at 'http://localhost:8080/...' from origin 'https://app.example.com'
has been blocked by CORS policy
```

**Fix**: allow your origin in the g4f server:

```bash
export G4F_CORS_ORIGINS="https://app.example.com"
bash scripts/serve.sh restart
```

Or use a reverse proxy that adds CORS headers (Caddy, nginx).

---

## Server returns 500 with no useful error

Check the error log:

```bash
tail -100 /home/z/my-project/scripts/g4f.err
```

The 500 usually means g4f hit an unhandled exception. Common causes:

- The provider returned malformed JSON (upstream bug — switch provider).
- The provider timed out mid-response — switch provider.
- A g4f internal bug — update g4f (`pip install -U g4f[all]`).

If the error is reproducible, please report it upstream at
<https://github.com/xtekky/gpt4free/issues> with the provider name
and the traceback.

---

## `RemoteDisconnected` / `Connection reset`

Network blip between the sandbox and the provider. Almost always
transient.

**Fix**: retry with a 1-second backoff. Use `?provider=` to try
a different provider if the first one keeps failing.

---

## Token counts are 0

Some providers don't return token counts. The response still has
`usage: {prompt_tokens: 0, completion_tokens: 0, total_tokens: 0}`
to keep the OpenAI-compatible shape.

**Fix**: nothing to fix — just don't rely on `usage` for billing.
The bundled `remote_test.py` doesn't print usage for this reason.

---

## Still stuck

- Read the server log end-to-end: `tail -200 scripts/g4f.err`
- Read [PROVIDERS.md](PROVIDERS.md) — pick a working provider explicitly.
- Run the probe: `python download/app.py providers --quick` — see what works.
- File an issue at <https://github.com/OmKardile/gpt4free-server/issues>.
