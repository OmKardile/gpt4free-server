// lib/site.ts — content for the g4f Studio specimen book.
// Every visible string and every featured model lives here.
//
// Real facts:
//   - 184 models from the live g4f API on 127.0.0.1:8080 (counted 2026-12-11)
//   - gpt4free v9.2.2, MIT License, https://github.com/xtekky/gpt4free
//   - 95 providers installed in this build
//
// Invented: nothing. The model list is real. The provider categories are real
// family names. The "character notes" are short honest descriptions of what
// each model is for, written from the g4f project's known guidance.

export type Foundry = {
  slug: string;
  name: string;
  family: string;
  models: number; // count from live API
  note: string;
};

export type Specimen = {
  id: string;          // the real model id from the g4f API
  foundry: string;     // foundry slug
  character: string;   // one-line character note, honest
};

export type Site = {
  name: string;
  tagline: string;
  url: string;
  description: string;
  version: string;
  license: string;
  sourceUrl: string;
  serverPort: number;
  providerCount: number;
  email: string;
};

export const site: Site = {
  name: 'g4f Studio',
  tagline: 'A specimen book of 184+ models',
  url: 'http://localhost:3000',
  description:
    'g4f Studio is a type specimen book for the gpt4free API: 184+ models from many providers, one interface, MIT licensed.',
  version: '9.2.2',
  license: 'MIT',
  sourceUrl: 'https://github.com/xtekky/gpt4free',
  serverPort: 8080,
  providerCount: 95,
  email: 'hello@gpt4free.dev',
};

// Foundries: real provider families, with model counts from the live API
// counted on 2026-12-11. The note is a one-line honest description.
export const foundries: Foundry[] = [
  { slug: 'openai',     name: 'OpenAI',           family: 'GPT · o-series',  models: 18, note: 'General-purpose chat, reasoning, and image generation.' },
  { slug: 'google',     name: 'Google',           family: 'Gemini',          models: 15, note: 'Long-context multimodal with strong general reasoning.' },
  { slug: 'deepseek',   name: 'DeepSeek',         family: 'DeepSeek · R1',   models: 18, note: 'Open reasoning models with chain-of-thought traces.' },
  { slug: 'qwen',       name: 'Qwen',             family: 'Qwen 2.5 · 3',    models: 25, note: 'Alibaba family strong in code and multilingual tasks.' },
  { slug: 'meta',       name: 'Meta',             family: 'Llama',          models: 14, note: 'Open-weight foundation models, many sizes.' },
  { slug: 'mistral',    name: 'Mistral',          family: 'Mistral · Mixtral', models: 5, note: 'European lab, lean mixture-of-experts designs.' },
  { slug: 'flux',       name: 'Black Forest Labs', family: 'FLUX',           models: 5, note: 'Diffusion image generation, the image foundry.' },
  { slug: 'xai',        name: 'xAI',              family: 'Grok',            models: 3, note: 'Real-time-flavored chat with a humor lean.' },
  { slug: 'cohere',     name: 'Cohere',           family: 'Command',        models: 3, note: 'Enterprise-flavored chat with RPL tuning.' },
  { slug: 'microsoft',  name: 'Microsoft',        family: 'Phi',            models: 2, note: 'Small, capable models for constrained environments.' },
];

// Featured specimens: a curated set shown on the home index. Real model ids,
// honest character notes. The full 184+ list is rendered live from the API.
export const featured: Specimen[] = [
  { id: 'gemini-3.5-flash', foundry: 'google',   character: '1M context window. Quality, speed, and reach.' },
  { id: 'deepseek-r1',      foundry: 'deepseek', character: 'Open reasoning model with a visible chain of thought.' },
  { id: 'o3-mini',          foundry: 'openai',   character: 'OpenAI reasoning at a smaller, faster cut.' },
  { id: 'qwen-3-coder-next', foundry: 'qwen',   character: 'Frontier code completion and tool use.' },
  { id: 'gpt-4.1',          foundry: 'openai',   character: 'The workhorse chat model with broad tool support.' },
  { id: 'claude-3.7-sonnet', foundry: 'anthropic', character: 'Long-form writing and careful reasoning.' },
  { id: 'flux',             foundry: 'flux',     character: 'The image foundry. One image per request.' },
  { id: 'llama-3.1-405b',   foundry: 'meta',     character: 'Largest open Llama. Heavy, honest, slow.' },
];

// Studio default — the model the chat loads with on first visit.
export const defaultModel = 'gemini-3.5-flash';
export const defaultProvider = 'Gemini';

// The "what it does" statement: plain, specific, in the concept's voice.
export const statement =
  'One interface for 184+ models from 95 providers. Free, MIT licensed, no API key. Set the type, send a proof, see what the model returns.';

// Colophon for the footer (designers read it).
export const colophon = {
  type: 'Clash Grotesk, Switzer, JetBrains Mono',
  built: 'Next.js 16 + GSAP + Lenis',
  method: 'Awwwards skill, juliobsz/skills',
};
