# gpt4free-server

A self-hosted, OpenAI-compatible API server powered by
[g4f (gpt4free)](https://github.com/xtekky/gpt4free) v9.2.2. Exposes
**194+ language models** from DuckDuckGo, Gemini, Perplexity,
Pollinations, and many more — all behind a single REST endpoint that
any OpenAI-compatible client can target.

- One server, many providers — automatic failover and per-request
  provider selection via `?provider=Name`
- OpenAI-compatible REST: `/v1/models`, `/v1/chat/completions`,
  `/v1/images/generations`
- Sync, async, and streaming completions
- Python demos, JavaScript examples, full docs

---

## Live Server Status

> This section is updated automatically every 8 hours by a cron
> job running in the sandbox (platform limits agent cron runs to 3
> per day). Latest snapshot is shown below.

<!-- STATUS:BEGIN -->
2026-12-21 16:02:05 UTC | server: up (pid 1095, elapsed 00:09) | port: 8080

| Metric                | Value                                       |
| --------------------- | ------------------------------------------- |
| Server process        | up (pid 1095, elapsed 00:09)                                |
| Port                  | 8080                                       |
| Models available      | 196                               |
| Chat endpoint         | ok                                |
| Active provider       | Gemini                              |
| Last chat latency     | 6.91s                            |
| Last chat response    | `I seem to be encountering an error. Can I try something else for you?`                            |
| Providers installed   | 99                            |
| Status check schedule | every 8 hours (cron)                     |
| Sandbox internal host | `c-6b19a350-1463cd94-690a3b86c4fa` (`21.0.2.130`)  |
| API base URL          | `http://<sandbox-host>:8080/v1`              |
| Auth header           | `Authorization: Bearer any`                   |

> The cron job inside the sandbox runs this script every 8 hours
> (platform limit: 3 agent runs per day), updates this section,
> commits the change, and pushes to GitHub. If the section below
> shows a stale timestamp, the sandbox was recycled and the cron job
> hasn't re-run yet — re-run `bash scripts/serve.sh start`
> from a sandbox shell to restart the server.
<!-- STATUS:END -->

---

## Quick start

```bash
# 1. Install (Python 3.10+)
pip install -U "g4f[all]"

# 2. Clone this repo
git clone https://github.com/OmKardile/gpt4free-server.git
cd gpt4free-server

# 3. Boot the API server (port 8080)
python download/app.py serve --port 8080

# 4. Hit it with curl
curl http://localhost:8080/v1/chat/completions \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{"model":"auto","messages":[{"role":"user","content":"hi"}]}'
```

Or use the official OpenAI Python SDK:

```python
from openai import OpenAI
client = OpenAI(base_url="http://localhost:8080/v1", api_key="any")
print(client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "hi"}],
).choices[0].message.content)
```

## Repository layout

```
.
├── README.md                  ← this file (auto-updated status section)
├── LICENSE                     ← MIT
├── download/                   ← all runnable code + demos
│   ├── app.py                  ← unified CLI launcher
│   ├── demo_chat_sync.py       ← sync chat example
│   ├── demo_chat_async.py      ← async chat example
│   ├── demo_chat_stream.py     ← streaming example
│   ├── demo_image.py           ← image generation
│   ├── demo_providers.py       ← provider probe tool
│   ├── demo_api_server.py     ← boot the FastAPI server
│   ├── remote_test.py          ← verify remote connectivity (OpenAI SDK)
│   ├── SERVER.md               ← short server-usage doc
│   └── docs/                   ← full documentation tree
│       ├── INSTALL.md
│       ├── QUICKSTART.md
│       ├── USAGE.md
│       ├── API_REFERENCE.md
│       ├── PROVIDERS.md
│       ├── EXAMPLES.md
│       ├── STREAMING.md
│       ├── IMAGES.md
│       ├── DEPLOYMENT.md
│       ├── REMOTE_ACCESS.md
│       ├── CONFIGURATION.md
│       ├── TROUBLESHOOTING.md
│       ├── SECURITY.md
│       └── ARCHITECTURE.md
└── scripts/
    ├── serve.sh                ← process manager (start/stop/status/logs)
    ├── status_check.sh         ← live-status updater (used by cron)
    └── .git-credentials        ← gitignored — used by status_check.sh
```

## Documentation

| Doc | What it covers |
| --- | --- |
| [docs/INSTALL.md](download/docs/INSTALL.md) | Installation, requirements, dependencies |
| [docs/QUICKSTART.md](download/docs/QUICKSTART.md) | 60-second getting-started |
| [docs/USAGE.md](download/docs/USAGE.md) | Full Python usage guide |
| [docs/API_REFERENCE.md](download/docs/API_REFERENCE.md) | REST endpoints, request/response schemas |
| [docs/PROVIDERS.md](download/docs/PROVIDERS.md) | All 95 providers, which ones work, how to pick |
| [docs/EXAMPLES.md](download/docs/EXAMPLES.md) | curl, Python, JS, langchain, curl streaming |
| [docs/STREAMING.md](download/docs/STREAMING.md) | Streaming completions deep-dive |
| [docs/IMAGES.md](download/docs/IMAGES.md) | Image generation guide |
| [docs/DEPLOYMENT.md](download/docs/DEPLOYMENT.md) | Docker, systemd, screen, nohup |
| [docs/REMOTE_ACCESS.md](download/docs/REMOTE_ACCESS.md) | Tunnels, ngrok, tailscale, exposing the server |
| [docs/CONFIGURATION.md](download/docs/CONFIGURATION.md) | Env vars, AppConfig, per-request overrides |
| [docs/TROUBLESHOOTING.md](download/docs/TROUBLESHOOTING.md) | Common errors and fixes |
| [docs/SECURITY.md](download/docs/SECURITY.md) | Auth, rate limits, security considerations |
| [docs/ARCHITECTURE.md](download/docs/ARCHITECTURE.md) | How g4f works internally |

## License

MIT — see [LICENSE](LICENSE). The underlying
[g4f](https://github.com/xtekky/gpt4free) project has its own license;
respect it when you use this code.

## Acknowledgements

Built on top of [xtekky/gpt4free](https://github.com/xtekky/gpt4free).
All credit for the provider integrations goes to that project's
contributors.
