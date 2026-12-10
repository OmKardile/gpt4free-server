"""
g4f implementation — async chat completions.

Uses g4f's AsyncClient. Multiple prompts are dispatched concurrently
with asyncio.gather to show throughput on independent requests.

Run:  python demo_chat_async.py
"""
from __future__ import annotations

import asyncio
import sys

from g4f.client import AsyncClient


async def one(client: AsyncClient, prompt: str) -> str:
    response = await client.chat.completions.create(
        model="auto",
        messages=[{"role": "user", "content": prompt}],
    )
    choice = response.choices[0]
    return f"[{response.model}] {choice.message.content.strip()}"


async def main() -> int:
    client = AsyncClient()
    prompts = [
        "Reply in 6 words: why is the sky blue?",
        "Reply in 6 words: what is the speed of light?",
        "Reply in 6 words: who wrote Hamlet?",
    ]
    results = await asyncio.gather(*[one(client, p) for p in prompts],
                                  return_exceptions=True)
    for prompt, result in zip(prompts, results):
        print(f">>> {prompt}")
        if isinstance(result, Exception):
            print(f"ERROR: {type(result).__name__}: {result}")
        else:
            print(result)
        print("-" * 60)
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
