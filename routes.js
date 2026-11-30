const SITE_ORIGIN = 'https://www.atmarekha.in';

function cleanPathname(pathname = '/') {
  const value = String(pathname || '/').replace(/\\/g, '/');
  if (value === '/') return '/';
  return '/' + value.replace(/^\/+|\/+$/g, '');
}
function safeDecode(value) { try { return decodeURIComponent(value); } catch { return value; } }
function slugify(value) {
  return String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '').slice(0, 80);
}
function normalizeLanguage(language) { return String(language || '').trim().toLowerCase() === 'en' ? 'en' : 'hi'; }
function languageFromSearch(search = '') {
  try { return normalizeLanguage(new URLSearchParams(search).get('lang')); } catch { return 'hi'; }
}
function shortChapterId(id) { return String(id || '').replace(/[^a-z0-9]/gi, '').slice(0, 8).toLowerCase(); }

const LEGACY_HASH_ROUTES = {
  home: '/', chapters: '/chapters', profile: '/profile', more: '/more',
  community: '/community', 'group-chat': '/community/chat',
  security: '/settings/security', membership: '/membership', admin: '/admin',
  'info/about': '/info/about', 'info/contact': '/info/contact',
  'info/report': '/info/report', 'info/privacy': '/info/privacy',
  'info/terms': '/info/terms', 'privacy-center': '/privacy-center',
  'pal-do-pal-ke-lamhe': '/pal-do-pal-ke-lamhe',
};

function routeForPath(pathname, search = '') {
  const path = cleanPathname(pathname);
  if (path === '/') return 'home';
  const chapterAction = path.match(/^(\/chapter\/(?:\d+(?:\.\d+)?|special\/[^/]+))\/(comments|rate)$/);
  if (chapterAction) {
    const params = new URLSearchParams(search);
    params.set('panel', chapterAction[2]);
    return chapterAction[1].slice(1) + '?' + params.toString();
  }
  if (isChapterPath(path)) return path.slice(1) + search;
  if (path === '/chapters') return 'chapters' + search;
  if (/^\/info\/(?:about|contact|report|privacy|terms)$/.test(path)) return path.slice(1);
  if (path === '/pal-do-pal-ke-lamhe' || path.startsWith('/pal-do-pal-ke-lamhe/')) return path.slice(1) + search;
  if (path === '/more') return 'more';
  if (path === '/profile' || /^\/profile\/(?:edit|history|favourites|ratings|comments)$/.test(path)) return path.slice(1);
  if (/^\/reader\/[^/]+$/.test(path)) return 'public-profile/' + safeDecode(path.split('/')[2]);
  if (/^\/read\/[^/]+$/.test(path)) return 'read-chapter/' + safeDecode(path.split('/')[2]);
  if (/^\/read\/[^/]+$/.test(path)) return 'read-chapter/' + safeDecode(path.split('/')[2]);
  if (path === '/community') return 'community';
  if (path === '/community/chat' || path === '/group-chat') return 'group-chat';
  if (path === '/membership') return 'membership';
  if (path === '/settings/security' || path === '/security') return 'security';
  if (path === '/settings/notifications' || path === '/settings') return 'more';
  if (path === '/settings/privacy' || path === '/privacy-center') return 'privacy-center';
  if (path === '/login') return 'login';
  if (path === '/signup') return 'signup';
  if (path === '/admin' || path.startsWith('/admin/')) return 'admin';
  if (path === '/bookmarks') return 'profile/favourites';
  if (path === '/account' || path === '/account/profile') return 'profile';
  if (path === '/account/security') return 'security';
  if (path === '/account/notifications' || path === '/notifications') return 'more';
  if (/^\/(?:maintenance|403|430|503)$/.test(path)) return path.slice(1);
  return 'not-found';
}

export function resolveSiteRoute(pathname, search = '') { return routeForPath(pathname, search); }

