import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

const API = 'https://atma-rekha-analytics.rohitbaswaraj.workers.dev/v1/admin/cloudflare';
const VIEWS = [
  ['account', 'Account'], ['analytics', 'Account Analytics'], ['audit-logs', 'Audit Logs'],
  ['workers', 'Workers'], ['logs', 'Logs'], ['observability', 'Observability'],
  ['intel', 'Intel'], ['radar', 'Radar'], ['custom-dashboards', 'Custom Dashboards'],
];

function pretty(value) {
  if (value == null) return 'Not available';
  if (typeof value === 'string') return value;
  return JSON.stringify(value, null, 2);
}

const SECTION_VIEW = {
  'Cloudflare Account': 'account',
  'Cloudflare Account Analytics': 'analytics',
  'Cloudflare Custom Dashboards': 'custom-dashboards',
  'Cloudflare Audit Logs': 'audit-logs',
  'Cloudflare Intel': 'intel',
  'Cloudflare Logs': 'logs',
  'Cloudflare Observability': 'observability',
  'Cloudflare Radar': 'radar',
};

export default function CloudflareAdmin({ section = 'Cloudflare Account' }) {
  const [view, setView] = useState(SECTION_VIEW[section] || 'account');
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [domain, setDomain] = useState('');
  const [sql, setSql] = useState('SELECT * FROM events.httpRequests LIMIT 100');
  const [dashboards, setDashboards] = useState([]);
  const [dashboardName, setDashboardName] = useState('');
  const [saving, setSaving] = useState(false);

  const request = useCallback(async (nextView, options = {}) => {
    setLoading(true);
    setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Your admin session has expired. Sign in again.');
      const params = new URLSearchParams({ view: nextView });
      if (nextView === 'intel' && options.domain) params.set('domain', options.domain);
      const response = await fetch(API + '?' + params.toString(), {
        method: options.method || 'GET',
        headers: { Authorization: 'Bearer ' + session.access_token, ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
        ...(options.body ? { body: JSON.stringify(options.body) } : {}),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.available === false) throw new Error(result.error || 'Cloudflare request failed (' + response.status + ').');
      setPayload(result);
      if (nextView === 'custom-dashboards') setDashboards(Array.isArray(result.dashboards) ? result.dashboards : []);
    } catch (e) {
      setPayload(null);
      setError(e?.message || 'Unable to load Cloudflare data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { setView(SECTION_VIEW[section] || 'account'); }, [section]);
  useEffect(() => { request(view); }, [view, request]);

  const saveDashboards = async next => {
    setSaving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Your admin session has expired.');
      const response = await fetch(API + '?view=custom-dashboards', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ dashboards: next }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not save dashboards.');
      setDashboards(result.dashboards || next);
      setPayload(result);
    } catch (e) { setError(e?.message || 'Could not save dashboards.'); }
    finally { setSaving(false); }
  };

  const runSql = () => request('analytics', { method: 'POST', body: { sql } });

  return <section className="admin-stack">
    <section className="admin-card">
      <div className="admin-card-title"><div><span>CLOUDFLARE ACCOUNT</span><h2>Infrastructure & security</h2><p>Live account data through the authenticated analytics Worker. Access follows the Cloudflare API token scopes.</p></div><button type="button" onClick={() => request(view)} disabled={loading}>Refresh</button></div>
      <div className="ar-cf-nav">{VIEWS.map(([key, label]) => <button key={key} type="button" className={view === key ? 'active' : ''} onClick={() => setView(key)}>{label}</button>)}</div>
    </section>
    {view === 'intel' && <section className="admin-card"><label>Domain lookup<input value={domain} onChange={e => setDomain(e.target.value)} placeholder="example.com"/></label><button type="button" onClick={() => request('intel', { domain: domain.trim() })} disabled={loading || !domain.trim()}>Look up domain</button></section>}
    {view === 'analytics' && <section className="admin-card"><div className="admin-card-title"><div><span>READ-ONLY SQL</span><h2>Account Analytics</h2></div></div><textarea value={sql} onChange={e => setSql(e.target.value)} rows={5} spellCheck="false"/><button type="button" onClick={runSql} disabled={loading || !/^\s*SELECT\b/i.test(sql)}>Run query</button></section>}
    {view === 'custom-dashboards' && <section className="admin-card"><div className="admin-card-title"><div><span>SAVED QUERIES</span><h2>Custom Dashboards</h2><p>Save named read-only Analytics Engine SQL queries in the private R2-backed admin store.</p></div></div><form onSubmit={e => { e.preventDefault(); if (!dashboardName.trim() || !sql.trim()) return; saveDashboards([...dashboards, { id: crypto.randomUUID(), name: dashboardName.trim(), query: sql }]); setDashboardName(''); }}><input value={dashboardName} onChange={e => setDashboardName(e.target.value)} placeholder="Dashboard name"/><textarea value={sql} onChange={e => setSql(e.target.value)} rows={4}/><button type="submit" disabled={saving || !dashboardName.trim() || !/^\s*SELECT\b/i.test(sql)}>Save dashboard</button></form><div className="admin-mini-list">{dashboards.map(item => <article key={item.id}><strong>{item.name}</strong><pre>{item.query}</pre><div className="admin-row-actions"><button type="button" onClick={() => { setSql(item.query); setView('analytics'); }}>Open query</button><button type="button" disabled={loading} onClick={() => { setSql(item.query); setView('analytics'); request('analytics', { method: 'POST', body: { sql: item.query } }); }}>Run</button><button type="button" className="danger-text" disabled={saving} onClick={() => saveDashboards(dashboards.filter(row => row.id !== item.id))}>Delete</button></div></article>)}</div></section>}
    {loading && <section className="admin-card"><p>Loading live Cloudflare data…</p></section>}
    {error && <section className="admin-card"><strong>Cloudflare data unavailable</strong><p>{error}</p><small>Check that the Worker secret has the required account-level permissions. No sample metrics are shown.</small></section>}
    {!loading && !error && payload && <section className="admin-card"><div className="admin-card-title"><div><span>LIVE RESPONSE</span><h2>{VIEWS.find(item => item[0] === view)?.[1]}</h2><p>Updated {payload.updated_at ? new Date(payload.updated_at).toLocaleString() : 'just now'}</p></div></div><pre className="ar-cf-json">{pretty(payload.result ?? payload)}</pre></section>}
    <style>{`
      .ar-cf-nav{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px}
      .ar-cf-nav button{border:1px solid var(--admin-border,#ddd);background:transparent;color:inherit;border-radius:6px;padding:9px 12px}
      .ar-cf-nav button.active{background:var(--admin-text,#171717);color:var(--admin-bg,#fff)}
      .ar-cf-json{white-space:pre-wrap;overflow:auto;max-height:65vh;font:12px/1.6 ui-monospace,monospace;background:var(--admin-panel,#f5f5f5);padding:16px;border-radius:8px}
      .admin-card textarea{width:100%;max-width:100%;font:13px/1.5 ui-monospace,monospace}
    `}</style>
  </section>;
}
