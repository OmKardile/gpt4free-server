# Providers

g4f ships with **95 provider adapters** (v9.2.2). Not all of them
work without setup — many require Chrome, browser cookies, or paid
API keys. This doc lists what works out of the box and how to unlock
the rest.

## How providers are picked

When you send `model="auto"` (or omit `model`), g4f rotates through
providers in a priority order via `RotatedProvider`. It tries each
one until one succeeds. The default rotation includes providers that
need Chrome (ChatGPT, GLM) and ones that need API keys (OpenRouter) —
so `auto` mode often fails in a clean environment. **Pinning a
provider explicitly is much more reliable**.

```python
import g4f
from g4f.client import Client

# Pin one provider
client = Client(provider=g4f.Provider.DuckDuckGo)
```

Via the API server:
```
POST /v1/chat/completions?provider=DuckDuckGo
```

---

## No-auth, working providers (verified 2026-12-10)

These all work in a fresh sandbox with no Chrome and no API keys.

| Provider | Speed | Notes |
| --- | --- | --- |
| `DuckDuckGo` | 5-50s | Default. Sometimes slow. Returns web-search-style answers with citations. |
| `Gemini` | 5-30s | Solid quality. Long answers. Supports vision. |
| `Perplexity` | 3-10s | Factual, often short. |
| `Pollinations` | <1s | Fast chat. 1 req/min/IP free tier. |
| `Yqcloud` | <1s | Fast. Sometimes returns Chinese-only responses. |
| `G4FSpace` | varies | Routes through g4f.dev's hosted infra — sometimes rate-limited. |

For images: `PollinationsImage` (1 image / 45s / IP free).

## Recommended defaults by use case

| Use case | Provider |
| --- | --- |
| Quick smoke test | `DuckDuckGo` |
| Quality long-form | `Gemini` |
| Factual Q&A | `Perplexity` |
| Streaming UX demo | `DuckDuckGo` (streams) or `Gemini` |
| Vision (image input) | `Gemini` or `Nvidia` (with `nemotron-3.5-super-vl-120b-a12b`) |
| Image generation | `PollinationsImage` (with `flux`) |
| Production / high-volume | Get g4f.dev membership + use `auto`, or use a paid provider |

## Pinning via the API server

```bash
# Default (server's G4F_PROVIDER env var)
curl -X POST http://localhost:8080/v1/chat/completions ...

# Override per-request
curl -X POST "http://localhost:8080/v1/chat/completions?provider=Gemini" ...
```

To change the default at server boot:
```bash
G4F_PROVIDER=Gemini bash scripts/serve.sh restart
```

## Providers that need Chrome / Chromium

These use browser-cookie authentication. Install Chrome first:

```bash
sudo apt-get install -y chromium-browser
```

| Provider | What it unlocks |
| --- | --- |
| `ChatGPT` | GPT-4o family via chatgpt.com (needs login cookies) |
| `GLM` | Zhipu GLM-4 (needs captcha solving) |
| `BingCreateImages` | Bing Image Creator (needs `_U` cookie) |
| `DeepInfra` | Some models |
| `Pi` | Inflection Pi |

To set cookies, place a HAR file or cookies in the configured
directory and restart g4f. See the official g4f docs at
<https://github.com/xtekky/gpt4free> for the cookie format.

## Providers that need an API key

| Provider | Where to get a key |
| --- | --- |
| `OpenRouter` | <https://openrouter.ai/keys> |
| `OpenRouterFree` | same (free tier) |
| `MiniMax` | <https://www.minimaxi.com/> |
| `Puter` | <https://puter.com> |
| `CohereForAI_C4AI_Command` | HuggingFace token |
| `HuggingSpace` | HuggingFace token |
| `BlackForestLabs_Flux1Dev` | HF token for higher quota |
| `Airforce` | <https://api.airforce.demo> |
| `OrcaRouter` | <https://orcarouter.com> |
| `Replicate` | <https://replicate.com> |
| `Together` | <https://together.ai> |
| `StabilityAI_SD35Large` | <https://platform.stability.ai> |

Set the key:
```bash
export G4F_API_KEY=your_key_here
bash scripts/serve.sh restart
```

Or in Python:
```python
client = Client(api_key="your_key_here", provider=g4f.Provider.OpenRouter)
```

## Providers that need browser verification (Cloudflare)

These sometimes trigger Cloudflare captchas on the g4f side and can't
be reliably used headlessly:

| Provider | Issue |
| --- | --- |
| `Qwen` | `FAIL_SYS_USER_VALIDATE` — needs browser check |
| `MetaAI` | 403 on home page fetch |

Workaround: visit the provider in a browser first to clear the
challenge, then retry. Often transient.

## Image providers

| Provider | Model | Auth | Notes |
| --- | --- | --- | --- |
| `PollinationsImage` | `flux`, `turbo`, `gptimage` | none | 1 image / 45s / IP free |
| `BlackForestLabs_Flux1Dev` | `black-forest-labs-flux-1-dev` | HF token | Higher quota, GPU-limited |
| `BlackForestLabs_Flux1KontextDev` | `flux-kontext-dev` | HF token | Image-to-image |
| `BingCreateImages` | (none) | `_U` cookie | Bing Image Creator |

## Discovering what works in your environment

```bash
# Probe every installed provider, report which ones work
python download/app.py providers --quick

# Verbose (skip the `working=True` filter):
python download/app.py providers
```

Output is a table like:

```
  [+] DuckDuckGo                    ok (5.2s)
  [-] ChatGPT                       err: RuntimeError: Chrome not found
  [+] Gemini                        ok (33.1s)
  ...
Working: 6 / Total probed: 84
```

## Listing all 95 provider names programmatically

```python
import g4f
providers = [n for n in dir(g4f.Provider)
             if not n.startswith("_") and n[0].isupper()]
print(len(providers), "providers")
print(providers)
```

Note: some entries raise `ImportError` when you `getattr` them — wrap
in try/except. The `demo_providers.py` script handles this.

## Adding your own provider

See `g4f/Provider/template/OpenaiTemplate.py` in the g4f source. The
basic pattern:

```python
from g4f.Provider.template import OpenaiTemplate
from g4f.providers.base_provider import AsyncGeneratorProvider

class MyProvider(OpenaiTemplate):
    label = "MyProvider"
    api_base = "https://api.example.com/v1"
    default_model = "my-model"
    working = True

    @classmethod
    async def create_async_generator(cls, model, messages, **kwargs):
        # ... custom logic ...
        async for chunk in super().create_async_generator(model, messages, **kwargs):
            yield chunk
```

Register by placing the file in `g4f/Provider/` and listing it in
`g4f/Provider/__init__.py`. For more, see the g4f contributing guide.
