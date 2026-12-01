-- RentalHub Public-Safe Vehicle Reviews & Rating Summary RPCs
-- Memungkinkan seluruh pengguna membaca rating & ulasan tanpa membuka data sensitif booking.

create or replace function public.get_vehicle_rating_summaries()
returns table (
  vehicle_id uuid,
  average_rating numeric,
  review_count bigint
)
language sql
security definer
stable
as $$
  select
    b.vehicle_id,
    round(avg(b.rating)::numeric, 1) as average_rating,
    count(b.rating) as review_count
  from public.bookings b
  where b.rating is not null
    and b.status = 'completed'
  group by b.vehicle_id;
$$;

create or replace function public.get_vehicle_reviews(p_vehicle_id uuid)
returns table (
  id uuid,
  rating integer,
  review_comment text,
  created_at timestamptz,
  reviewer_name text
)
language sql
security definer
stable
as $$
  select
    b.id,
    b.rating,
    b.review_comment,
    b.created_at,
    coalesce(p.full_name, 'Penyewa Terverifikasi') as reviewer_name
  from public.bookings b
  left join public.profiles p on p.id = b.customer_id
  where b.vehicle_id = p_vehicle_id
    and b.rating is not null
    and b.status = 'completed'
  order by b.created_at desc;
$$;
