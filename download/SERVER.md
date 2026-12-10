# g4f API server — remote usage

The g4f OpenAI-compatible API server is running in this sandbox,
bound to `0.0.0.0:8080`. Point any OpenAI-compatible client at it.

## Connection

| | |
| --- | --- |
| Base URL  | `http://<sandbox-host>:8080/v1` |
| API key   | any non-empty string (e.g. `any`) |
| Default chat provider | `DuckDuckGo` (no auth, reliable) |
| Server pid | see `scripts/g4f.pid` |
| Logs | `scripts/g4f.log`, `scripts/g4f.err` |

The sandbox's internal hostname is `c-6b19a350-1463cd94-690a3b86c4fa`
and internal IP `21.0.2.130`. If your sandbox platform exposes a
public hostname or tunnel, replace `<sandbox-host>` with that.

## Management (from a sandbox shell)

```bash
bash /home/z/my-project/scripts/serve.sh start     # boot in background
bash /home/z/my-project/scripts/serve.sh stop
bash /home/z/my-project/scripts/serve.sh restart
bash /home/z/my-project/scripts/serve.sh status    # pid + log + /v1/models probe
bash /home/z/my-project/scripts/serve.sh logs     # tail -f log
bash /home/z/my-project/scripts/serve.sh test     # curl chat endpoint
```

Configuration via env vars when starting:

```bash
G4F_PORT=9000 G4F_HOST=0.0.0.0 G4F_PROVIDER=Gemini bash scripts/serve.sh restart
G4F_PROVIDER=                                  # empty = g4f auto router
```

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET  | `/v1/models` | list 194 available models |
| POST | `/v1/chat/completions` | OpenAI chat completions (stream + non-stream) |
| POST | `/v1/images/generations` | image generation |
| GET  | `/api-docs` | Swagger UI |

## curl examples

```bash
# List models
curl http://<host>:8080/v1/models \
  -H "Authorization: Bearer any"

# Chat (uses default provider = DuckDuckGo)
curl http://<host>:8080/v1/chat/completions \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{
        "model": "auto",
        "messages": [
          {"role": "user", "content": "Reply in 5 words: what is gpt4free?"}
        ]
      }'

# Streaming
curl -N http://<host>:8080/v1/chat/completions \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{
        "model": "auto",
        "stream": true,
        "messages": [{"role":"user","content":"Count 1 to 5"}]
      }'

# Switch provider per-request via ?provider=
curl "http://<host>:8080/v1/chat/completions?provider=Gemini" \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{"model":"auto","messages":[{"role":"user","content":"hi"}]}'
```

## Use with the official OpenAI Python SDK

```python
from openai import OpenAI

client = OpenAI(
    base_url="http://<host>:8080/v1",
    api_key="any",                    # any non-empty string
)

resp = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "Say hi in 4 words"}],
)
print(resp.choices[0].message.content)
```

## Use with langchain

```python
from langchain_openai import ChatOpenAI

llm = ChatOpenAI(
    base_url="http://<host>:8080/v1",
    api_key="any",
    model="auto",
)
print(llm.invoke("hi").content)
```

## Use from JavaScript / Node

```js
import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "http://<host>:8080/v1",
  apiKey: "any",
});

const resp = await client.chat.completions.create({
  model: "auto",
  messages: [{ role: "user", content: "hi" }],
});
console.log(resp.choices[0].message.content);
```

## Working providers (verified 2026-12-10)

You can pass any of these as `?provider=Name`:

| Provider | Speed | Auth | Notes |
| --- | --- | --- | --- |
| `DuckDuckGo` | ~5-50s | none | default; sometimes slow |
| `Gemini`     | ~5-30s | none | solid, supports long answers |
| `Perplexity` | ~3-10s | none | short factual answers |
| `Yqcloud`    | ~1s    | none | fast, sometimes Chinese-only |
| `Pollinations` | ~1s  | none | chat (separate from PollinationsImage) |

`auto` mode (set `G4F_PROVIDER=` empty) tries many providers and often
hits rate-limited ones; not recommended for production use without
a [g4f.dev membership](https://g4f.dev/members.html) or per-provider
API keys.

## Notes

- The sandbox can be recycled between messages; the **process** dies
  on recycle but the **scripts** and **logs** persist. Re-run
  `bash scripts/serve.sh start` after a recycle.
- Pollinations image generation has a 1-image-per-45s-per-IP free
  tier; the `demo_image.py` script retries through it.
- For higher reliability, get a [Pollinations API key](https://pollinations.ai)
  or a [g4f.dev membership](https://g4f.dev/members.html) and set
  `G4F_API_KEY` in the environment before starting the server.
