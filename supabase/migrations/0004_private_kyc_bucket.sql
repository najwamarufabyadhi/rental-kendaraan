-- RentalHub Private Storage Bucket for Sensitive KYC & Payment Proof Documents

insert into storage.buckets (id, name, public)
values ('kyc-documents', 'kyc-documents', false)
on conflict (id) do nothing;

-- Pemilik dokumen dapat mengunggah ke folder miliknya (prefix user_id/)
create policy "kyc_owner_insert" on storage.objects
  for insert with check (
    bucket_id = 'kyc-documents'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Pemilik dokumen atau vendor yang menerima booking dari customer tersebut dapat membaca
create policy "kyc_owner_or_vendor_select" on storage.objects
  for select using (
    bucket_id = 'kyc-documents'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1
        from public.bookings b
        join public.vendors v on v.id = b.vendor_id
        where v.owner_id = auth.uid()
          and b.customer_id::text = (storage.foldername(name))[1]
      )
    )
  );
