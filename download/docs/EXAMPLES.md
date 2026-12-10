# Examples

Copy-paste examples for the g4f API server. Replace `http://localhost:8080`
with your sandbox's URL if running remotely. Auth header is
`Authorization: Bearer any` (any non-empty string works unless you've
set `G4F_API_KEY`).

## curl

### Chat completion (non-streaming)

```bash
curl -s http://localhost:8080/v1/chat/completions \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{
        "model": "auto",
        "messages": [
          {"role": "system", "content": "Answer in one short sentence."},
          {"role": "user", "content": "What is the speed of light?"}
        ]
      }' | python3 -m json.tool
```

### Chat completion (streaming)

```bash
curl -N http://localhost:8080/v1/chat/completions \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{
        "model": "auto",
        "stream": true,
        "messages": [{"role": "user", "content": "Count to 5 slowly."}]
      }'
```

### Switch provider per-request

```bash
curl "http://localhost:8080/v1/chat/completions?provider=Gemini" \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{"model":"auto","messages":[{"role":"user","content":"hi"}]}'
```

### List models

```bash
curl http://localhost:8080/v1/models -H "Authorization: Bearer any" \
  | python3 -c "import json,sys;print('\n'.join(m['id'] for m in json.load(sys.stdin)['data'][:20]))"
```

### Image generation

```bash
curl -s http://localhost:8080/v1/images/generations \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{
        "model": "flux",
        "prompt": "a white siamese cat sitting on a windowsill",
        "response_format": "url"
      }' | python3 -m json.tool
```

### Vision (image input)

```bash
IMG_B64=$(base64 -w0 cat.jpg)

curl http://localhost:8080/v1/chat/completions \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d "{
        \"model\": \"auto\",
        \"messages\": [{
          \"role\": \"user\",
          \"content\": [
            {\"type\": \"text\", \"text\": \"What's in this image?\"},
            {\"type\": \"image_url\",
             \"image_url\": {\"url\": \"data:image/jpeg;base64,${IMG_B64}\"}}
          ]
        }]
      }"
```

---

## Python — OpenAI SDK

```python
from openai import OpenAI

client = OpenAI(base_url="http://localhost:8080/v1", api_key="any")

# 1. Simple chat
resp = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "hi"}],
)
print(resp.choices[0].message.content)

# 2. Streaming
stream = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "Tell me a joke."}],
    stream=True,
)
for chunk in stream:
    if chunk.choices[0].delta.content:
        print(chunk.choices[0].delta.content, end="", flush=True)
print()

# 3. Switch provider via extra_query
resp = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "hi"}],
    extra_query={"provider": "Gemini"},
)
print(f"[{resp.provider}] {resp.choices[0].message.content}")

# 4. Function calling
tools = [{
    "type": "function",
    "function": {
        "name": "get_weather",
        "description": "Get weather for a city",
        "parameters": {
            "type": "object",
            "properties": {"city": {"type": "string"}},
            "required": ["city"],
        },
    },
}]
resp = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "What's the weather in Tokyo?"}],
    tools=tools,
)
tool_call = resp.choices[0].message.tool_calls[0]
print(tool_call.function.name, tool_call.function.arguments)

# 5. Image generation
result = client.images.generate(
    model="flux",
    prompt="a white siamese cat",
    response_format="b64_json",
)
import base64
with open("cat.png", "wb") as f:
    f.write(base64.b64decode(result.data[0].b64_json))
```

---

## Python — g4f client directly (no server)

```python
import g4f
from g4f.client import Client

# Pin a provider — no API server needed
client = Client(provider=g4f.Provider.DuckDuckGo)
resp = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "hi"}],
)
print(resp.choices[0].message.content)
```

See [USAGE.md](USAGE.md) for the full g4f client API.

---

## Async Python

