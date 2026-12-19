import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase, cloudflareR2 } from './supabase';
import { sanitizeStoryHtml, slugifyStory } from './storyContent';
import './stories.css';

const blankStory = () => ({ title:'', subtitle:'', slug:'', synopsis:'', cover_url:'', author_name:'Arkesh Kaalvantik', author_bio:'', genre:'', tags:'', content_type:'novel', language:'English', series_name:'', age_rating:'All ages', content_warnings:'', dedication:'', copyright_notice:'', reader_theme:'serif', reader_width:'medium', status:'draft', seo_title:'', seo_description:'', published_at:'' });
const blankChapter = () => ({ title:'', subtitle:'', slug:'', chapter_number:'', thumbnail_url:'', excerpt:'', author_note:'', end_note:'', tags:'', content_warning:'', is_bonus:false, content_html:'', status:'draft', seo_title:'', seo_description:'', published_at:'' });
function RichEditor({ value, onChange }) {
  const editorRef = useRef(null);
  const selectionRef = useRef(null);
  const fileRef = useRef(null);
  const pendingLocalSyncRef = useRef(false);
  const [font, setFont] = useState('Georgia');
  const [size, setSize] = useState('18px');
  const [align, setAlign] = useState('left');
  const [selectedImage, setSelectedImage] = useState(null);
  const [imageAlt, setImageAlt] = useState('');
  const [uploading, setUploading] = useState(false);
  useEffect(() => {
    if (editorRef.current && pendingLocalSyncRef.current) {
      pendingLocalSyncRef.current = false;
    } else if (editorRef.current && editorRef.current.innerHTML !== (value || '')) {
      editorRef.current.innerHTML = value || '';
    }
    editorRef.current?.querySelectorAll('figure').forEach(figure => { figure.draggable = true; });
    editorRef.current?.querySelectorAll('img').forEach(img => { img.draggable = true; });
  }, [value]);
  const rememberSelection = () => {
    const selection = window.getSelection();
    if (selection?.rangeCount && editorRef.current?.contains(selection.anchorNode) && editorRef.current.contains(selection.focusNode)) {
      selectionRef.current = selection.getRangeAt(0).cloneRange();
    }
  };
  // Android and iOS can move focus away from contentEditable when a native
  // toolbar select opens. Capture the live range before that happens.
  useEffect(() => {
    const captureEditorSelection = () => rememberSelection();
    document.addEventListener('selectionchange', captureEditorSelection);
    return () => document.removeEventListener('selectionchange', captureEditorSelection);
  }, []);
  const sync = () => {
    const html = sanitizeStoryHtml(editorRef.current?.innerHTML || '');
    pendingLocalSyncRef.current = html !== (value || '');
    onChange(html);
  };
  const restoreSelection = () => {
    if (!selectionRef.current || !editorRef.current) return;
    const selection = window.getSelection();
    if (!selection) return;
    selection.removeAllRanges();
    try { selection.addRange(selectionRef.current); } catch { selectionRef.current = null; }
  };
  const apply = (command, arg) => {
    editorRef.current?.focus();
    restoreSelection();
    // Apply CSS-based formatting without an intermediate React update that
    // can invalidate the selected range before the actual command runs.
    if (['fontName', 'fontSize', 'foreColor', 'hiliteColor', 'backColor'].includes(command)) {
      document.execCommand('styleWithCSS', false, true);
    }
    document.execCommand(command, false, arg);
    rememberSelection();
    sync();
  };
  const handlePaste = event => {
    const clipboardHtml = event.clipboardData?.getData('text/html');
    if (!clipboardHtml) return;
    event.preventDefault();
    const cleanHtml = sanitizeStoryHtml(clipboardHtml);
    const selection = window.getSelection();
    let range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    if (!range || !editorRef.current?.contains(range.commonAncestorContainer)) {
      editorRef.current?.focus();
      range = document.createRange();
      range.selectNodeContents(editorRef.current);
      range.collapse(false);
    }
    range.deleteContents();
    const fragment = range.createContextualFragment(cleanHtml);
    const lastNode = fragment.lastChild;
    range.insertNode(fragment);
    if (lastNode) {
      range.setStartAfter(lastNode);
      range.collapse(true);
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    rememberSelection();
    sync();
  };
  const uploadInlineImage = async file => {
    if (!file) return;
    setUploading(true);
    try {
      const { isSupportedImageFile } = await import('./supabase');
      if (!isSupportedImageFile(file)) throw new Error('Use JPG, PNG, WEBP, GIF, BMP, or AVIF images.');
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = 'media/novel-inline-' + crypto.randomUUID() + '.' + ext;
      const { data, error } = await cloudflareR2.from('covers').upload(path,file,{contentType:file.type});
      if (error) throw error;
      const { data: publicData } = cloudflareR2.from('covers').getPublicUrl(data.path);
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
    <div className="story-toolbar" onPointerDownCapture={e=>{if(e.target.closest('button,select,input'))rememberSelection();}} onTouchStartCapture={e=>{if(e.target.closest('button,select,input'))rememberSelection();}} onMouseDown={e=>{if(e.target.closest('button,select'))rememberSelection();if(e.target.closest('button'))e.preventDefault();}}>
      <select aria-label="Font family" title="Apply font to selected text" value={font} onChange={e=>{setFont(e.target.value);apply('fontName',e.target.value);}}>
        <optgroup label="Classic reading"><option>Georgia</option><option>Palatino Linotype</option><option>Garamond</option><option>Book Antiqua</option><option>Times New Roman</option><option>Crimson Text</option><option>Cormorant Garamond</option><option>EB Garamond</option><option>Lora</option><option>Libre Baskerville</option><option>Merriweather</option><option>Playfair Display</option><option>Source Serif 4</option></optgroup>
        <optgroup label="Modern"><option>Arial</option><option>Verdana</option><option>Trebuchet MS</option><option>Inter</option><option>Roboto</option><option>Open Sans</option><option>Montserrat</option></optgroup>
        <optgroup label="Monospace"><option>Courier New</option></optgroup>
      </select>
      <select aria-label="Font size" title="Apply size to selected text" value={size} onChange={e=>{const next=e.target.value;setSize(next);apply('fontSize',next==='16px'?'3':next==='18px'?'4':next==='20px'?'5':next==='22px'?'6':'7');}}><option value="16px">16 px</option><option value="18px">18 px</option><option value="20px">20 px</option><option value="22px">22 px</option><option value="24px">24 px</option></select>
      <select aria-label="Block style" onChange={e=>apply('formatBlock',e.target.value)}><option value="p">Paragraph</option><option value="h1">Title heading</option><option value="h2">Heading</option><option value="h3">Subheading</option><option value="h4">Small heading</option><option value="blockquote">Block quote</option><option value="pre">Preformatted text</option></select>
      <button type="button" onClick={()=>apply('bold')} title="Bold"><strong>B</strong></button><button type="button" onClick={()=>apply('italic')} title="Toggle italic on selected text" aria-label="Toggle italic on selected text"><em>I</em></button><button type="button" onClick={()=>apply('underline')} title="Underline"><u>U</u></button><button type="button" onClick={()=>apply('strikeThrough')}>Strike</button><button type="button" onClick={()=>apply('removeFormat')}>Clear format</button><label className="story-color-control">Text <input aria-label="Text colour" type="color" defaultValue="#222222" onChange={e=>apply('foreColor',e.target.value)}/></label><label className="story-color-control">Highlight <input aria-label="Highlight colour" type="color" defaultValue="#fff0a8" onChange={e=>apply('hiliteColor',e.target.value)}/></label><button type="button" onClick={()=>apply('superscript')}>Superscript</button><button type="button" onClick={()=>apply('subscript')}>Subscript</button><button type="button" onClick={()=>apply('insertUnorderedList')}>Bullet list</button><button type="button" onClick={()=>apply('insertOrderedList')}>Numbered list</button><button type="button" onClick={()=>{const raw=prompt('Paste a link URL');if(!raw)return;try{const url=new URL(raw);if(!['https:','http:','mailto:'].includes(url.protocol))throw new Error();apply('createLink',url.href);}catch{alert('Use a valid HTTPS, HTTP, or email link.');}}}>Insert link</button><button type="button" onClick={()=>apply('unlink')}>Remove link</button>
      <select aria-label="Text alignment" value={align} onChange={e=>{setAlign(e.target.value);apply('justify'+e.target.value[0].toUpperCase()+e.target.value.slice(1));}}><option value="left">Align left</option><option value="center">Centre</option><option value="right">Align right</option><option value="full">Justify</option></select>
      <button type="button" disabled={uploading} onClick={()=>fileRef.current?.click()}>{uploading?'Uploading…':'Insert image'}</button><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif" hidden onChange={e=>uploadInlineImage(e.target.files?.[0])}/>
      <button type="button" onClick={()=>apply('insertHTML','<blockquote style="margin:26px 8%;padding:8px 18px;border-left:3px solid currentColor;font-style:italic"><p>Pull quote</p></blockquote><p><br></p>')}>Pull quote</button><button type="button" onClick={()=>apply('insertHTML','<div style="margin:22px 0;padding:16px 18px;border:1px solid #999;background-color:#f2f2f2"><p><strong>Note</strong></p><p>Write your note here.</p></div><p><br></p>')}>Callout</button><button type="button" onClick={()=>{const rows=Math.max(1,Math.min(10,Number(prompt('Number of table rows (1–10)','3'))||3));const cols=Math.max(1,Math.min(6,Number(prompt('Number of table columns (1–6)','2'))||2));const head='<tr>'+Array.from({length:cols},(_,i)=>'<th scope="col">Heading '+(i+1)+'</th>').join('')+'</tr>';const body=Array.from({length:rows},()=>'<tr>'+Array.from({length:cols},()=>'<td>Write here</td>').join('')+'</tr>').join('');apply('insertHTML','<table style="width:100%;border-collapse:collapse;margin:22px 0"><thead>'+head+'</thead><tbody>'+body+'</tbody></table><p><br></p>');}}>Insert table</button><button type="button" onClick={()=>apply('insertHorizontalRule')}>Divider</button><button type="button" onClick={()=>apply('insertHTML','<p class="story-scene-break">＊　＊　＊</p><p><br></p>')}>Scene break</button><button type="button" onClick={()=>apply('insertHTML','<div style="height:1px;border-top:1px dashed #999;margin:30px 0;text-align:center"><span style="position:relative;top:-12px;padding:0 10px;background-color:#fff">Chapter break</span></div><p><br></p>')}>Section break</button><button type="button" onClick={()=>apply('indent')}>Indent</button><button type="button" onClick={()=>apply('outdent')}>Outdent</button><button type="button" onClick={()=>apply('undo')}>Undo</button><button type="button" onClick={()=>apply('redo')}>Redo</button>
    </div>
    {selectedImage && <div className="story-image-tools"><strong>Selected image</strong><label className="story-image-alt">Alt text <input type="text" maxLength="180" value={imageAlt} onChange={e=>{setImageAlt(e.target.value);selectedImage.setAttribute('alt',e.target.value);sync();}} placeholder="Describe the image for screen readers"/></label><label className="story-image-width">Size <input aria-label="Image width" type="range" min="10" max="100" step="1" value={Math.min(100,Math.max(10,parseInt(selectedImage.style.width)||100))} onChange={e=>updateSelectedImage(e.target.value+'%',selectedImage.closest('figure')?.style.textAlign||'center')}/><output>{Math.min(100,Math.max(10,parseInt(selectedImage.style.width)||100))}%</output></label><span>Align</span><button type="button" onClick={()=>updateSelectedImage(selectedImage.style.width||'100%','left')}>Left</button><button type="button" onClick={()=>updateSelectedImage(selectedImage.style.width||'100%','center')}>Centre</button><button type="button" onClick={()=>updateSelectedImage(selectedImage.style.width||'100%','right')}>Right</button><button type="button" onClick={()=>moveSelectedImage('up')}>Move up</button><button type="button" onClick={()=>moveSelectedImage('down')}>Move down</button><button type="button" onClick={()=>setSelectedImage(null)}>Done</button></div>}
    <div ref={editorRef} id="story-rich-editor" className="story-rich-editor" contentEditable suppressContentEditableWarning onInput={sync} onPaste={handlePaste} onKeyUp={rememberSelection} onMouseUp={rememberSelection} onPointerUp={rememberSelection} onTouchEnd={rememberSelection} onClick={e=>{const img=e.target.closest('img');setSelectedImage(img||null);setImageAlt(img?.getAttribute('alt')||'');rememberSelection();}} onDragStart={e=>{const block=e.target.closest('figure')||e.target.closest('img');if(block){e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','novel-image');}}} onDragOver={e=>{if(e.dataTransfer.types.includes('text/plain'))e.preventDefault();}} onDrop={e=>{if(!e.dataTransfer.types.includes('text/plain'))return;e.preventDefault();const img=selectedImage;if(!img||!editorRef.current?.contains(img))return;const block=img.closest('figure')||img;let range=null;if(document.caretRangeFromPoint)range=document.caretRangeFromPoint(e.clientX,e.clientY);else if(document.caretPositionFromPoint){const pos=document.caretPositionFromPoint(e.clientX,e.clientY);if(pos){range=document.createRange();range.setStart(pos.offsetNode,pos.offset);range.collapse(true);}}if(range&&editorRef.current.contains(range.startContainer)){range.insertNode(block);setSelectedImage(img);sync();}}} onDragEnd={sync} />
    <p className="story-editor-hint">Upload images, drag them within the story, or select one to adjust width and alignment. Captions are editable.</p>
  </div>;
}

export default function StoryAdmin() {
  const [stories,setStories]=useState([]), [selected,setSelected]=useState(''), [story,setStory]=useState(blankStory()), [chapters,setChapters]=useState([]), [chapter,setChapter]=useState(blankChapter()), [editingChapter,setEditingChapter]=useState(''), [busy,setBusy]=useState(false), [message,setMessage]=useState(''), [backup,setBackup]=useState(null), [preview,setPreview]=useState(false);
  const current = useMemo(()=>stories.find(s=>s.id===selected),[stories,selected]);
  const refresh = async () => { const {data,error}=await supabase.from('stories').select('*').order('updated_at',{ascending:false}); if(error) throw error; setStories(data||[]); };
  useEffect(()=>{refresh().catch(e=>setMessage(e.message));try{const saved=localStorage.getItem('atma-story-studio-local-draft');if(saved)setBackup(JSON.parse(saved));}catch{}},[]);
  const loadChapters = async id => { const {data,error}=await supabase.from('story_chapters').select('*').eq('story_id',id).order('chapter_number'); if(error) throw error; setChapters(data||[]); };
  useEffect(()=>{if(backup)return;if(!story.title&&!chapter.title&&!chapter.content_html)return;const timer=window.setTimeout(()=>{try{localStorage.setItem('atma-story-studio-local-draft',JSON.stringify({selected,story,chapter,editingChapter,savedAt:new Date().toISOString()}));}catch{}},1200);return()=>window.clearTimeout(timer);},[backup,selected,story,chapter,editingChapter]);
  const restoreLocalDraft=async()=>{if(!backup)return;setSelected(backup.selected||'');setStory(backup.story||blankStory());setChapter(backup.chapter||blankChapter());setEditingChapter(backup.editingChapter||'');if(backup.selected)await loadChapters(backup.selected);setBackup(null);setMessage('Local draft restored. Save it to keep your changes.');};
  const selectStory = async id => { setSelected(id); setEditingChapter(''); setChapter(blankChapter()); if(id){ const found=stories.find(s=>s.id===id); if(found) setStory({...found,genre:(found.genre||[]).join(', '),tags:(found.tags||[]).join(', '),content_warnings:(found.content_warnings||[]).join(', ')}); await loadChapters(id); } else {setStory(blankStory());setChapters([]);} };
  const saveStory = async (e, nextStatus = story.status) => { e?.preventDefault(); setBusy(true);setMessage(''); try { const payload={...story,status:nextStatus,slug:story.slug||slugifyStory(story.title),genre:story.genre.split(',').map(x=>x.trim()).filter(Boolean),tags:(story.tags||'').split(',').map(x=>x.trim()).filter(Boolean),content_warnings:(story.content_warnings||'').split(',').map(x=>x.trim()).filter(Boolean),published_at:nextStatus==='published'?(story.published_at?new Date(story.published_at).toISOString():(current?.published_at||new Date().toISOString())):null}; delete payload.id;delete payload.created_at;delete payload.updated_at;delete payload.language; const query=selected?supabase.from('stories').update(payload).eq('id',selected):supabase.from('stories').insert(payload).select('id').single(); const {data,error}=await query;if(error)throw error; const id=selected||data.id; await refresh();setSelected(id);setStory({...payload,genre:payload.genre.join(', '),tags:payload.tags.join(', '),content_warnings:payload.content_warnings.join(', ')});setMessage('Story saved.'); } catch(e){setMessage(e.message);} finally{setBusy(false);} };
  const saveChapter = async (e, nextStatus = chapter.status) => { e?.preventDefault(); if(!selected){setMessage('Save the story first.');return;} setBusy(true);setMessage('');try{const payload={...chapter,status:nextStatus,story_id:selected,chapter_number:Number(chapter.chapter_number),slug:chapter.slug||slugifyStory(chapter.title),thumbnail_url:chapter.thumbnail_url||null,language:chapter.language||'English',tags:(chapter.tags||'').split(',').map(x=>x.trim()).filter(Boolean),content_html:sanitizeStoryHtml(chapter.content_html),published_at:nextStatus==='published'?(chapter.published_at?new Date(chapter.published_at).toISOString():(chapters.find(c=>c.id===editingChapter)?.published_at||new Date().toISOString())):null};delete payload.id;delete payload.created_at;delete payload.updated_at;const query=editingChapter?supabase.from('story_chapters').update(payload).eq('id',editingChapter):supabase.from('story_chapters').insert(payload);const {error}=await query;if(error)throw error;await loadChapters(selected);setChapter(blankChapter());setEditingChapter('');setMessage('Chapter saved.');}catch(e){setMessage(e.message);}finally{setBusy(false);}};
  const editChapter = item => {setEditingChapter(item.id);setChapter({...item,chapter_number:String(item.chapter_number),tags:(item.tags||[]).join(', ')});};
  const deleteChapter = async id => {if(!confirm('Delete this chapter permanently?'))return;const {error}=await supabase.from('story_chapters').delete().eq('id',id);if(error)setMessage(error.message);else{await loadChapters(selected);setMessage('Chapter deleted.');}};
  const deleteStory = async () => {if(!selected||!confirm('Delete this story and all its chapters?'))return;const {error}=await supabase.from('stories').delete().eq('id',selected);if(error)setMessage(error.message);else{setSelected('');setStory(blankStory());setChapters([]);await refresh();setMessage('Story deleted.');}};
  const words = (chapter.content_html.replace(/<[^>]*>/g,' ').match(/\S+/g)||[]).length;
  return <section className="story-admin"><header><span>INDEPENDENT FICTION</span><h1>Stories</h1><p>Create novels and publish chapters independently of the manga.</p><p className="story-admin-publish-note">Only stories marked Published appear on the public Stories page. The story and each chapter must be published separately; Drafts stay private.</p></header>{message&&<p className="story-admin-message" role="status">{message}</p>}{backup&&<p className="story-admin-message" role="status">An unsaved local draft is available. <button type="button" onClick={restoreLocalDraft}>Restore draft</button> <button type="button" onClick={()=>{localStorage.removeItem('atma-story-studio-local-draft');setBackup(null);}}>Discard</button></p>}<div className="story-admin-layout"><aside><button type="button" onClick={()=>selectStory('')}>+ New story</button>{stories.map(s=><button type="button" className={selected===s.id?'active':''} key={s.id} onClick={()=>selectStory(s.id)}>{s.title}<small>{s.status}</small></button>)}</aside><div className="story-admin-main"><form onSubmit={saveStory} className="story-admin-card"><h2>{selected?'Story settings':'New story'}</h2><label>Title<input required value={story.title} onChange={e=>setStory({...story,title:e.target.value,slug:selected?story.slug:slugifyStory(e.target.value)})}/></label><p className="story-admin-slug-preview">Page URL: <code>/stories/{story.slug || slugifyStory(story.title)}</code></p><label>Subtitle<input value={story.subtitle||''} onChange={e=>setStory({...story,subtitle:e.target.value})} placeholder="Optional subtitle"/></label>
<label>Synopsis<textarea rows="3" value={story.synopsis} onChange={e=>setStory({...story,synopsis:e.target.value})}/></label>
<div className="story-admin-grid">
<label>Publication format<select value={story.content_type||'novel'} onChange={e=>setStory({...story,content_type:e.target.value})}><option value="novel">Novel</option><option value="short_story">Short story</option><option value="blog">Blog / article series</option><option value="anthology">Anthology</option><option value="serial">Serial fiction</option></select></label>

</div>
<div className="story-admin-grid">
<label>Series / collection<input value={story.series_name||''} onChange={e=>setStory({...story,series_name:e.target.value})}/></label>
<label>Age rating<select value={story.age_rating||'All ages'} onChange={e=>setStory({...story,age_rating:e.target.value})}><option>All ages</option><option>13+</option><option>16+</option><option>18+</option></select></label>
</div>
<label>Tags (comma separated)<input value={story.tags||''} onChange={e=>setStory({...story,tags:e.target.value})} placeholder="romance, drama, slice of life"/></label>
<label>Content warnings (comma separated)<input value={story.content_warnings||''} onChange={e=>setStory({...story,content_warnings:e.target.value})}/></label>
<label>Author biography<textarea rows="2" value={story.author_bio||''} onChange={e=>setStory({...story,author_bio:e.target.value})}/></label>
<label>Dedication<textarea rows="2" value={story.dedication||''} onChange={e=>setStory({...story,dedication:e.target.value})}/></label>
<label>Copyright / rights notice<input value={story.copyright_notice||''} onChange={e=>setStory({...story,copyright_notice:e.target.value})}/></label><div className="story-admin-grid"><label>Author<input value={story.author_name} onChange={e=>setStory({...story,author_name:e.target.value})}/></label><label>Genres (comma separated)<input value={story.genre} onChange={e=>setStory({...story,genre:e.target.value})}/></label></div><label>Novel thumbnail / cover<input type="url" value={story.cover_url} onChange={e=>setStory({...story,cover_url:e.target.value})} placeholder="Upload a cover or paste an HTTPS image URL"/></label><div className="story-cover-upload"><label className="story-cover-pick">Upload cover image<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{setBusy(true);const {isSupportedImageFile}=await import('./supabase');if(!isSupportedImageFile(file))throw new Error('Use JPG, PNG, WEBP, GIF, BMP, or AVIF images.');const ext=file.name.split('.').pop()?.toLowerCase()||'jpg';const path='media/novel-cover-'+crypto.randomUUID()+'.'+ext;const {data,error}=await cloudflareR2.from('covers').upload(path,file,{contentType:file.type});if(error)throw error;const {data:publicData}=cloudflareR2.from('covers').getPublicUrl(data.path);if(!publicData?.publicUrl)throw new Error('Cover uploaded but its public URL could not be created.');setStory(prev=>({...prev,cover_url:publicData.publicUrl}));setMessage('Cover uploaded. Save the story to keep it.');}catch(error){setMessage(error.message||'Cover upload failed.');}finally{setBusy(false);e.target.value='';}}}/></label>{story.cover_url&&<div className="story-cover-preview"><img src={story.cover_url} alt="Novel cover preview"/><button type="button" onClick={()=>setStory({...story,cover_url:''})}>Remove cover</button></div>}</div><div className="story-admin-grid"><label>Status<select value={story.status} onChange={e=>setStory({...story,status:e.target.value})}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label><label>Publish date &amp; time<input type="datetime-local" value={story.published_at?new Date(new Date(story.published_at).getTime()-new Date(story.published_at).getTimezoneOffset()*60000).toISOString().slice(0,16):''} onChange={e=>setStory({...story,published_at:e.target.value?new Date(e.target.value).toISOString():''})}/></label></div><p className="story-admin-hint">Choose a future date to schedule publication. Keep the story as a draft to hide it.</p>
<div className="story-admin-grid"><label>Reader typography<select value={story.reader_theme||'serif'} onChange={e=>setStory({...story,reader_theme:e.target.value})}><option value="serif">Book serif</option><option value="sans">Clean sans-serif</option></select></label><label>Reader width<select value={story.reader_width||'medium'} onChange={e=>setStory({...story,reader_width:e.target.value})}><option value="narrow">Narrow</option><option value="medium">Standard</option><option value="wide">Wide</option></select></label></div><h3>Search appearance</h3><label>SEO title<input value={story.seo_title} onChange={e=>setStory({...story,seo_title:e.target.value})}/></label><label>SEO description<textarea rows="2" value={story.seo_description} onChange={e=>setStory({...story,seo_description:e.target.value})}/></label><div className="story-admin-actions"><button type="button" disabled={busy} onClick={()=>saveStory(null,'draft')}>{busy?'Saving…':'Save Draft'}</button><button type="button" disabled={busy} onClick={()=>saveStory(null,'published')}>{busy?'Publishing…':selected&&story.status==='published'?'Update Published Story':'Publish Story'}</button></div>{selected&&<button type="button" className="danger" onClick={deleteStory}>Delete story</button>}</form>{selected&&<><section className="story-admin-card"><h2>Chapters</h2><ol>{chapters.map(c=><li key={c.id}><button type="button" onClick={()=>editChapter(c)}>Chapter {c.chapter_number}: {c.title} · {c.status}</button><button type="button" className="danger" onClick={()=>deleteChapter(c.id)}>Delete</button></li>)}</ol></section><form className="story-admin-card" onSubmit={saveChapter}><h2>{editingChapter?'Edit chapter':'New chapter'}</h2><div className="story-admin-grid"><label>Chapter number<input type="number" min="1" required value={chapter.chapter_number} onChange={e=>setChapter({...chapter,chapter_number:e.target.value})}/></label><label>Chapter title<input required value={chapter.title} onChange={e=>setChapter({...chapter,title:e.target.value,slug:editingChapter?chapter.slug:slugifyStory(e.target.value)})}/></label><label>Chapter language<select value={chapter.language||'English'} onChange={e=>setChapter({...chapter,language:e.target.value})}><option>English</option><option>Hindi</option></select></label></div><p className="story-admin-slug-preview">Chapter URL: <code>/stories/{current?.slug || story.slug || slugifyStory(story.title)}/{chapter.slug || slugifyStory(chapter.title)}</code></p><div className="story-cover-upload story-chapter-thumbnail"><label>Chapter thumbnail<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{setBusy(true);const {isSupportedImageFile}=await import('./supabase');if(!isSupportedImageFile(file))throw new Error('Use JPG, PNG, WEBP, GIF, BMP, or AVIF images.');const ext=file.name.split('.').pop()?.toLowerCase()||'jpg';const path='media/novel-chapter-thumb-'+crypto.randomUUID()+'.'+ext;const {data,error}=await cloudflareR2.from('covers').upload(path,file,{contentType:file.type});if(error)throw error;const {data:publicData}=cloudflareR2.from('covers').getPublicUrl(data.path);if(!publicData?.publicUrl)throw new Error('Thumbnail uploaded but its public URL could not be created.');setChapter(prev=>({...prev,thumbnail_url:publicData.publicUrl}));setMessage('Chapter thumbnail uploaded. Save the chapter to keep it.');}catch(error){setMessage(error.message||'Chapter thumbnail upload failed.');}finally{setBusy(false);e.target.value='';}}}/></label>{chapter.thumbnail_url&&<div className="story-cover-preview"><img src={chapter.thumbnail_url} alt="Chapter thumbnail preview"/><button type="button" onClick={()=>setChapter(prev=>({...prev,thumbnail_url:''}))}>Remove thumbnail</button></div>}</div><label>Chapter subtitle<input value={chapter.subtitle||''} onChange={e=>setChapter({...chapter,subtitle:e.target.value})}/></label>
<label>Short chapter description<textarea rows="2" value={chapter.excerpt||''} onChange={e=>setChapter({...chapter,excerpt:e.target.value})}/></label>
<div className="story-admin-grid"><label>Chapter tags<input value={chapter.tags||''} onChange={e=>setChapter({...chapter,tags:e.target.value})} placeholder="scene, character, arc"/></label><label>Content warning<input value={chapter.content_warning||''} onChange={e=>setChapter({...chapter,content_warning:e.target.value})}/></label></div>
<label>Author's note (shown before the chapter)<textarea rows="2" value={chapter.author_note||''} onChange={e=>setChapter({...chapter,author_note:e.target.value})}/></label>
<label>Afterword / end note<textarea rows="2" value={chapter.end_note||''} onChange={e=>setChapter({...chapter,end_note:e.target.value})}/></label>
<label><input type="checkbox" checked={!!chapter.is_bonus} onChange={e=>setChapter({...chapter,is_bonus:e.target.checked})}/> Mark as bonus / special chapter</label>
<div className="story-admin-grid"><label>Status<select value={chapter.status} onChange={e=>setChapter({...chapter,status:e.target.value})}><option value="draft">Draft</option><option value="published">Published</option></select></label><label>Publish date &amp; time<input type="datetime-local" value={chapter.published_at?new Date(new Date(chapter.published_at).getTime()-new Date(chapter.published_at).getTimezoneOffset()*60000).toISOString().slice(0,16):''} onChange={e=>setChapter({...chapter,published_at:e.target.value?new Date(e.target.value).toISOString():''})}/></label></div>
<p className="story-admin-hint">Future publication dates are scheduled. Draft chapters remain private.</p><label>SEO title<input value={chapter.seo_title} onChange={e=>setChapter({...chapter,seo_title:e.target.value})}/></label><label>SEO description<textarea rows="2" value={chapter.seo_description} onChange={e=>setChapter({...chapter,seo_description:e.target.value})}/></label><div className="story-preview-controls"><button type="button" onClick={()=>setPreview(false)} aria-pressed={!preview}>Editor</button><button type="button" onClick={()=>setPreview(true)} aria-pressed={preview}>Preview chapter</button></div>{preview?<article className="story-prose story-admin-preview" dangerouslySetInnerHTML={{__html:sanitizeStoryHtml(chapter.content_html)}}/>:<RichEditor value={chapter.content_html} onChange={html=>setChapter({...chapter,content_html:html})}/>}<div className="story-writing-stats"><strong>{words.toLocaleString()} words</strong><span>{chapter.content_html.replace(/<[^>]*>/g,'').length.toLocaleString()} characters</span><span>About {Math.max(1,Math.ceil(words/220))} min read</span><span>Target: {words>=1500?'Long chapter':words>=500?'Standard chapter':'Short chapter'}</span></div><p className="story-admin-hint">Your chapter supports headings, paragraphs, quotes, lists, links, inline images with captions, tables, callouts, scene breaks and section dividers. Use Preview chapter to check the final reading layout before publishing.</p><div className="story-admin-actions"><button type="button" disabled={busy} onClick={()=>saveChapter(null,'draft')}>{busy?'Saving…':'Save Draft'}</button><button type="button" disabled={busy} onClick={()=>saveChapter(null,'published')}>{busy?'Publishing…':editingChapter&&chapter.status==='published'?'Update Published Chapter':'Publish Chapter'}</button></div><button type="button" onClick={()=>{setChapter(blankChapter());setEditingChapter('');}}>Clear editor</button></form></>}</div></div></section>;
}
