-- Add indexes for the plan_id foreign keys used by reward redemptions and subscriptions.
-- These keep lookups and referenced-plan updates efficient as the reward tables grow.
begin;

create index if not exists reward_redemptions_plan_id_idx
  on public.reward_redemptions (plan_id);

create index if not exists reward_subscriptions_plan_id_idx
  on public.reward_subscriptions (plan_id);

commit;
