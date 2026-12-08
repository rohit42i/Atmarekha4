import { useEffect, useMemo, useState } from 'react';
import { fetchCloudflareSiteAnalytics } from './engagement';
import { AdminIcon, GlassCard, SectionHeader } from './admin-redesign-ui.jsx';
import './admin-website-analytics.css';

const WINDOWS = [
  { value: 1, label: '24 Hours' },
  { value: 7, label: '7 Days' },
  { value: 30, label: '30 Days' },
  { value: 90, label: '90 Days' },
];
const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const format = value => number(value).toLocaleString('en-IN');
const percent = value => value == null ? '—' : number(value).toFixed(1) + '%';

function Metric({ label, value, note, icon }) {
  return <article className="ar-site-metric">
    <span className="ar-site-metric-icon"><AdminIcon name={icon} size={17}/></span>
    <small>{label}</small>
    <strong>{value == null ? '—' : value}</strong>
    <span className="ar-site-metric-note">{note}</span>
  </article>;
}

function Ranking({ title, rows, empty = 'No tracked data yet.' }) {
  const max = Math.max(1, ...(rows || []).map(row => number(row.count)));
  return <GlassCard className="ar-site-ranking">
    <SectionHeader title={title}/>
    {(rows || []).length ? <div className="ar-site-ranking-list">{rows.map((row, index) => <div key={row.label}>
      <span className="ar-site-rank">{index + 1}</span>
      <div className="ar-site-rank-main"><div><strong>{row.label}</strong><small>{format(row.count)}</small></div><i><b style={{ width: Math.max(2, number(row.count) / max * 100) + '%' }}/></i></div>
    </div>)}</div> : <p className="ar-site-empty">{empty}</p>}
  </GlassCard>;
}

