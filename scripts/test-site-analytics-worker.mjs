import assert from 'node:assert/strict';
import analyticsWorker from '../analytics-worker/worker.js';

class MemoryR2 {
  constructor() { this.objects = new Map(); }
  async put(key, value) { this.objects.set(key, typeof value === 'string' ? value : String(value)); return { key }; }
  async get(key) {
    const value = this.objects.get(key);
    return value == null ? null : { json: async () => JSON.parse(value), text: async () => value };
  }
  async list({ prefix = '', limit = 1000, cursor } = {}) {
    const keys = [...this.objects.keys()].filter(key => key.startsWith(prefix)).sort();
    const start = cursor ? Math.max(0, keys.indexOf(cursor) + 1) : 0;
    const objects = keys.slice(start, start + limit).map(key => ({ key }));
    const truncated = start + objects.length < keys.length;
    return { objects, truncated, cursor: truncated ? objects.at(-1)?.key : undefined };
  }
}

const env = {
  ANALYTICS_BUCKET: new MemoryR2(),
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
};
const origin = 'https://www.atmarekha.in';
const viewerKey = 'viewer-key-for-site-analytics-0001';
const sessionId = 'd9428888-0000-4000-8000-000000000001';
const originalFetch = globalThis.fetch;
globalThis.fetch = async url => {
  const value = String(url);
  if (value.includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'admin-user-id' }), { status: 200 });
  if (value.includes('/rest/v1/admins?')) return new Response(JSON.stringify([{ user_id: 'admin-user-id' }]), { status: 200 });
  throw new Error('Unexpected fetch in test: ' + value);
};

try {
  const write = await analyticsWorker.fetch(new Request('https://analytics.test/v1/site-pageview', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 Chrome/120.0.0.0 Safari/537.36' },
    body: JSON.stringify({ viewerKey, sessionId, path: '/chapters', referrer: 'https://www.instagram.com/' }),
  }), env);
  assert.equal(write.status, 202);
  assert.equal((await write.json()).recorded, true);

  const bot = await analyticsWorker.fetch(new Request('https://analytics.test/v1/site-pageview', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json', 'User-Agent': 'Googlebot/2.1' },
    body: JSON.stringify({ viewerKey, sessionId, path: '/chapters' }),
  }), env);
  assert.equal(bot.status, 202);
  assert.equal((await bot.json()).ignored, 'automated_traffic');

  const analytics = await analyticsWorker.fetch(new Request('https://analytics.test/v1/admin/site-analytics?days=30', {
    method: 'GET',
    headers: { Origin: origin, Authorization: 'Bearer test-token' },
  }), env);
  assert.equal(analytics.status, 200);
  const result = await analytics.json();
  assert.equal(result.pageviews, 1);
  assert.equal(result.unique_visitors, 1);
  assert.equal(result.sessions, 1);
  assert.equal(result.top_pages[0].label, '/chapters');
  assert.equal(result.traffic_sources[0].label, 'Social');
  assert.equal(result.coverage_complete, true);
  assert.equal(result.edge_analytics.available, false, 'edge analytics should clearly report missing optional token');

  const invalid = await analyticsWorker.fetch(new Request('https://analytics.test/v1/site-pageview', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ viewerKey: 'short', sessionId, path: '/chapters' }),
  }), env);
  assert.equal(invalid.status, 400);
  console.log('Site analytics worker tests passed.');
} finally {
  globalThis.fetch = originalFetch;
}
