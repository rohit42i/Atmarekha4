begin;

alter table public.story_chapters
  add column if not exists language text not null default 'English';

commit;
