-- Keep anonymous published-page access separate from authenticated admin access.
-- This prevents anonymous policy evaluation from calling the private admin helper.

drop policy if exists "Public can read published chapter pages" on public.chapter_pages;
drop policy if exists "Admins can read all chapter pages" on public.chapter_pages;

create policy "Public can read published chapter pages"
on public.chapter_pages
for select
to anon, authenticated
using (
  exists (
    select 1
    from public.chapters c
    where c.id = chapter_pages.chapter_id
      and lower(coalesce(c.status, '')) = 'published'
      and c.deleted_at is null
  )
);

create policy "Admins can read all chapter pages"
on public.chapter_pages
for select
to authenticated
using (private.is_admin());

drop policy if exists "Public can read published PDPKL chapter pages" on public.pal_do_pal_ke_lamhe_chapter_pages;
drop policy if exists "Admins can read all PDPKL chapter pages" on public.pal_do_pal_ke_lamhe_chapter_pages;

create policy "Public can read published PDPKL chapter pages"
on public.pal_do_pal_ke_lamhe_chapter_pages
for select
to anon, authenticated
using (
  exists (
    select 1
    from public.pal_do_pal_ke_lamhe_chapters c
    where c.id = pal_do_pal_ke_lamhe_chapter_pages.chapter_id
      and lower(coalesce(c.status, '')) = 'published'
  )
);

create policy "Admins can read all PDPKL chapter pages"
on public.pal_do_pal_ke_lamhe_chapter_pages
for select
to authenticated
using (private.is_admin());
