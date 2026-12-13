-- Published comic pages are free to read without an account or paid membership.
-- Only pages belonging to currently published chapters are exposed.

drop policy if exists "Public can read free published chapter pages" on public.chapter_pages;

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
