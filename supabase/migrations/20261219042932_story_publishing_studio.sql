begin;

alter table public.stories
  add column if not exists subtitle text not null default '',
  add column if not exists content_type text not null default 'novel',
  add column if not exists language text not null default 'English',
  add column if not exists tags text[] not null default '{}',
  add column if not exists series_name text not null default '',
  add column if not exists age_rating text not null default 'All ages',
  add column if not exists content_warnings text[] not null default '{}',
  add column if not exists author_bio text not null default '',
  add column if not exists dedication text not null default '',
  add column if not exists copyright_notice text not null default '',
  add column if not exists reader_theme text not null default 'serif',
  add column if not exists reader_width text not null default 'medium';

alter table public.stories
  drop constraint if exists stories_content_type_check;
alter table public.stories
  add constraint stories_content_type_check
  check (content_type in ('novel','short_story','blog','anthology','serial'));

alter table public.stories
  drop constraint if exists stories_age_rating_check;
alter table public.stories
  add constraint stories_age_rating_check
  check (age_rating in ('All ages','13+','16+','18+'));

alter table public.story_chapters
  add column if not exists subtitle text not null default '',
  add column if not exists excerpt text not null default '',
  add column if not exists author_note text not null default '',
  add column if not exists end_note text not null default '',
  add column if not exists tags text[] not null default '{}',
  add column if not exists content_warning text not null default '',
  add column if not exists is_bonus boolean not null default false;

create index if not exists stories_type_status_idx
  on public.stories(content_type, status, published_at desc);

commit;
