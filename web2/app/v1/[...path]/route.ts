// app/api/v1/[...path]/route.ts — same-origin proxy to the g4f API.
//
// The browser only ever calls relative URLs (the skill's preview rule):
//   /v1/models, /v1/chat/completions, /v1/images/generations
//
// This handler forwards each request to the g4f API at
// http://127.0.0.1:8080/v1/*, streaming the response back so chat
// streaming (SSE) and image generation work.

import type { NextRequest } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const API_BASE = process.env.G4F_API_BASE || 'http://127.0.0.1:8080/v1';

const HOP_BY_HOP = new Set([
  'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
  'te', 'trailers', 'transfer-encoding', 'upgrade',
]);

function buildHeaders(req: NextRequest): Headers {
  const h = new Headers();
  req.headers.forEach((v, k) => {
    if (!HOP_BY_HOP.has(k.toLowerCase()) && k.toLowerCase() !== 'host') h.set(k, v);
  });
  const url = new URL(API_BASE);
  h.set('Host', url.host);
  return h;
}

async function proxy(req: NextRequest, segments: string[]) {
  // API_BASE is e.g. 'http://127.0.0.1:8080/v1'. We append '/<segments>'
  // so the upstream URL is 'http://127.0.0.1:8080/v1/models', etc.
  const path = '/' + segments.join('/');
  const target = API_BASE.replace(/\/$/, '') + path + (req.nextUrl.search || '');
  const init: RequestInit = {
    method: req.method,
    headers: buildHeaders(req),
    redirect: 'manual',
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    init.body = await req.text();
  }
  try {
    const upstream = await fetch(target, init);
    const headers = new Headers();
    upstream.headers.forEach((v, k) => {
      if (!HOP_BY_HOP.has(k.toLowerCase())) headers.set(k, v);
    });
    headers.set('Access-Control-Allow-Origin', '*');
    headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    // The g4f API streams chat completions as SSE; pass the body through
    // without buffering so the page can read it as a stream.
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers,
    });
  } catch (e: any) {
    return new Response(
      JSON.stringify({ error: { message: `g4f API unreachable: ${e?.message ?? e}`, type: 'proxy_error' } }),
      { status: 502, headers: { 'Content-Type': 'application/json' } },
    );
  }
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return proxy(req, path);
}
export async function POST(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return proxy(req, path);
}
export async function PUT(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return proxy(req, path);
}
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return proxy(req, path);
}
export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    },
  });
}
