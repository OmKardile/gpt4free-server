"""
g4f implementation — streaming chat completions.

Demonstrates the OpenAI-compatible streaming interface. Tokens are
returned incrementally as the model produces them; you can print,
write to a file, or pipe downstream as they arrive.

Run:  python demo_chat_stream.py
"""
from __future__ import annotations

import sys

from g4f.client import Client


def stream_chat(prompt: str, model: str = "auto") -> None:
    client = Client()
    stream = client.chat.completions.create(
        model=model,
        messages=[{"role": "user", "content": prompt}],
        stream=True,
    )
    for chunk in stream:
        delta = chunk.choices[0].delta.content
        if delta:
            print(delta, end="", flush=True)
    print()  # final newline


def main() -> int:
    prompt = "In 3 short bullet points, list the planets of the solar system."
    print(f">>> {prompt}\n")
    try:
        stream_chat(prompt)
    except Exception as exc:  # noqa: BLE001
        print(f"\nERROR: {type(exc).__name__}: {exc}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
