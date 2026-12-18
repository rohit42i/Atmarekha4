import { useEffect, useState } from 'react';
import { pdlplChapterPath } from './palDoPalKeLamhe';

export default function ProjectContinueReading({ project, chapters = [] }) {
  const [resume, setResume] = useState(null);
  const storageKey = project === 'pdlpl' ? 'pdlpl-reading-last' : 'stories-reading-last';
  const eventName = project === 'pdlpl' ? 'pdlpl-reading-progress' : 'stories-reading-progress';

  useEffect(() => {
    const load = () => {
      try {
        const saved = JSON.parse(window.localStorage.getItem(storageKey) || 'null');
        if (!saved) return setResume(null);
        if (project === 'pdlpl') {
          const chapter = chapters.find(item => String(item.id) === String(saved.chapterId));
          const pageNumber = Number(saved.pageNumber);
          if (!chapter || !Number.isInteger(pageNumber) || pageNumber < 1) return setResume(null);
          setResume({ chapter, pageNumber, href: pdlplChapterPath(chapter), title: chapter.title || 'Untitled chapter', cover: chapter.cover, eyebrow: 'PAL DO PAL KE LAMHE', detail: 'Chapter ' + (chapter.chapterNumber ?? 'Special') + ' · Page ' + pageNumber });
          return;
        }
        if (!saved.storySlug || !saved.chapterSlug) return setResume(null);
        setResume({ title: saved.chapterTitle || 'Continue your story', cover: saved.cover || '', eyebrow: saved.storyTitle || 'STORIES', detail: 'Chapter ' + (saved.chapterNumber || ''), href: '/stories/' + encodeURIComponent(saved.storySlug) + '/' + encodeURIComponent(saved.chapterSlug) });
      } catch { setResume(null); }
    };
    load();
    window.addEventListener('storage', load);
    window.addEventListener(eventName, load);
    window.addEventListener('popstate', load);
    return () => {
      window.removeEventListener('storage', load);
      window.removeEventListener(eventName, load);
      window.removeEventListener('popstate', load);
    };
  }, [chapters, project, storageKey, eventName]);

  if (!resume?.href) return null;
  return <section className={"continue-reading-card continue-reading-" + project} aria-label={'Continue reading ' + project}>
    <div className="continue-reading-art">{resume.cover ? <img src={resume.cover} alt="" loading="lazy"/> : <span>{project === 'pdlpl' ? 'PDPKL' : 'ST'}</span>}</div>
    <div className="continue-reading-copy">
      <p className="section-eyebrow">CONTINUE READING</p>
      <h2>{resume.title}</h2>
      <span>{resume.eyebrow} · {resume.detail}</span>
    </div>
    <div className="continue-reading-action"><a className="continue-reading-button" href={resume.href}>Resume →</a></div>
  </section>;
}
