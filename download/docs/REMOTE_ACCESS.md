# Remote access

How to reach the g4f API server running in the sandbox from outside.
The server binds to `0.0.0.0:8080` so it accepts connections from any
interface — but the sandbox may not have a public IP.

## What you have

The sandbox internal network addresses:

| | |
| --- | --- |
| Internal hostname | `c-6b19a350-1463cd94-690a3b86c4fa` |
| Internal IP       | `21.0.2.130` |
| Port              | `8080` |

These are **not** reachable from the public internet. You need one
of the options below.

---

## Option 1 — Platform's public URL (recommended)

Most sandbox platforms (the one hosting this server, Replit, HuggingFace
Spaces, Fly.io, Render, Railway, etc.) expose a public URL for the
running process. Check the platform's UI for a URL like
`https://preview-<bot-id>.space-z.ai/` or `https://<random>.ngrok.app`.

Once you have it, point any OpenAI-compatible client at:

```
base_url = https://<your-public-url>/v1
api_key  = any
```

## Option 2 — ngrok (free, fastest to set up)

```bash
# 1. Install ngrok: https://ngrok.com/download
# 2. Sign up and get an auth token
ngrok config add-authtoken YOUR_TOKEN

# 3. Expose port 8080
ngrok http 8080
```

ngrok prints a URL like `https://abc-123.ngrok.app`. Use that as
your `base_url`:

```bash
curl https://abc-123.ngrok.app/v1/chat/completions \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{"model":"auto","messages":[{"role":"user","content":"hi"}]}'
```

Free tier limits: 1 tunnel, 40 req/min, dynamic URL (changes on
restart). Paid tier gives stable subdomains and more throughput.

## Option 3 — Cloudflare Tunnel (free, stable URL)

```bash
# Install cloudflared: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/get-started/create-remote-tunnel/
cloudflared tunnel login
cloudflared tunnel create g4f
cloudflared tunnel route dns g4f g4f.your-domain.com
cloudflared tunnel run --url http://localhost:8080 g4f
```

You get a stable `https://g4f.your-domain.com` URL pointing at your
local 8080. Requires owning a domain on Cloudflare.

## Option 4 — Tailscale (private mesh)

If you only need to reach the server from your own devices:

```bash
# On the sandbox:
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up

# On your laptop:
sudo tailscale up
```

Then reach the server at its Tailscale hostname:

```bash
curl http://<sandbox-tailscale-hostname>:8080/v1/models -H "Authorization: Bearer any"
```

Free for personal use up to 100 devices.

## Option 5 — SSH reverse tunnel

If you have a public server with SSH access:

```bash
# From the sandbox, reverse-tunnel its 8080 to your server's 8080:
ssh -R 8080:localhost:8080 user@your-public-server.com
```

Now `your-public-server.com:8080` proxies to the sandbox. Combine with
`autossh` for reliability:

```bash
autossh -M 0 -N -R 8080:localhost:8080 \
  -o ServerAliveInterval=30 -o ServerAliveCountMax=3 \
  user@your-public-server.com
```

## Option 6 — WireGuard / OpenVPN

For permanent production use, set up a VPN tunnel between the sandbox
and a public-facing server. Out of scope for this doc — see the
WireGuard docs at <https://www.wireguard.com>.

---

## Verifying remote connectivity

Use the bundled test client:

```bash
pip install openai
python download/remote_test.py --host https://your-public-url.example.com
```

Expected output:

```
GET  https://your-public-url.example.com/v1/models
  OK: 194 models
POST https://your-public-url.example.com/v1/chat/completions  (model=auto)
  provider: DuckDuckGo
  model   : auto
  content : An open-source toolkit aggregating access to various AI models.
```

## Configuring your client (quick reference)

### Python (OpenAI SDK)

```python
from openai import OpenAI
client = OpenAI(
    base_url="https://your-public-url/v1",
    api_key="any",
)
```

### JavaScript

```js
import OpenAI from "openai";
const client = new OpenAI({
  baseURL: "https://your-public-url/v1",
  apiKey: "any",
});
```

### LangChain

```python
from langchain_openai import ChatOpenAI
llm = ChatOpenAI(
    base_url="https://your-public-url/v1",
    api_key="any",
    model="auto",
)
```

### curl

```bash
curl https://your-public-url/v1/chat/completions \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{"model":"auto","messages":[{"role":"user","content":"hi"}]}'
```

### Any other OpenAI-compatible tool

Set the base URL to `https://your-public-url/v1` and the API key to
any non-empty string. If the tool asks for an "OpenAI-compatible"
endpoint, this is it.

## TLS considerations

- ngrok, Cloudflare Tunnel, and Tailscale all give you HTTPS
  automatically.
- For a raw tunnel without TLS, use Caddy in front:

  ```
  your-domain.com {
      reverse_proxy localhost:8080
  }
  ```

- Always use HTTPS for production. Set `G4F_API_KEY` and require it
  on every request to prevent abuse — see [SECURITY.md](SECURITY.md).

## CORS

The g4f server already allows CORS from any origin for the sandbox's
internal hostnames and `localhost`. To allow your own domain, set
the `G4F_CORS_ORIGINS` env var before starting:

```bash
export G4F_CORS_ORIGINS="https://your-frontend.com,https://app.your-domain.com"
bash scripts/serve.sh restart
```

This lets browser-based clients (a chat UI, an Electron app) call
the API directly without a backend proxy.
