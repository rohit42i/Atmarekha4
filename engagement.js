import { supabase } from './supabase';

const VIEWER_KEY_STORAGE = 'atma-rekha-viewer-key-v1';
const ANALYTICS_WORKER_URL = 'https://atma-rekha-analytics.rohitbaswaraj.workers.dev';
function shouldTrackAnalytics() {
  if (typeof navigator === 'undefined') return true;
  return navigator.doNotTrack !== '1' && navigator.globalPrivacyControl !== true;
}


async function analyticsRequest(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${ANALYTICS_WORKER_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
    });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(body || `Analytics request failed (${response.status}).`);
    }
    return response.json();
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('Analytics request timed out. Please try again.');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchCloudflareViews(chapterIds = []) {
  const ids = [...new Set((chapterIds || []).filter(Boolean))].slice(0, 100);
  if (!ids.length) return {};
  return analyticsRequest(`/v1/views?chapterIds=${encodeURIComponent(ids.join(','))}`);
}

export async function fetchCloudflareAdminAnalytics(days = 30) {
  const value = Number(days);
  if (![1, 7, 30, 90].includes(value)) throw new Error('Analytics period must be 1, 7, 30 or 90 days.');
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const token = sessionData?.session?.access_token;
  if (!token) throw new Error('Admin session required.');
  return analyticsRequest(`/v1/admin/analytics?days=${value}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function fetchCloudflareReaderAnalytics(days = 30, contentType = 'comic') {
  const value = Number(days);
  if (![1, 7, 30, 90].includes(value)) throw new Error('Analytics period must be 1, 7, 30 or 90 days.');
  if (!['comic', 'pdpkl', 'story'].includes(contentType)) throw new Error('Choose a supported reader content type.');
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const token = sessionData?.session?.access_token;
  if (!token) throw new Error('Admin session required.');
  return analyticsRequest(`/v1/admin/reader-analytics?days=${value}&contentType=${encodeURIComponent(contentType)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function createReaderJourneySessionId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = [...bytes].map(value => value.toString(16).padStart(2, '0')).join('');
      return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
    }
  } catch (_) {}
  return null;
}

export async function recordReaderJourneyEvent(event) {
  if (!shouldTrackAnalytics()) return { recorded: false, skipped: true, reason: 'privacy_signal' };
  if (!event?.chapterId || !event?.sessionId || !event?.eventType) {
    throw new Error('Reader journey event is missing its session details.');
  }
  return analyticsRequest('/v1/reader-event', {
    method: 'POST',
    body: JSON.stringify({ ...event, viewerKey: getViewerKey() }),
  });
}

export function sendReaderJourneyExitBeacon(event) {
  if (!shouldTrackAnalytics()) return false;
  if (!event?.chapterId || !event?.sessionId) return false;
  const body = JSON.stringify({
    ...event,
    eventType: 'exit',
    viewerKey: getViewerKey(),
  });
  const url = ANALYTICS_WORKER_URL + '/v1/reader-event';
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const payload = new Blob([body], { type: 'text/plain;charset=UTF-8' });
      if (navigator.sendBeacon(url, payload)) return true;
    }
  } catch (_) {}
  try {
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8', Accept: 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
    return true;
  } catch (_) {
    return false;
  }
}

let inMemoryViewerKey = null;
let viewerKeyFallbackCounter = 0;

function createViewerKey() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(24);
      crypto.getRandomValues(bytes);
      return [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
    }
  } catch (_) {}
  // This identifier is only for anonymous analytics, never authentication.
  // Secure production origins use Web Crypto; this fallback avoids Math.random.
  viewerKeyFallbackCounter += 1;
  return `viewer-${Date.now().toString(36)}-${viewerKeyFallbackCounter.toString(36)}`;
}

export function getViewerKey() {
  if (typeof window === 'undefined') return 'server-viewer-key';
  try {
    const stored = window.localStorage.getItem(VIEWER_KEY_STORAGE);
    if (stored && stored.length >= 16 && stored.length <= 128) return stored;

    const key = createViewerKey();
    try {
      window.localStorage.setItem(VIEWER_KEY_STORAGE, key);
      return key;
    } catch (_) {
      inMemoryViewerKey ||= key;
      return inMemoryViewerKey;
    }
  } catch (_) {
    inMemoryViewerKey ||= createViewerKey();
    return inMemoryViewerKey;
  }
}
export function buildRatingSummary(rows = []) {
  const ratings = rows.map(row => Number(row.rating)).filter(Number.isFinite);
  return { average: ratings.length ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length : 0, count: ratings.length };
}

