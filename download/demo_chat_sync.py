"""
g4f implementation — synchronous chat completions.

Uses g4f's Client (OpenAI-compatible surface) to call community
providers automatically. `model="auto"` lets g4f pick a working
provider; you can also pin a specific model string.

Run:  python demo_chat_sync.py
"""
from __future__ import annotations

import sys

from g4f.client import Client


def chat(prompt: str, model: str = "auto") -> str:
    client = Client()
    response = client.chat.completions.create(
        model=model,
        messages=[{"role": "user", "content": prompt}],
    )
    choice = response.choices[0]
    provider = getattr(response, "provider", None) or "unknown"
    print(f"[model={response.model} | provider={provider}]")
    return choice.message.content


def main() -> int:
    prompts = [
        "Reply in exactly 8 words: what is the capital of France?",
        "Give a one-line Python expression that sums 1..100.",
    ]
    for p in prompts:
        print(f"\n>>> {p}")
        try:
            text = chat(p)
            print(text)
        except Exception as exc:  # noqa: BLE001
            print(f"ERROR: {type(exc).__name__}: {exc}")
        print("-" * 60)
    return 0


if __name__ == "__main__":
    sys.exit(main())
