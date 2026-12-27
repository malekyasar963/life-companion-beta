-- Life Companion: cloud sync setup (Phase 3, D-003, D-012).
--
-- Paste this whole file into Supabase → SQL Editor → Run. It is safe to run
-- again: it only creates what is missing and replaces the function.
--
-- What it creates: ONE table, sync_rows. Each row is one record from the app,
-- encrypted on your device before upload. The cloud sees only which kind of
-- record it is (e.g. "tasks"), a random id, a timestamp and a deleted flag.
-- Titles, notes, diary text and numbers are never readable here.
--
-- Security: Row Level Security limits every row to the signed-in user. Writes
-- go only through push_rows(), which keeps the newer version of a record.

create table if not exists public.sync_rows (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  table_name text        not null check (table_name ~ '^[a-z_]{1,40}$'),
  row_id     text        not null check (char_length(row_id) between 1 and 64),
  hlc        text        not null check (char_length(hlc) between 1 and 128),
  device_id  text        not null check (char_length(device_id) between 1 and 64),
  deleted    boolean     not null default false,
  payload    text        not null check (char_length(payload) <= 2000000),
  server_seq bigint      not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, table_name, row_id)
);

create sequence if not exists public.sync_seq;
create index if not exists sync_rows_user_seq on public.sync_rows (user_id, server_seq);

-- Every insert or update gets the next change number and the caller's id,
-- whatever the client sent.
create or replace function public.sync_rows_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.server_seq := nextval('public.sync_seq');
  new.updated_at := now();
  new.user_id := auth.uid();
  return new;
end;
$$;

drop trigger if exists sync_rows_stamp on public.sync_rows;
create trigger sync_rows_stamp before insert or update on public.sync_rows
  for each row execute function public.sync_rows_stamp();

alter table public.sync_rows enable row level security;

drop policy if exists "own rows: read" on public.sync_rows;
create policy "own rows: read" on public.sync_rows
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own rows: add" on public.sync_rows;
create policy "own rows: add" on public.sync_rows
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "own rows: change" on public.sync_rows;
create policy "own rows: change" on public.sync_rows
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Upload a batch. A record is replaced only by a newer version (higher hlc),
-- so an old copy can never overwrite a newer one. Uploads from one user are
-- taken one at a time, so change numbers become visible in order and a
-- download never skips a change. Returns how many records were stored.
create or replace function public.push_rows(rows jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := auth.uid();
  stored integer;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) > 1000 then
    raise exception 'rows must be an array of at most 1000 records';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  with incoming as (
    select * from jsonb_to_recordset(rows)
      as r(table_name text, row_id text, hlc text, device_id text, deleted boolean, payload text)
  ), up as (
    insert into public.sync_rows as s (user_id, table_name, row_id, hlc, device_id, deleted, payload)
    select me, i.table_name, i.row_id, i.hlc, i.device_id, coalesce(i.deleted, false), i.payload
    from incoming i
    on conflict (user_id, table_name, row_id) do update
      set hlc = excluded.hlc,
          device_id = excluded.device_id,
          deleted = excluded.deleted,
          payload = excluded.payload
      where excluded.hlc > s.hlc
    returning 1
  )
  select count(*) into stored from up;
  return stored;
end;
$$;

revoke all on public.sync_rows from anon, public;
grant select, insert, update on public.sync_rows to authenticated;
revoke all on sequence public.sync_seq from anon, public;
grant usage on sequence public.sync_seq to authenticated;
revoke execute on function public.push_rows(jsonb) from anon, public;
grant execute on function public.push_rows(jsonb) to authenticated;
revoke execute on function public.sync_rows_stamp() from anon, public;
