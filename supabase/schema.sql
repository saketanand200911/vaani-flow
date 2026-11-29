-- VaaniFlow Supabase Schema
-- Run this once in your Supabase Dashboard -> SQL Editor

create table if not exists vf_users (
  id text primary key,
  name text not null,
  phone text,
  email text,
  password_hash text not null,
  business_name text not null,
  role text not null default 'shopkeeper',
  staff_type text not null default 'owner',
  owner_id text,
  sub_category text not null default 'Kirana / Grocery',
  modules jsonb not null default '[]'::jsonb,
  language text not null default 'Hinglish',
  upi_id text,
  bank_account text,
  ifsc_code text,
  latitude numeric,
  longitude numeric,
  address text,
  location_shared boolean not null default false,
  discoverable boolean not null default true,
  avatar_url text,
  onboarded boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_vf_users_email on vf_users (lower(email));
create index if not exists idx_vf_users_phone on vf_users (phone);

create table if not exists vf_ip_sessions (
  ip_address text primary key,
  user_id text not null references vf_users(id) on delete cascade,
  token text not null,
  updated_at timestamptz not null default now()
);

create table if not exists vf_inventory (
  id text primary key,
  user_id text not null references vf_users(id) on delete cascade,
  name text not null,
  stock numeric not null default 0,
  unit text not null default 'pcs',
  cost_price numeric not null default 0,
  sell_price numeric not null default 0,
  low_stock_threshold numeric not null default 10,
  updated_at timestamptz not null default now()
);

create index if not exists idx_vf_inventory_user on vf_inventory (user_id);

create table if not exists vf_khata (
  id text primary key,
  user_id text not null references vf_users(id) on delete cascade,
  type text not null,
  customer_name text not null,
  description text not null default '',
  items jsonb not null default '[]'::jsonb,
  total_amount numeric not null default 0,
  paid_amount numeric,
  payment_method text,
  gst_total numeric,
  profit_amount numeric not null default 0,
  date text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_vf_khata_user_date on vf_khata (user_id, date);

create table if not exists vf_site_materials (
  id text primary key,
  user_id text not null references vf_users(id) on delete cascade,
  site_name text not null,
  item_name text not null,
  qty numeric not null default 1,
  unit text not null default 'pcs',
  status text not null default 'needed',
  due_date text not null default 'Today',
  created_at timestamptz not null default now()
);

create index if not exists idx_vf_site_materials_user on vf_site_materials (user_id);

create table if not exists vf_invoices (
  id text primary key,
  user_id text not null references vf_users(id) on delete cascade,
  invoice_number text not null,
  customer_name text not null,
  site_name text not null default '',
  summary text not null default '',
  items jsonb not null default '[]'::jsonb,
  labor_charge numeric not null default 0,
  total_amount numeric not null default 0,
  original_transcript text not null default '',
  date text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_vf_invoices_user on vf_invoices (user_id);

create table if not exists vf_sops (
  id text primary key,
  user_id text not null references vf_users(id) on delete cascade,
  title text not null,
  category text not null,
  content text not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_vf_sops_user on vf_sops (user_id);

alter table if exists vf_users add column if not exists owner_id text;
alter table if exists vf_users add column if not exists upi_id text;
alter table if exists vf_users add column if not exists bank_account text;
alter table if exists vf_users add column if not exists ifsc_code text;
alter table if exists vf_khata add column if not exists payment_method text;

grant usage on schema public to service_role;
grant all on table vf_users, vf_ip_sessions, vf_inventory, vf_khata, vf_site_materials, vf_invoices, vf_sops to service_role;

