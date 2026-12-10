# Configuration

The g4f API server reads its configuration from environment variables
on startup. Most can also be overridden per-request.

## Environment variables

Set these before starting the server. `scripts/serve.sh` reads them
via the shell; the Python process picks them up through
`AppConfig.load_from_env()`.

| Variable | Default | Description |
| --- | --- | --- |
| `G4F_PORT` | `8080` | Port to listen on. |
| `G4F_HOST` | `0.0.0.0` | Bind address. Use `127.0.0.1` to restrict to localhost. |
| `G4F_PROVIDER` | `DuckDuckGo` | Default chat provider. Override per-request with `?provider=Name`. Set to empty for g4f's auto router. |
| `G4F_API_KEY` | (empty) | If set, every request must send `Authorization: Bearer <this value>`. Also passed to providers that need an API key. |
| `G4F_DISABLE_CUSTOM_API_KEY` | `false` | If `true`, the `Authorization` header is ignored; only `G4F_API_KEY` is used. |
| `G4F_MODEL` | (empty) | Default model. Most users leave empty and let g4f pick. |
| `G4F_TIMEOUT` | `60` | Non-streaming request timeout, seconds. |
| `G4F_STREAM_TIMEOUT` | `120` | Streaming request timeout, seconds. |
| `G4F_PROXY` | (empty) | Outbound proxy URL (`http://...`, `https://...`, `socks5://...`). g4f uses `curl_cffi` and `aiohttp` which both respect this. |
| `G4F_CORS_ORIGINS` | (built-in) | Comma-separated list of allowed CORS origins. Default includes `localhost` and the sandbox's internal hostnames. |
| `G4F_IGNORE_COOKIE_FILES` | `false` | If `true`, skip loading browser cookies from disk on startup. |
| `G4F_BROWSER_MODE` | (empty) | `extension` to enable the CDP relay (lets a browser extension act as a provider). |
| `G4F_SPACE_API_KEY` | (empty) | API key for the `g4f.dev/chat` provider (g4f.space). Get one at <https://g4f.dev/members.html>. |

## Setting env vars

### Inline (one-off)

```bash
G4F_PROVIDER=Gemini G4F_PORT=9000 bash scripts/serve.sh restart
```

### Persistent (per shell)

```bash
export G4F_PROVIDER=Gemini
export G4F_API_KEY=your_key_here
bash scripts/serve.sh restart
```

### Persistent (system-wide, systemd)

Edit `/etc/systemd/system/g4f.service`:

```ini
[Service]
Environment=G4F_PROVIDER=Gemini
Environment=G4F_API_KEY=your_key_here
Environment=G4F_PORT=8080
```

```bash
sudo systemctl daemon-reload
sudo systemctl restart g4f
```

### Persistent (Docker)

```bash
docker run -e G4F_PROVIDER=Gemini -e G4F_API_KEY=xxx -p 8080:8080 ...
```

### Persistent (Docker Compose)

```yaml
services:
  g4f:
    environment:
      - G4F_PROVIDER=Gemini
      - G4F_API_KEY=${G4F_API_KEY}
```

## Per-request overrides

### Provider

Pass `?provider=Name` on the URL:

```bash
curl "http://localhost:8080/v1/chat/completions?provider=Gemini" ...
```

```python
client.chat.completions.create(
    model="auto",
    messages=[...],
    extra_query={"provider": "Gemini"},
)
```

### Model

Pass `model` in the request body:

```json
{"model": "gpt-4o-mini", "messages": [...]}
```

### Timeout

Pass `timeout` in the request body (seconds):

```json
{"model": "auto", "messages": [...], "timeout": 120}
```

### Streaming

Pass `stream: true`:

```json
{"model": "auto", "messages": [...], "stream": true}
```

### API key (per request)

If `G4F_API_KEY` is **not** set, the server accepts any non-empty
`Authorization` header. If `G4F_API_KEY` **is** set, requests must
match it. To use a different provider key, pass it as the bearer:

```bash
curl -H "Authorization: Bearer sk-provider-specific-key" ...
```

The server forwards the bearer value to the provider as
`Authorization: Bearer <value>`.

## AppConfig (Python)

Inside the running Python process, `AppConfig` holds the resolved
configuration. `AppConfig.load_from_env()` reads the env vars above.

```python
from g4f.api import AppConfig
AppConfig.provider     # "DuckDuckGo"
AppConfig.timeout      # 60
AppConfig.stream_timeout  # 120
AppConfig.proxy        # None
AppConfig.api_key      # "your_key_here"
AppConfig.set_config(provider="Gemini")  # override at runtime
```

## Provider-specific config

Some providers read their own env vars:

| Variable | Provider | Purpose |
| --- | --- | --- |
| `BROWSER_EXECUTABLE_PATH` | ChatGPT, GLM, Bing | Path to Chrome binary |
| `BROWSER_USER_DATA_DIR` | ChatGPT, GLM, Bing | Profile dir with cookies |
| `OPENROUTER_API_KEY` | OpenRouter | Override the global `G4F_API_KEY` for this provider |
| `OPENAI_API_KEY` | OpenAI | Same |
| `ANTHROPIC_API_KEY` | Anthropic | Same |
| `HUGGINGFACE_TOKEN` | HuggingFace Spaces | Auth for HF-backed models |
| `G4F_SPACE_API_KEY` | G4FSpace | g4f.dev/chat API key |

## Common configs

### Run with Gemini as default

```bash
G4F_PROVIDER=Gemini bash scripts/serve.sh restart
```

### Run with no default provider (g4f auto)

```bash
G4F_PROVIDER= bash scripts/serve.sh restart
```

### Run with auth required

```bash
G4F_API_KEY=sk-my-secret bash scripts/serve.sh restart
# Now every request must send: -H "Authorization: Bearer sk-my-secret"
```

### Run behind a corporate proxy

```bash
G4F_PROXY=http://proxy.corp.com:8080 bash scripts/serve.sh restart
```

### Run on localhost only

```bash
G4F_HOST=127.0.0.1 bash scripts/serve.sh restart
# Now only local processes can reach the server
```

### Run with longer timeouts

```bash
G4F_TIMEOUT=300 G4F_STREAM_TIMEOUT=600 bash scripts/serve.sh restart
```

## Verifying the running config

`bash scripts/serve.sh status` shows:

```
RUNNING  pid=12345  port=8080
--- last log lines ---
AppConfig.provider = DuckDuckGo
INFO:     Started server process [12345]
...
```

To get the full resolved config:

```python
from g4f.api import AppConfig
import json
print(json.dumps({k: getattr(AppConfig, k) for k in [
    "provider", "model", "timeout", "stream_timeout",
    "proxy", "g4f_api_key", "ignore_cookie_files", "gui",
]}, default=str, indent=2))
```

## Disabling features

To disable browser-cookie loading entirely (saves startup time,
prevents accidental cookie leakage):

```bash
G4F_IGNORE_COOKIE_FILES=true bash scripts/serve.sh restart
```

To disable the Swagger UI, edit `g4f/api/__init__.py` (not exposed
as an env var). Easier: just firewall `/api-docs` at the proxy layer.

## Persisting config across redeploys

Save your config as a `.env` file (gitignored — see `.gitignore`):

```bash
# .env (do NOT commit)
G4F_PROVIDER=Gemini
G4F_API_KEY=sk-...
G4F_PORT=8080
```

Then source it before starting:

```bash
set -a; . ./.env; set +a
bash scripts/serve.sh restart
```

Or use a process manager like `direnv` to auto-load it on `cd`.
