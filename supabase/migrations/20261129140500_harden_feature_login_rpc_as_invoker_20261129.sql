-- Allow the feature-login RPC to execute as the caller without elevated privileges.
-- Readers can inspect only their own feature-login marker; anonymous access stays disabled.
begin;

grant select on table public.feature_login_users to authenticated;

drop policy if exists feature_login_users_self_select
  on public.feature_login_users;

create policy feature_login_users_self_select
on public.feature_login_users
for select
to authenticated
using (user_id = (select auth.uid()));

alter function public.record_feature_login() security invoker;

commit;
