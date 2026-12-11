# g4f Studio — web UI for gpt4free-server

A self-contained, framework-free web app that talks to a
[gpt4free-server](../) deployment. Chat with 194+ models, generate
images, browse providers, and read docs — all from one tab.

- **No build step.** Plain HTML, CSS, vanilla JS. Open `index.html`
  in a browser and it works.
- **No backend.** All requests go straight from the browser to your
  g4f API server (which has CORS enabled).
- **OpenAI-compatible.** Point it at any `/v1` endpoint by changing
  the Base URL in Settings.
- **State in your browser.** Chat history, settings, theme — all in
  localStorage. Nothing is sent to a third party.

## Features

### Chat tab
- Streaming responses (toggle in toolbar)
- 80+ models selectable from a dropdown (auto, GPT-4o, Gemini 3 Flash,
  Llama 4, DeepSeek R1, Qwen 3, Kimi K3, GLM 5.3, and more)
- Per-request provider pinning (DuckDuckGo, Gemini, Perplexity,
  Pollinations, Yqcloud, OpenRouter, ...)
- System prompt, temperature, max_tokens (in Settings)
- Persistent chat history in localStorage
- Searchable sidebar with delete
- Markdown rendering: code blocks, tables, lists, headings, blockquotes,
  inline formatting, links
- Message actions: Copy, Regenerate (last response)
- Example prompts in the empty state
- Stop streaming mid-generation
- Multi-turn conversations (g4f doesn't keep server-side state — the
  UI re-sends the whole conversation each turn)

### Images tab
- Generate with flux, turbo, gptimage, sdxl-turbo, sd-3.5-large,
  dall-e-3, flux-pro, flux-kontext
- Aspect ratio selector (1:1, 16:9, 9:16, 4:3, 3:2)
- b64_json (downloads to disk) or URL response format
- 1-4 images per request
- Download / Copy URL actions on each image
- Rate-limit handling for PollinationsImage free tier

### Providers tab
- Live model list pulled from `GET /v1/models`
- Search/filter
- Tag badges (vision, image, audio, video)
- Click any model card to set it as the default
- Refresh button to re-pull from the server

### Docs tab
- 14 doc cards linking to the full guides on GitHub: Quickstart,
  Usage, API Reference, Providers, Examples, Streaming, Images,
  Deployment, Remote Access, Configuration, Troubleshooting,
  Security, Architecture, Install.

### Guidance / onboarding
- First-visit onboarding modal with 5-step tour
- "?" button (or `?` key) opens the help modal anytime
- Inline tooltips on every control (title attribute)
- Keyboard shortcuts (Ctrl+1..4 for tabs, Ctrl+B for sidebar,
  Ctrl+, for settings, Ctrl+Shift+N for new chat)
- Toast notifications for success/error
- Connection status pill in the topbar (polls /v1/models every 30s)

### Theming
- Dark, light, or system-following theme
- Toggle in topbar or Settings
- Persists across visits

## Quick start

```bash
# 1. Make sure your g4f API server is running on http://localhost:8080
bash ../scripts/serve.sh start

# 2. Serve the web app
# Option A: Python's built-in server
cd web && python3 -m http.server 8000

# Option B: any static file server
cd web && npx serve -l 8000

# Option C: just open the file directly
# (note: some browsers block fetch() from file:// — use a real server)
open index.html
```

Open <http://localhost:8000> in your browser. The default Base URL
points at `http://localhost:8080/v1` — change it in Settings (⚙️) if
your server runs elsewhere.

## Pointing at a remote server

If your g4f server is on a different host (e.g. via ngrok,
Cloudflare Tunnel, or a public domain):

1. Click ⚙️ Settings
2. Change **Base URL** to e.g. `https://your-tunnel.example.com/v1`
3. Change **API key** if your server requires one
4. Click **Test connection** — you should see "OK — N models"
5. Save

See [`../download/docs/REMOTE_ACCESS.md`](../download/docs/REMOTE_ACCESS.md)
for tunnel setup instructions.

## CORS

The g4f API server allows CORS from `localhost` origins by default. If
you serve the web app from a different origin (e.g. a deployed static
site), set `G4F_CORS_ORIGINS` on the server:

