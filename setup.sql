-- Run once in the SQL Editor of your own Supabase project.
-- The table contains ciphertext only; encryption/decryption happens on the device.
begin;
create table if not exists public.morning_fit_vault (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision integer not null default 1 check (revision >= 1),
  salt text not null check (length(salt) = 24),
  iv text not null check (length(iv) = 16),
  ciphertext text not null check (length(ciphertext) between 24 and 12000000)
);
alter table public.morning_fit_vault enable row level security;
alter table public.morning_fit_vault force row level security;
revoke all on public.morning_fit_vault from public, anon, authenticated;
grant select, insert, update on public.morning_fit_vault to authenticated;
drop policy if exists mf_read on public.morning_fit_vault;
drop policy if exists mf_create on public.morning_fit_vault;
drop policy if exists mf_update on public.morning_fit_vault;
create policy mf_read on public.morning_fit_vault for select to authenticated using ((select auth.uid()) = user_id);
create policy mf_create on public.morning_fit_vault for insert to authenticated with check ((select auth.uid()) = user_id and revision = 1);
create policy mf_update on public.morning_fit_vault for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
-- Enforce monotonic revision and immutable owner/salt, even for a custom client.
create or replace function public.mf_check_revision() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.user_id <> old.user_id or new.salt <> old.salt or new.revision <> old.revision + 1 then
    raise exception 'Invalid vault revision or owner';
  end if;
  return new;
end;
$$;
revoke all on function public.mf_check_revision() from public, anon, authenticated;
drop trigger if exists mf_revision on public.morning_fit_vault;
create trigger mf_revision before update on public.morning_fit_vault for each row execute function public.mf_check_revision();
commit;