```python
import asyncio
from g4f.client import AsyncClient

async def main():
    client = AsyncClient()
    resp = await client.chat.completions.create(
        model="auto",
        messages=[{"role": "user", "content": "hi"}],
    )
    print(resp.choices[0].message.content)

asyncio.run(main())
```

---

## JavaScript / Node.js

```js
import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "http://localhost:8080/v1",
  apiKey: "any",
});

// 1. Simple chat
const resp = await client.chat.completions.create({
  model: "auto",
  messages: [{ role: "user", content: "hi" }],
});
console.log(resp.choices[0].message.content);

// 2. Streaming
const stream = await client.chat.completions.create({
  model: "auto",
  messages: [{ role: "user", content: "Tell me a story." }],
  stream: true,
});
for await (const chunk of stream) {
  const delta = chunk.choices[0]?.delta?.content;
  if (delta) process.stdout.write(delta);
}
console.log();

// 3. Switch provider (extra_query)
const resp2 = await client.chat.completions.create({
  model: "auto",
  messages: [{ role: "user", content: "hi" }],
  extra_query: { provider: "Gemini" },
});
console.log(resp2.provider, resp2.choices[0].message.content);

// 4. Image generation
const img = await client.images.generate({
  model: "flux",
  prompt: "a white siamese cat",
  response_format: "b64_json",
});
import fs from "node:fs";
fs.writeFileSync("cat.png", Buffer.from(img.data[0].b64_json, "base64"));
```

---

## LangChain (Python)

```python
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate

llm = ChatOpenAI(
    base_url="http://localhost:8080/v1",
    api_key="any",
    model="auto",
)

prompt = ChatPromptTemplate.from_messages([
    ("system", "You are a concise coding assistant."),
    ("user", "{question}"),
])
chain = prompt | llm
print(chain.invoke({"question": "What is a Python decorator?"}).content)
```

---

## AutoGen / CrewAI / OpenAI agents

Any library that accepts `base_url` and `api_key` works:

```python
# AutoGen
from autogen import ConversableAgent
agent = ConversableAgent(
    name="bot",
    llm_config={
        "config_list": [{
            "model": "auto",
            "base_url": "http://localhost:8080/v1",
            "api_key": "any",
        }],
    },
)
```

```python
# CrewAI
from crewai import Agent, LLM
llm = LLM(
    model="openai/auto",
    base_url="http://localhost:8080/v1",
    api_key="any",
)
agent = Agent(llm=llm, role="Researcher", goal="...")
```

---

## curl with `jq` for nicer output

```bash
# Ask a question, extract just the content
curl -s http://localhost:8080/v1/chat/completions \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{"model":"auto","messages":[{"role":"user","content":"What is 2+2?"}]}' \
  | jq -r '.choices[0].message.content'

# Stream and pretty-print tokens
curl -N http://localhost:8080/v1/chat/completions \
  -H "Authorization: Bearer any" \
  -H "Content-Type: application/json" \
  -d '{"model":"auto","stream":true,"messages":[{"role":"user","content":"hi"}]}' \
  | while read -r line; do
      [[ "$line" =~ ^data:\ (.*)$ ]] && echo "${BASH_REMATCH[1]}" | jq -r '.choices[0].delta.content // empty' 2>/dev/null
    done
```

---

## Python REPL — quick exploration

```python
>>> from openai import OpenAI
>>> c = OpenAI(base_url="http://localhost:8080/v1", api_key="any")
>>> c.models.list().data[:5]
[Model(id='auto', ...), Model(id='nemotron-3.5-super-vl-120b-a12b', ...), ...]

>>> c.chat.completions.create(model="auto", messages=[{"role":"user","content":"hi"}]).choices[0].message.content
'Hello! How can I help you today?'
```

---

## Run the remote_test.py script

```bash
pip install openai
python download/remote_test.py --host http://your-sandbox:8080
# Or with a specific provider:
python download/remote_test.py --host http://your-sandbox:8080 --provider Gemini
```
