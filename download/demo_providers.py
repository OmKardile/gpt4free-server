"""
g4f implementation — provider discovery.

Enumerates all installed g4f providers, classifies each as
working/non-working for a simple text prompt, and prints a summary.
Useful to see what's actually usable from your environment without
hand-testing 95 providers.

Run:  python demo_providers.py [--quick]
"""
from __future__ import annotations

import argparse
import concurrent.futures
import sys
import time
import warnings

import g4f
from g4f.client import Client

warnings.filterwarnings("ignore")

# Providers that are obviously not general chat completers (image,
# search, audio, base classes). We skip them in the probe loop.
_SKIP_NAMES = {
    "BaseProvider", "AsyncProvider", "AsyncGeneratorProvider",
    "RetryProvider", "AsyncRetryProvider", "AnyProvider",
    "BingCreateImages", "BlackForestLabs_Flux1Dev",
    "BlackForestLabs_Flux1KontextDev", "GeminiPro", "CopilotAccount",
    "OpenaiAccount", "OpenaiChat", "Raycast",
    "Airforce", "PollinationsImage", "HuggingFaceImage", "FlowGpt",
    "MediaProvider", "AsyncMediaProvider",
    "BraveSearch", "AgentTools", "CachedSearch",
    "You", "PerplexityLabs", "DDGS",
}


def _probe(name: str, timeout: float = 30.0) -> tuple[str, str]:
    """Probe one provider. Returns (name, 'ok'|'err: ...')."""
    try:
        provider_cls = getattr(g4f.Provider, name)
    except AttributeError:
        return (name, "missing")
    if getattr(provider_cls, "working", False) is False:
        return (name, "marked-not-working")
    try:
        client = Client(provider=provider_cls)
        start = time.monotonic()
        resp = client.chat.completions.create(
            model=getattr(provider_cls, "default_model", "gpt-4o-mini"),
            messages=[{"role": "user", "content": "ping"}],
            timeout=timeout,
        )
        dt = time.monotonic() - start
        text = (resp.choices[0].message.content or "").strip()
        if not text:
            return (name, "empty-response")
        return (name, f"ok ({dt:.1f}s): {text[:60]!r}")
    except Exception as exc:  # noqa: BLE001
        return (name, f"err: {type(exc).__name__}: {str(exc)[:80]}")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--quick", action="store_true",
                    help="Only probe providers marked working by g4f.")
    args = ap.parse_args()

    all_names = [n for n in dir(g4f.Provider)
                 if not n.startswith("_") and n[0].isupper()]
    candidates = []
    for n in all_names:
        if n in _SKIP_NAMES:
            continue
        if args.quick:
            try:
                cls = getattr(g4f.Provider, n)
            except Exception:
                continue
            if getattr(cls, "working", False) is not True:
                continue
        candidates.append(n)
    print(f"Probing {len(candidates)} of {len(all_names)} providers "
          f"(quick={args.quick})...\n")

    ok, fail = [], []
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        futures = {ex.submit(_probe, n): n for n in candidates}
        for fut in concurrent.futures.as_completed(futures):
            name, status = fut.result()
            (ok if status.startswith("ok") else fail).append((name, status))
            marker = "+" if status.startswith("ok") else "-"
            print(f"  [{marker}] {name:30s} {status}")

    print("\n=== Summary ===")
    print(f"Working   : {len(ok)}")
    print(f"Not working: {len(fail)}")
    if ok:
        print("\nWorking providers:")
        for name, _ in sorted(ok):
            print(f"  - {name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