export function chapterPath(chapter) {
  if (!chapter?.id) return '/chapters';
  const rawNumber = chapter.chapterNumber;
  const number = rawNumber === null || rawNumber === undefined || rawNumber === '' ? null : Number(rawNumber);
  if (number !== null && Number.isFinite(number)) {
    const base = '/chapter/' + encodeURIComponent(String(rawNumber).trim());
    return normalizeLanguage(chapter.language) === 'en' ? base + '?lang=en' : base;
  }
  const slug = slugify(chapter.title) || 'special';
  const suffix = shortChapterId(chapter.id);
  const base = '/chapter/special/' + encodeURIComponent(suffix ? slug + '-' + suffix : slug);
  return normalizeLanguage(chapter.language) === 'en' ? base + '?lang=en' : base;
}
export function chapterActionPath(chapter, action) {
  const base = chapterPath(chapter);
  const [pathname, query = ''] = base.split('?');
  const params = new URLSearchParams(query);
  params.set('panel', action === 'rate' ? 'rate' : 'comments');
  return pathname + '/' + (action === 'rate' ? 'rate' : 'comments') + '?' + params.toString();
}
export function isChapterPath(pathname) {
  const path = cleanPathname(pathname);
  return /^\/chapter\/\d+(?:\.\d+)?$/.test(path) || /^\/chapter\/special\/[^/]+$/.test(path);
}
export function findChapterForPath(pathname, chapters = []) {
  const rawLocation = String(pathname || '/');
  const [pathnameOnly, inlineSearch = ''] = rawLocation.split('?');
  const path = cleanPathname(pathnameOnly);
  if (!isChapterPath(path)) return null;
  const wantedLanguage = languageFromSearch(inlineSearch ? '?' + inlineSearch : '');
  const parts = path.split('/').filter(Boolean);
  if (parts[1] === 'special') {
    const slug = safeDecode(parts[2] || '');
    const matches = (chapters || []).filter(chapter => {
      const titleSlug = slugify(chapter?.title) || 'special';
      const suffix = shortChapterId(chapter?.id);
      const expected = suffix ? titleSlug + '-' + suffix : titleSlug;
      return slug === expected || slug === String(chapter?.id || '') || Boolean(suffix && slug.endsWith('-' + suffix));
    });
    return matches.find(chapter => normalizeLanguage(chapter?.language) === wantedLanguage)
      || matches.find(chapter => normalizeLanguage(chapter?.language) === 'hi') || matches[0] || null;
  }
  const number = safeDecode(parts[1] || '');
  const matches = (chapters || []).filter(chapter => {
    const raw = chapter?.chapterNumber;
    return raw !== null && raw !== undefined && raw !== ''
      && (String(raw).trim() === number || String(Number(raw)) === number);
  });
  return matches.find(chapter => normalizeLanguage(chapter?.language) === wantedLanguage)
    || matches.find(chapter => normalizeLanguage(chapter?.language) === 'hi') || matches[0] || null;
}
export function legacyChapterIdFromHash(hash = '') {
  const value = String(hash || '');
  if (!value.startsWith('#read-chapter/')) return null;
  return safeDecode(value.slice('#read-chapter/'.length).split(/[?#]/, 1)[0]) || null;
}
export function getRenderedChapterId() {
  if (typeof document === 'undefined') return null;
  return document.querySelector('.reader-page[data-chapter-id]')?.getAttribute('data-chapter-id') || null;
}
export function navigateTo(path, options = {}) {
  if (typeof window === 'undefined') return;
  const target = path.startsWith('/') ? path : '/' + path;
  if (options.replace) window.history.replaceState({}, '', target);
  else window.history.pushState({}, '', target);
  window.dispatchEvent(new PopStateEvent('popstate'));
}
export function getSiteRoute() {
  if (typeof window === 'undefined') return 'home';
  const pathname = cleanPathname(window.location.pathname);
  const hashRoute = (window.location.hash || '').replace(/^#/, '');
  if (pathname === '/' && hashRoute && !hashRoute.includes('access_token=') && !hashRoute.includes('type=recovery')) {
    const target = LEGACY_HASH_ROUTES[hashRoute]
      || (hashRoute.startsWith('public-profile/') ? '/reader/' + encodeURIComponent(hashRoute.slice('public-profile/'.length)) : null)
      || (hashRoute.startsWith('pal-do-pal-ke-lamhe/') ? '/' + hashRoute : null);
    if (target) {
      window.history.replaceState({}, '', target);
      return routeForPath(target);
    }
    if (hashRoute.startsWith('read-chapter/')) return hashRoute;
  }
  if (hashRoute && pathname !== '/' && !hashRoute.includes('access_token=') && !hashRoute.includes('type=recovery')) {
    const target = LEGACY_HASH_ROUTES[hashRoute]
      || (hashRoute.startsWith('public-profile/') ? '/reader/' + encodeURIComponent(hashRoute.slice('public-profile/'.length)) : null)
      || (hashRoute.startsWith('pal-do-pal-ke-lamhe/') ? '/' + hashRoute : null);
    if (target) {
      window.history.replaceState({}, '', target);
      return routeForPath(target);
    }
    return hashRoute;
  }
  return routeForPath(pathname, window.location.search || '');
}
export function getChapterIdFromLocation(chapters = []) {
  if (typeof window === 'undefined') return null;
  const pathChapter = findChapterForPath(window.location.pathname + (window.location.search || ''), chapters);
  if (pathChapter?.id) return String(pathChapter.id);
  const rendered = getRenderedChapterId();
  if (rendered) return rendered;
  return legacyChapterIdFromHash(window.location.hash);
}
export function chapterCanonicalUrl(chapter) { return SITE_ORIGIN + chapterPath(chapter); }
export function chapterLanguageUrl(chapter, language) {
  if (!chapter?.id) return SITE_ORIGIN + '/chapters';
  return SITE_ORIGIN + chapterPath({ ...chapter, language });
}
export { SITE_ORIGIN };