```bash
export G4F_CORS_ORIGINS="https://your-frontend.example.com,http://localhost:8000"
bash ../scripts/serve.sh restart
```

Or set it to `*` to allow all origins (use only in dev, not prod):

```bash
export G4F_CORS_ORIGINS="*"
```

## Architecture

```
Browser
   │
   │  fetch (CORS)
   ▼
g4f API server (FastAPI + uvicorn)
   │
   │  Python (in-process)
   ▼
g4f client → 95 provider adapters → upstream LLMs
```

The web app is a single-page app (no router). State lives in these
localStorage keys:

| Key | Contents |
| --- | --- |
| `g4f.baseUrl`    | API base URL |
| `g4f.apiKey`     | API key |
| `g4f.defaultModel`, `g4f.defaultProvider` | Chat defaults |
| `g4f.systemPrompt`, `g4f.temperature`, `g4f.maxTokens`, `g4f.stream` | Chat behaviour |
| `g4f.saveHistory` | Whether to persist chats |
| `g4f.theme` | `dark` / `light` / `system` |
| `g4f.seenTour` | Boolean — show onboarding modal on next visit |
| `g4f.chats` | JSON object of `{chatId: {title, messages, createdAt}}` |

To wipe everything, run in the browser console:
```js
localStorage.clear()
```

## Files

```
web/
├── index.html          ← SPA shell (tabs, modals, layout)
├── styles.css          ← all CSS (no external deps, dark/light themes)
├── js/
│   ├── api.js          ← g4f API client wrapper
│   ├── settings.js     ← settings modal + theme management
│   ├── guidance.js     ← toast, tooltip, onboarding modal
│   ├── chat.js         ← chat tab: history, streaming, markdown
│   ├── images.js       ← images tab
│   ├── providers.js    ← providers tab (model browser)
│   └── app.js          ← bootstrap, tabs, shortcuts, polling
└── README.md           ← this file
```

No dependencies. No `package.json`. No build step. Just open it.

## Deploying the web app

The web app is pure static files. Deploy it anywhere:

- **GitHub Pages** — push to a `gh-pages` branch or enable Pages on
  the repo, set the source to `/web`. URL becomes
  `https://OmKardile.github.io/gpt4free-server/`.
- **Netlify / Vercel / Cloudflare Pages** — drag-and-drop the `web/`
  folder. They auto-deploy static sites for free.
- **Any static server** — `python3 -m http.server`, `npx serve`,
  nginx, Caddy, ...

The only runtime requirement is that your g4f API server is reachable
from the browser and has CORS enabled for your site's origin.

## Browser support

Tested on recent Chrome, Firefox, Safari. Uses:

- `fetch()` with streaming bodies (`ReadableStream`) — supported in
  all modern browsers; falls back to JSON if missing.
- `AbortController` — supported everywhere.
- `localStorage` — supported everywhere.
- CSS variables, grid, flexbox — supported in all modern browsers.
- `prefers-color-scheme` media query — used for "system" theme.

If you need to support IE11 or very old browsers, replace `styles.css`
with a TailwindCSS pre-built file and add a `fetch` polyfill. Out of
scope for this repo.

## Limitations

- **g4f free providers rate-limit heavily.** If you see "Request
  execution failed", switch providers in the chat toolbar (try
  `Gemini` instead of `auto`).
- **PollinationsImage free tier: 1 image / 45s / IP.** The Images tab
  will show a rate-limit error — just wait and retry, or change model.
- **No server-side chat history.** Everything is in your browser.
  Clearing localStorage deletes all chats.
- **Markdown rendering is basic.** Footnotes, definition lists, math,
  and other extensions aren't supported. Code blocks render as plain
  `<pre><code>` (no syntax highlighting).
- **No streaming for image generation** — g4f returns the full image
  when ready.

## Customization

- Change the default Base URL in `js/api.js` (`DEFAULT_BASE_URL`).
- Add custom example prompts in `index.html` (`.example-prompt`
  elements).
- Add custom providers to the dropdown in `js/providers.js`
  (`knownProviders` array).
- Change the brand logo/color in `index.html` and `styles.css`
  (`.brand-logo`, `--primary`).

## License

MIT — see [LICENSE](../LICENSE). Built on top of
[gpt4free](https://github.com/xtekky/gpt4free) which has its own
license terms.
