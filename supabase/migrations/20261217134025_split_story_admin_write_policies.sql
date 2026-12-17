begin;

drop policy if exists "Admins manage stories" on public.stories;
create policy "Admins insert stories" on public.stories for insert to authenticated with check (private.is_admin());
create policy "Admins update stories" on public.stories for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy "Admins delete stories" on public.stories for delete to authenticated using (private.is_admin());

drop policy if exists "Admins manage story chapters" on public.story_chapters;
create policy "Admins insert story chapters" on public.story_chapters for insert to authenticated with check (private.is_admin());
create policy "Admins update story chapters" on public.story_chapters for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy "Admins delete story chapters" on public.story_chapters for delete to authenticated using (private.is_admin());

commit;