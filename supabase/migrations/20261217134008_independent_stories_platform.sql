begin;

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  synopsis text not null default '',
  cover_url text,
  author_name text not null default 'Arkesh Kaalvantik',
  genre text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft','published','archived')),
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

create table if not exists public.story_chapters (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  chapter_number integer not null check (chapter_number > 0),
  title text not null,
  slug text not null,
  content_html text not null default '',
  status text not null default 'draft' check (status in ('draft','published')),
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  unique (story_id, chapter_number),
  unique (story_id, slug)
);

create index if not exists stories_publication_idx on public.stories(status, published_at desc);
create index if not exists story_chapters_publication_idx on public.story_chapters(story_id, status, chapter_number);

alter table public.stories enable row level security;
alter table public.story_chapters enable row level security;

drop policy if exists "Published stories are public" on public.stories;
create policy "Published stories are public" on public.stories for select to anon using (status = 'published' and published_at is not null and published_at <= now());
drop policy if exists "Published stories or admins can read" on public.stories;
create policy "Published stories or admins can read" on public.stories for select to authenticated using ((status = 'published' and published_at is not null and published_at <= now()) or private.is_admin());
drop policy if exists "Admins manage stories" on public.stories;
create policy "Admins manage stories" on public.stories for all to authenticated using (private.is_admin()) with check (private.is_admin());

drop policy if exists "Published story chapters are public" on public.story_chapters;
create policy "Published story chapters are public" on public.story_chapters for select to anon using (
  status = 'published' and published_at is not null and published_at <= now()
  and exists (select 1 from public.stories s where s.id = story_id and s.status = 'published' and s.published_at is not null and s.published_at <= now())
);
drop policy if exists "Published story chapters or admins can read" on public.story_chapters;
create policy "Published story chapters or admins can read" on public.story_chapters for select to authenticated using (
  (status = 'published' and published_at is not null and published_at <= now()
   and exists (select 1 from public.stories s where s.id = story_id and s.status = 'published' and s.published_at is not null and s.published_at <= now()))
  or private.is_admin()
);
drop policy if exists "Admins manage story chapters" on public.story_chapters;
create policy "Admins manage story chapters" on public.story_chapters for all to authenticated using (private.is_admin()) with check (private.is_admin());

grant select on public.stories, public.story_chapters to anon, authenticated;
grant insert, update, delete on public.stories, public.story_chapters to authenticated;

create or replace function public.touch_story_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists stories_touch_updated_at on public.stories;
create trigger stories_touch_updated_at before update on public.stories for each row execute function public.touch_story_updated_at();
drop trigger if exists story_chapters_touch_updated_at on public.story_chapters;
create trigger story_chapters_touch_updated_at before update on public.story_chapters for each row execute function public.touch_story_updated_at();

commit;
