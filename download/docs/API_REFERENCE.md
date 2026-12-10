# API reference

The g4f OpenAI-compatible API server exposes the following endpoints.
Base URL: `http://<host>:<port>/v1`. Auth: `Authorization: Bearer <any-string>`
(any non-empty string is accepted unless you've set `G4F_API_KEY`).

Swagger UI is available at `http://<host>:<port>/api-docs`.

---

## GET /v1/models

List all models available across all providers. Returns the OpenAI
`/v1/models` shape.

### Request

```http
GET /v1/models
Authorization: Bearer any
```

### Response (200)

```json
{
  "object": "list",
  "data": [
    {"id": "auto",                 "object": "model", "created": 0, "owned_by": "", "tags": []},
    {"id": "gpt-4o-mini",          "object": "model", "created": 0, "owned_by": "", "tags": []},
    {"id": "gemini-3-flash",       "object": "model", "created": 0, "owned_by": "", "tags": []},
    {"id": "nemotron-3.5-super-vl-120b-a12b", "object": "model", "created": 0, "owned_by": "", "tags": []},
    ...194 total...
  ]
}
```

Use `"auto"` as the model name in chat requests to let g4f pick a
provider automatically.

---

## POST /v1/chat/completions

OpenAI-compatible chat completion. Supports streaming.

### Request

```http
POST /v1/chat/completions[?provider=<Name>]
Authorization: Bearer any
Content-Type: application/json

{
  "model": "auto",
  "messages": [
    {"role": "system", "content": "..."},
    {"role": "user", "content": "..."}
  ],
  "stream": false,
  "temperature": 0.7,
  "max_tokens": 1024,
  "tools": [...],
  "tool_choice": "auto",
  "media": [["data:image/jpeg;base64,...", "file.jpg"]],
  "conversation_id": "optional-session-id",
  "web_search": false,
  "image": "data:image/jpeg;base64,..."
}
```

### Parameters

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `model` | string | required | Model id from `/v1/models`. Use `"auto"` to let g4f pick. |
| `messages` | array | required | OpenAI message array (system/user/assistant/tool). |
| `stream` | bool | `false` | Stream tokens via SSE if `true`. |
| `temperature` | float | provider default | Sampling temperature. |
| `max_tokens` | int | provider default | Cap on output length. |
| `top_p` | float | provider default | Nucleus sampling. |
| `tools` | array | none | OpenAI function-calling tool definitions. |
| `tool_choice` | string | `"auto"` | `"auto"`, `"none"`, or a specific tool. |
| `media` | array | none | Vision input: list of `[data_uri, filename]` pairs. |
| `image` | string | none | Single image as a data URI (alternative to `media`). |
| `conversation_id` | string | none | Optional; g4f keeps server-side conversation state per id+provider. |
| `web_search` | bool | `false` | Enable web search-augmented completion (some providers). |
| `timeout` | int | 60 | Per-request timeout in seconds. |
| `stream_timeout` | int | 120 | Streaming timeout (when `stream=true`). |

### Query parameters

| Param | Description |
| --- | --- |
| `?provider=Name` | Override the global default provider for this request only. e.g. `?provider=Gemini`, `?provider=Pollinations`. |
| `?mode=raw` | Return raw provider response (no post-processing). |
| `?mode=custom` | Treat `?provider=` as a custom provider id. |

### Response (non-streaming, 200)

```json
{
  "id": "chatcmpl-abc123",
  "object": "chat.completion",
  "created": 1796848832,
  "model": "auto",
  "provider": "DuckDuckGo",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "Hello there, how are you?",
        "reasoning": null,
        "tool_calls": null,
        "audio": null
      },
      "finish_reason": "stop"
    }
  ],
  "usage": {
    "prompt_tokens": 12,
    "completion_tokens": 6,
    "total_tokens": 18
  }
}
```

### Response (streaming, 200)

`text/event-stream` of `data: <json>\n\n` chunks. Each chunk:

```json
{
  "id": "chatcmpl-abc123",
  "object": "chat.completion.chunk",
  "created": 1796848832,
  "model": "auto",
  "provider": "DuckDuckGo",
  "choices": [
    {
      "index": 0,
      "delta": {"role": "assistant", "content": "Hello"},
      "finish_reason": null
    }
  ]
}
```

Final chunk has `finish_reason: "stop"` and an empty `delta.content`.
The stream closes with `data: [DONE]` on some providers.

### Errors

```json
{"error": {"message": "Request execution failed"}, "model": "auto"}
```

Common causes:
- **All providers failed** — usually rate limits or auth. Switch
  with `?provider=Name` or wait and retry.
- **Provider not found** — you passed a bad `?provider=` name. List
  valid providers in the g4f Python REPL: `[n for n in dir(g4f.Provider) if n[0].isupper()]`.

---

## POST /v1/images/generations

Generate an image from a text prompt.

### Request

```http
POST /v1/images/generations
Authorization: Bearer any
Content-Type: application/json

{
  "model": "flux",
  "prompt": "a white siamese cat",
  "n": 1,
  "response_format": "b64_json",
  "width": 1024,
  "height": 1024
}
```

### Parameters

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `model` | string | `"flux"` | Image model. Common: `flux`, `turbo`, `gptimage`. |
| `prompt` | string | required | Text prompt. |
| `n` | int | `1` | Number of images. |
| `response_format` | string | `"url"` | `"url"` or `"b64_json"`. |
| `width` | int | `1024` | Image width. |
| `height` | int | `1024` | Image height. |
| `aspect_ratio` | string | none | e.g. `"16:9"`, `"1:1"`. Overrides width/height. |

### Response

```json
{
  "created": 1796848832,
  "data": [
    {"url": "https://image.pollinations.ai/prompt/..."}
    // OR
    {"b64_json": "/9j/4QJMRXhpZgAASUkqAAgAAA..."}
  ]
}
```

### Free-tier rate limits

PollinationsImage (the default no-auth image provider) enforces
**1 image per 45 seconds per IP**. The `demo_image.py` script retries
through this. To lift it, get a Pollinations API key and set
`G4F_API_KEY` before starting the server.

---

## GET /api-docs

Swagger UI for interactive exploration. Browse all endpoints, schemas,
and try requests in the browser.

---

## Response shapes — common fields

| Field | Always present? | Description |
| --- | --- | --- |
| `id` | yes | Unique request id (`chatcmpl-<random>`). |
| `object` | yes | `"chat.completion"` or `"chat.completion.chunk"`. |
| `created` | yes | Unix timestamp. |
| `model` | yes | The model requested. |
| `provider` | yes | Which provider handled the request. |
| `choices` | yes | Array of completion choices. |
| `choices[].message.content` | yes (non-stream) | The model's text output. |
| `choices[].message.tool_calls` | if tools were used | Tool call array. |
| `choices[].delta.content` | yes (stream) | Incremental text token. |
| `choices[].finish_reason` | yes | `"stop"`, `"length"`, `"tool_calls"`, or `null`. |
| `usage` | usually | Token counts. Some providers omit. |

---

## OpenAI compatibility notes

- The `Authorization` header is required but accepts any non-empty
  string. To enforce a real API key, set `G4F_API_KEY` and the server
  will reject requests that don't match.
- `n` (number of choices) > 1 is supported only by some providers.
- `logprobs`, `top_logprobs`, `presence_penalty`, `frequency_penalty`,
  `seed`, `user` are passed through to providers that support them.
- The response always includes a `provider` field — that's a g4f
  extension, not part of the OpenAI spec.

---

## Rate limits

The server itself doesn't rate-limit. Upstream providers do:

| Provider | Free limit |
| --- | --- |
| PollinationsImage | 1 image / 45s / IP |
| Pollinations chat | ~10 req / min / IP (varies) |
| DuckDuckGo | ~5 req / min / IP |
| Gemini (free) | generous, but has daily quota |
| Perplexity | ~5 req / min / IP |
| g4f.dev (auto mode) | "cake credits" — daily quota per IP |

For higher quotas, get a [g4f.dev membership](https://g4f.dev/members.html).