export default function AdminWebsiteAnalytics() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchCloudflareSiteAnalytics(days).then(result => {
      if (active) setData(result);
    }).catch(err => {
      if (active) { setData(null); setError(err?.message || 'Website analytics could not be loaded.'); }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [days, refreshKey]);

  const maxTrend = useMemo(() => Math.max(1, ...(data?.daily_trend || []).map(row => number(row.pageviews))), [data]);
  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ['Atma Rekha website analytics', new Date().toISOString()],
      ['Period days', days], ['Pageviews', data.pageviews], ['Unique browsers', data.unique_visitors],
      ['Sessions', data.sessions], ['Repeat visitors in period', data.repeat_visitors_in_period],
      ['Bounce rate', data.bounce_rate], ['Pages per session', data.pages_per_session], [],
      ['Date', 'Pageviews', 'Unique browsers'],
      ...(data.daily_trend || []).map(row => [row.day, row.pageviews, row.unique_visitors]), [],
      ['Page', 'Pageviews'], ...(data.top_pages || []).map(row => [row.label, row.count]), [],
      ['Traffic source', 'Pageviews'], ...(data.traffic_sources || []).map(row => [row.label, row.count]), [],
      ['Country', 'Pageviews'], ...(data.countries || []).map(row => [row.label, row.count]),
    ];
    const csv = '\uFEFF' + rows.map(row => row.map(value => '"' + String(value ?? '').replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'atma-rekha-website-analytics-' + days + 'd.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return <section className="ar-site-analytics">
    <header className="ar-site-analytics-head">
      <div><span className="ar-kicker">WEBSITE REACH</span><h2>Website analytics</h2><p>First-party page activity, separate from Cloudflare edge request totals and chapter reading metrics.</p></div>
      <div className="ar-site-analytics-actions">
        <div className="ar-period-switch" role="group" aria-label="Website analytics period">
          {WINDOWS.map(option => <button type="button" key={option.value} className={days === option.value ? 'active' : ''} aria-pressed={days === option.value} onClick={() => setDays(option.value)}>{option.label}</button>)}
        </div>
        <button type="button" className="ar-site-action" onClick={() => setRefreshKey(value => value + 1)} disabled={loading}><AdminIcon name="refresh" size={15}/> Refresh</button>
        <button type="button" className="ar-site-action" onClick={exportCsv} disabled={!data}><AdminIcon name="download" size={15}/> Export CSV</button>
      </div>
    </header>

    {error && <div className="ar-site-notice" role="alert"><strong>Analytics unavailable.</strong> {error}</div>}
    {loading && <div className="ar-site-notice" role="status">Loading website analytics…</div>}
    {!loading && data && <>
      {!data.coverage_complete && <div className="ar-site-notice" role="status">{data.coverage_note}</div>}
      <div className="ar-site-edge-panel">
        <div><span className="ar-kicker">CLOUDFLARE EDGE ANALYTICS</span><strong>HTTP traffic and IP-based reach</strong><p>Separate from browser pageviews and chapter readers. Cloudflare uses UTC calendar-day buckets.</p></div>
        {data.edge_analytics?.available ? <div className="ar-site-edge-values"><Metric label="Edge requests" value={format(data.edge_analytics.requests)} note="Cloudflare HTTP requests" icon="globe"/><Metric label="Daily unique IPs · summed" value={format(data.edge_analytics.daily_unique_ips_sum)} note="Same IP can recur on different days" icon="network"/></div> : <p className="ar-site-edge-missing">{data.edge_analytics?.reason || 'Cloudflare edge analytics are not connected.'}</p>}
      </div>
      <div className="ar-site-metrics">
        <Metric label="Page views" value={format(data.pageviews)} note="Tracked page loads and SPA navigation" icon="eye"/>
        <Metric label="Unique browsers" value={format(data.unique_visitors)} note="Anonymous first-party browser IDs" icon="users"/>
        <Metric label="Sessions" value={format(data.sessions)} note="30-minute inactivity window" icon="activity"/>
        <Metric label="Repeat visitors" value={format(data.repeat_visitors_in_period)} note="Browsers with 2+ sessions in this period" icon="repeat"/>
        <Metric label="Bounce rate" value={percent(data.bounce_rate)} note="One-page sessions / all sessions" icon="log-out"/>
        <Metric label="Pages per session" value={data.pages_per_session == null ? '—' : number(data.pages_per_session).toFixed(2)} note="Average tracked pages per session" icon="chart"/>
      </div>
      <GlassCard className="ar-site-trend">
        <SectionHeader eyebrow="TRAFFIC TREND" title="Daily page views" description="Daily pageviews and unique browser counts."/>
        <div className="ar-site-trend-chart" role="img" aria-label="Daily pageview bars">
          {(data.daily_trend || []).map(row => <div key={row.day} title={row.day + ': ' + format(row.pageviews) + ' pageviews'}><i style={{ height: Math.max(row.pageviews ? 3 : 0, row.pageviews / maxTrend * 100) + '%' }}/><small>{row.day.slice(5)}</small></div>)}
        </div>
      </GlassCard>
      <div className="ar-site-rank-grid">
        <Ranking title="Top pages" rows={data.top_pages}/>
        <Ranking title="Traffic sources" rows={data.traffic_sources}/>
        <Ranking title="Countries" rows={data.countries}/>
        <Ranking title="Devices" rows={data.devices}/>
        <Ranking title="Browsers" rows={data.browsers}/>
      </div>
      <div className="ar-site-footnote">
        <strong>How to read these numbers</strong>
        <p>These are browser pageviews recorded after this tracker was deployed. Unique browsers are not verified people: one person can use multiple devices, and several people can share one browser. Automated user agents are filtered, but sophisticated bots may still execute JavaScript. Cloudflare edge analytics counts HTTP traffic and IP-based visitors, including requests that never run this tracker. Its daily unique-IP values are summed across days, so one IP can recur; the 24-hour edge figure is the current UTC calendar day, not a rolling 24 hours. Historical pageviews from before deployment cannot be reconstructed from this source.</p>
        <p>{data.tracking_started_at ? 'Oldest event in this selected period: ' + new Date(data.tracking_started_at).toLocaleString('en-IN') + '. ' : ''}{data.events_scanned ? format(data.events_scanned) + ' events scanned. ' : ''}Last updated: {data.updated_at ? new Date(data.updated_at).toLocaleString('en-IN') : '—'}.</p>
      </div>
    </>}
  </section>;
}
