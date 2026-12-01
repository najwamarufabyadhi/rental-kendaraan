-- RentalHub Vendor Bank Account Details for Transfer Instructions

alter table public.vendors
  add column if not exists bank_name text,
  add column if not exists bank_account_number text,
  add column if not exists bank_account_holder text;

notify pgrst, 'reload schema';
