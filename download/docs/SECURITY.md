# Security

The g4f API server is designed to be open by default — any
non-empty `Authorization` header is accepted, no audit logging,
no rate limiting. That's fine for local development but
**dangerous on the public internet**. This doc covers what to do.

---

## Threat model

| Threat | Risk | Mitigation |
| --- | --- | --- |
| Anyone on the internet can hit your server | Resource abuse (provider rate limits → your IP banned) | Set `G4F_API_KEY` and require it; use a reverse proxy with rate limiting |
| Your provider API keys leak via logs | Cost abuse, account compromise | Don't log request bodies; use a secret manager |
| Browser cookies are uploaded to g4f providers | Account compromise, private chat leak | Don't use cookie-based providers in production |
| Users can hit `/v1/models` and see all 194 models | Information disclosure | Auth-protect `/v1/models` too, or filter the list |
| g4f upstream changes break your app | Service interruption | Pin g4f version in `requirements.txt`; test before upgrade |
| g4f has a vulnerability | Compromise of the sandbox | Run in a container; limit network egress; subscribe to g4f security advisories |

---

## Authentication

### Default: open to anyone with any non-empty key

```bash
# This works for anyone:
curl http://your-server:8080/v1/chat/completions \
  -H "Authorization: Bearer any-string-here" ...
```

### Set a real API key

```bash
export G4F_API_KEY=sk-choose-a-long-random-string-here
bash scripts/serve.sh restart
```

Now every request must send:

```bash
-H "Authorization: Bearer sk-choose-a-long-random-string-here"
```

Mismatched keys are rejected with `401 Unauthorized`. Empty keys
are rejected too.

### Generate a strong key

```bash
python3 -c "import secrets; print('sk-' + secrets.token_urlsafe(32))"
# sk-abc123...
```

### Don't log the key

The default uvicorn log level is `info` — it doesn't log request
bodies or headers. Don't set `log_level=debug` in production; that
would log every header including `Authorization`.

---

## Network exposure

### Bind to localhost only

If you only need local access:

```bash
G4F_HOST=127.0.0.1 bash scripts/serve.sh restart
```

Now nothing outside the host can reach port 8080. Pair with an SSH
tunnel for remote access:

```bash
ssh -L 8080:localhost:8080 user@server
# Now http://localhost:8080 on your laptop → server's 8080
```

### Reverse proxy with rate limiting

Caddy:

```
g4f.your-domain.com {
    reverse_proxy localhost:8080

    # Rate limit: 60 req/min per IP
    rate_limit {
        zone per_ip 60r/m
    }
}
```

nginx:

```nginx
limit_req_zone $binary_remote_addr zone=g4f:10m rate=60r/m;

server {
    listen 443 ssl;
    server_name g4f.your-domain.com;

    location / {
        limit_req zone=g4f burst=10 nodelay;
        proxy_pass http://localhost:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_buffering off;       # important for streaming
    }
}
```

### Firewall

Allow only your reverse proxy's IP:

```bash
sudo ufw allow from 10.0.0.5 to any port 8080
sudo ufw deny 8080
```

---

## Provider API key handling

### Don't commit keys

The `.gitignore` in this repo excludes `.env` and `.git-credentials`.
Keep it that way. If you accidentally commit a key:

```bash
# Rotate the key immediately (assume it's compromised)
# Then rewrite history:
git filter-repo --path .env --invert-paths
# Force-push:
git push --force origin main
```

### Use a secret manager

For production, load keys from a secret manager instead of env vars:

- AWS Secrets Manager
- Google Secret Manager
- HashiCorp Vault
- Doppler / Infisical / dotenv-vault

The g4f server reads `G4F_API_KEY` from env — but you can wrap it
in a shell script that pulls from your secret manager first:

```bash
#!/bin/bash
export G4F_API_KEY=$(aws secretsmanager get-secret-value \
    --secret-id g4f/api-key --query SecretString --output text)
bash /home/z/my-project/scripts/serve.sh restart
```

