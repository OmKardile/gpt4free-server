# Image generation

g4f exposes image generation through the OpenAI-compatible
`/v1/images/generations` endpoint and the `client.images.generate()`
Python method. This doc covers both, plus provider-specific notes.

## Quick start

```bash
# REST
curl http://localhost:8080/v1/images/generations \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{
        "model": "flux",
        "prompt": "a white siamese cat",
        "response_format": "url"
      }'
```

```python
# Python (g4f client)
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

```python
# Python (OpenAI SDK)
from openai import OpenAI
client = OpenAI(base_url="http://localhost:8080/v1", api_key="any")
result = client.images.generate(
    model="flux",
    prompt="a white siamese cat",
    response_format="b64_json",
)
import base64
with open("cat.png", "wb") as f:
    f.write(base64.b64decode(result.data[0].b64_json))
```

## Endpoint reference

`POST /v1/images/generations`

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `model` | string | `"flux"` | Image model: `flux`, `turbo`, `gptimage`, etc. |
| `prompt` | string | required | Text prompt. |
| `n` | int | `1` | Number of images. |
| `response_format` | string | `"url"` | `"url"` (returns a URL) or `"b64_json"` (returns raw base64). |
| `width` | int | `1024` | Image width. |
| `height` | int | `1024` | Image height. |
| `aspect_ratio` | string | none | e.g. `"16:9"`, `"1:1"`. Overrides width/height on some providers. |

### Response shape

```json
{
  "created": 1796848832,
  "data": [
    {"url": "https://image.pollinations.ai/prompt/...?width=1024&height=1024&model=flux&seed=12345"}
  ]
}
```

Or with `response_format="b64_json"`:

```json
{
  "created": 1796848832,
  "data": [
    {"b64_json": "/9j/4QJMRXhpZgAASUkqAAgAAA..."}
  ]
}
```

## Models

| Model | Provider | Auth | Notes |
| --- | --- | --- | --- |
| `flux` | PollinationsImage | none | Default. High quality. 1024×1024. |
| `turbo` | PollinationsImage | none | Faster, lower quality. |
| `gptimage` | PollinationsImage | none | GPT-image style. |
| `black-forest-labs-flux-1-dev` | BlackForestLabs_Flux1Dev | HF token | Higher quota. |
| `flux-kontext-dev` | BlackForestLabs_Flux1KontextDev | HF token | Image-to-image. |

## Free-tier rate limits

**PollinationsImage** enforces **1 image per 45 seconds per IP** on
the free tier. If you hit it, you'll see:

```
Exception: Unexpected content type: application/json; charset=utf-8
# or
g4f.errors.MissingAuthError: Response 402: Free limit reached: 1 image
every 45 seconds per IP. Retry after 3s, or get unlimited images with
a Pollinations API key at https://enter.pollinations.ai/?ref=image
```

The `download/demo_image.py` script handles this with a 50-second
retry loop. To lift the limit entirely, get a Pollinations API key
and set `G4F_API_KEY` before starting the server:

```bash
export G4F_API_KEY=your_pollinations_key
bash scripts/serve.sh restart
```

## Image-to-image

Some providers (BlackForestLabs_Flux1KontextDev) accept a source
image plus a prompt to produce a modified image. Pass it via the
`media` parameter:

```python
import base64
import g4f
from g4f.client import Client

with open("input.jpg", "rb") as f:
    img_b64 = base64.b64encode(f.read()).decode()

client = Client(provider=g4f.Provider.BlackForestLabs_Flux1KontextDev)
resp = client.images.generate(
    model="flux-kontext-dev",
    prompt="make the cat wear a hat",
    media=[[f"data:image/jpeg;base64,{img_b64}", "input.jpg"]],
    response_format="b64_json",
)
# resp.data[0].b64_json has the modified image
```

Note: image-to-image providers need HuggingFace auth.

## Image editing with gptimage

The `gptimage` model supports in-place editing via the prompt:

```python
resp = client.images.generate(
    model="gptimage",
    prompt="a siamese cat with a red bow tie",
    aspect_ratio="1:1",
)
```

## Aspect ratios

For `flux` and `turbo`, you can request a non-square aspect ratio:

```python
resp = client.images.generate(
    model="flux",
    prompt="wide landscape, mountain range at sunset",
    aspect_ratio="16:9",   # 1:1, 4:3, 3:2, 16:9, 9:16, etc.
    response_format="url",
)
```

For `gptimage`, append to the prompt:

```python
prompt="a siamese cat aspect-ratio: 16:9"
```

## Saving the result

### `response_format="url"`

The URL points to the provider's CDN. Download it within ~24h —
some providers expire images after that.

```python
import urllib.request
urllib.request.urlretrieve(resp.data[0].url, "image.png")
```

### `response_format="b64_json"`

You get the raw base64 in the response. Decode and write to disk:

```python
import base64
with open("image.png", "wb") as f:
    f.write(base64.b64decode(resp.data[0].b64_json))
```

`b64_json` is more reliable because you don't depend on the
provider's CDN staying up.

## Common errors

| Error | Cause | Fix |
| --- | --- | --- |
| `Unexpected content type: application/json` | Rate limit hit; provider returned JSON error | Wait 45s or get a Pollinations API key |
| `MissingAuthError: Add a "api_key"` | Provider needs an API key | Set `G4F_API_KEY` |
| `No media files provided for image generation` | Image-to-image provider called without source image | Pass `media=[...]` |
| `GPU token limit exceeded` | HuggingFace ZeroGPU quota exhausted | Get an HF token or wait |

## Tips

- **Always set `seed`** for reproducibility. Pollinations accepts
  `seed=12345` as a URL param; the g4f client passes it through.
- **Use `b64_json`** for production — provider CDN URLs may expire.
- **Pin a provider** explicitly so a single provider's outage
  doesn't break your app.
- **Cache results** — image generation is slow (5-30s) and rate-limited.
- **Retry on rate limit** — see `demo_image.py` for a working retry loop.