const emptyChapterStats = () => ({ rating: { average: 0, count: 0 }, views: 0, likes: 0, comments: 0, pages: 0 });

export async function fetchPublicEngagement(chapterIds) {
  const ids = [...new Set((chapterIds || []).filter(Boolean))].slice(0, 100);
  if (!ids.length) return {};
  const [{ data, error }, cloudflareViews] = await Promise.all([
    supabase
      .from('chapter_engagement_summary')
      .select('chapter_id,views_count,likes_count,ratings_count,ratings_sum,comments_count,pages_count')
      .in('chapter_id', ids),
    fetchCloudflareViews(ids).catch(() => ({})),
  ]);
  if (error) throw error;
  const rows = data || [];
  return Object.fromEntries(ids.map(id => {
    const row = rows.find(item => String(item.chapter_id) === String(id));
    const count = Number(row?.ratings_count) || 0;
    const sum = Number(row?.ratings_sum) || 0;
    return [id, {
      rating: { average: count ? sum / count : 0, count },
      views: Number(cloudflareViews?.[id] ?? row?.views_count ?? 0) || 0,
      likes: Number(row?.likes_count) || 0,
      comments: Number(row?.comments_count) || 0,
      pages: Number(row?.pages_count) || 0,
    }];
  }));
}

export async function fetchChapterEngagement(chapterId) {
  if (!chapterId) return emptyChapterStats();
  const [{ data, error }, cloudflareViews] = await Promise.all([
    supabase
      .from('chapter_engagement_summary')
      .select('chapter_id,views_count,likes_count,ratings_count,ratings_sum,comments_count,pages_count')
      .eq('chapter_id', chapterId)
      .maybeSingle(),
    fetchCloudflareViews([chapterId]).catch(() => ({})),
  ]);
  if (error) throw error;
  const count = Number(data?.ratings_count) || 0;
  const sum = Number(data?.ratings_sum) || 0;
  return {
    rating: { average: count ? sum / count : 0, count },
    views: Number(cloudflareViews?.[chapterId] ?? data?.views_count ?? 0) || 0,
    likes: Number(data?.likes_count) || 0,
    comments: Number(data?.comments_count) || 0,
    pages: Number(data?.pages_count) || 0,
  };
}

export async function fetchChapterComments(chapterId) {
  const { data, error } = await supabase.from('comments')
    .select('id,user_id,chapter_id,announcement_id,author_name,content,created_at,updated_at,parent_comment_id')
    .eq('chapter_id', chapterId).order('created_at', { ascending: true }).limit(500);
  if (error) throw error;
  return data || [];
}

export async function fetchAnnouncementComments(announcementId) {
  const { data, error } = await supabase.from('comments')
    .select('id,user_id,chapter_id,announcement_id,community_post_id,author_name,content,created_at,updated_at,parent_comment_id')
    .eq('announcement_id', announcementId).order('created_at', { ascending: true }).limit(500);
  if (error) throw error;
  return data || [];
}

export async function fetchCommunityPostComments(communityPostId) {
  const { data, error } = await supabase.from('comments')
    .select('id,user_id,chapter_id,announcement_id,community_post_id,author_name,content,created_at,updated_at,parent_comment_id')
    .eq('community_post_id', communityPostId).order('created_at', { ascending: true }).limit(500);
  if (error) throw error;
  return data || [];
}

const LIKED_COMMENT_STORAGE = 'atma-rekha-liked-comments-v1';

function getLikedCommentIds() {
  if (typeof window === 'undefined') return new Set();
  try {
    const values = JSON.parse(window.localStorage.getItem(LIKED_COMMENT_STORAGE) || '[]');
    return new Set(Array.isArray(values) ? values.filter(Boolean) : []);
  } catch (_) {
    return new Set();
  }
}

function saveLikedCommentIds(ids) {
  if (typeof window === 'undefined') return;
  try { window.localStorage.setItem(LIKED_COMMENT_STORAGE, JSON.stringify([...ids].slice(-1000))); } catch (_) {}
}

