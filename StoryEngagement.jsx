import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchStoryChapterComments, postStoryChapterComment, submitStoryChapterRating, likeComment, unlikeComment, reportComment } from './storyEngagement';
import { formatStoryDate } from './storyEngagementUtils';

export default function StoryEngagement({ chapter, summary, onChanged }) {
  const [ratingOpen, setRatingOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [ratingMessage, setRatingMessage] = useState('');
  const [comments, setComments] = useState([]);
  const [likes, setLikes] = useState({ counts: {}, liked: {} });
  const [content, setContent] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reported, setReported] = useState({});
  const topLevel = useMemo(() => comments.filter(item => !item.parent_comment_id), [comments]);
  const replies = useMemo(() => comments.filter(item => item.parent_comment_id), [comments]);

  useEffect(() => {
    if (!ratingOpen && !commentsOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = event => {
      if (event.key === 'Escape') {
        setRatingOpen(false);
        setCommentsOpen(false);
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [ratingOpen, commentsOpen]);

  useEffect(() => {
    if (!commentsOpen || !chapter?.id) return;
    let active = true;
    setLoading(true);
    setError('');
    fetchStoryChapterComments(chapter.id).then(result => {
      if (active) { setComments(result.rows); setLikes(result.likes); }
    }).catch(err => { if (active) setError(err?.message || 'Unable to load comments.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [commentsOpen, chapter?.id]);

  const rate = async value => {
    if (ratingBusy) return;
    setRatingBusy(true);
    setRatingMessage('');
    try {
      const result = await submitStoryChapterRating(chapter.id, value);
      setRatingMessage(result.previousRating == null ? 'Thank you for rating this chapter.' : 'Your rating has been updated.');
      onChanged?.();
    } catch (err) {
      if (err?.code === 'AUTH_REQUIRED') {
        setRatingMessage('Sign in to rate this chapter.');
        window.dispatchEvent(new CustomEvent('atma-open-auth', { detail: { mode: 'login' } }));
      } else setRatingMessage(err?.message || 'Unable to save rating.');
    } finally { setRatingBusy(false); }
  };

  const post = async event => {
    event.preventDefault();
    if (busy || !content.trim()) return;
    setBusy(true);
    setError('');
    try {
      const row = await postStoryChapterComment(chapter.id, content, replyTo);
      setComments(previous => [...previous, row]);
      setContent('');
      setReplyTo(null);
      onChanged?.();
    } catch (err) {
      if (err?.code === 'AUTH_REQUIRED') {
        setError('Sign in to post a comment.');
        window.dispatchEvent(new CustomEvent('atma-open-auth', { detail: { mode: 'login' } }));
      } else setError(err?.message || 'Unable to post comment.');
    } finally { setBusy(false); }
  };

  const toggleLike = async id => {
    const wasLiked = Boolean(likes.liked[id]);
    try {
      if (wasLiked) {
        await unlikeComment(id);
        setLikes(prev => ({ counts: { ...prev.counts, [id]: Math.max(0, (prev.counts[id] || 1) - 1) }, liked: { ...prev.liked, [id]: false } }));
      } else {
        await likeComment(id);
        setLikes(prev => ({ counts: { ...prev.counts, [id]: (prev.counts[id] || 0) + 1 }, liked: { ...prev.liked, [id]: true } }));
      }
    } catch (err) {
      if (err?.code === 'AUTH_REQUIRED') window.dispatchEvent(new CustomEvent('atma-open-auth', { detail: { mode: 'login' } }));
      else setError(err?.message || 'Unable to update comment reaction.');
    }
  };

  const report = async id => {
    try { await reportComment(id); setReported(prev => ({ ...prev, [id]: true })); }
    catch (err) { setError(err?.message || 'Unable to report comment.'); }
  };

  if (!chapter) return null;
  return createPortal(<section className="story-engagement" aria-label="Chapter rating and comments">
    <div className="story-engagement-actions">
      <button type="button" onClick={() => { setCommentsOpen(false); setRatingOpen(true); }}><span aria-hidden="true">★</span> {summary?.rating?.count ? summary.rating.average.toFixed(1) : 'Rate'} <small>{summary?.rating?.count || 0}</small></button>
      <button type="button" onClick={() => { setRatingOpen(false); setCommentsOpen(true); }}><span aria-hidden="true">▤</span> Comments <small>{summary?.comments || 0}</small></button>
    </div>
    {ratingOpen && <div className="overlay-backdrop" onMouseDown={event => event.target === event.currentTarget && setRatingOpen(false)}>
      <section className="rating-sheet" role="dialog" aria-modal="true" aria-label="Rate story chapter">
        <div className="sheet-head"><div><p className="section-eyebrow">CHAPTER {chapter.chapter_number}</p><h2>Rate {chapter.title || 'this chapter'}</h2></div><button className="icon-button" onClick={() => setRatingOpen(false)} aria-label="Close">×</button></div>
        <div className="rating-big"><strong>{summary?.rating?.count ? summary.rating.average.toFixed(1) : '—'}</strong><span>/10</span></div>
        <div className="rating-scale" aria-label="Choose rating from 1 to 10">{Array.from({ length: 10 }, (_, index) => { const value = index + 1; return <button key={value} type="button" disabled={ratingBusy} onClick={() => rate(value)}><span>★</span><small>{value}</small></button>; })}</div>
        {ratingMessage && <p className="sheet-message">{ratingMessage}</p>}
      </section>
    </div>}
    {commentsOpen && <div className="comment-sheet-backdrop" role="presentation" onMouseDown={event => event.target === event.currentTarget && setCommentsOpen(false)}>
      <section className="comment-sheet" role="dialog" aria-modal="true" aria-label="Story chapter comments">
        <div className="comment-sheet-head"><div><p className="section-eyebrow">CHAPTER {chapter.chapter_number}</p><h2>Comments <span>{comments.length}</span></h2></div><button className="icon-button" onClick={() => setCommentsOpen(false)} aria-label="Close comments">×</button></div>
        <div className="comment-list">
          {loading ? <p>Loading comments…</p> : error && !comments.length ? <p>{error}</p> : !topLevel.length ? <div className="empty-state"><h3>No comments yet</h3><p>Be the first reader to share a thought.</p></div> : topLevel.map(comment => <article className="comment-item" key={comment.id}>
            <div className="comment-avatar">{(comment.author_name || 'R').slice(0, 1).toUpperCase()}</div><div className="comment-body"><div className="comment-meta"><strong>{comment.author_name || 'Reader'}</strong><time>{formatStoryDate(comment.created_at)}</time></div><p>{comment.content}</p><div className="comment-actions"><button type="button" className={likes.liked[comment.id] ? 'is-liked' : ''} onClick={() => toggleLike(comment.id)}>♥ {likes.counts[comment.id] || 0}</button><button type="button" onClick={() => setReplyTo(comment.id)}>Reply</button><button type="button" disabled={reported[comment.id]} onClick={() => report(comment.id)}>{reported[comment.id] ? 'Reported' : 'Report'}</button></div>
              {replies.filter(reply => reply.parent_comment_id === comment.id).map(reply => <div className="comment-reply" key={reply.id}><div className="comment-avatar small">{(reply.author_name || 'R').slice(0, 1).toUpperCase()}</div><div className="comment-body"><div className="comment-meta"><strong>{reply.author_name || 'Reader'}</strong><time>{formatStoryDate(reply.created_at)}</time></div><p>{reply.content}</p><div className="comment-actions"><button type="button" className={likes.liked[reply.id] ? 'is-liked' : ''} onClick={() => toggleLike(reply.id)}>♥ {likes.counts[reply.id] || 0}</button><button type="button" disabled={reported[reply.id]} onClick={() => report(reply.id)}>{reported[reply.id] ? 'Reported' : 'Report'}</button></div></div></div>)}
            </div></article>)}
        </div>
        {error && <p className="form-error">{error}</p>}
        <form className="comment-form" onSubmit={post}><div className="comment-form-title">{replyTo ? <><span>Replying to a reader</span><button type="button" onClick={() => setReplyTo(null)}>Cancel</button></> : <span>Join the conversation</span>}</div><textarea value={content} onChange={event => setContent(event.target.value.slice(0, 2000))} placeholder={replyTo ? 'Write a reply…' : 'What did you think?'} rows="3" required/><button className="primary-button" disabled={busy}>{busy ? 'Posting…' : replyTo ? 'Post reply' : 'Post comment'}</button></form>
      </section>
    </div>}
  </section>, document.body);
}
