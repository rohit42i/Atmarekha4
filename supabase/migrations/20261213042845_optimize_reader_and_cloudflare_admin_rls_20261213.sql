-- Preserve anonymous published-chapter access while combining authenticated
-- reader/admin SELECT paths to avoid multiple permissive policies.
drop policy if exists "Public can read published chapter pages" on public.chapter_pages;
drop policy if exists "Admins can read all chapter pages" on public.chapter_pages;

create policy "Public can read published chapter pages"
on public.chapter_pages
for select
to anon
using (
  exists (
    select 1
    from public.chapters c
    where c.id = chapter_pages.chapter_id
      and lower(coalesce(c.status, '')) = 'published'
      and c.deleted_at is null
  )
);

create policy "Authenticated can read published and admin chapter pages"
on public.chapter_pages
for select
to authenticated
using (
  (select private.is_admin())
  or exists (
    select 1
    from public.chapters c
    where c.id = chapter_pages.chapter_id
      and lower(coalesce(c.status, '')) = 'published'
      and c.deleted_at is null
  )
);

drop policy if exists "Public can read published PDPKL chapter pages" on public.pal_do_pal_ke_lamhe_chapter_pages;
drop policy if exists "Admins can read all PDPKL chapter pages" on public.pal_do_pal_ke_lamhe_chapter_pages;

create policy "Public can read published PDPKL chapter pages"
on public.pal_do_pal_ke_lamhe_chapter_pages
for select
to anon
using (
  exists (
    select 1
    from public.pal_do_pal_ke_lamhe_chapters c
    where c.id = pal_do_pal_ke_lamhe_chapter_pages.chapter_id
      and lower(coalesce(c.status, '')) = 'published'
  )
);

create policy "Authenticated can read published and admin PDPKL chapter pages"
on public.pal_do_pal_ke_lamhe_chapter_pages
for select
to authenticated
using (
  (select private.is_admin())
  or exists (
    select 1
    from public.pal_do_pal_ke_lamhe_chapters c
    where c.id = pal_do_pal_ke_lamhe_chapter_pages.chapter_id
      and lower(coalesce(c.status, '')) = 'published'
  )
);

-- Cache auth.uid() once per statement rather than evaluating it per row.
alter policy "Admins can create Cloudflare dashboards"
on public.cloudflare_admin_dashboards
with check (
  created_by = (select auth.uid())
  and exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
);

alter policy "Admins can delete Cloudflare dashboards"
on public.cloudflare_admin_dashboards
using (
  exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
);

alter policy "Admins can read Cloudflare dashboards"
on public.cloudflare_admin_dashboards
using (
  exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
);

alter policy "Admins can update Cloudflare dashboards"
on public.cloudflare_admin_dashboards
using (
  exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
)
with check (
  exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
);

-- Cover the dashboards.created_by foreign key for joins and FK maintenance.
create index if not exists cloudflare_admin_dashboards_created_by_idx
on public.cloudflare_admin_dashboards (created_by);
