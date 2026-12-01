-- RentalHub Initial Database Schema, RLS Policies, Storage Bucket & RPC
-- Target: PostgreSQL / Supabase

-- Extensions
create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- Profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  address text,
  role text not null default 'customer' check (role in ('customer', 'vendor')),
  emergency_name text,
  emergency_phone text,
  ktp_url text,
  sim_a_url text,
  sim_c_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Vendors
create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  business_name text not null,
  city text not null,
  address text not null,
  phone text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Vehicles
create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  category text not null check (category in ('motorcycle', 'car')),
  brand text not null,
  model text not null,
  year integer not null,
  transmission text not null check (transmission in ('automatic', 'manual')),
  plate_number text not null,
  daily_rate numeric(12, 2) not null check (daily_rate >= 0),
  with_driver boolean not null default false,
  deposit_amount numeric(12, 2) not null default 0 check (deposit_amount >= 0),
  is_active boolean not null default true,
  status text not null default 'available' check (status in ('available', 'maintenance', 'inactive')),
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Vehicle Images (multi-photo gallery)
create table if not exists public.vehicle_images (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  image_url text not null,
  is_primary boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- Bookings
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  service_type text not null check (service_type in ('self_drive', 'with_driver')),
  start_date date not null,
  end_date date not null,
  total_days integer not null check (total_days > 0),
  base_price numeric(12, 2) not null check (base_price >= 0),
  deposit_amount numeric(12, 2) not null default 0 check (deposit_amount >= 0),
  grand_total numeric(12, 2) not null check (grand_total >= 0),
  pickup_location text,
  status text not null default 'pending_payment'
    check (status in ('pending_payment', 'confirmed', 'in_use', 'completed', 'cancelled')),
  payment_proof_url text,
  cancellation_reason text,
  handover_fuel_level text,
  handover_odometer text,
  handover_notes text,
  return_fuel_level text,
  return_deposit_refunded numeric(12, 2),
  return_notes text,
  rating integer check (rating is null or (rating >= 1 and rating <= 5)),
  review_comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_valid_dates check (end_date >= start_date)
);

-- ============================================================================
-- 2. INDEXES
-- ============================================================================

create index if not exists idx_vendors_owner_id on public.vendors(owner_id);
create index if not exists idx_vehicles_vendor_id on public.vehicles(vendor_id);
create index if not exists idx_vehicles_active on public.vehicles(is_active);
create index if not exists idx_vehicle_images_vehicle_id on public.vehicle_images(vehicle_id);
create index if not exists idx_bookings_customer_id on public.bookings(customer_id);
create index if not exists idx_bookings_vendor_id on public.bookings(vendor_id);
create index if not exists idx_bookings_vehicle_dates on public.bookings(vehicle_id, start_date, end_date)
  where status <> 'cancelled';

-- ============================================================================
-- 3. RPC FUNCTIONS
-- ============================================================================

create or replace function public.check_vehicle_availability(
  p_vehicle_id uuid,
  p_start_date date,
  p_end_date date
)
returns boolean
language sql
security definer
stable
as $$
  select not exists (
    select 1
    from public.bookings b
    where b.vehicle_id = p_vehicle_id
      and b.status <> 'cancelled'
      and b.start_date <= p_end_date
      and b.end_date >= p_start_date
  );
$$;

-- ============================================================================
-- 4. ROW-LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.vendors enable row level security;
alter table public.vehicles enable row level security;
alter table public.vehicle_images enable row level security;
alter table public.bookings enable row level security;

-- Profiles: user owns profile, vendors can read customer profile for their bookings
create policy "profiles_select_own_or_vendor" on public.profiles
  for select using (
    auth.uid() = id
    or exists (
      select 1 from public.bookings b
      join public.vendors v on v.id = b.vendor_id
      where b.customer_id = profiles.id and v.owner_id = auth.uid()
    )
  );

create policy "profiles_upsert_own" on public.profiles
  for insert with check (auth.uid() = id);

create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);

-- Vendors: public read, owner manage
create policy "vendors_select_all" on public.vendors
  for select using (true);

create policy "vendors_insert_own" on public.vendors
  for insert with check (auth.uid() = owner_id);

create policy "vendors_update_own" on public.vendors
  for update using (auth.uid() = owner_id);

-- Vehicles: public read active, vendor owner full CRUD
create policy "vehicles_select_all" on public.vehicles
  for select using (true);

create policy "vehicles_manage_vendor" on public.vehicles
  for all using (
    exists (
      select 1 from public.vendors v
      where v.id = vehicles.vendor_id and v.owner_id = auth.uid()
    )
  );

-- Vehicle Images: public read, vendor owner manage
create policy "vehicle_images_select_all" on public.vehicle_images
  for select using (true);

create policy "vehicle_images_manage_vendor" on public.vehicle_images
  for all using (
    exists (
      select 1 from public.vehicles veh
      join public.vendors v on v.id = veh.vendor_id
      where veh.id = vehicle_images.vehicle_id and v.owner_id = auth.uid()
    )
  );

-- Bookings: customer and vendor can read/update their own bookings, customer creates
create policy "bookings_select_participant" on public.bookings
  for select using (
    auth.uid() = customer_id
    or exists (
      select 1 from public.vendors v
      where v.id = bookings.vendor_id and v.owner_id = auth.uid()
    )
  );

create policy "bookings_insert_customer" on public.bookings
  for insert with check (auth.uid() = customer_id);

create policy "bookings_update_participant" on public.bookings
  for update using (
    auth.uid() = customer_id
    or exists (
      select 1 from public.vendors v
      where v.id = bookings.vendor_id and v.owner_id = auth.uid()
    )
  );

-- ============================================================================
-- 5. STORAGE BUCKET
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('vehicle-images', 'vehicle-images', true)
on conflict (id) do nothing;

create policy "public_read_vehicle_images" on storage.objects
  for select using (bucket_id = 'vehicle-images');

create policy "authenticated_upload_vehicle_images" on storage.objects
  for insert with check (bucket_id = 'vehicle-images' and auth.role() = 'authenticated');
