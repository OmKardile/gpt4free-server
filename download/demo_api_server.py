"""
g4f implementation — OpenAI-compatible REST API server.

Boots g4f's built-in FastAPI app on port 8080. Endpoints mirror the
OpenAI API (POST /v1/chat/completions, POST /v1/images/generations,
GET /v1/models). Any client that targets api.openai.com can be pointed
at http://localhost:8080/v1 with any non-empty API key.

Run:  python demo_api_server.py [--port 8080]
"""
from __future__ import annotations

import argparse
import sys


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8080)
    ap.add_argument("--host", default="0.0.0.0")
    ap.add_argument("--debug", action="store_true")
    args = ap.parse_args()

    print("Starting g4f OpenAI-compatible API server...")
    print(f"  Base URL : http://{args.host}:{args.port}/v1")
    print("Swagger UI : http://localhost:{}/api-docs".format(args.port))
    print("  Models   : GET  /v1/models")
    print("  Chat     : POST /v1/chat/completions")
    print("  Images   : POST /v1/images/generations")
    print()
    print("curl example:")
    print(f'  curl http://localhost:{args.port}/v1/chat/completions \\')
    print('       -H "Authorization: Bearer any-string" \\')
    print('       -H "Content-Type: application/json" \\')
    print('       -d \'{"model":"auto","messages":[{"role":"user","content":"hi"}]}\'')
    print()
    print("Ctrl-C to stop.\n")

    # g4f exposes the FastAPI app via the `create_app` factory in
    # g4f.api; uvicorn is a dependency of g4f[all]. We import lazily so
    # just running --help does not pay the import cost.
    import uvicorn
    from g4f.api import create_app

    app = create_app()
    uvicorn.run(app, host=args.host, port=args.port, log_level="info")
    return 0


if __name__ == "__main__":
    sys.exit(main())
