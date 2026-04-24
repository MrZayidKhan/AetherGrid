create extension if not exists "pgcrypto";

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  wallet_address text unique not null,
  created_at timestamptz not null default now()
);

create table if not exists recs (
  token_id bigint primary key,
  owner text not null,
  energy_amount numeric,
  source text,
  location text,
  timestamp timestamptz,
  status text not null check (status in ('active', 'retired')),
  submission_hash text unique,
  metadata_uri text,
  tx_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists listings (
  token_id bigint primary key references recs(token_id) on delete cascade,
  price numeric not null,
  seller text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists submissions (
  id uuid primary key default gen_random_uuid(),
  submission_hash text unique not null,
  wallet_address text not null,
  payload jsonb not null,
  status text not null check (status in ('pending', 'minted', 'failed')),
  token_id bigint,
  tx_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists recs_set_updated_at on recs;
create trigger recs_set_updated_at
before update on recs
for each row execute function set_updated_at();

drop trigger if exists listings_set_updated_at on listings;
create trigger listings_set_updated_at
before update on listings
for each row execute function set_updated_at();

drop trigger if exists submissions_set_updated_at on submissions;
create trigger submissions_set_updated_at
before update on submissions
for each row execute function set_updated_at();

alter table users enable row level security;
alter table recs enable row level security;
alter table listings enable row level security;
alter table submissions enable row level security;

create policy "Public read users" on users for select using (true);
create policy "Public read recs" on recs for select using (true);
create policy "Public read listings" on listings for select using (true);
create policy "Public read submissions" on submissions for select using (true);
