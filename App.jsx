import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { buildChapters, buildChapterPages, formatChapterLabel, formatChapterEyebrow, normalizeChapterLanguage } from './chapters';
const AdminLogin = lazy(() => import('./AdminLogin.jsx'));
const AdminPanel = lazy(() => import('./AdminPanel.jsx'));
import Footer from './Footer';
const InfoPage = lazy(() => import('./InfoPage.jsx'));
import HomeAnnouncement from './HomeAnnouncement';
const PalDoPalKeLamhe = lazy(() => import('./PalDoPalKeLamhe.jsx'));
import { buildPdlplChapters } from './palDoPalKeLamhe';
import { getAdminRole } from './adminAuth';
import { fetchPublicMediaBlobUrl, supabase } from './supabase';

import { addComment, createReaderJourneySessionId, fetchChapterComments, fetchChapterEngagement, fetchCommentLikes, fetchPublicEngagement, likeComment, recordChapterShare, recordChapterView, recordReaderJourneyEvent, reportComment, sendReaderJourneyExitBeacon, submitRating } from './engagement';
import { chapterCanonicalUrl, chapterLanguageUrl, chapterPath, findChapterForPath, getSiteRoute, isChapterPath, legacyChapterIdFromHash } from './routes';
import ChapterDiscovery, { ChapterDiscoveryRender } from './ChapterDiscovery.jsx';
import ContinueReading from './ContinueReading.jsx';
const PrivacyCenter = lazy(() => import('./PrivacyCenter.jsx'));
import { captureMarketingAttribution } from './attribution';
const MorePage = lazy(() => import('./MorePage.jsx'));
const StoriesPages = lazy(() => import('./StoriesPages.jsx'));

// Keep the existing application implementation intact; this comment marks the production hotfix deployment.
const STORY = { title: 'Atma Rekha', description: 'A fantasy adventure comic about missing memories and mysterious powers. All published chapters are free to read.' };
const SITE_URL = 'https://www.atmarekha.in';
const DEFAULT_SEO_TITLE = 'Atma Rekha | Fantasy Adventure Comic';
const DEFAULT_SEO_DESCRIPTION = 'Read Atma Rekha, a fantasy adventure comic about missing memories and mysterious powers. All published chapters are free to read.';
const DEFAULT_SEO_IMAGE = SITE_URL + '/og-atmarekha.jpg?v=20261124-share4';

function upsertMeta(attribute, key, content) {
  if (typeof document === 'undefined') return;
  let tag = document.head.querySelector('meta[' + attribute + '="' + key + '"]');
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attribute, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonical(href) {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function clearAlternateLanguages() {
  if (typeof document === 'undefined') return;
  document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach(link => link.remove());
}

function upsertAlternateLanguage(hreflang, href) {
  if (typeof document === 'undefined' || !href) return;
  const link = document.createElement('link');
  link.rel = 'alternate';
  link.hreflang = hreflang;
  link.href = href;
  document.head.appendChild(link);
}

function setDocumentLanguage(language) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = language === 'en' ? 'en-IN' : 'hi-Latn-IN';
}

function removeMeta(attribute, key) {
  if (typeof document === 'undefined') return;
  document.head.querySelectorAll('meta[' + attribute + '="' + key + '"]').forEach(tag => tag.remove());
}

function upsertJsonLd(data) {
  if (typeof document === 'undefined') return;
  let script = document.getElementById('atma-rekha-site-schema');
  if (!script) {
    script = document.createElement('script');
    script.id = 'atma-rekha-site-schema';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

function buildBreadcrumbList(type, routeParts, chapter, title, canonicalUrl) {
  const items = [{ name: 'Atma Rekha', item: SITE_URL + '/' }];
  if (type === 'chapters' || chapter) items.push({ name: 'Chapters', item: SITE_URL + '/chapters' });
  if (type === 'info') {
    const info = routeParts[1] || 'about';
    const labels = { about: 'About', contact: 'Contact', report: 'Report', privacy: 'Privacy', terms: 'Terms' };
    items.push({ name: labels[info] || 'About', item: SITE_URL + '/info/' + info });
  }
  if (type === 'pal-do-pal-ke-lamhe') items.push({ name: 'Pal Do Pal Ke Lamhe', item: SITE_URL + '/pal-do-pal-ke-lamhe' });
  if (chapter) items.push({ name: title, item: canonicalUrl });
  if (items.length < 2) return null;
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.item,
    })),
  };
}

function shortSeoTitle(value, fallback) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  const safeFallback = String(fallback || DEFAULT_SEO_TITLE).trim();
  if (!text) return safeFallback.slice(0, 59);
  if (text.length <= 59) return text;
  const clipped = text.slice(0, 56).replace(/\s+\S*$/, '').trim();
  return (clipped || safeFallback.slice(0, 56)) + '...';
}

function shortSeoDescription(value, fallback) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if (!text) return fallback || DEFAULT_SEO_DESCRIPTION;
  const sentenceMatch = text.match(/^.*?[.!?](?:\s|$)/);
  const sentence = (sentenceMatch ? sentenceMatch[0] : text).trim();
  if (sentence.length <= 160) return sentence;
  const clipped = sentence.slice(0, 157).replace(/\s+\S*$/, '').trim();
  return clipped + '...';
}

const published = chapter => String(chapter?.status || '').trim().toLowerCase() === 'published';
function navigateChapter(chapter) {
  const path = chapterPath(chapter);
  if (!path) return;
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'auto' });
}
function formatDate(value) { if (!value) return '—'; const date = new Date(value); return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
function formatCount(value) { const n = Number(value) || 0; return new Intl.NumberFormat('en-IN', { notation: n > 9999 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n); }
function LoadingState({ label = 'Loading…' }) {
  return <div className="loading-state" role="status" aria-busy="true" aria-live="polite">
    <div className="loading-skeleton" aria-hidden="true"><i/><i/><i/></div>
    <span className="loading-spinner" aria-hidden="true"/>
    <p>{label}</p>
  </div>;
}
function EmptyState({ title, text }) {
  return <div className="empty-state" role="status" aria-live="polite">
    <span className="empty-state-mark" aria-hidden="true">—</span>
    <h3>{title}</h3>
    {text && <p>{text}</p>}
  </div>;
}
function IconButton({ label, children, onClick }) { return <button type="button" className="engagement-icon" onClick={onClick} aria-label={label} title={label}>{children}</button>; }

function RatingSheet({ chapter, summary, open, onClose, onChanged }) { const [busy, setBusy] = useState(false); const [message, setMessage] = useState(''); if (!open || !chapter) return null; const rate = async value => { if (busy) return; setBusy(true); setMessage(''); try { const result = await submitRating(chapter.id, value); setMessage(result.alreadyRated ? 'You already rated this chapter on this device.' : `Rated ${value}/10. Thank you.`); if (!result.alreadyRated) onChanged?.(); } catch (error) { if (error?.code === 'AUTH_REQUIRED') { setMessage('Sign in to rate this chapter.'); window.dispatchEvent(new CustomEvent('atma-open-auth', { detail: { mode: 'login' } })); } else setMessage(error?.message || 'Unable to save rating.'); } finally { setBusy(false); } }; return <div className="overlay-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}><section className="rating-sheet" role="dialog" aria-modal="true" aria-label="Rate chapter"><div className="sheet-head"><div><p className="section-eyebrow">{formatChapterEyebrow(chapter.chapterNumber, chapter.title)}</p><h2>Rate {chapter.title || 'this chapter'}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close">×</button></div><div className="rating-big"><strong>{summary?.count ? summary.average.toFixed(1) : '—'}</strong><span>/10</span></div><div className="rating-scale" aria-label="Choose rating from 1 to 10">{Array.from({ length: 10 }, (_, index) => { const value = index + 1; return <button key={value} type="button" disabled={busy} onClick={() => rate(value)}><span>★</span><small>{value}</small></button>; })}</div>{message && <p className="sheet-message">{message}</p>}</section></div>; }

function CommentsPanel({ chapter, open, onClose }) { const [comments, setComments] = useState([]); const [likeState, setLikeState] = useState({ counts: {}, liked: {} }); const [reported, setReported] = useState({}); const [content, setContent] = useState(''); const [replyTo, setReplyTo] = useState(null); const [loading, setLoading] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const load = async () => { if (!chapter?.id) return; setLoading(true); setError(''); try { const rows = await fetchChapterComments(chapter.id); setComments(rows); setLikeState(await fetchCommentLikes(rows.map(row => row.id))); } catch (err) { setError(err?.message || 'Unable to load comments.'); } finally { setLoading(false); } }; useEffect(() => { if (open) load(); }, [open, chapter?.id]); const topLevel = useMemo(() => comments.filter(comment => !comment.parent_comment_id), [comments]); const replies = useMemo(() => comments.filter(comment => comment.parent_comment_id), [comments]); const post = async event => { event.preventDefault(); if (busy || !content.trim()) return; setBusy(true); setError(''); try { const row = await addComment({ chapterId: chapter.id, content, parentCommentId: replyTo }); setComments(previous => [...previous, row]); setContent(''); setReplyTo(null); } catch (err) { if (err?.code === 'AUTH_REQUIRED') { setError('Sign in to post a comment.'); window.dispatchEvent(new CustomEvent('atma-open-auth', { detail: { mode: 'login' } })); } else setError(err?.message || 'Unable to post comment.'); } finally { setBusy(false); } }; const like = async id => { if (likeState.liked[id]) return; try { await likeComment(id); setLikeState(previous => ({ counts: { ...previous.counts, [id]: (previous.counts[id] || 0) + 1 }, liked: { ...previous.liked, [id]: true } })); } catch (err) { if (err?.code === 'AUTH_REQUIRED') { setError('Sign in to like comments.'); window.dispatchEvent(new CustomEvent('atma-open-auth', { detail: { mode: 'login' } })); } else setError(err?.message || 'Unable to like comment.'); } }; const report = async id => { if (reported[id]) return; try { await reportComment(id); setReported(previous => ({ ...previous, [id]: true })); } catch (err) { setError(err?.message || 'Unable to report comment.'); } }; if (!open) return null; return <div className="comment-sheet-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}><section className="comment-sheet" role="dialog" aria-modal="true" aria-label="Chapter comments"><div className="comment-sheet-head"><div><p className="section-eyebrow">{formatChapterEyebrow(chapter.chapterNumber, chapter.title)}</p><h2>Comments <span>{comments.length}</span></h2></div><button className="icon-button" onClick={onClose} aria-label="Close comments">×</button></div><div className="comment-list">{loading ? <LoadingState label="Loading comments…"/> : error && !comments.length ? <EmptyState title="Comments unavailable" text={error}/> : !topLevel.length ? <EmptyState title="No comments yet" text="Be the first reader to share a thought."/> : topLevel.map(comment => <Comment key={comment.id} comment={comment} replies={replies.filter(reply => reply.parent_comment_id === comment.id)} likes={likeState} reported={reported} onLike={like} onReply={setReplyTo} onReport={report}/>)}</div>{error && <p className="form-error">{error}</p>}<form className="comment-form" onSubmit={post}><div className="comment-form-title">{replyTo ? <><span>Replying to a reader</span><button type="button" onClick={() => setReplyTo(null)}>Cancel</button></> : <span>Join the conversation</span>}</div><textarea value={content} onChange={event => setContent(event.target.value.slice(0, 2000))} placeholder={replyTo ? 'Write a reply…' : 'What did you think?'} rows="3" required/><button className="primary-button" disabled={busy}>{busy ? 'Posting…' : replyTo ? 'Post reply' : 'Post comment'}</button></form></section></div>; }
function Comment({ comment, replies, likes, reported, onLike, onReply, onReport }) { return <article className="comment-item"><div className="comment-avatar">{(comment.author_name || 'R').slice(0, 1).toUpperCase()}</div><div className="comment-body"><div className="comment-meta"><strong>{comment.author_name || 'Reader'}</strong><time>{formatDate(comment.created_at)}</time></div><p>{comment.content}</p><div className="comment-actions"><button type="button" onClick={() => onLike(comment.id)} className={likes.liked[comment.id] ? 'is-liked' : ''}>♥ {likes.counts[comment.id] || 0}</button><button type="button" onClick={() => onReply(comment.id)}>Reply</button><button type="button" onClick={() => onReport(comment.id)} disabled={reported[comment.id]}>{reported[comment.id] ? 'Reported' : 'Report'}</button></div>{replies.length > 0 && <div className="comment-replies">{replies.map(reply => <div className="comment-reply" key={reply.id}><div className="comment-avatar small">{(reply.author_name || 'R').slice(0, 1).toUpperCase()}</div><div className="comment-body"><div className="comment-meta"><strong>{reply.author_name || 'Reader'}</strong><time>{formatDate(reply.created_at)}</time></div><p>{reply.content}</p><div className="comment-actions"><button type="button" onClick={() => onLike(reply.id)} className={likes.liked[reply.id] ? 'is-liked' : ''}>♥ {likes.counts[reply.id] || 0}</button><button type="button" onClick={() => onReport(reply.id)} disabled={reported[reply.id]}>{reported[reply.id] ? 'Reported' : 'Report'}</button></div></div></div>)}</div>}</div></article>; }
function ChapterList({ chapters, onBack }) {
  const [stats, setStats] = useState({});
  const [pageCounts, setPageCounts] = useState({});
  const [ratingChapter, setRatingChapter] = useState(null);
  const [commentChapter, setCommentChapter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState('');
  const [language, setLanguage] = useState(() => {
    try {
      const urlLanguage = new URLSearchParams(window.location.search).get('lang');
      if (urlLanguage === 'en' || urlLanguage === 'hi') return normalizeChapterLanguage(urlLanguage);
      return normalizeChapterLanguage(window.localStorage.getItem('atma-language'));
    } catch { return 'hi'; }
  });
  const languageChapters = useMemo(
    () => chapters.filter(chapter => normalizeChapterLanguage(chapter.language) === language),
    [chapters, language],
  );

  const changeLanguage = nextLanguage => {
    const next = normalizeChapterLanguage(nextLanguage);
    setLanguage(next);
    try { window.localStorage.setItem('atma-language', next); } catch {}
    const nextUrl = next === 'en' ? '/chapters?lang=en' : '/chapters';
    window.history.replaceState({}, '', nextUrl);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const refresh = async () => {
    if (!languageChapters.length) { setStats({}); setPageCounts({}); setDataError(''); setLoading(false); return; }
    setLoading(true);
    setDataError('');
    try {
      const ids = languageChapters.map(chapter => chapter.id);
      const engagement = await fetchPublicEngagement(ids);
      const counts = Object.fromEntries(ids.map(id => [id, Number(engagement[id]?.pages) || 0]));
      setStats(engagement);
      setPageCounts(counts);
    } catch (error) {
      console.error('Chapter list data:', error);
      setDataError(error?.message || 'Unable to load chapter details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); }, [languageChapters]);

  const renderRows = (visibleChapters, recentChapterIds) => (
    <ChapterDiscoveryRender
      visibleChapters={visibleChapters}
      recentChapterIds={recentChapterIds}
      stats={stats}
      openRating={setRatingChapter}
      openComments={setCommentChapter}
    />
  );

  return (
    <main className="site-shell chapter-list-page">
      <header className="subpage-header">
        <button className="back-button" onClick={onBack} aria-label="Back to home">←</button>
        <div><p className="header-kicker">ATMA REKHA</p><h1>Chapter List</h1></div>
      </header>
      <section className="chapter-list-section">
        {loading ? <LoadingState/> : dataError ? (
          <div className="data-error-state" role="alert">
            <h2>Chapter details unavailable</h2>
            <p>{dataError}</p>
            <button type="button" className="primary-button" onClick={refresh}>Retry</button>
          </div>
        ) : (
          <ChapterDiscovery chapters={languageChapters} stats={stats} renderChapter={renderRows} language={language} onLanguageChange={changeLanguage}/>
        )}
      </section>
      <Footer/>
      {ratingChapter && <RatingSheet chapter={ratingChapter} summary={stats[ratingChapter.id]?.rating} open onClose={() => setRatingChapter(null)} onChanged={refresh}/>}
      {commentChapter && <CommentsPanel chapter={commentChapter} open onClose={() => setCommentChapter(null)}/>}
    </main>
  );
}


async function recordReaderJourneyEventWithRetry(event) {
  try {
    return await recordReaderJourneyEvent(event);
  } catch (firstError) {
    await new Promise(resolve => window.setTimeout(resolve, 400));
    return recordReaderJourneyEvent(event);
  }
}

function finishReaderJourney(session, reason, nextChapterId = null) {
  if (!session || session.ended) return;
  session.ended = true;
  session.exitReason = reason;
  sendReaderJourneyExitBeacon({
    ...session.meta,
    pageNumber: session.maxPageReached || null,
    currentPageNumber: session.currentPageNumber || null,
    exitReason: reason,
    activeSeconds: session.activeSeconds || 0,
    ...(nextChapterId ? { nextChapterId } : {}),
  });
}

const READER_ENTRY_SOURCES = new Set(['direct', 'search', 'social', 'internal', 'referral', 'unknown']);
const READER_ATTRIBUTION_STORAGE_KEY = 'atma-reader-attribution-v1';
const READER_ATTRIBUTION_SESSION_MS = 30 * 60 * 1000;

function classifyReaderSource(host) {
  const normalized = String(host || '').toLowerCase().replace(/^www\./, '');
  if (!normalized) return 'direct';
  if (normalized === window.location.hostname.toLowerCase().replace(/^www\./, '') || normalized === 'atmarekha.in') return 'internal';
  if (/(^|\.)google\.|(^|\.)bing\.|(^|\.)yahoo\.|(^|\.)duckduckgo\.|(^|\.)brave\./.test(normalized)) return 'search';
  if (/(^|\.)(instagram\.com|facebook\.com|fb\.com|youtube\.com|youtu\.be|tiktok\.com|x\.com|twitter\.com|reddit\.com|pinterest\.com)$/.test(normalized)) return 'social';
  return 'referral';
}

function getReaderAnalyticsContext() {
  const width = typeof window !== 'undefined'
    ? Number(window.innerWidth || document.documentElement?.clientWidth || 0)
    : 0;
  const coarsePointer = typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
  const deviceType = width > 0 && width <= 767
    ? 'mobile'
    : (width <= 1024 || coarsePointer ? 'tablet' : 'desktop');
  const trackingAllowed = typeof navigator === 'undefined' ||
    (navigator.doNotTrack !== '1' && navigator.globalPrivacyControl !== true);
  if (!trackingAllowed) return { deviceType, entrySource: 'unknown', trackingAllowed: false };

  let entrySource = 'unknown';
  try {
    const now = Date.now();
    const params = new URLSearchParams(window.location.search);
    const utmSource = String(params.get('utm_source') || '').trim().toLowerCase();
    const utmMedium = String(params.get('utm_medium') || '').trim().toLowerCase();
    const explicitCampaignSource = utmSource || utmMedium;

    if (explicitCampaignSource) {
      entrySource = /google|bing|yahoo|search|organic/.test(explicitCampaignSource)
        ? 'search'
        : /social|instagram|facebook|youtube|tiktok|twitter|reddit|pinterest/.test(explicitCampaignSource)
          ? 'social'
          : 'referral';
      window.sessionStorage.setItem(READER_ATTRIBUTION_STORAGE_KEY, JSON.stringify({ source: entrySource, capturedAt: now }));
    } else {
      const stored = JSON.parse(window.sessionStorage.getItem(READER_ATTRIBUTION_STORAGE_KEY) || 'null');
      const storedAt = Number(stored?.capturedAt || 0);
      if (stored && READER_ENTRY_SOURCES.has(String(stored.source || '')) && now - storedAt < READER_ATTRIBUTION_SESSION_MS) {
        entrySource = stored.source;
      } else {
        const referrer = document.referrer ? new URL(document.referrer) : null;
        entrySource = classifyReaderSource(referrer?.hostname || '');
        window.sessionStorage.setItem(READER_ATTRIBUTION_STORAGE_KEY, JSON.stringify({ source: entrySource, capturedAt: now }));
      }
    }
  } catch {
    entrySource = 'unknown';
  }

  return { deviceType, entrySource, trackingAllowed: true };
}

function Reader({ chapterId, onBack, chapters }) {
   const [chapter, setChapter] = useState(null); const [pages, setPages] = useState([]); const [pageImageLoading, setPageImageLoading] = useState(true); const [loadedPageKey, setLoadedPageKey] = useState(null); const readerJourneyRef = useRef(null); const readerVisitIdRef = useRef(null); const [index, setIndex] = useState(0); const [protectedUrls, setProtectedUrls] = useState({}); const protectedUrlsRef = useRef(new Map()); const [stats, setStats] = useState({ rating: { average: 0, count: 0 }, views: 0, likes: 0, comments: 0 }); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [ratingOpen, setRatingOpen] = useState(false); const [commentsOpen, setCommentsOpen] = useState(false); const [touchStart, setTouchStart] = useState(null); const [touchEnd, setTouchEnd] = useState(null); const [favoriteUser, setFavoriteUser] = useState(null);
  useEffect(() => { const protectedPage = Number(chapter?.chapterNumber) > 8; const url = protectedPage ? protectedUrls[index] : pages[index]; setPageImageLoading(Boolean(url)); }, [chapter, pages, index, protectedUrls]);
 const [favoriteSaved, setFavoriteSaved] = useState(false); const [favoriteBusy, setFavoriteBusy] = useState(false); const [favoriteError, setFavoriteError] = useState(''); const specialPageFallbackRef = useRef(new Set()); const progressHydratedRef = useRef(false);
  const minSwipeDistance = 50;
  const onTouchStart = event => { setTouchEnd(null); setTouchStart(event.targetTouches[0].clientX); };
  const onTouchMove = event => { setTouchEnd(event.targetTouches[0].clientX); };
  const onTouchEnd = () => { if (touchStart === null || touchEnd === null) return; const distance = touchStart - touchEnd; if (Math.abs(distance) < minSwipeDistance) return; if (distance > 0) setIndex(value => Math.min(value + 1, pages.length - 1)); else setIndex(value => Math.max(value - 1, 0)); setTouchStart(null); setTouchEnd(null); };
  useEffect(() => { let cancelled = false; progressHydratedRef.current = false; const load = async () => { setLoading(true); setError(''); try { const all = chapters?.length ? chapters : await buildChapters(); const found = all.find(item => String(item.id) === String(chapterId)); if (!found || !published(found)) throw new Error('Chapter not found or not published.'); const livePages = await buildChapterPages(found.id);
      if (cancelled) return; let restoredIndex = Number(window.localStorage.getItem(`atma-reading:${found.id}`)); if (!Number.isInteger(restoredIndex) || restoredIndex < 0 || restoredIndex >= livePages.length) restoredIndex = 0; progressHydratedRef.current = true; readerVisitIdRef.current = createReaderJourneySessionId(); setChapter(found); setPages(livePages); setIndex(restoredIndex); setLoading(false); if (restoredIndex === 0) { supabase.auth.getSession().then(async ({ data: sessionData }) => { const userId = sessionData?.session?.user?.id; if (!userId || cancelled) return; const { data: history } = await supabase.from('reading_history').select('chapter_id,page_number').eq('user_id', userId).maybeSingle(); const serverIndex = Number(history?.page_number) - 1; if (!cancelled && String(history?.chapter_id) === String(found.id) && Number.isInteger(serverIndex) && serverIndex >= 0 && serverIndex < livePages.length) { progressHydratedRef.current = false; setIndex(serverIndex); progressHydratedRef.current = true; } }).catch(historyError => console.warn('Reading progress restore skipped:', historyError)); } recordChapterView(found.id, readerVisitIdRef.current).catch(viewError => { console.warn('View tracking skipped:', viewError); }).then(() => { if (cancelled) return; return fetchChapterEngagement(found.id).then(engagement => { if (!cancelled) setStats(engagement); }); }).catch(engagementError => { console.warn('Engagement load skipped:', engagementError); }); } catch (err) { if (!cancelled) setError(err?.message || 'Unable to load this chapter.'); } finally { if (!cancelled) setLoading(false); } }; load(); return () => { cancelled = true; progressHydratedRef.current = false; }; }, [chapterId, chapters]);
  useEffect(() => {
    if (!chapter || !pages.length) return undefined;
    const sessionId = readerVisitIdRef.current || createReaderJourneySessionId();
    if (!sessionId) return undefined;
    readerVisitIdRef.current = sessionId;
    const readerContext = getReaderAnalyticsContext();
    if (!readerContext.trackingAllowed) return undefined;
    const meta = {
      sessionId,
      ...readerContext,
      chapterId: String(chapter.id),
      chapterNumber: chapter.chapterNumber == null || String(chapter.chapterNumber).trim() === ''
        ? null
        : Number(chapter.chapterNumber),
      language: normalizeChapterLanguage(chapter.language),
      totalPages: pages.length,
    };
    const session = {
      meta,
      maxPageReached: 0,
      currentPageNumber: index + 1,
      recordedPages: new Set(),
      completed: false,
      ended: false,
      exitReason: null,
      activeSeconds: 0,
      engagementSequence: 0,
      pageReady: false,
    };
    readerJourneyRef.current = session;
    session.startPromise = recordReaderJourneyEventWithRetry({ ...meta, eventType: 'start' })
      .then(() => true)
      .catch(journeyError => {
        console.warn('Reader journey start was not recorded after retry:', journeyError);
        return false;
      });
    const onPageHide = () => finishReaderJourney(session, 'page_exit');
    const engagementTimer = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || !document.hasFocus() || !session.pageReady || session.ended) return;
      session.activeSeconds += 1;
      if (session.activeSeconds % 15 !== 0) return;
      session.engagementSequence += 1;
      recordReaderJourneyEventWithRetry({
        ...session.meta,
        eventType: 'engagement',
        activeSeconds: session.activeSeconds,
        sequence: session.engagementSequence,
      }).catch(journeyError => console.warn('Reader engagement heartbeat was not recorded:', journeyError));
    }, 1000);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      window.clearInterval(engagementTimer);
      finishReaderJourney(session, session.exitReason || 'navigation');
      if (readerJourneyRef.current === session) readerJourneyRef.current = null;
    };
  }, [chapter?.id, pages.length]);

  useEffect(() => {
    const session = readerJourneyRef.current;
    if (!session || session.ended || !chapter || session.meta.chapterId !== String(chapter.id) ||
        !pages.length) return undefined;
    const pageUrl = Number(chapter.chapterNumber) > 8 ? protectedUrls[index] : pages[index];
    const expectedLoadedKey = String(chapter.id) + ':' + index + ':' + String(pageUrl || '');
    if (!pageUrl || loadedPageKey !== expectedLoadedKey) return undefined;
    session.pageReady = true;
    const pageNumber = index + 1;
    session.currentPageNumber = pageNumber;
    if (session.recordedPages.has(pageNumber)) return () => { session.pageReady = false; };
    let timer = null;
    const scheduleVisibleRead = () => {
      if (document.visibilityState !== 'visible') {
        if (timer !== null) window.clearTimeout(timer);
        timer = null;
        return;
      }
      if (timer !== null || session.ended || session.recordedPages.has(pageNumber)) return;
      timer = window.setTimeout(() => {
        timer = null;
        if (session.ended || session.recordedPages.has(pageNumber) || document.visibilityState !== 'visible') return;
        session.startPromise.then(async started => {
          if (!started || session.ended) return;
          try {
            await recordReaderJourneyEventWithRetry({ ...session.meta, eventType: 'progress', pageNumber });
            session.recordedPages.add(pageNumber);
            session.maxPageReached = Math.max(session.maxPageReached, pageNumber);
          } catch (journeyError) {
            console.warn('Reader page progress was not recorded after retry:', journeyError);
            return;
          }
          if (pageNumber === session.meta.totalPages && !session.completed) {
            try {
              await recordReaderJourneyEventWithRetry({
                ...session.meta,
                eventType: 'complete',
                pageNumber,
                activeSeconds: session.activeSeconds || 0,
              });
              session.completed = true;
            } catch (journeyError) {
              console.warn('Reader chapter completion was not recorded after retry:', journeyError);
            }
          }
        });
      }, 2000);
    };
    document.addEventListener('visibilitychange', scheduleVisibleRead);
    scheduleVisibleRead();
    return () => {
      session.pageReady = false;
      document.removeEventListener('visibilitychange', scheduleVisibleRead);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [chapter?.id, chapter?.chapterNumber, index, loadedPageKey, pages, protectedUrls]);
  useEffect(() => {
    const protectedChapter = Number(chapter?.chapterNumber) > 8;
    if (!protectedChapter || !pages.length) {
      for (const url of protectedUrlsRef.current.values()) URL.revokeObjectURL(url);
      protectedUrlsRef.current.clear();
      setProtectedUrls({});
      return undefined;
    }

    let cancelled = false;
    const needed = new Set([index - 1, index, index + 1, index + 2].filter(value => value >= 0 && value < pages.length));

    (async () => {
      await Promise.all([...needed].map(async pageIndex => {
        if (protectedUrlsRef.current.has(pageIndex)) return;
        try {
          const objectUrl = await fetchPublicMediaBlobUrl(pages[pageIndex]);
          if (cancelled) {
            URL.revokeObjectURL(objectUrl);
            return;
          }
          protectedUrlsRef.current.set(pageIndex, objectUrl);
          setProtectedUrls(current => ({ ...current, [pageIndex]: objectUrl }));
        } catch (mediaError) {
          if (!cancelled) setError(mediaError?.message || 'Unable to load this page.');
        }
      }));

      for (const [pageIndex, objectUrl] of protectedUrlsRef.current.entries()) {
        if (!needed.has(pageIndex)) {
          URL.revokeObjectURL(objectUrl);
          protectedUrlsRef.current.delete(pageIndex);
          setProtectedUrls(current => {
            const next = { ...current };
            delete next[pageIndex];
            return next;
          });
        }
      }
    })();

    return () => { cancelled = true; };
  }, [chapter, pages, index]);

  useEffect(() => () => {
    for (const url of protectedUrlsRef.current.values()) URL.revokeObjectURL(url);
    protectedUrlsRef.current.clear();
  }, []);

  useEffect(() => { if (progressHydratedRef.current && chapter && pages.length) { window.localStorage.setItem(`atma-reading:${chapter.id}`, String(index)); window.localStorage.setItem('atma-reading-last', JSON.stringify({ chapterId: chapter.id, pageNumber: index + 1 })); } }, [chapter, pages.length, index]);
  useEffect(() => {
    if (!pages.length || Number(chapter?.chapterNumber) > 8) return undefined;
    const urls = [pages[index], pages[index + 1], pages[index + 2], pages[index - 1]].filter(Boolean);
    urls.forEach(url => { const image = new Image(); image.decoding = 'async'; image.fetchPriority = 'high'; image.src = url; });
    return undefined;
  }, [chapter, index, pages]);
  useEffect(() => { if (chapter && pages.length > 0) { window.dispatchEvent(new CustomEvent('atma-reading-progress', { detail: { chapterId: chapter.id, pageNumber: index + 1 } })); } }, [chapter, index, pages.length]);


  useEffect(() => { const keyHandler = event => { if (!document.querySelector('.reader-page')) return; const tagName = String(event.target?.tagName || '').toLowerCase(); const typing = tagName === 'input' || tagName === 'textarea' || tagName === 'select' || event.target?.isContentEditable; if (typing || event.ctrlKey || event.metaKey || event.altKey) return; if (event.key === 'ArrowRight' || event.key === ' ') { event.preventDefault(); setIndex(value => Math.min(value + 1, pages.length - 1)); } if (event.key === 'ArrowLeft') { event.preventDefault(); setIndex(value => Math.max(value - 1, 0)); } if (event.key === 'Escape') { setRatingOpen(false); setCommentsOpen(false); } }; window.addEventListener('keydown', keyHandler); return () => window.removeEventListener('keydown', keyHandler); }, [pages.length]);
  useEffect(() => { let active = true; supabase.auth.getUser().then(({ data }) => { if (active) setFavoriteUser(data?.user || null); }); const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => { if (active) setFavoriteUser(session?.user || null); }); return () => { active = false; listener.subscription.unsubscribe(); }; }, []);
  useEffect(() => { let cancelled = false; setFavoriteSaved(false); setFavoriteError(''); if (!favoriteUser || !chapter?.id) return undefined; supabase.from('bookmarks').select('id').eq('user_id', favoriteUser.id).eq('chapter_id', chapter.id).maybeSingle().then(({ data, error: bookmarkError }) => { if (cancelled) return; if (bookmarkError) setFavoriteError(bookmarkError.message || 'Unable to load favourite status.'); else setFavoriteSaved(Boolean(data)); }); return () => { cancelled = true; }; }, [favoriteUser?.id, chapter?.id]);
  const toggleFavorite = async () => { if (favoriteBusy || !chapter?.id) return; if (!favoriteUser) { window.dispatchEvent(new CustomEvent('atma-open-auth', { detail: { mode: 'login' } })); return; } setFavoriteBusy(true); setFavoriteError(''); try { if (favoriteSaved) { const { error: deleteError } = await supabase.from('bookmarks').delete().eq('user_id', favoriteUser.id).eq('chapter_id', chapter.id); if (deleteError) throw deleteError; setFavoriteSaved(false); } else { const { error: insertError } = await supabase.from('bookmarks').insert({ user_id: favoriteUser.id, chapter_id: chapter.id }); if (insertError) throw insertError; setFavoriteSaved(true); } } catch (err) { console.error('Favourite toggle failed:', err); setFavoriteError(err?.message || 'Unable to update favourite.'); } finally { setFavoriteBusy(false); } };
  if (loading) return <main className="reader-page"><LoadingState label="Opening chapter…"/></main>;
  if (error) return <main className="reader-page"><div className="reader-error"><div>⌁</div><h2>{error}</h2><button className="primary-button" onClick={onBack}>Back to chapters</button></div></main>; if (!chapter) return <main className="reader-page"><div className="reader-error"><div>⌁</div><h2>Chapter not found.</h2><button className="primary-button" onClick={onBack}>Back to chapters</button></div></main>; if (!pages.length) return <main className="reader-page"><div className="reader-error"><div>⌁</div><h2>No pages are available for this chapter yet.</h2><p>Please check back later or return to the chapter list.</p><button className="primary-button" onClick={onBack}>Back to chapters</button></div></main>;
  const progress = ((index + 1) / pages.length) * 100;
  const protectedChapter = Number(chapter?.chapterNumber) > 8;
  const specialChapter = chapter?.chapterNumber === null || chapter?.chapterNumber === undefined || String(chapter.chapterNumber).trim() === '';
  const currentPageUrl = protectedChapter ? protectedUrls[index] : pages[index];
  const readerLanguage = normalizeChapterLanguage(chapter.language);
  const languageChapters = (chapters || []).filter(item => normalizeChapterLanguage(item.language) === readerLanguage);
  const chapterIndex = languageChapters.findIndex(item => String(item.id) === String(chapter.id));
  const previousChapter = chapterIndex > 0 ? languageChapters[chapterIndex - 1] : null;
  const nextChapter = chapterIndex >= 0 && chapterIndex < languageChapters.length - 1 ? languageChapters[chapterIndex + 1] : null;
  return <main className="reader-page" data-chapter-id={String(chapter.id)} data-reader-background="dark" data-reader-fit="width"><header className="reader-header"><div className="reader-header-inner"><button className="reader-back" onClick={() => { finishReaderJourney(readerJourneyRef.current, 'chapter_list'); onBack(); }} aria-label="Back to chapters">←</button><div className="reader-title"><p>{chapter.chapterNumber != null && String(chapter.chapterNumber).trim() !== '' ? String(chapter.chapterNumber).trim() : ''}</p></div><div className="reader-engagement"><button type="button" className={`reader-favorite-button${favoriteSaved ? ' is-saved' : ''}`} onClick={toggleFavorite} disabled={favoriteBusy} aria-label={favoriteSaved ? 'Remove from favourites' : favoriteUser ? 'Add to favourites' : 'Sign in to add to favourites'} title={favoriteSaved ? 'Remove from favourites' : favoriteUser ? 'Add to favourites' : 'Sign in to add to favourites'} aria-busy={favoriteBusy}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z"/></svg></button><button type="button" className="reader-engagement-button reader-rating-button" onClick={() => setRatingOpen(true)} aria-label="Rate chapter"><span>★</span>{stats.rating.count ? stats.rating.average.toFixed(1) : '—'}</button><button type="button" className="reader-engagement-button reader-comments-button" onClick={() => setCommentsOpen(true)} aria-label="Open comments"><span>💬</span>{formatCount(stats.comments || 0)}</button><button type="button" className="reader-share-button" onClick={async () => { const shareUrl = chapterCanonicalUrl(chapter); const shareNumber = chapter.chapterNumber != null && String(chapter.chapterNumber).trim() !== '' ? String(chapter.chapterNumber).trim() : ''; const shareTitle = shareNumber ? `Atma Rekha ${shareNumber}` : 'Atma Rekha'; const shareText = shareNumber ? `Read Atma Rekha ${shareNumber}.` : 'Read Atma Rekha.'; try { if (navigator.share) { await navigator.share({ title: shareTitle || 'Atma Rekha', text: shareText, url: shareUrl }); await recordChapterShare(chapter.id); } else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(shareUrl); await recordChapterShare(chapter.id); window.dispatchEvent(new CustomEvent('atma-toast', { detail: { message: 'Chapter link copied.' } })); } } catch (shareError) { if (shareError?.name !== 'AbortError') console.warn('Chapter share failed:', shareError); } }} aria-label="Share" title="Share"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="18" cy="5" r="2.2"/><circle cx="6" cy="12" r="2.2"/><circle cx="18" cy="19" r="2.2"/><path d="m8 11 7.7-4.2M8 13l7.7 4.2"/></svg></button><span className="reader-page-pill">{index + 1}/{pages.length}</span>{favoriteError && <span className="reader-favorite-status" role="status" aria-live="polite">{favoriteError}</span>}</div></div><div className="reader-progress"><span style={{ width: `${progress}%` }}/></div></header><section className="reader-content"><div className="reader-stage" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onDoubleClick={event => { if (event.target?.tagName === 'IMG') { if (!document.fullscreenElement) event.target.requestFullscreen?.(); else document.exitFullscreen?.(); } }}>{currentPageUrl ? <img src={currentPageUrl} alt={`${formatChapterLabel(chapter.chapterNumber, { title: chapter.title })} page ${index + 1}`} decoding="async" fetchPriority={index === 0 ? 'high' : 'auto'} draggable="false" onLoad={() => { setPageImageLoading(false); setLoadedPageKey(String(chapter.id) + ':' + index + ':' + String(currentPageUrl || '')); }} onError={async () => { setPageImageLoading(false); if (!specialChapter || protectedChapter || specialPageFallbackRef.current.has(index)) { setError('Unable to load this page. Please retry.'); return; } specialPageFallbackRef.current.add(index); try { const workerUrl = 'https://tiny-pond-c959.rohitbaswaraj.workers.dev'; const response = await fetch(workerUrl + '/storage/v1/object/list/chapter-pages/' + encodeURIComponent(chapter.id), { headers: { Accept: 'application/json' }, credentials: 'omit' }); if (!response.ok) throw new Error('Media fallback unavailable.'); const payload = await response.json(); const keys = (Array.isArray(payload?.keys) ? payload.keys : []).sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true })); const fallback = keys[index]; if (!fallback) throw new Error('This page is unavailable.'); const fallbackUrl = workerUrl + '/storage/v1/object/public/' + String(fallback).split('/').map(encodeURIComponent).join('/'); setPages(current => current.map((url, pageIndex) => pageIndex === index ? fallbackUrl : url)); setError(''); } catch (fallbackError) { console.warn('Special chapter page fallback failed:', fallbackError); setError('Unable to load this page. Please retry.'); } }}/> : <LoadingState label="Loading page…"/>}</div><div className="reader-info-row"><span>Page {index + 1} of {pages.length}</span></div><div className="reader-controls"><button className="reader-control secondary" disabled={index === 0} onClick={() => setIndex(value => Math.max(value - 1, 0))}>← <span>Previous</span></button><div className="reader-counter"><strong>{index + 1} / {pages.length}</strong><span>PAGE</span></div><button className="reader-control primary" disabled={index === pages.length - 1} onClick={() => setIndex(value => Math.min(value + 1, pages.length - 1))}><span>Next</span> →</button></div><nav className="reader-chapter-nav" aria-label="Chapter navigation">
  <div className="reader-chapter-nav-item">
    <button type="button" onClick={() => { if (previousChapter) { finishReaderJourney(readerJourneyRef.current, 'previous_chapter', previousChapter.id); navigateChapter(previousChapter); } }} disabled={!previousChapter} aria-label={previousChapter ? 'Go to previous chapter' : 'No previous chapter'}>
      <strong>Previous ch</strong>
    </button>
  </div>
  <div className="reader-chapter-nav-item">
    <button type="button" onClick={() => { if (nextChapter) { finishReaderJourney(readerJourneyRef.current, 'next_chapter', nextChapter.id); navigateChapter(nextChapter); } }} disabled={!nextChapter} aria-label={nextChapter ? 'Go to next chapter' : 'No next chapter'}>
      <strong>Next ch</strong>
    </button>
  </div>
</nav></section>{ratingOpen && <RatingSheet chapter={chapter} summary={stats.rating} open onClose={() => setRatingOpen(false)} onChanged={async () => setStats(await fetchChapterEngagement(chapter.id))}/>} {commentsOpen && <CommentsPanel chapter={chapter} open onClose={() => setCommentsOpen(false)}/>}</main>;
}

function Home({ chapters }) { const [adminRole, setAdminRole] = useState(null); const [pdlplFeatured, setPdlplFeatured] = useState(null); const [storyFeatured, setStoryFeatured] = useState(null); const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'; const featured = [...chapters].reverse().find(chapter => (chapter.cardThumbnailDesktop || chapter.cardThumbnailMobile || chapter.cover) && normalizeChapterLanguage(chapter.language) === 'hi')
    || [...chapters].reverse().find(chapter => chapter.cardThumbnailDesktop || chapter.cardThumbnailMobile || chapter.cover)
    || chapters[chapters.length - 1];
  useEffect(() => {
    let active = true;
    const loadFeaturedStory = async () => {
      const { data, error } = await supabase.from('stories')
        .select('title,slug,synopsis,cover_url,updated_at')
        .eq('status','published').not('published_at','is',null)
        .lte('published_at',new Date().toISOString())
        .order('updated_at',{ascending:false}).limit(1).maybeSingle();
      if (error) throw error;
      if (active) setStoryFeatured(data || null);
    };
    loadFeaturedStory().catch(() => { if (active) setStoryFeatured(null); });
    const channel = supabase.channel('home-featured-story')
      .on('postgres_changes',{event:'*',schema:'public',table:'stories'},() => {
        loadFeaturedStory().catch(() => {});
      }).subscribe();
    return () => { active = false; supabase.removeChannel(channel); };
  }, []);
  useEffect(() => { let active = true; buildPdlplChapters().then(rows => { if (!active) return; const featuredChapter = [...rows].reverse().find(chapter => published(chapter) && (chapter.cardThumbnailDesktop || chapter.cardThumbnailMobile || chapter.cover) && String(chapter.language || 'hi').toLowerCase() === 'hi')
        || [...rows].reverse().find(chapter => published(chapter) && (chapter.cardThumbnailDesktop || chapter.cardThumbnailMobile || chapter.cover)); setPdlplFeatured(featuredChapter || null); }).catch(() => { if (active) setPdlplFeatured(null); }); return () => { active = false; }; }, []); useEffect(() => { let active = true; supabase.auth.getUser().then(({ data: { user } }) => getAdminRole(user?.id).then(role => { if (active) setAdminRole(role); }).catch(() => { if (active) setAdminRole(null); })); const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => { getAdminRole(session?.user?.id).then(role => { if (active) setAdminRole(role); }).catch(() => { if (active) setAdminRole(null); }); }); return () => { active = false; listener.subscription.unsubscribe(); }; }, []);
  return <main className="home-page"><header className="home-header"><a className="brand-wordmark" href="#home">Atma Rekha</a><div className="flex items-center gap-2">{(adminRole === 'owner' || adminRole === 'admin') && <div className="flex items-center gap-3"><a className="admin-link" href="#admin" aria-label="Admin Panel"><span>Admin Panel</span></a></div>}</div></header><HomeAnnouncement target="atma" variant="pinned"/><section className="hero-card"><div className="hero-art">{(featured?.cardThumbnailDesktop || featured?.cardThumbnailMobile || featured?.cover) ? (() => { const desktop = featured.cardThumbnailDesktop || featured.cardThumbnailMobile || featured.cover; const mobile = featured.cardThumbnailMobile || desktop; return <picture><source media="(max-width: 640px)" srcSet={mobile}/><img src={desktop} alt={featured?.title ? `Atma Rekha chapter cover: ${featured.title}` : "Atma Rekha fantasy adventure comic cover artwork"} loading="eager" fetchPriority="high" decoding="async"/></picture>; })() : <span className="hero-fallback">AR</span>}</div><div className="hero-copy"><h1>{STORY.title}</h1><p className="hero-description">{STORY.description}</p><a className="hero-button" href="/chapters">Start Reading →</a></div></section><ContinueReading chapters={chapters}/><HomeAnnouncement target="pdpkl" variant="pinned"/><section className="hero-card pdlpl-home-card" aria-labelledby="pdlpl-home-title"><div className="hero-art">{(pdlplFeatured?.cardThumbnailDesktop || pdlplFeatured?.cardThumbnailMobile || pdlplFeatured?.cover) ? (() => { const desktop = pdlplFeatured.cardThumbnailDesktop || pdlplFeatured.cardThumbnailMobile || pdlplFeatured.cover; const mobile = pdlplFeatured.cardThumbnailMobile || desktop; return <picture><source media="(max-width: 640px)" srcSet={mobile}/><img src={desktop} alt={pdlplFeatured?.title ? `Pal Do Pal Ke Lamhe chapter cover: ${pdlplFeatured.title}` : "Pal Do Pal Ke Lamhe school life manga cover artwork"} loading="lazy" decoding="async"/></picture>; })() : <span className="hero-fallback">PDPL</span>}</div><div className="hero-copy"><p className="hero-eyebrow">SIDE STORY · SCHOOL LIFE</p><h1 id="pdlpl-home-title">Pal Do Pal Ke Lamhe</h1><p className="hero-description">Starts April 25, 2027</p><a className="hero-button" href="/pal-do-pal-ke-lamhe">Read the Story →</a></div></section><section className="hero-card stories-home-card" aria-labelledby="stories-home-title"><div className="hero-art">{storyFeatured?.cover_url ? <img src={storyFeatured.cover_url} alt={storyFeatured.title + ' cover'} loading="lazy" decoding="async"/> : <span className="hero-fallback">ST</span>}</div><div className="hero-copy"><p className="hero-eyebrow">ORIGINAL FICTION · NOVELS</p><h1 id="stories-home-title">{storyFeatured?.title || 'Stories & Novels'}</h1><p className="hero-description">{storyFeatured?.synopsis || 'Discover original stories and read their chapters, all in one place.'}</p><a className="hero-button" href="/stories">{storyFeatured ? 'Read the Novel →' : 'Explore Stories →'}</a></div></section><HomeAnnouncement variant="normal"/><Footer/></main>; }
function AccessDenied({ onExit }) { return <main className="site-shell"><div className="reader-error"><h2>Access Denied</h2><p>You don't have permission to access the Atma Rekha Admin Panel.</p><button className="primary-button" onClick={onExit}>Back to Home</button></div></main>; }
function withAdminTimeout(operation, message, timeoutMs = 12000) {
  let timer;
  return Promise.race([
    Promise.resolve().then(operation),
    new Promise((_, reject) => {
      timer = window.setTimeout(() => reject(new Error(message)), timeoutMs);
    }),
  ]).finally(() => window.clearTimeout(timer));
}

function AdminRoute({ onExit }) {
  const [session, setSession] = useState(null);
  const [role, setRole] = useState(null);
  const [checking, setChecking] = useState(true);
  const [accessError, setAccessError] = useState('');
  const [retryAttempt, setRetryAttempt] = useState(0);
  const sessionUserIdRef = useRef(null);

  useEffect(() => {
    let active = true;
    let checkId = 0;

    const check = async nextSession => {
      const id = ++checkId;
      setChecking(true);
      setAccessError('');
      try {
        const currentSession = nextSession !== undefined
          ? nextSession
          : (await withAdminTimeout(
              () => supabase.auth.getSession(),
              'Admin session check timed out. Check your connection and retry.',
            )).data.session;
        if (!active || id !== checkId) return;

        if (!currentSession?.user) {
          sessionUserIdRef.current = null;
          setSession(null);
          setRole(null);
          setChecking(false);
          return;
        }

        sessionUserIdRef.current = currentSession.user.id;
        setSession(currentSession);

        const nextRole = await withAdminTimeout(
          () => getAdminRole(currentSession.user.id),
          'Admin access verification timed out. Check your connection and retry.',
        );
        if (!active || id !== checkId) return;

        setRole(nextRole);
        setChecking(false);
      } catch (error) {
        if (!active || id !== checkId) return;
        setRole(null);
        setAccessError(error?.message || 'Unable to verify admin access. Please retry.');
        setChecking(false);
      }
    };

    void check();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!nextSession?.user) {
        void check(nextSession);
        return;
      }

      if (sessionUserIdRef.current === nextSession.user.id) {
        setSession(nextSession);
        return;
      }
      void check(nextSession);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [retryAttempt]);

  if (checking) return <main className="site-shell"><LoadingState label="Checking admin access…"/></main>;
  if (accessError) return <main className="site-shell"><div className="reader-error" role="alert"><h2>Unable to verify admin access</h2><p>{accessError}</p><button className="primary-button" onClick={() => setRetryAttempt(value => value + 1)}>Try again</button><button className="secondary-button" onClick={onExit}>Back to home</button></div></main>;
  if (!session) return <Suspense fallback={<main className="site-shell"><LoadingState label="Opening admin sign-in…"/></main>}><AdminLogin onLoginSuccess={() => setRetryAttempt(value => value + 1)} /></Suspense>;
  if (!(role === 'owner' || role === 'admin')) return <AccessDenied onExit={onExit}/>;
  return <Suspense fallback={<main className="site-shell"><LoadingState label="Opening admin panel…"/></main>}><AdminPanel adminUser={session.user} onLogout={async () => { await supabase.auth.signOut(); onExit(); }}/></Suspense>;
}
function useHashRoute() { const [route, setRoute] = useState(() => getSiteRoute()); useEffect(() => { const update = () => setRoute(getSiteRoute()); window.addEventListener('hashchange', update); window.addEventListener('popstate', update); return () => { window.removeEventListener('hashchange', update); window.removeEventListener('popstate', update); }; }, []); return route; }
export default function App() { const route = useHashRoute(); const [chapters, setChapters] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  useEffect(() => { getReaderAnalyticsContext(); }, []);
  useEffect(() => {
    if (route === 'stories' || route.startsWith('stories/')) return;
    const routeUrl = new URL(route === 'home' ? '/' : '/' + route, SITE_URL);
    const pathname = routeUrl.pathname.replace(/^\/+|\/+$/g, '');
    const routeParts = pathname ? pathname.split('/') : [];
    const type = routeParts[0] || 'home';
    const requestedLanguage = type === 'chapters'
      ? normalizeChapterLanguage(routeUrl.searchParams.get('lang') || 'hi')
      : 'en';

    let title = DEFAULT_SEO_TITLE;
    let description = DEFAULT_SEO_DESCRIPTION;
    let image = DEFAULT_SEO_IMAGE;
    let chapter = null;

    const author = {
      '@type': 'Person',
      name: 'Arkesh Kaalvantik',
      url: SITE_URL + '/info/about',
      sameAs: ['https://www.instagram.com/atma.rekha/', 'https://www.youtube.com/@atmarekha'],
    };

    if (type === 'chapter') {
      chapter = findChapterForPath(routeUrl.pathname + routeUrl.search, chapters);
      if (chapter) {
        const label = formatChapterLabel(chapter.chapterNumber, { title: chapter.title });
        title = 'Atma Rekha ' + label + (chapter.title ? ' | ' + chapter.title : '');
        description = shortSeoDescription(
          chapter.description,
          'Read ' + label + ' of Atma Rekha, a fantasy adventure comic by Arkesh Kaalvantik.',
        );
        image = chapter.cover || DEFAULT_SEO_IMAGE;
      } else {
        const chapterPart = routeParts[1] || '';
        const numericChapter = /^\d+(?:\.\d+)?$/.test(chapterPart) ? chapterPart : '';
        title = numericChapter ? 'Atma Rekha Chapter ' + numericChapter : 'Atma Rekha | Chapter';
        description = numericChapter
          ? 'Read Chapter ' + numericChapter + ' of Atma Rekha, a fantasy adventure comic by Arkesh Kaalvantik.'
          : 'Read an Atma Rekha chapter, a fantasy adventure comic by Arkesh Kaalvantik.';
      }
    } else if (type === 'read-chapter') {
      const legacyId = legacyChapterIdFromHash('#' + route);
      chapter = chapters.find(item => String(item.id) === String(legacyId)) || null;
      if (chapter) {
        const label = formatChapterLabel(chapter.chapterNumber, { title: chapter.title });
        title = 'Atma Rekha ' + label + (chapter.title ? ' | ' + chapter.title : '');
        description = shortSeoDescription(
          chapter.description,
          'Read ' + label + ' of Atma Rekha, a fantasy adventure comic by Arkesh Kaalvantik.',
        );
        image = chapter.cover || DEFAULT_SEO_IMAGE;
      }
    } else if (type === 'chapters') {
      if (requestedLanguage === 'en') {
        title = 'Atma Rekha | English Chapters';
        description = 'Browse the published English chapters of Atma Rekha, a fantasy adventure comic by Arkesh Kaalvantik.';
      } else {
        title = 'Atma Rekha | Chapter List';
        description = 'Browse Atma Rekha chapters in Hindi written in Roman script. Read the fantasy adventure comic by Arkesh Kaalvantik.';
      }
    } else if (type === 'info') {
      const infoType = routeParts[1] || 'about';
      const labels = {
        about: 'About the Creator',
        contact: 'Contact Atma Rekha',
        report: 'Report Atma Rekha Content',
        privacy: 'Atma Rekha Privacy Policy',
        terms: 'Atma Rekha Terms of Use',
      };
      title = 'Atma Rekha | ' + (labels[infoType] || 'About Atma Rekha');
      const infoDescriptions = {
        about: 'Meet Arkesh Kaalvantik, the creator of Atma Rekha, a fantasy adventure comic published in Roman Hindi and English.',
        contact: 'Contact the Atma Rekha team for support, feedback, or general enquiries.',
        report: 'Report an issue with Atma Rekha website content or community activity.',
        privacy: 'Read how Atma Rekha processes account, profile, reading, community, membership, email, analytics and payment data.',
        terms: 'Read the Atma Rekha terms of use for comic access, accounts, memberships, payments and community features.',
      };
      description = infoDescriptions[infoType] || infoDescriptions.about;
    } else if (type === 'privacy-center') {
      title = 'Atma Rekha | Privacy';
      description = 'Atma Rekha privacy notice, data controls and privacy requests.';
    } else if (type === 'community') {
      title = 'Atma Rekha | Community';
      description = 'The Atma Rekha community is a space for readers to discuss the comic and follow official updates.';
    } else if (type === 'membership') {
      title = 'Atma Rekha | Membership';
      description = 'View Atma Rekha membership information and current reading access options on the official website.';
    } else if (type === 'pal-do-pal-ke-lamhe') {
      title = 'Atma Rekha | Pal Do Pal Ke Lamhe';
      description = 'Pal Do Pal Ke Lamhe is a school life side story from Atma Rekha, starting April 25, 2027.';
    }

    const publicRoute = type === 'chapters'
      ? requestedLanguage === 'en' ? '/chapters?lang=en' : '/chapters'
      : type === 'info' && ['about', 'contact', 'report', 'privacy', 'terms'].includes(routeParts[1])
        ? '/info/' + routeParts[1]
        : type === 'pal-do-pal-ke-lamhe'
          ? '/pal-do-pal-ke-lamhe'
          : type === 'privacy-center'
            ? '/info/privacy'
            : '/';

    const canonicalUrl = chapter
      ? chapterCanonicalUrl(chapter)
      : type === 'chapter'
        ? SITE_URL + routeUrl.pathname + routeUrl.search
        : SITE_URL + publicRoute;

    const chapterLanguage = chapter
      ? normalizeChapterLanguage(chapter.language)
      : requestedLanguage;

    const isPrivateRoute = [
      'admin',
      'profile',
      'membership',
      'group-chat',
      'community',
      'login',
      'signup',
      'bookmarks',
      'account',
      'privacy-center',
      'not-found',
      'maintenance',
      '403',
      '430',
      '503',
    ].includes(type) || type.endsWith('-admin');

    const unresolvedChapter = type === 'chapter' && !chapter;
    const robots = isPrivateRoute || unresolvedChapter
      ? 'noindex,nofollow,noarchive'
      : 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1';

    upsertMeta('name', 'robots', robots);
    setDocumentLanguage(chapterLanguage);
    clearAlternateLanguages();

    if (!isPrivateRoute && type === 'home') {
      upsertAlternateLanguage('en-IN', SITE_URL + '/');
      upsertAlternateLanguage('x-default', SITE_URL + '/');
    }

    if (!isPrivateRoute && type === 'chapters') {
      upsertAlternateLanguage('en-IN', SITE_URL + '/chapters?lang=en');
      upsertAlternateLanguage('hi-Latn-IN', SITE_URL + '/chapters');
      upsertAlternateLanguage('x-default', SITE_URL + '/chapters');
    }

    if (chapter && !isPrivateRoute) {
      const chapterNumber = chapter?.chapterNumber;
      const hasNumber = chapterNumber !== null && chapterNumber !== undefined && String(chapterNumber).trim() !== '';
      const sameGroup = chapters.filter(item => {
        const itemNumber = item?.chapterNumber;
        const itemHasNumber = itemNumber !== null && itemNumber !== undefined && String(itemNumber).trim() !== '';
        if (hasNumber || itemHasNumber) {
          return hasNumber && itemHasNumber && String(itemNumber).trim() === String(chapterNumber).trim();
        }
        return String(item?.title || '').trim().toLowerCase() === String(chapter?.title || '').trim().toLowerCase();
      });
      const english = sameGroup.find(item => normalizeChapterLanguage(item.language) === 'en');
      const hindi = sameGroup.find(item => normalizeChapterLanguage(item.language) === 'hi');
      if (english) upsertAlternateLanguage('en-IN', chapterLanguageUrl(english, 'en'));
      if (hindi) upsertAlternateLanguage('hi-Latn-IN', chapterLanguageUrl(hindi, 'hi'));
      const fallback = hindi || english || chapter;
      upsertAlternateLanguage('x-default', chapterLanguageUrl(fallback, normalizeChapterLanguage(fallback.language)));
    }

    title = shortSeoTitle(title, DEFAULT_SEO_TITLE);
    description = shortSeoDescription(description, DEFAULT_SEO_DESCRIPTION);
    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('name', 'author', 'Arkesh Kaalvantik');
    upsertMeta('property', 'og:type', chapter ? 'article' : 'website');
    upsertMeta('property', 'og:site_name', 'Atma Rekha');
    upsertMeta('property', 'og:locale', chapterLanguage === 'en' ? 'en_IN' : 'hi_IN');
    removeMeta('property', 'og:locale:alternate');
    if (chapter && !isPrivateRoute) {
      upsertMeta('property', 'og:locale:alternate', chapterLanguage === 'en' ? 'hi_IN' : 'en_IN');
    }
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', image);
    upsertMeta('property', 'og:image:alt', title);
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', image);
    upsertMeta('name', 'twitter:image:alt', title);
    upsertCanonical(canonicalUrl);

    removeMeta('property', 'article:published_time');
    removeMeta('property', 'article:author');
    removeMeta('property', 'article:section');
    if (chapter?.releaseDate) upsertMeta('property', 'article:published_time', new Date(chapter.releaseDate).toISOString());
    if (chapter) {
      upsertMeta('property', 'article:author', 'Arkesh Kaalvantik');
      upsertMeta('property', 'article:section', 'Comic');
    }

    const series = {
      '@type': 'ComicSeries',
      '@id': SITE_URL + '/#series',
      name: 'Atma Rekha',
      genre: ['Fantasy', 'Adventure', 'Mystery'],
      alternateName: 'Atma Rekha Fantasy Adventure Comic',
      description: DEFAULT_SEO_DESCRIPTION,
      keywords: 'fantasy adventure comic, missing memories, mysterious powers, Roman Hindi comic',
      author,
      inLanguage: ['en-IN', 'hi-Latn-IN'],
      url: SITE_URL + '/',
      image: DEFAULT_SEO_IMAGE,
    };

    const pageNode = {
      '@type': 'WebPage',
      '@id': canonicalUrl + '#webpage',
      url: canonicalUrl,
      name: title,
      description,
      inLanguage: chapterLanguage === 'en' ? 'en-IN' : 'hi-Latn-IN',
      isPartOf: { '@id': SITE_URL + '/#website' },
    };

    const graph = [
      {
        '@type': 'WebSite',
        '@id': SITE_URL + '/#website',
        sameAs: ['https://www.instagram.com/atma.rekha/', 'https://www.youtube.com/@atmarekha'],
        name: 'Atma Rekha',
        url: SITE_URL + '/',
        description: DEFAULT_SEO_DESCRIPTION,
        inLanguage: ['en-IN', 'hi-Latn-IN'],
        creator: author,
        about: ['fantasy adventure comic', 'mysterious powers', 'mythical beings'],
      },
      series,
      pageNode,
    ];

    const breadcrumb = buildBreadcrumbList(type, routeParts, chapter, title, canonicalUrl);
    if (breadcrumb) graph.push(breadcrumb);

    if (chapter) {
      const chapterNumber = chapter.chapterNumber;
      const parsedNumber = chapterNumber === null || chapterNumber === undefined || chapterNumber === ''
        ? null
        : Number(chapterNumber);

      graph.push({
        '@type': 'ComicIssue',
        '@id': canonicalUrl,
        name: title,
        headline: title,
        description,
        author,
        image,
        url: canonicalUrl,
        mainEntityOfPage: canonicalUrl,
        isPartOf: { '@id': series['@id'] },
        datePublished: chapter.releaseDate || chapter.createdAt || undefined,
        inLanguage: normalizeChapterLanguage(chapter.language) === 'en' ? 'en-IN' : 'hi-Latn-IN',
        isAccessibleForFree: parsedNumber === null ? true : parsedNumber <= 8,
        ...(parsedNumber !== null ? { position: parsedNumber, issueNumber: String(parsedNumber) } : {}),
      });
    }

    if (type === 'pal-do-pal-ke-lamhe') {
      graph.push({
        '@type': 'ComicSeries',
        '@id': SITE_URL + '/pal-do-pal-ke-lamhe#series',
        name: 'Pal Do Pal Ke Lamhe',
        description,
        genre: ['School Life', 'Fantasy'],
        author,
        inLanguage: ['hi-Latn-IN', 'en-IN'],
        url: SITE_URL + '/pal-do-pal-ke-lamhe',
      });
    }

    upsertJsonLd({ '@context': 'https://schema.org', '@graph': graph });
  	}, [route, chapters]);
  useEffect(() => {
    const onChapterLinkClick = event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target?.closest?.('a[href]');
      if (!anchor || anchor.target === '_blank') return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || !isChapterPath(url.pathname)) return;
      event.preventDefault();
      window.history.pushState({}, '', url.pathname + url.search);
      window.dispatchEvent(new PopStateEvent('popstate'));
    };
    document.addEventListener('click', onChapterLinkClick);
    return () => document.removeEventListener('click', onChapterLinkClick);
  }, []); useEffect(() => {
    if (!route.startsWith('read-chapter/') || !chapters.length) return;
    const legacyId = legacyChapterIdFromHash('#' + route);
    const chapter = chapters.find(item => String(item.id) === String(legacyId));
    if (!chapter) return;
    const nextPath = chapterPath(chapter);
    const nextUrl = new URL(nextPath, window.location.origin);
    if (window.location.pathname === nextUrl.pathname && window.location.search === nextUrl.search && !window.location.hash) return;
    window.history.replaceState({}, '', nextUrl.pathname + nextUrl.search);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, [route, chapters]);
 useEffect(() => {
    captureMarketingAttribution();
  }, [route]);
 useEffect(() => { const nonComicRoute = route === 'stories' || route.startsWith('stories/') || route === 'more' || route.startsWith('info/') || route === 'privacy-center' || route === 'pal-do-pal-ke-lamhe' || route.startsWith('pal-do-pal-ke-lamhe/'); if (nonComicRoute) { setLoading(false); return undefined; } setLoading(true); setError(''); let cancelled = false; buildChapters().then(data => { if (!cancelled) setChapters(data.filter(published).sort((a, b) => Number(a.chapterNumber) - Number(b.chapterNumber))); }).catch(err => { if (!cancelled) setError(err?.message || 'Unable to load chapters.'); }).finally(() => { if (!cancelled) setLoading(false); }); return () => { cancelled = true; }; }, [route]); useEffect(() => { window.scrollTo({ top: 0, behavior: 'auto' }); }, [route]);   if (route === 'info/privacy' || route === 'privacy-center') return <Suspense fallback={<main className="home-page"><LoadingState label="Loading…"/></main>}><PrivacyCenter/></Suspense>;
  if (route === 'more') return <Suspense fallback={<main className="home-page"><LoadingState label="Loading…"/></main>}><MorePage/></Suspense>;
  if (route === 'stories' || route.startsWith('stories/')) return <Suspense fallback={<main className="stories-page"><p>Loading stories…</p></main>}><StoriesPages route={route}/></Suspense>;
  if (route.startsWith('chapter/')) {
    const chapter = findChapterForPath('/' + route, chapters);
    if (loading) return <main className="reader-page"><LoadingState label="Opening chapter…"/></main>;
    if (!chapter) return <main className="reader-page"><div className="reader-error"><div>⌁</div><h2>Chapter not found.</h2><button className="primary-button" onClick={() => { window.history.pushState({}, '', '/chapters'); window.dispatchEvent(new PopStateEvent('popstate')); }}>Back to chapters</button></div></main>;
    return <Reader chapterId={chapter.id} onBack={() => { window.history.pushState({}, '', '/chapters'); window.dispatchEvent(new PopStateEvent('popstate')); }} chapters={chapters}/>;
  }
  const returnToAdmin = route === 'membership' && window.location.pathname.replace(/\/+$/, '') === '/admin';
  if (returnToAdmin || route === 'admin') return <AdminRoute onExit={() => { window.history.pushState({}, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); }}/>
  if (route === 'pal-do-pal-ke-lamhe' || route.startsWith('pal-do-pal-ke-lamhe/')) return <Suspense fallback={<main className="home-page"><LoadingState label="Loading story…"/></main>}><PalDoPalKeLamhe/></Suspense>; if (route.startsWith('info/')) return <Suspense fallback={<main className="home-page"><LoadingState label="Loading…"/></main>}><InfoPage type={route.split('/')[1]} onBack={() => { window.history.pushState({}, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); }}/></Suspense>; if (route === 'chapters' || route.startsWith('chapters?')) return <ChapterList chapters={chapters} onBack={() => { window.history.pushState({}, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); }}/>; if (route.startsWith('read-chapter/')) return <Reader chapterId={decodeURIComponent(route.slice('read-chapter/'.length))} onBack={() => { window.history.pushState({}, '', '/chapters'); window.dispatchEvent(new PopStateEvent('popstate')); }} chapters={chapters}/>; if (loading) return <main className="home-page"><LoadingState label="Loading Atma Rekha…"/></main>; if (error) return <main className="home-page"><div className="reader-error"><h2>{error}</h2><button className="primary-button" onClick={() => window.location.reload()}>Retry</button></div></main>; return <Home chapters={chapters}/>; }
