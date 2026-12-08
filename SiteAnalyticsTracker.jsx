import { useEffect } from 'react';
import { getViewerKey } from './engagement';

const ANALYTICS_URL = 'https://atma-rekha-analytics.rohitbaswaraj.workers.dev/v1/site-pageview';
const SESSION_KEY = 'atma-site-analytics-session-v1';
let lastTrackedLocation = '';
let fallbackIdCounter = 0;

function createId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();

  // Analytics identifiers are pseudonymous, not credentials. Prefer Web Crypto
  // for older browsers that do not implement randomUUID.
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0'));
    return [
      hex.slice(0, 4).join(''),
      hex.slice(4, 6).join(''),
      hex.slice(6, 8).join(''),
      hex.slice(8, 10).join(''),
      hex.slice(10, 16).join(''),
    ].join('-');
  }

  // Last-resort identifier for non-secure/legacy environments. It is only an
  // analytics session label and must never be used for authentication.
  fallbackIdCounter += 1;
  return `site-${Date.now().toString(36)}-${fallbackIdCounter.toString(36)}`;
}

function getSessionId() {
  const now = Date.now();
  try {
    const stored = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    if (stored?.id && now - Number(stored.lastSeen || 0) < 30 * 60 * 1000) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id: stored.id, lastSeen: now }));
      return stored.id;
    }
    const id = createId();
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id, lastSeen: now }));
    return id;
  } catch {
    return createId();
  }
}

function shouldTrack() {
  if (typeof window === 'undefined') return false;
  if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true) return false;
  if (window.location.pathname.startsWith('/admin')) return false;
  if (window.location.pathname.startsWith('/auth/callback')) return false;
  return true;
}

function trackPageView() {
  if (!shouldTrack()) return;
  const path = window.location.pathname || '/';
  if (path === lastTrackedLocation) return;
  lastTrackedLocation = path;
  const payload = {
    viewerKey: getViewerKey(),
    sessionId: getSessionId(),
    path,
    referrer: document.referrer || '',
  };
  fetch(ANALYTICS_URL, {
    method: 'POST',
    mode: 'cors',
    credentials: 'omit',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).catch(() => {
    // Analytics must never interrupt navigation or reading.
  });
}

export default function SiteAnalyticsTracker() {
  useEffect(() => {
    const routeEvent = 'atma-site-route-change';
    const originals = {};
    const wrapped = {};
    ['pushState', 'replaceState'].forEach(method => {
      originals[method] = history[method];
      wrapped[method] = function (...args) {
        const result = originals[method].apply(this, args);
        window.dispatchEvent(new Event(routeEvent));
        return result;
      };
      history[method] = wrapped[method];
    });
    window.addEventListener(routeEvent, trackPageView);
    window.addEventListener('popstate', trackPageView);
    trackPageView();
    return () => {
      window.removeEventListener(routeEvent, trackPageView);
      window.removeEventListener('popstate', trackPageView);
      ['pushState', 'replaceState'].forEach(method => {
        if (history[method] === wrapped[method]) history[method] = originals[method];
      });
    };
  }, []);
  return null;
}
