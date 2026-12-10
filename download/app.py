"""
g4f implementation — single launcher CLI.

Wraps every demo (sync chat, async chat, streaming, image gen,
provider probe, OpenAI-compatible API server) behind subcommands so
you have one entry point:

    python app.py chat       "what is 2+2?"
    python app.py async      "q1" "q2" "q3"
    python app.py stream     "explain entropy"
    python app.py image      "a siamese cat"
    python app.py providers  [--quick]
    python app.py serve      [--port 8080]

Run:  python app.py --help
"""
from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


# ---------- chat -----------------------------------------------------------
def cmd_chat(args: argparse.Namespace) -> int:
    from g4f.client import Client

    client = Client()
    resp = client.chat.completions.create(
        model=args.model,
        messages=[{"role": "user", "content": args.prompt}],
    )
    print(f"[model={resp.model} | provider={getattr(resp,'provider','?')}]")
    print(resp.choices[0].message.content)
    return 0


# ---------- async ----------------------------------------------------------
async def _async_one(client, prompt: str) -> str:
    resp = await client.chat.completions.create(
        model="auto",
        messages=[{"role": "user", "content": prompt}],
    )
    return f"[{resp.model}] {resp.choices[0].message.content.strip()}"


def cmd_async(args: argparse.Namespace) -> int:
    from g4f.client import AsyncClient

    async def run() -> int:
        client = AsyncClient()
        results = await asyncio.gather(
            *[_async_one(client, p) for p in args.prompts],
            return_exceptions=True,
        )
        for prompt, r in zip(args.prompts, results):
            print(f">>> {prompt}")
            print(r if not isinstance(r, Exception)
                  else f"ERROR: {type(r).__name__}: {r}")
            print("-" * 60)
        return 0

    return asyncio.run(run())


# ---------- stream ---------------------------------------------------------
def cmd_stream(args: argparse.Namespace) -> int:
    from g4f.client import Client

    client = Client()
    stream = client.chat.completions.create(
        model=args.model,
        messages=[{"role": "user", "content": args.prompt}],
        stream=True,
    )
    for chunk in stream:
        delta = chunk.choices[0].delta.content
        if delta:
            print(delta, end="", flush=True)
    print()
    return 0


# ---------- image ----------------------------------------------------------
def cmd_image(args: argparse.Namespace) -> int:
    import base64
    import time

    import g4f
    from g4f.client import Client

    client = Client(provider=g4f.Provider.PollinationsImage)
    last_exc = None
    for attempt in range(1, 4):
        try:
            resp = client.images.generate(
                model=args.model,
                prompt=args.prompt,
                response_format="b64_json",
            )
            item = resp.data[0]
            out = HERE / "generated" / "image.png"
            out.parent.mkdir(parents=True, exist_ok=True)
            if getattr(item, "b64_json", None):
                out.write_bytes(base64.b64decode(item.b64_json))
                print(f"File : {out}")
            elif getattr(item, "url", None):
                print(f"URL  : {item.url}")
            return 0
        except Exception as exc:
            last_exc = exc
            if "402" in str(exc) or "45 second" in str(exc):
                print(f"  rate-limited (attempt {attempt}/3); waiting 50s...")
                time.sleep(50)
                continue
            print(f"ERROR: {type(exc).__name__}: {exc}", file=sys.stderr)
            return 1
    print(f"ERROR: {type(last_exc).__name__}: {last_exc}", file=sys.stderr)
    return 1


# ---------- providers ------------------------------------------------------
def cmd_providers(args: argparse.Namespace) -> int:
    import concurrent.futures
    import time
    import warnings

    import g4f
    from g4f.client import Client

    warnings.filterwarnings("ignore")
    skip = {"BaseProvider", "AsyncProvider", "AsyncGeneratorProvider",
            "RetryProvider", "AsyncRetryProvider", "AnyProvider",
            "BingCreateImages", "BlackForestLabs_Flux1Dev",
            "BlackForestLabs_Flux1KontextDev", "BraveSearch",
            "AgentTools", "CachedSearch", "DDGS"}

    def probe(name: str) -> tuple[str, str]:
        try:
            cls = getattr(g4f.Provider, name)
        except AttributeError:
            return (name, "missing")
        if args.quick and getattr(cls, "working", False) is not True:
            return (name, "skipped")
        try:
            client = Client(provider=cls)
            t = time.monotonic()
            resp = client.chat.completions.create(
                model=getattr(cls, "default_model", "gpt-4o-mini"),
                messages=[{"role": "user", "content": "ping"}],
                timeout=30,
            )
            dt = time.monotonic() - t
            text = (resp.choices[0].message.content or "").strip()
            return (name, f"ok ({dt:.1f}s)" if text else "empty")
        except Exception as exc:  # noqa: BLE001
            return (name, f"err: {type(exc).__name__}")

    names = [n for n in dir(g4f.Provider)
             if not n.startswith("_") and n[0].isupper() and n not in skip]
    print(f"Probing {len(names)} providers (quick={args.quick})...")
    ok = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        for name, status in ex.map(lambda n: probe(n), names):
            (ok if status.startswith("ok") else []).append(name)
            print(f"  [{'+' if status.startswith('ok') else '-'}] "
                  f"{name:30s} {status}")
    print(f"\nWorking: {len(ok)}  /  Total probed: {len(names)}")
    return 0


# ---------- serve ----------------------------------------------------------
def cmd_serve(args: argparse.Namespace) -> int:
    import uvicorn
    from g4f.api import create_app

    print(f"g4f API on http://{args.host}:{args.port}/v1  "
          f"(docs at /api-docs)")
    uvicorn.run(create_app(), host=args.host, port=args.port, log_level="info")
    return 0


# ---------- argparse -------------------------------------------------------
def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="app.py",
        description="g4f implementation launcher (gpt4free demos).",
    )
    sub = p.add_subparsers(dest="cmd", required=True)

    c = sub.add_parser("chat", help="One synchronous chat completion.")
    c.add_argument("prompt")
    c.add_argument("--model", default="auto")
    c.set_defaults(func=cmd_chat)

    a = sub.add_parser("async", help="Run several prompts concurrently.")
    a.add_argument("prompts", nargs="+")
    a.set_defaults(func=cmd_async)

    s = sub.add_parser("stream", help="Stream a single completion.")
    s.add_argument("prompt")
    s.add_argument("--model", default="auto")
    s.set_defaults(func=cmd_stream)

    i = sub.add_parser("image", help="Generate an image with flux.")
    i.add_argument("prompt")
    i.add_argument("--model", default="flux")
    i.set_defaults(func=cmd_image)

    pr = sub.add_parser("providers", help="Probe working providers.")
    pr.add_argument("--quick", action="store_true")
    pr.set_defaults(func=cmd_providers)

    sv = sub.add_parser("serve", help="Run OpenAI-compatible API server.")
    sv.add_argument("--host", default="0.0.0.0")
    sv.add_argument("--port", type=int, default=8080)
    sv.set_defaults(func=cmd_serve)

    return p


def main() -> int:
    args = build_parser().parse_args()
    try:
        return args.func(args)
    except KeyboardInterrupt:
        print("\nInterrupted.")
        return 130
    except Exception as exc:  # noqa: BLE001
        print(f"ERROR: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
