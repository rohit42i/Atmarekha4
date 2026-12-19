import { supabase } from './supabase';
import { addComment, fetchCommentLikes, likeComment, unlikeComment, reportComment } from './engagement';

export async function fetchStoryChapterEngagement(storyChapterId) {
  if (!storyChapterId) return { rating: { average: 0, count: 0 }, comments: 0 };
  const [ratingResult, commentResult] = await Promise.all([
    supabase.from('story_chapter_engagement_summary').select('ratings_count,ratings_sum').eq('story_chapter_id', storyChapterId).maybeSingle(),
    supabase.from('comments').select('id', { count: 'exact', head: true }).eq('story_chapter_id', storyChapterId),
  ]);
  if (ratingResult.error) throw ratingResult.error;
  if (commentResult.error) throw commentResult.error;
  const count = Number(ratingResult.data?.ratings_count) || 0;
  return {
    rating: { average: count ? (Number(ratingResult.data?.ratings_sum) || 0) / count : 0, count },
    comments: Number(commentResult.count) || 0,
  };
}


export async function fetchStoryChapterRatingSummaries(storyChapterIds) {
  const ids = [...new Set((storyChapterIds || []).filter(Boolean))];
  if (!ids.length) return {};
  const { data, error } = await supabase
    .from('story_chapter_engagement_summary')
    .select('story_chapter_id,ratings_count,ratings_sum')
    .in('story_chapter_id', ids);
  if (error) throw error;
  return Object.fromEntries((data || []).map(row => {
    const count = Number(row.ratings_count) || 0;
    const sum = Number(row.ratings_sum) || 0;
    return [row.story_chapter_id, { average: count ? sum / count : 0, count }];
  }));
}

export async function submitStoryChapterRating(storyChapterId, rating) {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const user = sessionData?.session?.user;
  if (!user) throw Object.assign(new Error('Please sign in to continue.'), { code: 'AUTH_REQUIRED' });
  const value = Number(rating);
  if (!Number.isInteger(value) || value < 1 || value > 10) throw new Error('Choose a rating from 1 to 10.');
  const { data: existing, error: existingError } = await supabase.from('story_chapter_ratings')
    .select('id,rating').eq('story_chapter_id', storyChapterId).eq('user_id', user.id).maybeSingle();
  if (existingError) throw existingError;
  const { data, error } = await supabase.from('story_chapter_ratings')
    .upsert({ story_chapter_id: storyChapterId, user_id: user.id, rating: value }, { onConflict: 'user_id,story_chapter_id' })
    .select('id,rating,created_at').single();
  if (error) throw error;
  return { ...data, previousRating: existing?.rating ?? null };
}

export async function fetchStoryChapterComments(storyChapterId) {
  const { data, error } = await supabase.from('comments')
    .select('id,user_id,chapter_id,story_chapter_id,author_name,content,created_at,updated_at,parent_comment_id')
    .eq('story_chapter_id', storyChapterId).order('created_at', { ascending: true }).limit(500);
  if (error) throw error;
  const rows = data || [];
  const likes = await fetchCommentLikes(rows.map(row => row.id));
  return { rows, likes };
}

export async function postStoryChapterComment(storyChapterId, content, parentCommentId = null) {
  return addComment({ storyChapterId, content, parentCommentId });
}

export { likeComment, unlikeComment, reportComment };
