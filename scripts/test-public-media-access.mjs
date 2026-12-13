import assert from 'node:assert/strict';
import atmaMediaWorker from '../atma-media-worker/index.js';
import pdlplMediaWorker from '../pdlpl-media-worker/index.js';

const previousFetch = globalThis.fetch;
const previousCaches = globalThis.caches;
const chapterId = '123e4567-e89b-42d3-a456-426614174000';
let atmaStatus = 'published';
let pdlplStatus = 'published';
let atmaDeletedAt = null;

globalThis.caches = {
  default: {
    async match() { return undefined; },
    async put() {},
  },
};

globalThis.fetch = async input => {
  const url = new URL(input.url || input);
  if (url.pathname.endsWith('/rest/v1/chapters')) {
    return new Response(JSON.stringify([{
      id: chapterId,
      chapter_number: 9,
      status: atmaStatus,
      deleted_at: atmaDeletedAt,
    }]), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  if (url.pathname.endsWith('/rest/v1/pal_do_pal_ke_lamhe_chapters')) {
    return new Response(JSON.stringify([{
      id: chapterId,
      status: pdlplStatus,
    }]), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  return new Response(JSON.stringify({ error: 'Unexpected test request.' }), {
    status: 404,
    headers: { 'Content-Type': 'application/json' },
  });
};

const object = {
  body: new Uint8Array([1, 2, 3]),
  httpEtag: '"test-etag"',
  writeHttpMetadata(headers) { headers.set('Content-Type', 'image/webp'); },
};

const atmaEnv = {
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
  MANGA_BUCKET: {
    async get() { return object; },
    async list() { return { objects: [] }; },
  },
};

const pdlplEnv = {
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
  PDLPL_BUCKET: { async get() { return object; } },
};

try {
  const atmaUrl = `https://media.example/storage/v1/object/public/chapter-pages/${chapterId}/9/page.webp`;
  const atmaPublic = await atmaMediaWorker.fetch(new Request(atmaUrl), atmaEnv);
  assert.equal(atmaPublic.status, 200, 'Published Atma Rekha Chapter 9 must be readable without login.');
  assert.match(atmaPublic.headers.get('cache-control') || '', /public/);

  atmaStatus = 'draft';
  const atmaDraft = await atmaMediaWorker.fetch(new Request(atmaUrl), atmaEnv);
  assert.equal(atmaDraft.status, 404, 'Draft Atma Rekha pages must remain private.');

  atmaStatus = 'published';
  atmaDeletedAt = '2026-12-01T00:00:00Z';
  const atmaDeleted = await atmaMediaWorker.fetch(new Request(atmaUrl), atmaEnv);
  assert.equal(atmaDeleted.status, 404, 'Soft-deleted Atma Rekha chapters must remain private.');

  atmaDeletedAt = null;
  const pdlplUrl = `https://media.example/media/chapters/${chapterId}/pages/1/page.webp`;
  const pdlplPublic = await pdlplMediaWorker.fetch(new Request(pdlplUrl), pdlplEnv);
  assert.equal(pdlplPublic.status, 200, 'Published PDPKL pages must be readable without login.');
  assert.match(pdlplPublic.headers.get('cache-control') || '', /public/);

  pdlplStatus = 'draft';
  const pdlplDraft = await pdlplMediaWorker.fetch(new Request(pdlplUrl), pdlplEnv);
  assert.equal(pdlplDraft.status, 404, 'Draft PDPKL pages must remain private.');

  const upload = await pdlplMediaWorker.fetch(new Request(pdlplUrl, {
    method: 'PUT',
    body: new Uint8Array([1]),
    headers: { 'Content-Type': 'image/webp' },
  }), pdlplEnv);
  assert.equal(upload.status, 401, 'Anonymous users must not be able to upload PDPKL media.');

  console.log('Public media access tests passed.');
} finally {
  globalThis.fetch = previousFetch;
  globalThis.caches = previousCaches;
}
