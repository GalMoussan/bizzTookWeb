-- Bizz AI Pipeline Web — initial schema.
-- Mirrors electron/db.ts with: owner_id, RLS, timestamptz, DB-level checks,
-- and the "touch client" side effect moved into triggers.

-- Tables ---------------------------------------------------------------
create table public.clients (
  id            bigint generated always as identity primary key,
  owner_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name          text not null check (length(btrim(name)) > 0),
  business_name text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index clients_owner_updated_idx on public.clients (owner_id, updated_at desc);

create table public.stage_data (
  id          bigint generated always as identity primary key,
  client_id   bigint not null references public.clients(id) on delete cascade,
  stage       smallint not null check (stage between 1 and 5),
  field_key   text not null check (length(field_key) > 0),
  field_value text not null default '',
  updated_at  timestamptz not null default now(),
  unique (client_id, stage, field_key)          -- also serves (client_id, stage) lookups
);

create table public.scale_values (
  id        bigint generated always as identity primary key,
  client_id bigint not null references public.clients(id) on delete cascade,
  scale_key text not null check (length(scale_key) > 0),
  value     smallint not null check (value between 1 and 5),
  unique (client_id, scale_key)
);

create table public.generated_docs (
  id           bigint generated always as identity primary key,
  client_id    bigint not null references public.clients(id) on delete cascade,
  stage        smallint not null check (stage between 1 and 5),
  doc_type     text not null,
  content      text not null,
  generated_at timestamptz not null default now()
);
create index generated_docs_latest_idx
  on public.generated_docs (client_id, stage, doc_type, generated_at desc);

create table public.stage_completion (
  client_id    bigint not null references public.clients(id) on delete cascade,
  stage        smallint not null check (stage between 1 and 5),
  completed_at timestamptz not null default now(),
  primary key (client_id, stage)
);

-- Ownership helper (RLS on clients still applies inside) ---------------
create or replace function public.owns_client(cid bigint) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (
    select 1 from public.clients c
    where c.id = cid and c.owner_id = (select auth.uid())
  );
$$;

-- RLS ------------------------------------------------------------------
alter table public.clients          enable row level security;
alter table public.stage_data       enable row level security;
alter table public.scale_values     enable row level security;
alter table public.generated_docs   enable row level security;
alter table public.stage_completion enable row level security;

create policy clients_owner on public.clients for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy stage_data_owner on public.stage_data for all to authenticated
  using (public.owns_client(client_id)) with check (public.owns_client(client_id));
create policy scale_values_owner on public.scale_values for all to authenticated
  using (public.owns_client(client_id)) with check (public.owns_client(client_id));
create policy generated_docs_owner on public.generated_docs for all to authenticated
  using (public.owns_client(client_id)) with check (public.owns_client(client_id));
create policy stage_completion_owner on public.stage_completion for all to authenticated
  using (public.owns_client(client_id)) with check (public.owns_client(client_id));

revoke all on public.clients, public.stage_data, public.scale_values,
              public.generated_docs, public.stage_completion from anon;
grant select, insert, update, delete on public.clients, public.stage_data, public.scale_values,
              public.generated_docs, public.stage_completion to authenticated;

-- Triggers: replicate db.ts "UPDATE clients SET updated_at" side effects ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

create trigger stage_data_set_updated_at before update on public.stage_data
  for each row execute function public.set_updated_at();

create or replace function public.touch_client() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  update public.clients set updated_at = now() where id = new.client_id;
  return new;
end $$;

create trigger stage_data_touch     after insert or update on public.stage_data
  for each row execute function public.touch_client();
create trigger scale_values_touch   after insert or update on public.scale_values
  for each row execute function public.touch_client();
create trigger generated_docs_touch after insert on public.generated_docs
  for each row execute function public.touch_client();
