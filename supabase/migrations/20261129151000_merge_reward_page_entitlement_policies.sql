-- Consolidate equivalent authenticated SELECT grants on the two page tables.
-- Each replacement policy preserves the previous predicates as an OR expression.
begin;

drop policy if exists "Signed-in readers can read entitled chapter pages" on public.chapter_pages;
drop policy if exists atma_reward_members_read_paid_chapters on public.chapter_pages;

create policy chapter_pages_authenticated_entitlement_select
on public.chapter_pages
for select
to authenticated
using (
  (
    exists (
      select 1
      from public.chapters c
      where c.id = chapter_pages.chapter_id
        and lower(coalesce(c.status, '')) = 'published'
        and (
          c.chapter_number is null
          or c.chapter_number <= 8
          or exists (
            select 1
            from public.user_subscriptions us
            where us.user_id = (select auth.uid())
              and us.plan_id <> 'free'
              and (
                (us.status = 'active' and (us.current_period_end is null or us.current_period_end > now()))
                or
                (us.status = 'cancelled' and us.current_period_end is not null and us.current_period_end > now())
              )
          )
        )
    )
  )
  or private.is_admin()
  or (
    exists (
      select 1
      from public.chapters c
      where c.id = chapter_pages.chapter_id
        and c.chapter_number > 8
    )
    and (select private.has_current_reward_membership(
      array['mini_member', 'supporter', 'premium_yearly']::text[]
    ))
  )
);

drop policy if exists pdlpl_member_read_pages on public.pal_do_pal_ke_lamhe_chapter_pages;
drop policy if exists pdlpl_reward_members_read_published_chapters on public.pal_do_pal_ke_lamhe_chapter_pages;

create policy pdlpl_authenticated_entitlement_select
on public.pal_do_pal_ke_lamhe_chapter_pages
for select
to authenticated
using (
  private.is_admin()
  or (
    exists (
      select 1
      from public.pal_do_pal_ke_lamhe_chapters chapter
      where chapter.id = pal_do_pal_ke_lamhe_chapter_pages.chapter_id
        and lower(coalesce(chapter.status, '')) = 'published'
    )
    and exists (
      select 1
      from public.user_subscriptions us
      where us.user_id = (select auth.uid())
        and us.plan_id = any (array['supporter', 'premium', 'premium_yearly']::text[])
        and (
          (us.status = 'active' and (us.current_period_end is null or us.current_period_end > now()))
          or
          (us.status = 'cancelled' and us.current_period_end is not null and us.current_period_end > now())
        )
    )
  )
  or (
    exists (
      select 1
      from public.pal_do_pal_ke_lamhe_chapters c
      where c.id = pal_do_pal_ke_lamhe_chapter_pages.chapter_id
        and lower(coalesce(c.status, '')) = 'published'
    )
    and (select private.has_current_reward_membership(
      array['supporter', 'premium_yearly']::text[]
    ))
  )
);

commit;
