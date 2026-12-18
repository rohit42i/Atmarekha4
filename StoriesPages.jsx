import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import Footer from './Footer';
import { sanitizeStoryHtml } from './storyContent';
import './stories.css';

const ORIGIN = 'https://www.atmarekha.in';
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

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true); setError('');
      try {
        if (!slug) {
          const { data, error } = await supabase.from('stories').select('id,title,slug,synopsis,cover_url,author_name,genre,published_at').eq('status','published').not('published_at','is',null).lte('published_at',new Date().toISOString()).order('published_at',{ascending:false});
          if (error) throw error;
          if (active) setStories(data || []);
        } else {
          const { data: found, error: storyError } = await supabase.from('stories').select('*').eq('slug',slug).eq('status','published').not('published_at','is',null).lte('published_at',new Date().toISOString()).maybeSingle();
          if (storyError) throw storyError;
          if (!found) throw new Error('This story is unavailable.');
          const { data: list, error: listError } = await supabase.from('story_chapters').select('id,story_id,chapter_number,title,slug,thumbnail_url,status,published_at,created_at').eq('story_id',found.id).eq('status','published').not('published_at','is',null).lte('published_at',new Date().toISOString()).order('chapter_number');
          if (listError) throw listError;
          if (active) { setStory(found); setChapters(list || []); }
          if (chapterSlug) {
            const { data: selected, error: chapterError } = await supabase.from('story_chapters').select('*').eq('story_id',found.id).eq('slug',chapterSlug).eq('status','published').not('published_at','is',null).lte('published_at',new Date().toISOString()).maybeSingle();
            if (chapterError) throw chapterError;
            if (!selected) throw new Error('This chapter is unavailable.');
            if (active) setChapter(selected);
          } else if (active) setChapter(null);
        }
      } catch (e) { if (active) setError(e.message || 'Unable to load stories.'); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [slug, chapterSlug]);

  useEffect(() => {
  
  useEffect(() => {
    if (!chapter || !story || !slug || !chapterSlug) return;
    const key = 'stories-reading-last';
    let savedY = 0;
    try {
      const saved = JSON.parse(window.localStorage.getItem(key) || '{}');
      if (saved.storySlug === slug && saved.chapterSlug === chapterSlug) savedY = Math.max(0, Number(saved.scrollY) || 0);
    } catch {}
    let scrollFrame = 0;
    const persist = () => {
      try {
        window.localStorage.setItem(key, JSON.stringify({
          storySlug: slug,
          storyTitle: story.title,
          chapterSlug,
          chapterTitle: chapter.title,
          chapterNumber: chapter.chapter_number,
          cover: story.cover_url || '',
          scrollY: Math.max(0, Math.round(window.scrollY || 0)),
          scrollRatio: document.documentElement.scrollHeight > window.innerHeight
            ? Math.min(1, (window.scrollY + window.innerHeight) / document.documentElement.scrollHeight)
            : 0,
          lastReadAt: Date.now()
        }));
      } catch {}
    };
    const onScroll = () => {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(() => { scrollFrame = 0; persist(); });
    };
    const restore = () => {
      if (savedY > 0) window.scrollTo({ top: savedY, behavior: 'auto' });
      persist();
      window.dispatchEvent(new Event('stories-reading-progress'));
    };
    const frame = window.requestAnimationFrame(restore);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', persist);
    return () => {
      window.cancelAnimationFrame(frame);
      if (scrollFrame) window.cancelAnimationFrame(scrollFrame);
      persist();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', persist);
    };
  }, [chapter, story, slug, chapterSlug]);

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
  if (!slug) return <><main className="site-shell chapter-list-page stories-index-page"><header className="subpage-header"><a className="back-button" href="/" aria-label="Back to home">←</a><div><p className="header-kicker">ATMA REKHA</p><h1>Stories &amp; Blogs</h1></div></header><section className="chapter-list-section stories-chapter-list" aria-label="Published stories"><div className="stories-list-grid">{stories.map(item=><article className="stories-list-card" key={item.id}><a className="stories-list-link" href={'/stories/'+encodeURIComponent(item.slug)}><div className="stories-list-thumb">{item.cover_url ? <img src={item.cover_url} alt={item.title + ' cover'} loading="lazy"/> : <span aria-hidden="true">STORY</span>}</div><div className="stories-list-copy"><div className="stories-list-genre">{(item.genre||[]).join(' · ') || 'STORY'}</div><h2>{item.title}</h2><div className="stories-list-author">By {item.author_name || 'Atma Rekha'}</div><p>{item.synopsis || 'Explore this story.'}</p></div></a></article>)}</div>{!stories.length && <div className="empty-state"><h3>No stories published yet</h3><p>New stories will appear here when they are published.</p></div>}</section></main><Footer/></>;
  if (!chapterSlug) return <><main className="site-shell chapter-list-page stories-detail-page"><header className="subpage-header"><a className="back-button" href="/stories" aria-label="Back to Stories">←</a><div><p className="header-kicker">ATMA REKHA · STORIES</p><h1>{story.title}</h1></div></header><section className="chapter-list-section stories-detail-section" aria-label="Story chapters"><div className="chapter-list-heading"><p>Chapters</p><span>{chapters.length} {chapters.length===1?'CHAPTER':'CHAPTERS'}</span></div>{chapters.length ? <div className="chapter-list">{chapters.map(item=><article className="chapter-row" key={item.id}><a className="chapter-row-main" href={'/stories/'+encodeURIComponent(slug)+'/'+encodeURIComponent(item.slug)}><div className="chapter-row-card-thumb">{item.thumbnail_url || story.cover_url ? <img src={item.thumbnail_url || story.cover_url} alt="" loading="lazy"/> : <span aria-hidden="true">CHAPTER</span>}</div><div className="chapter-row-copy"><div className="chapter-row-title"><span>Chapter {item.chapter_number}</span><h2>{item.title}</h2></div><div className="chapter-row-meta"><span>{item.published_at ? new Date(item.published_at).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}) : 'Published'}</span></div></div></a></article>)}</div> : <p className="stories-no-chapters">No chapters have been published yet.</p>}</section></main><Footer/></>;
  const index = chapters.findIndex(item=>item.id===chapter.id);
  const prev = chapters[index-1], next = chapters[index+1];
  return <><main className="story-reader"><nav><a href={'/stories/'+encodeURIComponent(slug)}>← {story.title}</a><span>Chapter {chapter.chapter_number} of {chapters.length}</span></nav><article className="story-prose" dangerouslySetInnerHTML={{__html:sanitizeStoryHtml(chapter.content_html)}}/><footer><a href={'/stories/'+slug}>Contents</a>{prev && <a href={'/stories/'+encodeURIComponent(slug)+'/'+encodeURIComponent(prev.slug)}>← Previous</a>}{next && <a href={'/stories/'+encodeURIComponent(slug)+'/'+encodeURIComponent(next.slug)}>Next →</a>}</footer></main><Footer/></>;
}
