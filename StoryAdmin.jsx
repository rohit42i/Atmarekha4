import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './supabase';
import { sanitizeStoryHtml, slugifyStory } from './storyContent';
import './stories.css';

const blankStory = () => ({ title:'', slug:'', synopsis:'', cover_url:'', author_name:'Arkesh Kaalvantik', genre:'', status:'draft', seo_title:'', seo_description:'' });
const blankChapter = () => ({ title:'', slug:'', chapter_number:'', content_html:'', status:'draft', seo_title:'', seo_description:'' });
function RichEditor({ value, onChange }) {
  const editorRef = useRef(null);
  const fileRef = useRef(null);
  const [font, setFont] = useState('Georgia');
  const [size, setSize] = useState('18px');
  const [align, setAlign] = useState('left');
  const [selectedImage, setSelectedImage] = useState(null);
  const [uploading, setUploading] = useState(false);
  useEffect(() => {
    if (editorRef.current && document.activeElement !== editorRef.current && editorRef.current.innerHTML !== value) editorRef.current.innerHTML = value || '';
    editorRef.current?.querySelectorAll('figure').forEach(figure => { figure.draggable = true; });
    editorRef.current?.querySelectorAll('img').forEach(img => { img.draggable = true; });
  }, [value]);
  const apply = (command, arg) => { document.execCommand(command,false,arg); editorRef.current?.focus(); };
  const style = () => apply('styleWithCSS',true);
  const sync = () => onChange(sanitizeStoryHtml(editorRef.current?.innerHTML || ''));
  const uploadInlineImage = async file => {
    if (!file) return;
    setUploading(true);
    try {
      const { isSupportedImageFile } = await import('./supabase');
      if (!isSupportedImageFile(file)) throw new Error('Use JPG, PNG, WEBP, GIF, BMP, or AVIF images.');
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = 'media/novel-inline-' + crypto.randomUUID() + '.' + ext;
      const { data, error } = await supabase.storage.from('covers').upload(path,file,{contentType:file.type});
      if (error) throw error;
      const { data: publicData } = supabase.storage.from('covers').getPublicUrl(data.path);
      const url = publicData?.publicUrl;
      if (!url) throw new Error('Image uploaded but its public URL could not be created.');
      editorRef.current?.focus();
      apply('insertHTML','<figure style="text-align:center;margin:28px auto"><img src="' + url + '" alt="" style="width:100%;max-width:100%;height:auto;display:block;margin:0 auto"><figcaption>Image caption</figcaption></figure><p><br></p>');
      sync();
    } catch (error) { alert(error.message || 'Image upload failed.'); }
    finally { setUploading(false); if(fileRef.current) fileRef.current.value=''; }
  };
  const updateSelectedImage = (width, alignment) => {
    if (!selectedImage || !editorRef.current?.contains(selectedImage)) return;
    const figure = selectedImage.closest('figure') || selectedImage;
    selectedImage.style.width = width;
    selectedImage.style.maxWidth = '100%';
    selectedImage.style.height = 'auto';
    selectedImage.style.display = 'block';
    figure.style.textAlign = alignment;
    figure.style.margin = '28px auto';
    selectedImage.style.margin = alignment === 'left' ? '0 auto 0 0' : alignment === 'right' ? '0 0 0 auto' : '0 auto';
    sync();
  };
  const moveSelectedImage = direction => {
    if (!selectedImage || !editorRef.current?.contains(selectedImage)) return;
    const block = selectedImage.closest('figure') || selectedImage;
    const sibling = direction === 'up' ? block.previousElementSibling : block.nextElementSibling;
    if (!sibling) return;
    if (direction === 'up') sibling.before(block); else sibling.after(block);
    sync();
  };
  return <div className="story-editor-wrap">
    <div className="story-toolbar">
      <select aria-label="Font family" value={font} onChange={e=>{setFont(e.target.value);style();apply('fontName',e.target.value);}}><option>Georgia</option><option>Arial</option><option>Times New Roman</option><option>Verdana</option><option>Palatino Linotype</option><option>Trebuchet MS</option></select>
      <select aria-label="Font size" value={size} onChange={e=>{const next=e.target.value;setSize(next);style();apply('fontSize',next==='16px'?'3':next==='18px'?'4':next==='20px'?'5':next==='22px'?'6':'7');}}><option value="16px">16 px</option><option value="18px">18 px</option><option value="20px">20 px</option><option value="22px">22 px</option><option value="24px">24 px</option></select>
      <select aria-label="Block style" onChange={e=>apply('formatBlock',e.target.value)}><option value="p">Paragraph</option><option value="h1">Heading 1</option><option value="h2">Heading 2</option><option value="h3">Subheading</option><option value="blockquote">Quote</option></select>
      <button type="button" onClick={()=>apply('bold')}>Bold</button><button type="button" onClick={()=>apply('italic')}>Italic</button><button type="button" onClick={()=>apply('underline')}>Underline</button><button type="button" onClick={()=>apply('insertUnorderedList')}>• List</button><button type="button" onClick={()=>{const raw=prompt('Paste a link URL');if(!raw)return;try{const url=new URL(raw);if(!['https:','http:','mailto:'].includes(url.protocol))throw new Error();apply('createLink',url.href);}catch{alert('Use a valid HTTPS, HTTP, or email link.');}}}>Link</button><button type="button" onClick={()=>apply('insertOrderedList')}>1. List</button>
      <select aria-label="Text alignment" value={align} onChange={e=>{setAlign(e.target.value);apply('justify'+e.target.value[0].toUpperCase()+e.target.value.slice(1));}}><option value="left">Align left</option><option value="center">Centre</option><option value="right">Align right</option><option value="full">Justify</option></select>
      <button type="button" disabled={uploading} onClick={()=>fileRef.current?.click()}>{uploading?'Uploading…':'Upload image'}</button><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif" hidden onChange={e=>uploadInlineImage(e.target.files?.[0])}/>
      <button type="button" onClick={()=>apply('insertHorizontalRule')}>Divider</button><button type="button" onClick={()=>apply('removeFormat')}>Clear format</button>
    </div>
    {selectedImage && <div className="story-image-tools"><strong>Selected image</strong><label className="story-image-width">Size <input aria-label="Image width" type="range" min="10" max="100" step="1" value={Math.min(100,Math.max(10,parseInt(selectedImage.style.width)||100))} onChange={e=>updateSelectedImage(e.target.value+'%',selectedImage.closest('figure')?.style.textAlign||'center')}/><output>{Math.min(100,Math.max(10,parseInt(selectedImage.style.width)||100))}%</output></label><span>Align</span><button type="button" onClick={()=>updateSelectedImage(selectedImage.style.width||'100%','left')}>Left</button><button type="button" onClick={()=>updateSelectedImage(selectedImage.style.width||'100%','center')}>Centre</button><button type="button" onClick={()=>updateSelectedImage(selectedImage.style.width||'100%','right')}>Right</button><button type="button" onClick={()=>moveSelectedImage('up')}>Move up</button><button type="button" onClick={()=>moveSelectedImage('down')}>Move down</button><button type="button" onClick={()=>setSelectedImage(null)}>Done</button></div>}
    <div ref={editorRef} id="story-rich-editor" className="story-rich-editor" contentEditable suppressContentEditableWarning onInput={sync} onClick={e=>{const img=e.target.closest('img');setSelectedImage(img||null);}} onDragStart={e=>{const block=e.target.closest('figure')||e.target.closest('img');if(block){e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','novel-image');}}} onDragOver={e=>{if(e.dataTransfer.types.includes('text/plain'))e.preventDefault();}} onDrop={e=>{if(!e.dataTransfer.types.includes('text/plain'))return;e.preventDefault();const img=selectedImage;if(!img||!editorRef.current?.contains(img))return;const block=img.closest('figure')||img;let range=null;if(document.caretRangeFromPoint)range=document.caretRangeFromPoint(e.clientX,e.clientY);else if(document.caretPositionFromPoint){const pos=document.caretPositionFromPoint(e.clientX,e.clientY);if(pos){range=document.createRange();range.setStart(pos.offsetNode,pos.offset);range.collapse(true);}}if(range&&editorRef.current.contains(range.startContainer)){range.insertNode(block);setSelectedImage(img);sync();}}} onDragEnd={sync} />
    <p className="story-editor-hint">Upload images, drag them within the story, or select one to adjust width and alignment. Captions are editable.</p>
  </div>;
}

export default function StoryAdmin() {
  const [stories,setStories]=useState([]), [selected,setSelected]=useState(''), [story,setStory]=useState(blankStory()), [chapters,setChapters]=useState([]), [chapter,setChapter]=useState(blankChapter()), [editingChapter,setEditingChapter]=useState(''), [busy,setBusy]=useState(false), [message,setMessage]=useState('');
  const current = useMemo(()=>stories.find(s=>s.id===selected),[stories,selected]);
  const refresh = async () => { const {data,error}=await supabase.from('stories').select('*').order('updated_at',{ascending:false}); if(error) throw error; setStories(data||[]); };
  useEffect(()=>{refresh().catch(e=>setMessage(e.message));},[]);
  const loadChapters = async id => { const {data,error}=await supabase.from('story_chapters').select('*').eq('story_id',id).order('chapter_number'); if(error) throw error; setChapters(data||[]); };
  const selectStory = async id => { setSelected(id); setEditingChapter(''); setChapter(blankChapter()); if(id){ const found=stories.find(s=>s.id===id); if(found) setStory({...found,genre:(found.genre||[]).join(', ')}); await loadChapters(id); } else {setStory(blankStory());setChapters([]);} };
  const saveStory = async (e, nextStatus = story.status) => { e?.preventDefault(); setBusy(true);setMessage(''); try { const payload={...story,status:nextStatus,slug:story.slug||slugifyStory(story.title),genre:story.genre.split(',').map(x=>x.trim()).filter(Boolean),published_at:nextStatus==='published'?(current?.published_at||new Date().toISOString()):null}; delete payload.id;delete payload.created_at;delete payload.updated_at; const query=selected?supabase.from('stories').update(payload).eq('id',selected):supabase.from('stories').insert(payload).select('id').single(); const {data,error}=await query;if(error)throw error; const id=selected||data.id; await refresh();setSelected(id);setStory({...payload,genre:payload.genre.join(', ')});setMessage('Story saved.'); } catch(e){setMessage(e.message);} finally{setBusy(false);} };
  const saveChapter = async (e, nextStatus = chapter.status) => { e?.preventDefault(); if(!selected){setMessage('Save the story first.');return;} setBusy(true);setMessage('');try{const payload={...chapter,status:nextStatus,story_id:selected,chapter_number:Number(chapter.chapter_number),slug:chapter.slug||slugifyStory(chapter.title),content_html:sanitizeStoryHtml(chapter.content_html),published_at:nextStatus==='published'?(chapters.find(c=>c.id===editingChapter)?.published_at||new Date().toISOString()):null};delete payload.id;delete payload.created_at;delete payload.updated_at;const query=editingChapter?supabase.from('story_chapters').update(payload).eq('id',editingChapter):supabase.from('story_chapters').insert(payload);const {error}=await query;if(error)throw error;await loadChapters(selected);setChapter(blankChapter());setEditingChapter('');setMessage('Chapter saved.');}catch(e){setMessage(e.message);}finally{setBusy(false);}};
  const editChapter = item => {setEditingChapter(item.id);setChapter({...item,chapter_number:String(item.chapter_number)});};
  const deleteChapter = async id => {if(!confirm('Delete this chapter permanently?'))return;const {error}=await supabase.from('story_chapters').delete().eq('id',id);if(error)setMessage(error.message);else{await loadChapters(selected);setMessage('Chapter deleted.');}};
  const deleteStory = async () => {if(!selected||!confirm('Delete this story and all its chapters?'))return;const {error}=await supabase.from('stories').delete().eq('id',selected);if(error)setMessage(error.message);else{setSelected('');setStory(blankStory());setChapters([]);await refresh();setMessage('Story deleted.');}};
  const words = (chapter.content_html.replace(/<[^>]*>/g,' ').match(/\S+/g)||[]).length;
  return <section className="story-admin"><header><span>INDEPENDENT FICTION</span><h1>Stories</h1><p>Create novels and publish chapters independently of the manga.</p><p className="story-admin-publish-note">Only stories marked Published appear on the public Stories page. The story and each chapter must be published separately; Drafts stay private.</p></header>{message&&<p className="story-admin-message" role="status">{message}</p>}<div className="story-admin-layout"><aside><button type="button" onClick={()=>selectStory('')}>+ New story</button>{stories.map(s=><button type="button" className={selected===s.id?'active':''} key={s.id} onClick={()=>selectStory(s.id)}>{s.title}<small>{s.status}</small></button>)}</aside><div className="story-admin-main"><form onSubmit={saveStory} className="story-admin-card"><h2>{selected?'Story settings':'New story'}</h2><label>Title<input required value={story.title} onChange={e=>setStory({...story,title:e.target.value,slug:selected?story.slug:slugifyStory(e.target.value)})}/></label><p className="story-admin-slug-preview">Page URL: <code>/stories/{story.slug || slugifyStory(story.title)}</code></p><label>Synopsis<textarea rows="3" value={story.synopsis} onChange={e=>setStory({...story,synopsis:e.target.value})}/></label><div className="story-admin-grid"><label>Author<input value={story.author_name} onChange={e=>setStory({...story,author_name:e.target.value})}/></label><label>Genres (comma separated)<input value={story.genre} onChange={e=>setStory({...story,genre:e.target.value})}/></label></div><label>Novel thumbnail / cover<input type="url" value={story.cover_url} onChange={e=>setStory({...story,cover_url:e.target.value})} placeholder="Upload a cover or paste an HTTPS image URL"/></label><div className="story-cover-upload"><label className="story-cover-pick">Upload cover image<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{setBusy(true);const {isSupportedImageFile}=await import('./supabase');if(!isSupportedImageFile(file))throw new Error('Use JPG, PNG, WEBP, GIF, BMP, or AVIF images.');const ext=file.name.split('.').pop()?.toLowerCase()||'jpg';const path='media/novel-cover-'+crypto.randomUUID()+'.'+ext;const {data,error}=await supabase.storage.from('covers').upload(path,file,{contentType:file.type});if(error)throw error;const {data:publicData}=supabase.storage.from('covers').getPublicUrl(data.path);if(!publicData?.publicUrl)throw new Error('Cover uploaded but its public URL could not be created.');setStory(prev=>({...prev,cover_url:publicData.publicUrl}));setMessage('Cover uploaded. Save the story to keep it.');}catch(error){setMessage(error.message||'Cover upload failed.');}finally{setBusy(false);e.target.value='';}}}/></label>{story.cover_url&&<div className="story-cover-preview"><img src={story.cover_url} alt="Novel cover preview"/><button type="button" onClick={()=>setStory({...story,cover_url:''})}>Remove cover</button></div>}</div><label>Status<select value={story.status} onChange={e=>setStory({...story,status:e.target.value})}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label><h3>Search appearance</h3><label>SEO title<input value={story.seo_title} onChange={e=>setStory({...story,seo_title:e.target.value})}/></label><label>SEO description<textarea rows="2" value={story.seo_description} onChange={e=>setStory({...story,seo_description:e.target.value})}/></label><div className="story-admin-actions"><button type="button" disabled={busy} onClick={()=>saveStory(null,'draft')}>{busy?'Saving…':'Save Draft'}</button><button type="button" disabled={busy} onClick={()=>saveStory(null,'published')}>{busy?'Publishing…':selected&&story.status==='published'?'Update Published Story':'Publish Story'}</button></div>{selected&&<button type="button" className="danger" onClick={deleteStory}>Delete story</button>}</form>{selected&&<><section className="story-admin-card"><h2>Chapters</h2><ol>{chapters.map(c=><li key={c.id}><button type="button" onClick={()=>editChapter(c)}>Chapter {c.chapter_number}: {c.title} · {c.status}</button><button type="button" className="danger" onClick={()=>deleteChapter(c.id)}>Delete</button></li>)}</ol></section><form className="story-admin-card" onSubmit={saveChapter}><h2>{editingChapter?'Edit chapter':'New chapter'}</h2><div className="story-admin-grid"><label>Chapter number<input type="number" min="1" required value={chapter.chapter_number} onChange={e=>setChapter({...chapter,chapter_number:e.target.value})}/></label><label>Chapter title<input required value={chapter.title} onChange={e=>setChapter({...chapter,title:e.target.value,slug:editingChapter?chapter.slug:slugifyStory(e.target.value)})}/></label></div><p className="story-admin-slug-preview">Chapter URL: <code>/stories/{current?.slug || story.slug || slugifyStory(story.title)}/{chapter.slug || slugifyStory(chapter.title)}</code></p><label>Status<select value={chapter.status} onChange={e=>setChapter({...chapter,status:e.target.value})}><option value="draft">Draft</option><option value="published">Published</option></select></label><label>SEO title<input value={chapter.seo_title} onChange={e=>setChapter({...chapter,seo_title:e.target.value})}/></label><label>SEO description<textarea rows="2" value={chapter.seo_description} onChange={e=>setChapter({...chapter,seo_description:e.target.value})}/></label><RichEditor value={chapter.content_html} onChange={html=>setChapter({...chapter,content_html:html})}/><p>{words} words</p><div className="story-admin-actions"><button type="button" disabled={busy} onClick={()=>saveChapter(null,'draft')}>{busy?'Saving…':'Save Draft'}</button><button type="button" disabled={busy} onClick={()=>saveChapter(null,'published')}>{busy?'Publishing…':editingChapter&&chapter.status==='published'?'Update Published Chapter':'Publish Chapter'}</button></div><button type="button" onClick={()=>{setChapter(blankChapter());setEditingChapter('');}}>Clear editor</button></form></>}</div></div></section>;
}
