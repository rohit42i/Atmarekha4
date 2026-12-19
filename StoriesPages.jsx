import { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import Footer from './Footer';
import { sanitizeStoryHtml } from './storyContent';
import StoryEngagement from './StoryEngagement';
import { fetchStoryChapterEngagement, fetchStoryChapterRatingSummaries } from './storyEngagement';
import './stories.css';

const ORIGIN = 'https://www.atmarekha.in';
const storyProgressKey = storyId => 'atma-story-reading:' + String(storyId || '');
function readStoryProgress(storyId) {
  try {
    const value = JSON.parse(window.localStorage.getItem(storyProgressKey(storyId)) || 'null');
    if (!value?.chapterSlug) return null;
    const progress = Math.max(0, Math.min(100, Math.round(Number(value.progress) || 0)));
    return { ...value, progress };
  } catch { return null; }
}
function saveStoryProgress(storyId, value) {
  try {
    window.localStorage.setItem(storyProgressKey(storyId), JSON.stringify(value));
  } catch {}
}
const setMeta = (key, value, property = 'name') => {
  let node = document.head.querySelector('meta[' + property + '="' + key + '"]');
  if (!node) { node = document.createElement('meta'); node.setAttribute(property, key); document.head.appendChild(node); }
  node.setAttribute('content', value || '');
};
const setCanonical = path => {
  let node = document.head.querySelector('link[rel="canonical"]');
  if (!node) { node = document.createElement('link'); node.rel = 'canonical'; document.head.appendChild(node); }
  node.href = ORIGIN + path;
};

export default function StoriesPages({ route }) {
  const parts = route.split('/').filter(Boolean);
  const decodeSegment = value => { try { return decodeURIComponent(value || ''); } catch { return value || ''; } };
  const slug = decodeSegment(parts[1]);
  const chapterSlug = decodeSegment(parts[2]);
  const [stories, setStories] = useState([]);
  const [story, setStory] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [chapter, setChapter] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [chapterEngagement, setChapterEngagement] = useState({ rating: { average: 0, count: 0 }, comments: 0 });
  const [chapterRatings, setChapterRatings] = useState({});
  const [storiesLanguage, setStoriesLanguage] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get('lang');
    if (requested === 'en' || requested === 'hi' || requested === 'all') return requested;
    try { return window.localStorage.getItem('atma-stories-language') || 'all'; } catch { return 'all'; }
  });

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true); setError('');
      try {
        if (!slug) {
          const { data, error } = await supabase.from('stories').select('id,title,slug,synopsis,cover_url,author_name,genre,language,published_at').eq('status','published').not('published_at','is',null).lte('published_at',new Date().toISOString()).order('published_at',{ascending:false});
          if (error) throw error;
          if (active) setStories(data || []);
        } else {
          const { data: found, error: storyError } = await supabase.from('stories').select('*').eq('slug',slug).eq('status','published').not('published_at','is',null).lte('published_at',new Date().toISOString()).maybeSingle();
          if (storyError) throw storyError;
          if (!found) throw new Error('This story is unavailable.');
          const listQuery = supabase.from('story_chapters').select('id,story_id,chapter_number,title,slug,thumbnail_url,status,published_at,created_at').eq('story_id',found.id).eq('status','published').not('published_at','is',null).lte('published_at',new Date().toISOString()).order('chapter_number');
          const selectedQuery = chapterSlug
            ? supabase.from('story_chapters').select('*').eq('story_id',found.id).eq('slug',chapterSlug).eq('status','published').not('published_at','is',null).lte('published_at',new Date().toISOString()).maybeSingle()
            : Promise.resolve({ data: null, error: null });
          const [listResult, selectedResult] = await Promise.all([listQuery, selectedQuery]);
          if (listResult.error) throw listResult.error;
          if (selectedResult.error) throw selectedResult.error;
          if (chapterSlug && !selectedResult.data) throw new Error('This chapter is unavailable.');
          if (active) {
            setStory(found);
            setChapters(listResult.data || []);
            setChapter(selectedResult.data || null);
          }
        }
      } catch (e) { if (active) setError(e.message || 'Unable to load stories.'); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [slug, chapterSlug]);

  useEffect(() => {
    if (!story?.id || !chapter?.id) return undefined;
    let frame = 0;
    let removeScrollListener = null;
    const saved = readStoryProgress(story.id);
    const restoreFrame = window.requestAnimationFrame(() => {
      if (saved?.chapterSlug === chapter.slug && saved.progress > 0 && saved.progress < 100) {
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top: maxScroll * (saved.progress / 100), behavior: 'auto' });
      }
      const save = () => {
        if (frame) window.cancelAnimationFrame(frame);
        frame = window.requestAnimationFrame(() => {
          const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
          const progress = maxScroll > 0 ? Math.max(0, Math.min(100, Math.round((window.scrollY / maxScroll) * 100))) : 0;
          saveStoryProgress(story.id, {
            chapterSlug: chapter.slug,
            chapterNumber: chapter.chapter_number,
            chapterTitle: chapter.title,
            progress,
            updatedAt: new Date().toISOString(),
          });
        });
      };
      window.addEventListener('scroll', save, { passive: true });
      removeScrollListener = () => window.removeEventListener('scroll', save);
      save();
    });
    return () => {
      window.cancelAnimationFrame(restoreFrame);
      if (frame) window.cancelAnimationFrame(frame);
      removeScrollListener?.();
    };
  }, [story?.id, chapter?.id]);

  const visibleStories = useMemo(() => storiesLanguage === 'all' ? stories : stories.filter(item => {
    const value = String(item.language || 'English').trim().toLowerCase();
    return storiesLanguage === 'hi' ? value === 'hindi' || value === 'hi' : value === 'english' || value === 'en';
  }), [stories, storiesLanguage]);

  const changeStoriesLanguage = next => {
    setStoriesLanguage(next);
    try { window.localStorage.setItem('atma-stories-language', next); } catch {}
    const url = new URL(window.location.href);
    if (next === 'all') url.searchParams.delete('lang');
    else url.searchParams.set('lang', next);
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  };

  const safeChapterHtml = useMemo(() => chapter ? sanitizeStoryHtml(chapter.content_html) : '', [chapter?.id, chapter?.content_html]);

  useEffect(() => {
    if (!chapters.length) { setChapterRatings({}); return; }
    let active = true;
    fetchStoryChapterRatingSummaries(chapters.map(item => item.id))
      .then(result => { if (active) setChapterRatings(result); })
      .catch(error => { console.warn('Story chapter ratings unavailable:', error); if (active) setChapterRatings({}); });
    return () => { active = false; };
  }, [chapters]);

  useEffect(() => {
    if (!chapter?.id) { setChapterEngagement({ rating: { average: 0, count: 0 }, comments: 0 }); return; }
    let active = true;
    fetchStoryChapterEngagement(chapter.id).then(value => { if (active) setChapterEngagement(value); }).catch(error => console.warn('Story engagement unavailable:', error));
    return () => { active = false; };
  }, [chapter?.id]);

  useEffect(() => {
    if (loading) return;
    const path = '/stories' + (slug ? '/' + slug : '') + (chapterSlug ? '/' + chapterSlug : '');
    const title = chapter ? (chapter.seo_title || chapter.title + ' | ' + story.title) : story ? (story.seo_title || story.title + ' | Atma Rekha Stories') : 'Stories | Atma Rekha';
    const description = (chapter ? (chapter.seo_description || story.synopsis) : story ? (story.seo_description || story.synopsis) : 'Discover original stories and novels from Atma Rekha.').slice(0,160);
    document.documentElement.lang = 'en-IN';
    document.title = title;
    setMeta('description',description); setMeta('og:title',title,'property'); setMeta('og:description',description,'property'); setMeta('og:type',chapter ? 'article' : 'website','property'); setMeta('og:url',ORIGIN + path,'property');
    setMeta('twitter:card','summary_large_image'); setMeta('twitter:title',title); setMeta('twitter:description',description); setMeta('og:image',story?.cover_url || '', 'property'); setMeta('twitter:image',story?.cover_url || '');
    setCanonical(path);
    const graph = chapter ? {'@context':'https://schema.org','@type':'Chapter','name':chapter.title,'isPartOf':{'@type':'Book','name':story.title,'author':{'@type':'Person','name':story.author_name}},'datePublished':chapter.published_at,'url':ORIGIN+path} : story ? {'@context':'https://schema.org','@type':'Book','name':story.title,'description':description,'image':story.cover_url || undefined,'author':{'@type':'Person','name':story.author_name},'genre':story.genre,'url':ORIGIN+path} : {'@context':'https://schema.org','@type':'CollectionPage','name':'Atma Rekha Stories','url':ORIGIN+path};
    let script = document.getElementById('story-jsonld'); if (!script) { script=document.createElement('script'); script.id='story-jsonld'; script.type='application/ld+json'; document.head.appendChild(script); }
    script.textContent = JSON.stringify(graph);
    return () => { document.getElementById('story-jsonld')?.remove(); };
  }, [loading, slug, chapterSlug, story, chapter]);

  if (loading) return <><main className="stories-page"><p>Loading stories…</p></main><Footer/></>;
  if (error) return <><main className="stories-page"><h1>Story unavailable</h1><p>{error}</p><a href="/stories">Browse stories</a></main><Footer/></>;
  if (!slug) return <><main className="site-shell chapter-list-page stories-index-page"><header className="subpage-header"><a className="back-button" href="/" aria-label="Back to home">←</a><div><p className="header-kicker">ATMA REKHA</p><h1>Stories &amp; Blogs</h1></div></header><section className="chapter-list-section stories-chapter-list" aria-label="Published stories"><div className="stories-language-bar"><label htmlFor="stories-language-select">Language</label><select id="stories-language-select" value={storiesLanguage} onChange={event=>changeStoriesLanguage(event.target.value)} aria-label="Filter stories by language"><option value="all">All languages</option><option value="en">English</option><option value="hi">Hindi</option></select></div><div className="stories-list-grid">{visibleStories.map(item=>{const progress=readStoryProgress(item.id);const storyUrl='/stories/'+encodeURIComponent(item.slug);const resumeUrl=progress?.chapterSlug?storyUrl+'/'+encodeURIComponent(progress.chapterSlug):storyUrl;return <article className="stories-list-card" key={item.id}><a className="stories-list-link" href={storyUrl}><div className="stories-list-thumb">{item.cover_url ? <img src={item.cover_url} alt={item.title + ' cover'} loading="lazy" decoding="async"/> : <span aria-hidden="true">STORY</span>}</div><div className="stories-list-copy"><div className="stories-list-genre">{(item.genre||[]).join(' · ') || 'STORY'}</div><h2>{item.title}</h2><div className="stories-list-author">By {item.author_name || 'Atma Rekha'}</div><p>{item.synopsis || 'Explore this story.'}</p></div></a><div className="story-card-reading"><div className="story-card-reading-copy">{progress ? <><strong>{progress.progress>=100?'Completed':'Continue reading'}</strong><span>Chapter {progress.chapterNumber || ''}{progress.chapterTitle ? ' · '+progress.chapterTitle : ''}</span></> : <><strong>Start reading</strong><span>Open the chapter list</span></>}</div>{progress && <div className="story-progress-track" role="progressbar" aria-label={item.title+' reading progress'} aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress.progress}><span style={{width:progress.progress+'%'}}/></div>}<a className="story-card-reading-link" href={resumeUrl}>{progress ? (progress.progress>=100?'Read again':'Continue reading') : 'View chapters'} <span aria-hidden="true">→</span></a></div></article>})}</div>{!visibleStories.length && <div className="empty-state"><h3>{stories.length ? 'No stories in this language yet' : 'No stories published yet'}</h3><p>{stories.length ? 'Choose another language to see more stories.' : 'New stories will appear here when they are published.'}</p></div>}</section></main><Footer/></>;
  if (!chapterSlug) return <><main className="site-shell chapter-list-page stories-detail-page"><header className="subpage-header"><a className="back-button" href="/stories" aria-label="Back to Stories">←</a><div><p className="header-kicker">ATMA REKHA · STORIES</p><h1>{story.title}</h1>{story.subtitle&&<p className="stories-detail-subtitle">{story.subtitle}</p>}<p className="stories-detail-meta">{(story.content_type||'novel').replace('_',' ')} · {story.language||'English'} · {story.age_rating||'All ages'}{story.series_name?' · '+story.series_name:''}</p>{story.tags?.length>0&&<p className="stories-detail-tags">{story.tags.join(' · ')}</p>}</div></header>{story.content_warnings?.length>0&&<p className="stories-content-warning">Content notice: {story.content_warnings.join(' · ')}</p>}{story.dedication&&<blockquote className="stories-dedication">{story.dedication}</blockquote>}<section className="chapter-list-section stories-detail-section" aria-label="Story chapters"><div className="chapter-list-heading"><p>Chapters</p><span>{chapters.length} {chapters.length===1?'CHAPTER':'CHAPTERS'}</span></div>{chapters.length ? <div className="chapter-list">{chapters.map(item=>{const rating=chapterRatings[item.id]||{average:0,count:0};return <article className="chapter-row story-chapter-compact-row" key={item.id}><a className="chapter-row-main novel-chapter-link" href={'/stories/'+encodeURIComponent(slug)+'/'+encodeURIComponent(item.slug)}><div className="chapter-row-copy"><div className="chapter-row-title"><span>CHAPTER {item.chapter_number}</span><h2>{item.title}</h2></div></div></a><div className="story-chapter-rating" aria-label={rating.count ? 'Average rating '+rating.average.toFixed(1)+' out of 10 from '+rating.count+' ratings' : 'No ratings yet'}><span className="story-chapter-rating-star" aria-hidden="true">★</span><strong>{rating.count ? rating.average.toFixed(1) : '—'}</strong><span className="story-chapter-rating-scale">/ 10</span><small>{rating.count ? rating.count+' '+(rating.count===1?'rating':'ratings') : 'No ratings'}</small></div></article>})}</div> : <p className="stories-no-chapters">No chapters have been published yet.</p>}{story.author_bio&&<aside className="stories-author-bio"><h2>About the author</h2><p>{story.author_bio}</p></aside>}{story.copyright_notice&&<p className="stories-copyright">{story.copyright_notice}</p>}</section></main><Footer/></>;
  const index = chapters.findIndex(item=>item.id===chapter.id);
  const prev = chapters[index-1], next = chapters[index+1];
  return <><main className="story-reader"><nav><a href={'/stories/'+encodeURIComponent(slug)}>← {story.title}</a><span>Chapter {chapter.chapter_number} of {chapters.length}</span></nav><StoryEngagement chapter={chapter} summary={chapterEngagement} onChanged={() => fetchStoryChapterEngagement(chapter.id).then(setChapterEngagement).catch(() => {})}/>{chapter.subtitle&&<p className="story-reader-subtitle">{chapter.subtitle}</p>}{chapter.excerpt&&<p className="story-reader-excerpt">{chapter.excerpt}</p>}{chapter.content_warning&&<p className="stories-content-warning">Content notice: {chapter.content_warning}</p>}{chapter.author_note&&<aside className="story-author-note"><h2>Author's note</h2><p>{chapter.author_note}</p></aside>}<article className={'story-prose '+(story.reader_theme==='sans'?'story-prose-sans ':'')+'story-prose-'+(story.reader_width||'medium')} dangerouslySetInnerHTML={{__html:safeChapterHtml}}/>{chapter.end_note&&<aside className="story-author-note story-end-note"><h2>Afterword</h2><p>{chapter.end_note}</p></aside>}<footer><a href={'/stories/'+slug}>Contents</a>{prev && <a href={'/stories/'+encodeURIComponent(slug)+'/'+encodeURIComponent(prev.slug)}>← Previous</a>}{next && <a href={'/stories/'+encodeURIComponent(slug)+'/'+encodeURIComponent(next.slug)}>Next →</a>}</footer></main><Footer/></>;
}
