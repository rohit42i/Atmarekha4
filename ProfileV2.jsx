import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase, getCurrentMembership } from './supabase';
import SubscriberBadge from './SubscriberBadge.jsx';
import { validateEmail, rememberDraft, loadDraft, clearDraft } from './formUX.js';
import { getSiteRoute, navigateTo } from './routes';

const AVATARS = Array.from({ length: 10 }, (_, i) => `/avatars/avatar-${String(i + 1).padStart(2, '0')}.jpg`);
function routeNow() { return getSiteRoute(); }
const relativeTime = value => { const d=Math.max(0,Date.now()-new Date(value).getTime()); const m=Math.floor(d/60000); if(m<1)return 'just now'; if(m<60)return `${m}m`; const h=Math.floor(m/60); if(h<24)return `${h}h`; const days=Math.floor(h/24); if(days<30)return `${days}d`; return new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'short'}); };

export default function ProfileV2() {
  const [route,setRoute]=useState(routeNow),[user,setUser]=useState(null),[profile,setProfile]=useState(null),[editing,setEditing]=useState(false),[avatarPicker,setAvatarPicker]=useState(false);
  const draft=loadDraft('atma-profile-draft',{displayName:'',username:'',bio:'',email:''});
  const [displayName,setDisplayName]=useState(draft.displayName||''),[username,setUsername]=useState(draft.username||''),[bio,setBio]=useState(draft.bio||''),[email,setEmail]=useState(draft.email||''),[avatar,setAvatar]=useState(AVATARS[0]);
  const [saving,setSaving]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[fieldErrors,setFieldErrors]=useState({}),[shake,setShake]=useState({}),[tab,setTab]=useState(()=>localStorage.getItem('atma-profile-tab')||'history'),[membershipPlan,setMembershipPlan]=useState(null);
  const [history,setHistory]=useState([]),[bookmarks,setBookmarks]=useState([]),[ratings,setRatings]=useState([]),[comments,setComments]=useState([]);
  const cleanSnapshot=useRef('');
  const [updateAvailable,setUpdateAvailable]=useState(()=>Boolean(window.__atmaUpdateWorker)),[updating,setUpdating]=useState(false);

  const load=async currentUser=>{if(!currentUser)return;setUser(currentUser);setEmail(currentUser.email||'');const {data}=await supabase.from('profiles').select('*').eq('id',currentUser.id).maybeSingle();const next=data||{};setProfile(next);setDisplayName(next.display_name||currentUser.user_metadata?.full_name||'Reader');setUsername(next.username||'');setBio(next.bio||'');setAvatar(next.avatar_url||AVATARS[0]);clearDraft('atma-profile-draft');try{setMembershipPlan(await getCurrentMembership(currentUser.id))}catch(e){console.warn('Membership lookup failed:',e);setMembershipPlan(null)}const [h,b,r,c]=await Promise.all([supabase.from('reading_history').select('chapter_id,page_number,updated_at,chapters(id,chapter_number,title,cover_url,status)').eq('user_id',currentUser.id).order('updated_at',{ascending:false}).limit(50),supabase.from('bookmarks').select('id,chapter_id,created_at,chapters(id,chapter_number,title,cover_url,status)').eq('user_id',currentUser.id).order('created_at',{ascending:false}).limit(50),supabase.from('chapter_ratings').select('id,chapter_id,rating,created_at,chapters(id,chapter_number,title,cover_url,status)').eq('user_id',currentUser.id).order('created_at',{ascending:false}).limit(50),supabase.from('comments').select('id,content,created_at,chapter_id').eq('user_id',currentUser.id).order('created_at',{ascending:false}).limit(50)]);setHistory(h.data||[]);setBookmarks(b.data||[]);setRatings(r.data||[]);setComments(c.data||[]);};

  useEffect(()=>{const onHash=()=>setRoute(routeNow());window.addEventListener('hashchange',onHash);window.addEventListener('popstate',onHash);supabase.auth.getSession().then(({data})=>{if(data?.session?.user)load(data.session.user)});const {data:l}=supabase.auth.onAuthStateChange((_e,s)=>{if(s?.user)load(s.user);else{setUser(null);setMembershipPlan(null)}});return()=>{window.removeEventListener('hashchange',onHash);window.removeEventListener('popstate',onHash);l.subscription.unsubscribe()};},[]);
  useEffect(()=>{if(!editing)return;rememberDraft('atma-profile-draft',{displayName,username,bio,email})},[editing,displayName,username,bio,email]);
  useEffect(()=>{const update=()=>setUpdateAvailable(Boolean(window.__atmaUpdateWorker));window.addEventListener('atma:update-available',update);return()=>window.removeEventListener('atma:update-available',update)},[]);

  const startEdit=()=>{setError('');setMessage('');setFieldErrors({});setEditing(true);cleanSnapshot.current=JSON.stringify({displayName,username,bio,email,avatar});navigateTo('/profile/edit')};
  const closeEdit=()=>{const changed=JSON.stringify({displayName,username,bio,email,avatar})!==cleanSnapshot.current;if(cleanSnapshot.current&&changed&&!window.confirm('Discard your unsaved profile changes?'))return;setEditing(false);setAvatarPicker(false);clearDraft('atma-profile-draft');navigateTo('/profile');load(user)};
  useEffect(()=>{const segment=route.split('/')[1]||'';if(segment==='edit'){setEditing(true);return;}setEditing(false);if(['history','favourites','ratings','comments'].includes(segment)){const nextTab=segment==='favourites'?'bookmarks':segment;setTab(nextTab);localStorage.setItem('atma-profile-tab',nextTab);}},[route]);
  const fail=(key,msg)=>{setFieldErrors(current=>({...current,[key]:msg}));setShake(current=>({...current,[key]:false}));requestAnimationFrame(()=>setShake(current=>({...current,[key]:true})))};
  const clearField=key=>{setFieldErrors(current=>{if(!current[key])return current;const next={...current};delete next[key];return next});setError('')};

  const save = async event => {
    event.preventDefault();
    if (!user || saving) return;

    const nextErrors = {};
    const emailCheck = validateEmail(email);
    if (!emailCheck.ok) nextErrors.email = emailCheck.message;
    if (!displayName.trim()) nextErrors.displayName = 'Display name is required.';
    if (Object.keys(nextErrors).length) {
      setFieldErrors(nextErrors);
      setError('Please correct the highlighted fields.');
      setShake(Object.fromEntries(Object.keys(nextErrors).map(key => [key, true])));
      return;
    }

    setSaving(true);
    setError('');
    setMessage('');

    const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24);
    const nextEmail = email.trim();
    const emailChanged = nextEmail.toLowerCase() !== String(user.email || '').toLowerCase();
    const updates = {
      username: cleanUsername || null,
      display_name: displayName.trim().slice(0, 60) || 'Reader',
      bio: bio.trim().slice(0, 240) || null,
      avatar_url: avatar || AVATARS[0],
    };

    // Save profile fields first. Email changes are a separate Auth operation and
    // may require confirmation, so a failed email update must not hide a saved profile.
    const { data, error: profileError } = await supabase
      .from('profiles')
      .upsert({ id: user.id, ...updates }, { onConflict: 'id' })
      .select()
      .single();

    if (profileError) {
      setError(profileError.code === '23505' ? 'That username is already taken.' : profileError.message);
      setSaving(false);
      return;
    }

    setProfile(data);
    window.dispatchEvent(new CustomEvent('atma:profile-updated', { detail: { profile: data } }));
    clearDraft('atma-profile-draft');
    setAvatarPicker(false);

    if (emailChanged) {
      const { error: emailError } = await supabase.auth.updateUser(
        { email: nextEmail },
        { emailRedirectTo: window.location.origin }
      );
      if (emailError) {
        setEmail(user.email || '');
        setError(`Your profile details were saved, but the email change failed: ${emailError.message}. Your sign-in email has not changed.`);
        setMessage('');
      } else {
        setEmail(nextEmail);
        const successMessage = "Profile saved. Supabase sends confirmation links to the old and new addresses. Complete both confirmations; your sign-in email changes only after verification.";
        const { data: existingRequests, error: requestLookupError } = await supabase
          .from('email_change_requests')
          .select('id')
          .eq('user_id', user.id)
          .eq('requested_email', nextEmail)
          .eq('status', 'pending')
          .limit(1);
        if (requestLookupError) {
          setMessage('Profile saved. Your email change is pending Supabase verification, but the admin request history could not be checked. Please contact support if it does not complete.');
        } else if (!existingRequests?.length) {
          const { error: requestInsertError } = await supabase.from('email_change_requests').insert({
            user_id: user.id,
            current_email: String(user.email || '').trim(),
            requested_email: nextEmail,
          });
          setMessage(requestInsertError
            ? 'Profile saved. Your email change is pending Supabase verification, but its admin request history could not be recorded. Please contact support if it does not complete.'
            : successMessage);
        } else {
          setMessage(successMessage);
        }
      }
    } else {
      setMessage('Profile saved.');
    }

    setEditing(false);
    setSaving(false);
  };

  const updateApp=()=>{const worker=window.__atmaUpdateWorker;if(!worker)return;setUpdating(true);worker.postMessage({type:'SKIP_WAITING'});window.__atmaUpdateWorker=null;setUpdateAvailable(false)};
  const signOut=async()=>{await supabase.auth.signOut();navigateTo('/');};
  const list=useMemo(()=>tab==='history'?history:tab==='bookmarks'?bookmarks:tab==='ratings'?ratings:comments,[tab,history,bookmarks,ratings,comments]);
  const display=profile?.display_name||displayName||'Reader';const joinedDate=profile?.created_at?new Date(profile.created_at).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}):'Recently';
  if(!route.startsWith('profile')||!user)return null;

  return <main className="profile-v2-overlay"><div className="profile-v2-shell"><div className="profile-v2-top"><button type="button" onClick={()=>navigateTo('/')} aria-label="Back">←</button></div><section className="profile-v2-card">
    <div className="profile-v2-header"><div className="profile-v2-avatar-wrap"><img src={avatar||AVATARS[0]} alt="Profile avatar" onError={event=>{if(event.currentTarget.dataset.fallbackApplied)return;event.currentTarget.dataset.fallbackApplied="true";event.currentTarget.src=AVATARS[0]}}/>{editing&&<button type="button" className="profile-v2-pencil" onClick={()=>setAvatarPicker(v=>!v)} aria-label="Change profile picture">✎</button>}{editing&&avatarPicker&&<div className="profile-v2-avatar-picker"><div className="profile-v2-picker-title"><strong>Choose your profile picture</strong><button type="button" onClick={()=>setAvatarPicker(false)} aria-label="Close avatar picker">×</button></div><div className="profile-v2-avatar-grid">{AVATARS.map(src=><button type="button" key={src} className={avatar===src?'selected':''} onClick={()=>{setAvatar(src);setAvatarPicker(false)}}><img src={src} alt=""/></button>)}</div></div>}</div><div className="profile-v2-heading"><p className="section-eyebrow">PROFILE</p><h1>{display}<SubscriberBadge planId={membershipPlan} size="large"/></h1><p>@{profile?.username||'set-your-username'}</p><small>Joined {joinedDate}{user?.last_sign_in_at&&<> · Last sign-in {new Date(user.last_sign_in_at).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})}</>}</small></div>{!editing&&<button type="button" className="profile-v2-edit-button" onClick={startEdit}>Edit Profile</button>}</div>
    {editing?<form className="profile-v2-edit-form" onSubmit={save} noValidate>
      <label className={shake.displayName?'field-shake':''}>Display name<input id="profile-display-name" value={displayName} onChange={e=>{setDisplayName(e.target.value);clearField('displayName')}} maxLength={60} required aria-invalid={Boolean(fieldErrors.displayName)} aria-describedby={fieldErrors.displayName?'profile-display-error':undefined}/>{fieldErrors.displayName&&<span id="profile-display-error" className="form-field-error">{fieldErrors.displayName}</span>}</label>
      <label>Username<input value={username} onChange={e=>setUsername(e.target.value)} placeholder="your_handle" maxLength={24}/><span className="character-counter">{username.length}/24</span></label>
      <label className={shake.email?'field-shake':''}>Email / Gmail<input type="email" value={email} onChange={e=>{setEmail(e.target.value);clearField('email')}} autoComplete="email" required aria-invalid={Boolean(fieldErrors.email)} aria-describedby="profile-email-feedback"/>{fieldErrors.email?<span id="profile-email-feedback" className="form-field-error">{fieldErrors.email}</span>:email?<span id="profile-email-feedback" className={validateEmail(email).ok?'form-field-success':'form-field-error'}>{validateEmail(email).message}</span>:null}</label>
      <label>Bio<textarea value={bio} onChange={e=>setBio(e.target.value)} placeholder="Tell readers a little about yourself" maxLength={240} rows="3" aria-describedby="profile-bio-counter"/><span id="profile-bio-counter" className={'character-counter '+(bio.length>=220?'near-limit ':'')+(bio.length>=240?'at-limit':'')}>{bio.length}/240</span></label>
      <div className="profile-v2-edit-actions"><button type="button" onClick={closeEdit}>Cancel</button><button className="primary-button" type="submit" disabled={saving}>{saving?<><span className="button-spinner" aria-hidden="true"/> Saving…</>:'Save Changes'}</button></div>
      {error&&<p className="profile-v2-error form-field-error" role="alert">{error}</p>}{message&&<p className="profile-v2-message form-field-success" role="status" aria-live="polite">{message}</p>}
    </form>:<div className="profile-v2-bio">{profile?.bio?<p>{profile.bio}</p>:<p className="muted">Add a short bio so your profile feels like yours.</p>}</div>}
    {!editing&&error&&<p className="profile-v2-error form-field-error" role="alert">{error}</p>}
    {!editing&&message&&<p className="profile-v2-message form-field-success" role="status" aria-live="polite">{message}</p>}
    {!editing&&<>
    <button type="button" className="profile-app-button profile-more-button" onClick={()=>window.location.hash='more'}><span><strong>More & Settings</strong></span><b>→</b></button><div className="profile-v2-stats"><div><strong>{history.length}</strong><span>Chapters read</span></div><div><strong>{bookmarks.length}</strong><span>Favourites</span></div><div><strong>{ratings.length}</strong><span>Ratings</span></div></div><div className="profile-v2-tabs">{[['history','Reading History'],['bookmarks','Favourites'],['ratings','My Ratings'],['comments','My Comments']].map(([id,label])=><button type="button" key={id} className={tab===id?'active':''} onClick={()=>{setTab(id);localStorage.setItem('atma-profile-tab',id);navigateTo('/profile/'+(id==='bookmarks'?'favourites':id))}}>{label}</button>)}</div><div className="profile-v2-list">{!list.length?<div className="profile-v2-empty"><h3>{tab==='history'?'No reading history yet':tab==='bookmarks'?'No favourites yet':tab==='ratings'?'No ratings yet':'No comments yet'}</h3><p>{tab==='comments'?'Share your thoughts while reading and they will appear here.':'Start reading Atma Rekha and your activity will appear here.'}</p></div>:list.map(row=>{const chapter=row.chapters;return tab==='comments'?<button type="button" key={row.id} className="profile-v2-comment-item" onClick={()=>row.chapter_id&&navigateTo('/read/'+encodeURIComponent(row.chapter_id))}><div><strong>{row.content}</strong><small>{relativeTime(row.created_at)}</small></div><b>Open →</b></button>:!chapter?null:<button type="button" key={row.id||row.chapter_id} className="profile-v2-list-item" onClick={()=>window.location.hash=`read-chapter/${encodeURIComponent(chapter.id)}`}><div>{chapter.cover_url?<img src={chapter.cover_url} alt={`${chapter.title||'Chapter'} cover`}/>:<span aria-hidden="true">AR</span>}<div><small>CHAPTER {chapter.chapter_number}</small><strong>{chapter.title}</strong></div></div><b>{tab==='ratings'?`${row.rating}/10 ★`:tab==='history'?`Page ${row.page_number||1} →`:'Read →'}</b></button>})}</div><button type="button" className="profile-signout" onClick={signOut}>Sign out</button></>}
  </section></div></main>;
}