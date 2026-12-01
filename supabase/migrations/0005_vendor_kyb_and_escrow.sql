-- RentalHub Migration 0005: Vendor KYB Verification, Admin Role & Escrow Protection

-- 1. Izinkan role 'admin' pada tabel profiles
alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check check (role in ('customer', 'vendor', 'admin'));

-- 2. Tambahkan kolom KYB & status verifikasi pada tabel vendors
alter table public.vendors
  add column if not exists verification_status text not null default 'pending'
    check (verification_status in ('pending', 'verified', 'rejected', 'suspended')),
  add column if not exists owner_ktp_url text,
  add column if not exists garage_photo_url text,
  add column if not exists google_maps_url text,
  add column if not exists nib_number text,
  add column if not exists verification_notes text,
  add column if not exists verified_at timestamptz;

create index if not exists idx_vendors_verification_status
  on public.vendors(verification_status);

-- 3. Tambahkan kolom Escrow pada tabel bookings
alter table public.bookings
  add column if not exists escrow_status text not null default 'unpaid'
    check (escrow_status in ('unpaid', 'held_by_platform', 'released_to_vendor', 'refunded_to_customer')),
  add column if not exists escrow_released_at timestamptz;

-- 4. Policy Admin untuk membaca & memperbarui status verifikasi vendor
create policy "vendors_admin_update" on public.vendors
  for update using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

-- 5. Izinkan Admin membaca dokumen KYB vendor di private bucket `kyc-documents`
create policy "kyc_admin_select" on storage.objects
  for select using (
    bucket_id = 'kyc-documents'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );
