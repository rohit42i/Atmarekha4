-- All published Atma Rekha and PDPKL chapters are free to read.
-- Draft/unpublished chapters remain hidden from readers; admin access is retained.

drop policy if exists "Public can read free published chapter pages" on public.chapter_pages;
drop policy if exists "Signed-in readers can read entitled chapter pages" on public.chapter_pages;
drop policy if exists "Readers can read free or member chapters" on public.chapter_pages;

create policy "Public can read all published chapter pages"
on public.chapter_pages
for select to anon
using (
  exists (
    select 1 from public.chapters c
    where c.id = chapter_pages.chapter_id
      and lower(coalesce(c.status, '')) = 'published'
  )
);

create policy "Signed-in readers can read all published chapter pages"
on public.chapter_pages
for select to authenticated
using (
  exists (
    select 1 from public.chapters c
    where c.id = chapter_pages.chapter_id
      and lower(coalesce(c.status, '')) = 'published'
  )
  or private.is_admin()
);

drop policy if exists pdlpl_member_read_pages on public.pal_do_pal_ke_lamhe_chapter_pages;
drop policy if exists pdlpl_public_read_published_pages on public.pal_do_pal_ke_lamhe_chapter_pages;
drop policy if exists pdlpl_authenticated_read_published_pages on public.pal_do_pal_ke_lamhe_chapter_pages;

create policy pdlpl_public_read_published_pages
on public.pal_do_pal_ke_lamhe_chapter_pages
for select to anon
using (
  exists (
    select 1 from public.pal_do_pal_ke_lamhe_chapters chapter
    where chapter.id = pal_do_pal_ke_lamhe_chapter_pages.chapter_id
      and lower(coalesce(chapter.status, '')) = 'published'
  )
);

create policy pdlpl_authenticated_read_published_pages
on public.pal_do_pal_ke_lamhe_chapter_pages
for select to authenticated
using (
  exists (
    select 1 from public.pal_do_pal_ke_lamhe_chapters chapter
    where chapter.id = pal_do_pal_ke_lamhe_chapter_pages.chapter_id
      and lower(coalesce(chapter.status, '')) = 'published'
  )
  or private.is_admin()
);
