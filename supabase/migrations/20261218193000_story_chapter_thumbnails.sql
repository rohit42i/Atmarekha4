begin;

alter table public.story_chapters
  add column if not exists thumbnail_url text;

comment on column public.story_chapters.thumbnail_url is
  'Optional public image URL used as this chapter card thumbnail; falls back to the parent story cover when null.';

commit;
