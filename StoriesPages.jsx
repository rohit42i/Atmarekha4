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
          const { data: list, error: listError } = await supabase.from('story_chapters').select('id,story_id,chapter_number,title,slug,status,published_at,created_at').eq('story_id',found.id).eq('status','published').not('published_at','is',null).lte('published_at',new Date().toISOString()).order('chapter_number');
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
  if (!slug) return <><main className="stories-page"><header><h1>Stories</h1></header><div className="story-list">{stories.map(item=><a className="story-row" href={'/stories/'+encodeURIComponent(item.slug)} key={item.id}><div className="story-row-thumb">{item.cover_url ? <img src={item.cover_url} alt={item.title + ' cover'} loading="lazy"/> : <span aria-hidden="true">✦</span>}</div><div className="story-row-content"><span className="story-row-genre">{(item.genre||[]).join(' · ')}</span><h2>{item.title}</h2><p>{item.synopsis}</p><small>By {item.author_name}</small></div><span className="story-row-arrow" aria-hidden="true">→</span></a>)}</div>{!stories.length && <p>No published stories yet.</p>}</main><Footer/></>;
  if (!chapterSlug) return <><main className="stories-page"><a href="/stories">← All stories</a><header>{story.cover_url && <img className="story-cover" src={story.cover_url} alt=""/>}<h1>{story.title}</h1><p>{story.synopsis}</p><small>By {story.author_name} · {(story.genre||[]).join(' · ')}</small></header><h2>Chapters</h2><ol className="story-chapter-list">{chapters.map(item=><li key={item.id}><a href={'/stories/'+encodeURIComponent(slug)+'/'+encodeURIComponent(item.slug)}><span>Chapter {item.chapter_number}</span><strong>{item.title}</strong></a></li>)}</ol>{!chapters.length && <p>Chapters coming soon.</p>}</main><Footer/></>;
  const index = chapters.findIndex(item=>item.id===chapter.id);
  const prev = chapters[index-1], next = chapters[index+1];
  return <><main className="story-reader"><nav><a href={'/stories/'+encodeURIComponent(slug)}>← {story.title}</a><span>Chapter {chapter.chapter_number} of {chapters.length}</span></nav><article className="story-prose" dangerouslySetInnerHTML={{__html:sanitizeStoryHtml(chapter.content_html)}}/><footer><a href={'/stories/'+slug}>Contents</a>{prev && <a href={'/stories/'+encodeURIComponent(slug)+'/'+encodeURIComponent(prev.slug)}>← Previous</a>}{next && <a href={'/stories/'+encodeURIComponent(slug)+'/'+encodeURIComponent(next.slug)}>Next →</a>}</footer></main><Footer/></>;
}