export async function fetchCommentLikes(commentIds) {
  const ids = [...new Set((commentIds || []).filter(Boolean))].slice(0, 150);
  if (!ids.length) return { counts: {}, liked: {} };

  const { data: countsData, error: countsError } = await supabase
    .from('comment_like_counts')
    .select('comment_id,like_count')
    .in('comment_id', ids);
  if (countsError) throw countsError;

  let ownData = [];
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData?.session?.user?.id;
  if (userId) {
    const { data, error } = await supabase
      .from('comment_likes')
      .select('comment_id')
      .eq('user_id', userId)
      .in('comment_id', ids);
    if (error) throw error;
    ownData = data || [];
  }

  const counts = Object.fromEntries((countsData || []).map(row => [
    row.comment_id,
    Number(row.like_count) || 0,
  ]));
  const liked = Object.fromEntries(ownData.map(row => [row.comment_id, true]));

  // Keep the local set only for legacy compatibility; authenticated state is
  // now read securely from the database and is authoritative.
  const legacyLiked = getLikedCommentIds();
  for (const id of legacyLiked) {
    if (ids.includes(id) && !liked[id]) liked[id] = false;
  }
  return { counts, liked };
}

async function requireUser() {
  const sessionResult = await supabase.auth.getSession();
  if (sessionResult.error) throw sessionResult.error;
  let user = sessionResult.data?.session?.user || null;
  if (!user) {
    const userResult = await supabase.auth.getUser();
    if (userResult.error && userResult.error.name !== 'AuthSessionMissingError') throw userResult.error;
    user = userResult.data?.user || null;
  }
  if (!user) {
    const err = new Error('Please sign in to continue.');
    err.code = 'AUTH_REQUIRED';
    throw err;
  }
  return user;
}

export { requireUser };

async function getAccountUsername(user) {
  const { data, error } = await supabase.from('profiles').select('username,display_name').eq('id', user.id).maybeSingle();
  if (error) throw error;
  const accountName = String(data?.username || data?.display_name || user?.user_metadata?.full_name || '')
    .trim()
    .replace(/^@+/, '')
    .replace(/\s+/g, ' ')
    .slice(0, 80);
  return accountName || 'Reader';
}

export async function addComment({ chapterId = null, announcementId = null, communityPostId = null, storyChapterId = null, content, parentCommentId = null }) {
  const user = await requireUser();
  const hasChapter = Boolean(chapterId);
  const hasAnnouncement = Boolean(announcementId);
  const hasCommunityPost = Boolean(communityPostId);
  const hasStoryChapter = Boolean(storyChapterId);
  if ([hasChapter, hasAnnouncement, hasCommunityPost, hasStoryChapter].filter(Boolean).length !== 1) throw new Error('Choose exactly one comment destination.');
  const cleanContent = String(content || '').trim();
  if (!cleanContent) throw new Error('Write a comment first.');
  if (cleanContent.length > 2000) throw new Error('Comments are limited to 2000 characters.');
  const username = await getAccountUsername(user);
  const { data, error } = await supabase.from('comments').insert({
    user_id: user.id,
    chapter_id: hasChapter ? chapterId : null,
    announcement_id: hasAnnouncement ? announcementId : null,
    community_post_id: hasCommunityPost ? communityPostId : null,
    story_chapter_id: hasStoryChapter ? storyChapterId : null,
    author_name: username,
    content: cleanContent,
    parent_comment_id: parentCommentId,
  }).select('id,user_id,chapter_id,announcement_id,community_post_id,story_chapter_id,author_name,content,created_at,updated_at,parent_comment_id').single();
  if (error) throw error;
  if (parentCommentId) {
    supabase.functions.invoke('send-reader-event-notification', { body: { eventType: 'comments_replies', eventId: data.id } })
      .then(({ error: notificationError }) => { if (notificationError) console.warn('Reply notification could not be sent.'); })
      .catch(() => console.warn('Reply notification could not be sent.'));
  }
  return data;
}

export async function updateComment(commentId, content) {
  const user = await requireUser();
  const clean = String(content || '').trim();
  if (!clean) throw new Error('Write a comment first.');
  if (clean.length > 2000) throw new Error('Comments are limited to 2000 characters.');
  const { data, error } = await supabase.from('comments').update({ content: clean, updated_at: new Date().toISOString() })
    .eq('id', commentId).eq('user_id', user.id)
    .select('id,user_id,chapter_id,announcement_id,author_name,content,created_at,updated_at,parent_comment_id').single();
  if (error) throw error;
  return data;
}

export async function deleteComment(commentId) {
  const user = await requireUser();
  const { error } = await supabase.from('comments').delete().eq('id', commentId).eq('user_id', user.id);
  if (error) throw error;
}

