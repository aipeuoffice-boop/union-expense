-- 1. Archive support: archived entries stay saved but stop counting.
alter table public.journal add column if not exists archived_at timestamptz;

-- 2. The two totals views now obey the same login rule as the tables,
--    and leave out archived entries.
create or replace view public.v_balance with (security_invoker = true) as
select owner_id,
       coalesce(sum(case when kind = 'INCOMING' then amount else -amount end), 0::numeric) as balance
from public.journal where archived_at is null group by owner_id;

create or replace view public.v_daily_summary with (security_invoker = true) as
select owner_id, ts,
       sum(case when kind = 'INCOMING' then amount else 0::numeric end) as incoming,
       sum(case when kind = 'OUTGOING' then amount else 0::numeric end) as outgoing,
       sum(case when kind = 'INCOMING' then amount else -amount end) as net
from public.journal where archived_at is null group by owner_id, ts order by ts desc;

-- 3. Visitors who are not signed in get no access at all.
revoke all on all tables in schema public from anon;
revoke truncate, trigger, references on all tables in schema public from authenticated;

-- 4. Pin the helper function's search path.
alter function public.set_owner() set search_path = '';
