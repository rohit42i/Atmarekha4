import { useEffect, useMemo, useState } from 'react';
import { fetchCloudflareReaderAnalytics } from './engagement';
import './admin-content-analytics.css';

const WINDOWS = [{ value: 1, label: '24 Hours' }, { value: 7, label: '7 Days' }, { value: 30, label: '30 Days' }, { value: 90, label: '90 Days' }];
const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const count = value => number(value).toLocaleString('en-IN', { maximumFractionDigits: 0 });
const percent = value => number(value).toFixed(1) + '%';
const duration = value => {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  const seconds = Math.max(0, Math.round(Number(value)));
  if (seconds < 60) return seconds + ' sec';
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes + ' min' + (remainder ? ' ' + remainder + ' sec' : '');
};

function Metric({ label, value, detail }) {
  return <article className="ar-content-metric"><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>;
}

export default function AdminContentAnalytics() {
  const [contentType, setContentType] = useState('story');
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchCloudflareReaderAnalytics(days, contentType)
      .then(result => { if (active) setData(result); })
      .catch(reason => { if (active) { setData(null); setError(reason?.message || 'Reader analytics could not be loaded.'); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [days, contentType, refreshKey]);

  const chapters = useMemo(() => [...(data?.chapters || [])].sort((a, b) =>
    number(b.sessions) - number(a.sessions) || number(b.average_engaged_seconds) - number(a.average_engaged_seconds)
  ), [data]);
  const stories = useMemo(() => {
    const groups = new Map();
    for (const row of chapters) {
      const key = row.story_id || row.content_title || 'Untitled';
      const current = groups.get(key) || {
        key,
        title: row.content_title || (contentType === 'pdpkl' ? 'Pal Do Pal Ke Lamhe' : 'Untitled story'),
        sessions: 0,
        completed: 0,
        activeSeconds: 0,
        engagedSessions: 0,
        elapsedSeconds: 0,
        settledSessions: 0,
        chapters: 0,
      };
      current.sessions += number(row.sessions);
      current.completed += number(row.completed_sessions);
      current.activeSeconds += number(row.average_engaged_seconds) * number(row.engaged_sessions);
      current.engagedSessions += number(row.engaged_sessions);
      current.elapsedSeconds += number(row.average_reading_seconds) * number(row.settled_sessions);
      current.settledSessions += number(row.settled_sessions);
      current.chapters += 1;
      groups.set(key, current);
    }
    return [...groups.values()].map(row => ({
      ...row,
      averageActiveSeconds: row.engagedSessions ? row.activeSeconds / row.engagedSessions : null,
      completionRate: row.sessions ? row.completed / row.sessions * 100 : 0,
    })).sort((a, b) => b.sessions - a.sessions);
  }, [chapters, contentType]);

  const summary = data?.summary || {};
  const daily = data?.daily_trend || [];
  const maxDaily = Math.max(1, ...daily.map(row => number(row.sessions)));
  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ['Reader analytics', contentType, 'Period days', days],
      ['Sessions', summary.sessions], ['Unique readers', summary.unique_readers],
      ['Total active reading time', duration(summary.total_engaged_seconds)],
      ['Average active reading time', duration(summary.average_engaged_seconds)],
      ['Average elapsed session time', duration(summary.average_reading_seconds)],
      ['Completion rate', percent(summary.completion_rate)],
      [],
      ['Story / series', 'Chapter', 'Language', 'Sessions', 'Readers', 'Avg active time', 'Avg elapsed time', 'Completion rate'],
      ...chapters.map(row => [
        row.content_title, row.chapter_title || (row.chapter_number == null ? 'Special' : 'Chapter ' + row.chapter_number),
        row.language, row.sessions, row.readers, duration(row.average_engaged_seconds),
        duration(row.average_reading_seconds), percent(row.average_completion_percent),
      ]),
      [],
      ['Date', 'Sessions', 'Completed', 'Exits', 'Inactive'],
      ...daily.map(row => [row.day, row.sessions, row.completed, row.exits, row.inactive]),
    ];
    const csv = '\uFEFF' + rows.map(row => row.map(value => '"' + String(value ?? '').replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = (contentType === 'story' ? 'story' : 'pdpkl') + '-reader-analytics-' + days + 'd.csv';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  return <section className="ar-content-analytics">
    <header className="ar-content-head">
      <div><span className="ar-content-kicker">READING PERFORMANCE</span><h2>Story &amp; PDPKL analytics</h2><p>Active reading time counts visible, focused reading—not time left open in a background tab.</p></div>
      <div className="ar-content-actions">
        <div className="ar-content-switch" role="group" aria-label="Content analytics">
          <button type="button" className={contentType === 'story' ? 'active' : ''} onClick={() => setContentType('story')}>Stories &amp; novels</button>
          <button type="button" className={contentType === 'pdpkl' ? 'active' : ''} onClick={() => setContentType('pdpkl')}>PDPKL</button>
        </div>
        <div className="ar-content-switch" role="group" aria-label="Reporting period">
          {WINDOWS.map(option => <button key={option.value} type="button" className={days === option.value ? 'active' : ''} onClick={() => setDays(option.value)}>{option.label}</button>)}
        </div>
        <button type="button" className="ar-content-action" onClick={() => setRefreshKey(value => value + 1)} disabled={loading}>Refresh</button>
        <button type="button" className="ar-content-action" onClick={exportCsv} disabled={!data}>Export CSV</button>
      </div>
    </header>

    {error && <div className="ar-content-notice" role="alert">{error}</div>}
    {loading && <div className="ar-content-notice" role="status">Loading reader analytics…</div>}
    {!loading && data && <>
      <div className="ar-content-metrics">
        <Metric label="Reading sessions" value={count(summary.sessions)} detail="Chapter visits in this period"/>
        <Metric label="Unique readers" value={count(summary.unique_readers)} detail="Pseudonymous browser identities"/>
        <Metric label="Total active time" value={duration(summary.total_engaged_seconds)} detail="Combined focused reading time"/>
        <Metric label="Average active time" value={duration(summary.average_engaged_seconds)} detail="Per session with active tracking"/>
        <Metric label="Average session time" value={duration(summary.average_reading_seconds)} detail="Elapsed time; may include pauses"/>
        <Metric label="Completion rate" value={percent(summary.completion_rate)} detail={count(summary.completed_sessions) + ' completed sessions'}/>
        <Metric label="Average reading depth" value={percent(summary.average_completion_percent)} detail="Highest recorded position"/>
      </div>

      <section className="ar-content-panel">
        <div className="ar-content-panel-head"><div><span className="ar-content-kicker">CONTENT PERFORMANCE</span><h3>Most-read {contentType === 'story' ? 'stories' : 'series'}</h3></div></div>
        {stories.length ? <div className="ar-content-story-list">{stories.map((item, index) => <article key={item.key}>
          <span className="ar-content-rank">{index + 1}</span>
          <div className="ar-content-story-main"><div><strong>{item.title}</strong><small>{item.chapters} {item.chapters === 1 ? 'chapter' : 'chapters'} tracked · {count(item.sessions)} sessions</small></div><div className="ar-content-story-bar"><i style={{ width: Math.max(2, item.sessions / Math.max(1, stories[0].sessions) * 100) + '%' }}/></div></div>
          <div className="ar-content-story-stat"><strong>{duration(item.averageActiveSeconds)}</strong><small>Avg active</small></div>
          <div className="ar-content-story-stat"><strong>{percent(item.completionRate)}</strong><small>Completed</small></div>
        </article>)}</div> : <p className="ar-content-empty">No reading sessions recorded for this content yet. New visits will appear here.</p>}
      </section>

      <section className="ar-content-panel">
        <div className="ar-content-panel-head"><div><span className="ar-content-kicker">CHAPTER BREAKDOWN</span><h3>What readers opened</h3></div></div>
        {chapters.length ? <div className="ar-content-table-wrap"><table className="ar-content-table"><thead><tr><th>Story / chapter</th><th>Language</th><th>Sessions</th><th>Readers</th><th>Avg active time</th><th>Avg session time</th><th>Read depth</th></tr></thead><tbody>{chapters.map(row => <tr key={row.chapter_id}>
          <td><strong>{row.content_title || 'Untitled'}</strong><small>{row.chapter_title || (row.chapter_number == null ? 'Special chapter' : 'Chapter ' + row.chapter_number)}</small></td>
          <td>{String(row.language || 'en').toLowerCase().startsWith('hi') ? 'Hindi' : 'English'}</td>
          <td>{count(row.sessions)}</td><td>{count(row.readers)}</td><td>{duration(row.average_engaged_seconds)}</td><td>{duration(row.average_reading_seconds)}</td><td>{percent(row.average_completion_percent)}</td>
        </tr>)}</tbody></table></div> : <p className="ar-content-empty">No chapter-level data yet.</p>}
      </section>

      <section className="ar-content-panel">
        <div className="ar-content-panel-head"><div><span className="ar-content-kicker">DAILY ACTIVITY</span><h3>Reading sessions by day</h3></div></div>
        {daily.length ? <div className="ar-content-trend" role="img" aria-label="Daily reader sessions">{daily.map(row => <div key={row.day} title={row.day + ': ' + count(row.sessions) + ' sessions'}><i style={{ height: Math.max(row.sessions ? 3 : 0, number(row.sessions) / maxDaily * 100) + '%' }}/><small>{row.day.slice(5)}</small></div>)}</div> : <p className="ar-content-empty">No daily activity yet.</p>}
      </section>
      <p className="ar-content-footnote">Readers are counted using anonymous browser identifiers, not account names. Active time is based on focused, visible heartbeats and can be slightly undercounted if a browser closes before sending its last update. Tracking respects Do Not Track and Global Privacy Control. Data starts when this tracking update is deployed; it cannot reconstruct earlier reading sessions.</p>
    </>}
  </section>;
}
