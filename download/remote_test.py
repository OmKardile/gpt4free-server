"""
Remote test client — verifies the g4f API server is reachable and
working from outside the sandbox. Run from anywhere with the official
OpenAI SDK installed.

    pip install openai
    python remote_test.py --host http://<sandbox-host>:8080
"""
from __future__ import annotations

import argparse
import sys

try:
    from openai import OpenAI
except ImportError:
    print("Install the SDK first:  pip install openai")
    sys.exit(2)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--host", default="http://127.0.0.1:8080",
                    help="Base URL of the g4f API server (no /v1).")
    ap.add_argument("--api-key", default="any")
    ap.add_argument("--model", default="auto")
    ap.add_argument("--provider", default=None,
                    help="Optional provider name passed via ?provider=.")
    ap.add_argument("--prompt", default="Reply in exactly 5 words: what is gpt4free?")
    args = ap.parse_args()

    base_url = f"{args.host.rstrip('/')}/v1"
    if args.provider:
        # OpenAI SDK passes extra_query through to the request URL.
        client = OpenAI(base_url=base_url, api_key=args.api_key)
        extra = {"provider": args.provider}
    else:
        client = OpenAI(base_url=base_url, api_key=args.api_key)
        extra = None

    print(f"GET  {base_url}/models")
    try:
        models = client.models.list()
        print(f"  OK: {len(models.data)} models")
    except Exception as exc:  # noqa: BLE001
        print(f"  ERROR: {type(exc).__name__}: {exc}")
        return 1

    print(f"POST {base_url}/chat/completions  (model={args.model}"
          f"{', provider=' + args.provider if args.provider else ''})")
    try:
        resp = client.chat.completions.create(
            model=args.model,
            messages=[{"role": "user", "content": args.prompt}],
            extra_query=extra,
        )
    except Exception as exc:  # noqa: BLE001
        print(f"  ERROR: {type(exc).__name__}: {exc}")
        return 1

    print(f"  provider: {getattr(resp, 'provider', None)}")
    print(f"  model   : {resp.model}")
    print(f"  content : {resp.choices[0].message.content}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
