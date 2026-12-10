# Installation

## System requirements

| | |
| --- | --- |
| Python  | 3.10 or newer (tested on 3.12) |
| OS      | Linux, macOS, or WSL2 (Windows native not officially supported) |
| RAM     | 256 MB free |
| Disk    | ~250 MB for the Python deps |
| Network | outbound HTTPS to provider endpoints (port 443) |

Chrome / Chromium is **optional** — only required for browser-cookie
providers (ChatGPT, GLM, Bing, DeepInfra, Pi). The default providers
(DuckDuckGo, Gemini, Perplexity, Pollinations, Yqcloud) work without
a browser.

## 1. Create a virtual environment (recommended)

```bash
python3 -m venv .venv
source .venv/bin/activate
```

## 2. Install g4f and dependencies

```bash
pip install -U pip
pip install -U "g4f[all]"          # g4f + all provider integrations
pip install openai                  # for remote_test.py and SDK usage
```

`g4f[all]` pulls in `aiohttp`, `curl_cffi`, `fastapi`, `uvicorn`,
`flask`, `requests`, `beautifulsoup4`, `pydantic`, `ddgs`, and many
more — roughly 60 MB of wheels.

For a lighter install (no FastAPI server, no browser-cookie stuff):

```bash
pip install -U g4f                  # core only
```

## 3. Verify the install

```bash
python -c "import g4f; from g4f.client import Client; print('ok')"
python -c "from g4f.version import utils; print('g4f', utils.current_version)"
```

You should see `ok` and `g4f 9.2.2` (or newer).

## 4. (Optional) Install Chrome for browser-cookie providers

```bash
# Debian / Ubuntu
sudo apt-get install -y chromium-browser
# or: chromium, google-chrome-stable

# macOS
brew install --cask chromium

# Tell g4f where to find it if it's not on PATH:
export BROWSER_EXECUTABLE_PATH=/usr/bin/chromium
```

Once Chrome is installed, you can use providers that need browser
cookies (ChatGPT, GLM, Bing). See
[PROVIDERS.md](PROVIDERS.md) for cookie setup instructions.

## 5. (Optional) Get a g4f.dev membership or Pollinations API key

Free providers rate-limit by IP. For higher quotas:

- **g4f.dev membership** — <https://g4f.dev/members.html> — unlocks
  the `g4f.dev/chat` provider that backs `auto` mode.
- **Pollinations API key** — <https://pollinations.ai> — unlimited
  image generation and higher chat quotas.

Set the key as an env var when starting the server:

```bash
export G4F_API_KEY=your_key_here
bash scripts/serve.sh restart
```

## Troubleshooting installs

| Symptom | Fix |
| --- | --- |
| `curl_cffi` fails to build on Linux | `pip install --upgrade pip setuptools wheel` then retry |
| `primp` build error | install Rust: `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.org \| sh` |
| `onnxruntime` wheel not found on old glibc | upgrade to a recent Debian/Ubuntu or use `pip install --only-binary :all: onnxruntime` |
| `cannot import name 'app' from 'g4f.api'` | you have an old g4f; `pip install -U g4f[all]` |
| `Google Chrome / Chromium / Edge executable not found` | install Chrome (see above) or stick with no-auth providers |
