# Deployment

How to run the g4f API server in production. The server is a single
Python process (FastAPI + uvicorn) — there's no database, no message
queue, no shared state. Stateful things (rate-limit counters,
conversation cache) live in-process and don't survive a restart.

## Quick options (pick one)

| Method | Best for |
| --- | --- |
| **nohup** | Single-box, no admin rights, simplest |
| **screen / tmux** | Interactive supervision, easy log viewing |
| **systemd** | Production on a Linux VM you control |
| **Docker** | Reproducible, portable, easy to update |
| **Docker Compose** | Same + reverse proxy / TLS in one place |
| **screen + cron watchdog** | The sandbox approach used here |

## Option 1 — nohup

```bash
cd /home/z/my-project
nohup python3 -c "
import uvicorn
from g4f.api import create_app, AppConfig
AppConfig.load_from_env()
uvicorn.run(create_app(), host='0.0.0.0', port=8080, log_level='info')
" > /var/log/g4f.log 2>&1 &
echo $! > /var/run/g4f.pid
disown
```

Tail logs with `tail -f /var/log/g4f.log`. Kill with
`kill $(cat /var/run/g4f.pid)`.

## Option 2 — screen / tmux

```bash
screen -dmS g4f python3 -c "
import uvicorn
from g4f.api import create_app
uvicorn.run(create_app(), host='0.0.0.0', port=8080, log_level='info')
"
# later: screen -r g4f
# detach: Ctrl-A d
# kill:   screen -X -S g4f quit
```

## Option 3 — systemd

`/etc/systemd/system/g4f.service`:

```ini
[Unit]
Description=g4f OpenAI-compatible API server
After=network.target

[Service]
Type=simple
User=g4f
WorkingDirectory=/opt/gpt4free-server
Environment=G4F_PROVIDER=DuckDuckGo
Environment=G4F_PORT=8080
Environment=G4F_API_KEY=
ExecStart=/opt/gpt4free-server/.venv/bin/python -c "import uvicorn; from g4f.api import create_app, AppConfig; AppConfig.load_from_env(); uvicorn.run(create_app(), host='0.0.0.0', port=8080, log_level='info')"
Restart=always
RestartSec=5
StandardOutput=append:/var/log/g4f.log
StandardError=append:/var/log/g4f.log

[Install]
WantedBy=multi-user.target
```

```bash
sudo useradd -r -s /bin/false g4f || true
sudo mkdir -p /opt/gpt4free-server /var/log
sudo chown g4f:g4f /opt/gpt4free-server /var/log/g4f.log
# (clone repo + install deps into /opt/gpt4free-server/.venv as user g4f)
sudo systemctl daemon-reload
sudo systemctl enable --now g4f
sudo systemctl status g4f
sudo journalctl -u g4f -f
```

## Option 4 — Docker

The g4f project publishes a Docker image:

```bash
docker pull hlohaus789/g4f
docker run -d --name g4f \
  -p 8080:8080 -p 7900:7900 \
  --shm-size="2g" \
  -v "$PWD/har_and_cookies:/app/har_and_cookies" \
  -v "$PWD/generated_media:/app/generated_media" \
  hlohaus789/g4f:latest
```

Or build from this repo:

```dockerfile
# Dockerfile
FROM python:3.12-slim

WORKDIR /app
RUN pip install --no-cache-dir -U "g4f[all]" uvicorn

COPY download/ ./download/
COPY scripts/  ./scripts/

ENV G4F_HOST=0.0.0.0
ENV G4F_PORT=8080
ENV G4F_PROVIDER=DuckDuckGo
EXPOSE 8080

CMD ["python", "-c", "import uvicorn; from g4f.api import create_app, AppConfig; AppConfig.load_from_env(); uvicorn.run(create_app(), host='0.0.0.0', port=8080)"]
```

```bash
docker build -t gpt4free-server .
docker run -d --name g4f -p 8080:8080 --restart unless-stopped gpt4free-server
docker logs -f g4f
```

## Option 5 — Docker Compose

`docker-compose.yml`:

```yaml
version: "3.9"
services:
  g4f:
    build: .
    ports:
      - "8080:8080"
    environment:
      - G4F_PROVIDER=DuckDuckGo
      - G4F_API_KEY=${G4F_API_KEY:-}
    restart: unless-stopped
    shm_size: 2g
    volumes:
      - ./har_and_cookies:/app/har_and_cookies
      - ./generated_media:/app/generated_media

  caddy:
    image: caddy:2
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile
      - caddy_data:/data
    depends_on: [g4f]

volumes:
  caddy_data:
```

`Caddyfile` (auto-TLS for `g4f.example.com`):

```
g4f.example.com {
    reverse_proxy g4f:8080
}
```

```bash
docker compose up -d
docker compose logs -f
```

## Option 6 — sandbox approach (used here)

`scripts/serve.sh start` boots the server with `nohup` and writes the
pid to `scripts/g4f.pid`. A cron job (see [CONFIGURATION.md](CONFIGURATION.md))
checks the pid every 10 minutes and restarts if dead.

```bash
bash scripts/serve.sh start     # boot
bash scripts/serve.sh stop      # kill
bash scripts/serve.sh restart
bash scripts/serve.sh status    # pid + log + /v1/models probe
bash scripts/serve.sh logs      # tail -f
bash scripts/serve.sh test      # curl the chat endpoint
```

## Reverse proxy + TLS (production)

For internet-facing deployments, put Caddy or nginx in front:

```
# Caddyfile — automatic HTTPS via Let's Encrypt
g4f.example.com {
    reverse_proxy localhost:8080
}
```

```bash
# Install Caddy, then:
sudo caddy start
```

See [REMOTE_ACCESS.md](REMOTE_ACCESS.md) for tunnel options (ngrok,
tailscale, cloudflare tunnel) if you don't have a public IP.

## Process supervision checklist

Whatever method you pick, make sure you have:

- [ ] Auto-restart on crash (`Restart=always` for systemd,
      `--restart unless-stopped` for Docker, or a cron watchdog)
- [ ] Logs that don't grow unbounded (`journalctl --vacuum-time=7d`
      or logrotate)
- [ ] Health check (curl `/v1/models` periodically)
- [ ] TLS termination (Caddy, nginx, or a tunnel)
- [ ] Auth (set `G4F_API_KEY` and require it on every request)
- [ ] Rate limit (Caddy / nginx can throttle per-IP before traffic
      reaches g4f)

## Scaling out

The g4f server is stateless and horizontal-scalable. Run multiple
instances behind a load balancer and you're done. Rate limits are
per-IP from the provider's perspective — multiple instances share
the same external IP unless you rotate them.

For real production throughput:

- Get a [g4f.dev membership](https://g4f.dev/members.html) — higher
  quota, single endpoint, no provider rotation needed.
- Or run multiple instances with different external IPs (proxy pool).
- Or use paid providers (OpenRouter, Together, Anthropic) — g4f
  supports them all behind the same OpenAI-compatible API.