export async function recordChapterShare(chapterId) {
  if (!shouldTrackAnalytics()) return { recorded: false, skipped: true, reason: 'privacy_signal' };
  if (!chapterId) throw new Error('Chapter ID is required.');
  const { error } = await supabase.from('chapter_shares').insert({
    chapter_id: chapterId,
    viewer_key: getViewerKey(),
  });
  if (error) throw error;
  return { recorded: true };
}

export async function recordChapterView(chapterId, visitId = createReaderJourneySessionId()) {
  if (!shouldTrackAnalytics()) return { recorded: false, pageview: false, readerDay: false, skipped: true, reason: 'privacy_signal' };
  if (!chapterId) throw new Error('Chapter ID is required.');
  const viewerKey = getViewerKey();
  try {
    await analyticsRequest('/v1/view', {
      method: 'POST',
      body: JSON.stringify({
        chapterId,
        viewerKey,
        ...(visitId ? { visitId } : {}),
      }),
    });
    return { recorded: true, pageview: Boolean(visitId), readerDay: true, visitId };
  } catch (analyticsError) {
    // Keep the legacy write as a fallback only. It cannot supply a unique per-open
    // pageview, so report that limitation rather than calling it a pageview.
    const { error } = await supabase.from('chapter_views').insert({
      chapter_id: chapterId,
      viewer_key: viewerKey,
    });
    if (error && error.code !== '23505') throw analyticsError;
    return { recorded: !error, pageview: false, readerDay: !error, fallback: true };
  }
}

export async function likeChapter(chapterId) {
  const { error } = await supabase.from('chapter_likes').upsert({ chapter_id: chapterId, viewer_key: getViewerKey() }, { onConflict: 'chapter_id,viewer_key', ignoreDuplicates: true });
  if (error) throw error;
}

export async function likeComment(commentId) {
  const user = await requireUser();
  const { error } = await supabase.from('comment_likes').insert({
    comment_id: commentId,
    viewer_key: getViewerKey(),
    user_id: user.id,
  });
  if (error && error.code !== '23505') throw error;
  const likedIds = getLikedCommentIds();
  likedIds.add(String(commentId));
  saveLikedCommentIds(likedIds);
}

export async function unlikeComment(commentId) {
  const user = await requireUser();
  const { error: ownError } = await supabase.from('comment_likes')
    .delete()
    .eq('comment_id', commentId)
    .eq('user_id', user.id);
  if (ownError) throw ownError;
  const { error: legacyError } = await supabase.from('comment_likes')
    .delete()
    .eq('comment_id', commentId)
    .is('user_id', null)
    .eq('viewer_key', getViewerKey());
  if (legacyError) throw legacyError;
  const likedIds = getLikedCommentIds();
  likedIds.delete(String(commentId));
  saveLikedCommentIds(likedIds);
}

export async function reportComment(commentId, reason = 'Reported by reader') {
  const { error } = await supabase.from('comment_reports').upsert({ comment_id: commentId, viewer_key: getViewerKey(), reason: String(reason).trim().slice(0, 500) }, { onConflict: 'comment_id,viewer_key', ignoreDuplicates: true });
  if (error) throw error;
}

export async function getMyRating(chapterId) {
  const user = await requireUser();
  const { data, error } = await supabase.from('chapter_ratings').select('id,rating,created_at').eq('chapter_id', chapterId).eq('user_id', user.id).maybeSingle();
  if (error) throw error;
  return data || null;
}

export async function submitRating(chapterId, rating) {
  const user = await requireUser();
  const value = Number(rating);
  if (!Number.isInteger(value) || value < 1 || value > 10) throw new Error('Choose a rating from 1 to 10.');

  const { data: existing, error: existingError } = await supabase
    .from('chapter_ratings')
    .select('id,rating,created_at')
    .eq('chapter_id', chapterId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (existingError) throw existingError;

  const { data, error } = await supabase.from('chapter_ratings').upsert(
    { chapter_id: chapterId, rating: value, user_id: user.id },
    { onConflict: 'user_id,chapter_id' }
  ).select('id,rating,created_at').single();
  if (error) throw error;
  return { ...data, previousRating: existing?.rating ?? null, alreadyRated: Boolean(existing) };
}


export async function fetchCloudflareSiteAnalytics(days = 30) {
  const value = Number(days);
  if (![1, 7, 30, 90].includes(value)) throw new Error('Analytics period must be 1, 7, 30 or 90 days.');
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const token = sessionData?.session?.access_token;
  if (!token) throw new Error('Admin session required.');
  return analyticsRequest(`/v1/admin/site-analytics?days=${value}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}
