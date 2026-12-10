"""
g4f implementation — image generation.

Uses g4f's image-generation interface. We pin PollinationsImage
(a no-API-key provider) and request `response_format="b64_json"` so
g4f actually downloads and decodes the image (the URL form is fine
too, but b64_json means we always have a real artefact in hand).

Run:  python demo_image.py [--prompt "..."] [--model flux]
"""
from __future__ import annotations

import argparse
import base64
import sys
import time
from pathlib import Path

import g4f
from g4f.client import Client


def generate(prompt: str, out_path: Path, model: str = "flux",
             max_retries: int = 3) -> str:
    """Generate one image, retrying past the Pollinations free-tier
    rate limit (1 image / 45s / IP)."""
    client = Client(provider=g4f.Provider.PollinationsImage)
    last_exc = None
    for attempt in range(1, max_retries + 1):
        try:
            response = client.images.generate(
                model=model,
                prompt=prompt,
                response_format="b64_json",
            )
            item = response.data[0]
            if getattr(item, "b64_json", None):
                out_path.parent.mkdir(parents=True, exist_ok=True)
                out_path.write_bytes(base64.b64decode(item.b64_json))
                return f"saved -> {out_path}"
            if getattr(item, "url", None):
                return f"url  -> {item.url}"
            return "empty response"
        except Exception as exc:  # noqa: BLE001
            last_exc = exc
            msg = str(exc)
            if "45 second" in msg or "Retry after" in msg or "402" in msg:
                wait = 50
                print(f"  rate-limited (attempt {attempt}/{max_retries}); "
                      f"waiting {wait}s for Pollinations cooldown...")
                time.sleep(wait)
                continue
            raise
    raise last_exc  # type: ignore[misc]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--prompt",
                    default="a white siamese cat sitting on a windowsill, "
                            "soft morning light, photorealistic")
    ap.add_argument("--model", default="flux")
    args = ap.parse_args()

    out_path = Path(__file__).resolve().parent / "generated" / "image.png"
    print(f">>> {args.prompt}")
    try:
        msg = generate(args.prompt, out_path, args.model)
        print(msg)
    except Exception as exc:  # noqa: BLE001
        print(f"ERROR: {type(exc).__name__}: {exc}")
        print("Note: free image providers may rate-limit; try again "
              "in a minute or set G4F_POLLINATIONS_API_KEY.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
