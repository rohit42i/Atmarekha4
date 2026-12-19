import { useEffect, useRef } from 'react';
import {
  createReaderJourneySessionId,
  recordReaderJourneyEvent,
  sendReaderJourneyExitBeacon,
} from './engagement';

function deviceType() {
  const agent = String(navigator.userAgent || '');
  if (/ipad|tablet|playbook|silk/i.test(agent)) return 'tablet';
  if (/mobile|android|iphone|ipod/i.test(agent)) return 'mobile';
  return 'desktop';
}

function languageCode(value) {
  return String(value || '').toLowerCase().startsWith('hi') ? 'hi' : 'en';
}

export default function useReaderJourney({
  chapter,
  contentType = 'comic',
  contentTitle = 'Atma Rekha',
  storyId = null,
  storySlug = null,
  chapterTitle = '',
  chapterSlug = '',
  totalPages = 0,
  pageNumber = 1,
  isReady = false,
}) {
  const sessionRef = useRef(null);
  const pageRef = useRef(pageNumber);
  const readyRef = useRef(isReady);
  pageRef.current = pageNumber;
  readyRef.current = isReady;

  useEffect(() => {
    if (!chapter?.id || !Number.isInteger(Number(totalPages)) || Number(totalPages) < 1) return undefined;
    const sessionId = createReaderJourneySessionId();
    if (!sessionId) return undefined;

    const rawChapterNumber = chapter.chapterNumber ?? chapter.chapter_number;
    const meta = {
      chapterId: String(chapter.id),
      chapterNumber: rawChapterNumber == null || rawChapterNumber === '' ? null : (Number.isFinite(Number(rawChapterNumber)) ? Number(rawChapterNumber) : null),
      language: languageCode(chapter.language),
      totalPages: Number(totalPages),
      contentType,
      contentTitle: String(contentTitle || '').slice(0, 160),
      storyId: storyId || null,
      storySlug: String(storySlug || '').slice(0, 160),
      chapterTitle: String(chapterTitle || chapter.title || '').slice(0, 180),
      chapterSlug: String(chapterSlug || chapter.slug || '').slice(0, 160),
      deviceType: deviceType(),
      entrySource: 'unknown',
    };
    const session = {
      sessionId,
      meta,
      activeSeconds: 0,
      engagementSequence: 0,
      lastConfirmedPage: 0,
      recordedPages: new Set(),
      completed: false,
      ended: false,
    };
    sessionRef.current = session;

    recordReaderJourneyEvent({ ...meta, sessionId, eventType: 'start' })
      .catch(error => console.warn('Reader journey start was not recorded:', error));

    const finish = reason => {
      if (session.ended) return;
      session.ended = true;
      const currentPage = Math.max(1, Math.min(Number(totalPages), Number(pageRef.current) || 1));
      sendReaderJourneyExitBeacon({
        ...meta,
        sessionId,
        eventType: 'exit',
        pageNumber: session.lastConfirmedPage || currentPage,
        currentPageNumber: currentPage,
        exitReason: reason,
      });
    };
    const onPageHide = () => finish('page_exit');
    const heartbeat = window.setInterval(() => {
      if (session.ended || !readyRef.current || document.visibilityState !== 'visible' || !document.hasFocus()) return;
      session.activeSeconds += 1;
      if (session.activeSeconds % 15 !== 0) return;
      session.engagementSequence += 1;
      recordReaderJourneyEvent({
        ...meta,
        sessionId,
        eventType: 'engagement',
        activeSeconds: session.activeSeconds,
        sequence: session.engagementSequence,
      }).catch(error => console.warn('Reader engagement heartbeat was not recorded:', error));
    }, 1000);

    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      window.clearInterval(heartbeat);
      finish('navigation');
      if (sessionRef.current === session) sessionRef.current = null;
    };
  }, [
    chapter?.id, chapter?.chapterNumber, chapter?.chapter_number, chapter?.language, chapter?.title, chapter?.slug,
    totalPages, contentType, contentTitle, storyId, storySlug, chapterTitle, chapterSlug,
  ]);

  useEffect(() => {
    const session = sessionRef.current;
    const page = Number(pageNumber);
    const total = Number(totalPages);
    if (!session || session.ended || !isReady || !Number.isInteger(page) || page < 1 || page > total) return;
    if (session.recordedPages.has(page)) return;
    session.recordedPages.add(page);
    session.lastConfirmedPage = Math.max(session.lastConfirmedPage, page);
    if (page >= total) {
      if (session.completed) return;
      session.completed = true;
      recordReaderJourneyEvent({ ...session.meta, sessionId: session.sessionId, eventType: 'complete', pageNumber: total })
        .catch(error => console.warn('Reader completion was not recorded:', error));
      return;
    }
    recordReaderJourneyEvent({ ...session.meta, sessionId: session.sessionId, eventType: 'progress', pageNumber: page })
      .catch(error => console.warn('Reader progress was not recorded:', error));
  }, [chapter?.id, pageNumber, totalPages, isReady]);
}
