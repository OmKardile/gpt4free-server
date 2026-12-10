# Quickstart (60 seconds)

Goal: get the g4f OpenAI-compatible API running on your machine and
answer your first prompt.

## 1. Install

```bash
pip install -U "g4f[all]"
git clone https://github.com/OmKardile/gpt4free-server.git
cd gpt4free-server
```

## 2. Boot the server

Pick one:

```bash
# (a) Using the unified launcher
python download/app.py serve --port 8080

# (b) Using the process manager (runs in background)
bash scripts/serve.sh start
```

You should see uvicorn startup logs:

```
INFO:     Started server process [12345]
INFO:     Waiting for application startup.
INFO:     Application startup complete.
INFO:     Uvicorn running on http://0.0.0.0:8080 (Press CTRL+C to quit)
```

## 3. First request

```bash
curl http://localhost:8080/v1/chat/completions \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{
        "model": "auto",
        "messages": [{"role": "user", "content": "Say hi in 4 words"}]
      }'
```

You should get a JSON response like:

```json
{
  "id": "chatcmpl-...",
  "object": "chat.completion",
  "model": "auto",
  "provider": "DuckDuckGo",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "Hello there, how are you?"
      },
      "finish_reason": "stop"
    }
  ],
  "usage": {"prompt_tokens": 12, "completion_tokens": 6, "total_tokens": 18}
}
```

## 4. Use the OpenAI Python SDK

```bash
pip install openai
```

```python
from openai import OpenAI

client = OpenAI(base_url="http://localhost:8080/v1", api_key="any")

resp = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "What is the capital of Japan?"},
              {"role": "assistant", "content": "Tokyo."},
              {"role": "user", "content": "And of South Korea?"}],
)
print(resp.choices[0].message.content)
# Seoul.
```

## 5. Switch providers per-request

```bash
# Use Gemini instead of the default DuckDuckGo:
curl "http://localhost:8080/v1/chat/completions?provider=Gemini" \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{"model":"auto","messages":[{"role":"user","content":"hi"}]}'
```

## 6. Stream a response

```bash
curl -N http://localhost:8080/v1/chat/completions \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{
        "model": "auto",
        "stream": true,
        "messages": [{"role": "user", "content": "Count 1 to 5"}]
      }'
```

Tokens arrive as `data: {...}` SSE chunks as the model produces them.

## 7. Stop the server

```bash
bash scripts/serve.sh stop
# or Ctrl-C if running in foreground
```

## Next

- [USAGE.md](USAGE.md) — full Python usage guide
- [API_REFERENCE.md](API_REFERENCE.md) — every endpoint, every parameter
- [PROVIDERS.md](PROVIDERS.md) — which provider to pick for what
- [EXAMPLES.md](EXAMPLES.md) — curl, Python, JS, langchain examples
