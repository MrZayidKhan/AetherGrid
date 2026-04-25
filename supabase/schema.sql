create extension if not exists "pgcrypto";

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  wallet_address text unique not null,
  created_at timestamptz not null default now()
);

create table if not exists recs (
  token_id bigint primary key,
  owner text not null,
  minted_by text,
  energy_amount numeric,
  total_quantity_mwh numeric,
  available_quantity_mwh numeric,
  source text,
  source_type text,
  location text,
  timestamp timestamptz,
  generation_timestamp timestamptz,
  plant_name text,
  meter_id text,
  status text not null,
  submission_hash text unique,
  metadata_fingerprint text unique,
  metadata_uri text,
  tx_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists listings (
  token_id bigint primary key references recs(token_id) on delete cascade,
  price numeric not null,
  price_per_unit numeric,
  seller text not null,
  total_quantity_mwh numeric,
  available_quantity_mwh numeric,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists retirements (
  token_id bigint primary key references recs(token_id) on delete cascade,
  wallet_address text not null,
  quantity_mwh numeric,
  energy_retired numeric,
  carbon_offset numeric,
  purpose text,
  retired_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table recs add column if not exists minted_by text;
alter table recs add column if not exists total_quantity_mwh numeric;
alter table recs add column if not exists available_quantity_mwh numeric;
alter table recs add column if not exists source_type text;
alter table recs add column if not exists generation_timestamp timestamptz;
alter table recs add column if not exists plant_name text;
alter table recs add column if not exists meter_id text;
alter table recs add column if not exists metadata_fingerprint text unique;

alter table listings add column if not exists price_per_unit numeric;
alter table listings add column if not exists total_quantity_mwh numeric;
alter table listings add column if not exists available_quantity_mwh numeric;

alter table retirements add column if not exists energy_retired numeric;
alter table retirements add column if not exists carbon_offset numeric;

alter table recs drop constraint if exists recs_status_check;
alter table recs
add constraint recs_status_check
check (status in ('active', 'listed', 'sold', 'retired'));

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

drop trigger if exists retirements_set_updated_at on retirements;
create trigger retirements_set_updated_at
before update on retirements
for each row execute function set_updated_at();

alter table users enable row level security;
alter table recs enable row level security;
alter table listings enable row level security;
alter table submissions enable row level security;
alter table retirements enable row level security;

drop policy if exists "Public read users" on users;
drop policy if exists "Public read recs" on recs;
drop policy if exists "Public read listings" on listings;
drop policy if exists "Public read submissions" on submissions;
drop policy if exists "Public read retirements" on retirements;

create policy "Public read users" on users for select using (true);
create policy "Public read recs" on recs for select using (true);
create policy "Public read listings" on listings for select using (true);
create policy "Public read submissions" on submissions for select using (true);
create policy "Public read retirements" on retirements for select using (true);
