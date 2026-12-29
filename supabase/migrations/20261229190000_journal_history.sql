-- Records every add, edit and delete of a journal entry.
-- People can read their own history; nobody can change or remove it from the app.
create table public.journal_history (
  id bigint generated always as identity primary key,
  entry_id uuid not null,
  owner_id uuid not null,
  action text not null,
  old_row jsonb,
  new_row jsonb,
  changed_by uuid default auth.uid(),
  changed_at timestamptz not null default now()
);
create index journal_history_owner_idx on public.journal_history (owner_id, id desc);

alter table public.journal_history enable row level security;
revoke all on public.journal_history from anon, authenticated;
grant select on public.journal_history to authenticated;
create policy journal_history_read_own on public.journal_history
  for select to authenticated using (owner_id = (select auth.uid()));

create function public.record_journal_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new is not distinct from old then return null; end if;
  insert into public.journal_history (entry_id, owner_id, action, old_row, new_row)
  values (
    coalesce(new.id, old.id), coalesce(new.owner_id, old.owner_id), tg_op,
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return null;
end $$;
revoke execute on function public.record_journal_change() from public, anon, authenticated;

create trigger journal_record_change after insert or update or delete on public.journal
  for each row execute function public.record_journal_change();