### Per-provider keys

Some providers read their own env vars (e.g. `OPENROUTER_API_KEY`).
Set them only in the runtime environment, never in code.

---

## Browser-cookie providers

`ChatGPT`, `GLM`, `Bing`, `DeepInfra`, `Pi` use your browser session
cookies to authenticate. If you use these:

- The cookies grant access to your account on those services.
- g4f uploads your prompts to those services **using your account**.
- Your prompts become part of your account history on those services.

**Don't use these in production.** For personal use:

- Use a separate, throwaway account.
- Don't put cookies in a place where they could leak (don't commit
  `har_and_cookies/`).
- Rotate the cookies regularly.

---

## Input / output sanitization

The g4f server passes your prompt straight to the provider. There's
no sanitization. If you're exposing the API to untrusted users:

- Add an input filter (banned words, prompt-injection detection).
- Don't echo the user's prompt back in error messages (XSS via API).
- Strip HTML in the response if you're going to render it.

---

## Logging

The server logs:

- Request start/end (method, path, status, client IP, duration)
- g4f internal errors (provider failures, retries)

The server does **not** log:

- Request bodies (your prompts)
- Response bodies (model output)
- Authorization headers

If you turn on `log_level=debug`, that changes — uvicorn will log
all of the above. Don't do that in production.

### What to log

- Request id, timestamp, client IP, model, provider, status, duration.
- Token counts (for billing/quota tracking).
- Error classes (for monitoring).

### What NOT to log

- Request bodies (PII, secrets).
- Authorization headers.
- Full response bodies (large, low signal).

---

## Monitoring

### Health check

```bash
# Simple up-check:
curl -sf http://your-server:8080/v1/models -H "Authorization: Bearer $G4F_API_KEY" >/dev/null \
  && echo "OK" || echo "DOWN"
```

The bundled `scripts/status_check.sh` does this and pushes the
result to the GitHub README every 10 minutes. Use it as a template
for your own monitoring.

### Uptime monitoring

Use a free uptime monitor like UptimeRobot, Pingdom, or Healthchecks.io
to ping `https://your-domain/v1/models` every minute. Alert on
non-2xx responses.

### Metrics

Expose Prometheus metrics with a sidecar:

```python
# metrics.py — quick & dirty
from prometheus_client import Counter, Histogram, start_http_server
REQUESTS = Counter("g4f_requests_total", "Total requests", ["provider", "status"])
LATENCY  = Histogram("g4f_request_seconds", "Request latency",   ["provider"])
start_http_server(9090)  # metrics endpoint
```

Or wrap uvicorn with `prometheus-fastapi-instrumentator`.

---

## Responsible use

- **Respect the providers' TOS.** Some providers forbid programmatic
  access. g4f is in a legal gray area — use at your own risk.
- **Don't resell.** Free providers are free for end users. Reselling
  access to them violates their TOS and ruins it for everyone.
- **Don't abuse rate limits.** If a provider rate-limits you, slow
  down — don't rotate IPs to evade. Get a paid key if you need more.
- **Don't share keys.** Each user should get their own key, with
  per-key quotas.

---

## Checklist for production deployment

- [ ] Set `G4F_API_KEY` to a strong, random value
- [ ] Bind to `127.0.0.1` if running behind a reverse proxy
- [ ] TLS termination at the proxy (Caddy, nginx, Cloudflare)
- [ ] Rate limiting at the proxy (e.g. 60 req/min per IP)
- [ ] Audit log: requests, status, latency (not bodies)
- [ ] Uptime monitor on `/v1/models`
- [ ] Alert on >1% 5xx rate
- [ ] Update g4f regularly: `pip install -U g4f[all]`
- [ ] Pin g4f version in `requirements.txt` after testing
- [ ] Back up your config (env vars, secret manager entries)
- [ ] Don't use browser-cookie providers in production
- [ ] Rotate API keys quarterly
- [ ] Subscribe to g4f security advisories
