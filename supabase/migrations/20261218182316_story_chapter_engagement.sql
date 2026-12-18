alter table public.comments add column if not exists story_chapter_id uuid;
alter table public.comments drop constraint if exists comments_story_chapter_id_fkey;
alter table public.comments add constraint comments_story_chapter_id_fkey foreign key (story_chapter_id) references public.story_chapters(id) on delete cascade;
create index if not exists comments_story_chapter_id_created_at_idx on public.comments(story_chapter_id, created_at);

create or replace function public.validate_comment_destination()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if (case when new.chapter_id is not null then 1 else 0 end
    + case when new.announcement_id is not null then 1 else 0 end
    + case when new.community_post_id is not null then 1 else 0 end
    + case when new.story_chapter_id is not null then 1 else 0 end) <> 1 then
    raise exception 'A comment must belong to exactly one content item.';
  end if;
  return new;
end;
$$;

create table if not exists public.story_chapter_ratings (
  id uuid primary key default gen_random_uuid(),
  story_chapter_id uuid not null references public.story_chapters(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 10),
  created_at timestamptz not null default now(),
  unique(user_id, story_chapter_id)
);
create index if not exists story_chapter_ratings_chapter_idx on public.story_chapter_ratings(story_chapter_id);

create table if not exists public.story_chapter_engagement_summary (
  story_chapter_id uuid primary key references public.story_chapters(id) on delete cascade,
  ratings_count integer not null default 0 check (ratings_count >= 0),
  ratings_sum integer not null default 0 check (ratings_sum >= 0),
  updated_at timestamptz not null default now()
);

alter table public.story_chapter_ratings enable row level security;
alter table public.story_chapter_engagement_summary enable row level security;
revoke all on table public.story_chapter_ratings from anon, authenticated;
grant select, insert, update on table public.story_chapter_ratings to authenticated;
drop policy if exists story_chapter_ratings_read_own on public.story_chapter_ratings;
create policy story_chapter_ratings_read_own on public.story_chapter_ratings for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists story_chapter_ratings_insert_own on public.story_chapter_ratings;
create policy story_chapter_ratings_insert_own on public.story_chapter_ratings for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists story_chapter_ratings_update_own on public.story_chapter_ratings;
create policy story_chapter_ratings_update_own on public.story_chapter_ratings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on table public.story_chapter_engagement_summary from anon, authenticated;
grant select on table public.story_chapter_engagement_summary to anon, authenticated;
drop policy if exists story_chapter_engagement_public_read on public.story_chapter_engagement_summary;
create policy story_chapter_engagement_public_read on public.story_chapter_engagement_summary for select to anon, authenticated using (true);

create or replace function public.sync_story_chapter_rating_summary()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare target_id uuid;
begin
  if tg_op = 'DELETE' then target_id := old.story_chapter_id; else target_id := new.story_chapter_id; end if;
  insert into public.story_chapter_engagement_summary(story_chapter_id, ratings_count, ratings_sum, updated_at)
  select target_id, count(*)::integer, coalesce(sum(rating), 0)::integer, now()
  from public.story_chapter_ratings where story_chapter_id = target_id
  on conflict (story_chapter_id) do update
  set ratings_count = excluded.ratings_count, ratings_sum = excluded.ratings_sum, updated_at = now();
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function public.sync_story_chapter_rating_summary() from public, anon, authenticated;
drop trigger if exists story_chapter_ratings_sync_summary on public.story_chapter_ratings;
create trigger story_chapter_ratings_sync_summary after insert or update or delete on public.story_chapter_ratings
for each row execute function public.sync_story_chapter_rating_summary();

insert into public.story_chapter_engagement_summary(story_chapter_id, ratings_count, ratings_sum, updated_at)
select story_chapter_id, count(*)::integer, coalesce(sum(rating), 0)::integer, now()
from public.story_chapter_ratings group by story_chapter_id
on conflict (story_chapter_id) do update
set ratings_count = excluded.ratings_count, ratings_sum = excluded.ratings_sum, updated_at = now();
