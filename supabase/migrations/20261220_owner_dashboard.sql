-- Owner only dashboard: run once in the Supabase SQL editor after schema.sql.
create table if not exists public.owner_accounts (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.owner_accounts enable row level security;
create policy "owner can read own account" on public.owner_accounts for select to authenticated using (user_id = auth.uid());

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.owner_accounts where user_id = auth.uid()); $$;

create table if not exists public.service_prices (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  name text not null,
  price numeric(10,2) not null check (price >= 0),
  price_unit text not null default 'per service',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  discount_type text not null check (discount_type in ('percent','fixed')),
  discount_value numeric(10,2) not null check (discount_value > 0),
  starts_at date not null,
  ends_at date not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends_at >= starts_at)
);
create table if not exists public.website_settings (
  singleton boolean primary key default true check (singleton),
  business_name text not null default 'Makeup By Nitya',
  description text not null default '',
  whatsapp_number text not null default '919057635722',
  instagram_url text not null default 'https://instagram.com/makeup.by.nitya/',
  address text not null default 'Kota, Rajasthan',
  home_service_available boolean not null default true,
  hero_heading text not null default 'Your beauty, beautifully expressed.',
  hero_text text not null default 'Makeup, hairstyling, nail artistry and beauty services for your special moments.',
  contact_details text not null default ''
);
alter table public.website_settings add column if not exists artist_experience text not null default '';
insert into public.website_settings(singleton) values(true) on conflict(singleton) do nothing;

-- Preserve the existing public catalogue in the database for live dashboard editing.
with catalogue(name,category,price,price_unit) as (values
 ('Gel Polish Manicure','Nails',399,'per set'),('Cat Eye Gel Polish','Nails',499,'per set'),('Classic French Manicure','Nails',399,'per set'),('Nail Extensions','Nails',899,'per set'),('Nail Refill or Removal','Nails',300,'per service'),('Custom Nail Design','Nails',50,'per finger'),('Nail Art Design','Nails',40,'per finger'),('Cat Eye Nail Extensions','Nails',1200,'per set'),('Chrome French Manicure','Nails',1300,'per set'),('Ombre Nail Art','Nails',800,'per set'),('Ombre Nail Extensions','Nails',1400,'per set'),
 ('Classic Party Makeup','Makeup',2000,'per session'),('Signature Party Makeup','Makeup',2500,'per session'),('HD Occasion Makeup','Makeup',3000,'per session'),('Classic Hairstyling','Hair',350,'per style'),('Signature Hairstyling','Hair',500,'per style'),('Outfit Draping','Draping',300,'per drape'),('Saree Draping & Styling','Draping',350,'per drape'),('Classic Facial','Facial',500,'per session'),('Lotus Radiance Facial','Facial',600,'per session'),('Kanpeki Signature Facial','Facial',1500,'per session'))
insert into public.services(name,category,price,price_unit,active)
select c.name,c.category,c.price,c.price_unit,true from catalogue c where not exists(select 1 from public.services s where s.name=c.name and s.category=c.category);

with wax(name,honey,rica) as (values ('Hand',200,400),('Leg',400,600),('Under Arm',80,100),('Full Body',1200,2200),('V-Wax',null::numeric,1200)),
parents as (
  insert into public.services(name,category,price,price_unit,active)
  select w.name,'Waxing',null,'per service',true from wax w
  where not exists(select 1 from public.services s where s.name=w.name and s.category='Waxing')
  returning id,name
), all_parents as (select id,name from parents union all select s.id,s.name from public.services s where s.category='Waxing')
insert into public.service_prices(service_id,name,price,price_unit,sort_order)
select p.id,v.name,v.price,'per service',v.seq from all_parents p join wax w on w.name=p.name
cross join lateral (values (1,'Honey Wax',w.honey),(2,'Rica Wax',w.rica)) v(seq,name,price)
where v.price is not null and not exists(select 1 from public.service_prices sp where sp.service_id=p.id and sp.name=v.name);

alter table public.services enable row level security;
alter table public.service_prices enable row level security;
alter table public.gallery enable row level security;
alter table public.bookings enable row level security;
alter table public.offers enable row level security;
alter table public.website_settings enable row level security;
alter table public.profiles enable row level security;

drop policy if exists "admins manage profiles" on public.profiles;
drop policy if exists "profiles team read" on public.profiles;
drop policy if exists "public active services" on public.services;
drop policy if exists "admins manage services" on public.services;
drop policy if exists "public booking requests" on public.bookings;
drop policy if exists "team read bookings" on public.bookings;
drop policy if exists "team update bookings" on public.bookings;
drop policy if exists "admins delete bookings" on public.bookings;
drop policy if exists "public gallery" on public.gallery;
drop policy if exists "admins manage gallery" on public.gallery;
drop policy if exists "public images" on storage.objects;
drop policy if exists "team upload" on storage.objects;
drop policy if exists "team edit images" on storage.objects;
drop policy if exists "team delete images" on storage.objects;

create policy "owner manages profiles" on public.profiles for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "public reads active services" on public.services for select to anon, authenticated using (active or public.is_owner());
create policy "owner manages services" on public.services for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "public reads active prices" on public.service_prices for select to anon, authenticated using (exists(select 1 from public.services s where s.id=service_id and (s.active or public.is_owner())));
create policy "owner manages prices" on public.service_prices for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "public reads published gallery" on public.gallery for select to anon, authenticated using (published or public.is_owner());
create policy "owner manages gallery" on public.gallery for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "public submits pending bookings" on public.bookings for insert to anon, authenticated with check (status='pending');
create policy "owner reads bookings" on public.bookings for select to authenticated using (public.is_owner());
create policy "owner updates bookings" on public.bookings for update to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "owner deletes bookings" on public.bookings for delete to authenticated using (public.is_owner());
create policy "public reads active offers" on public.offers for select to anon, authenticated using (active and current_date between starts_at and ends_at or public.is_owner());
create policy "owner manages offers" on public.offers for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "public reads website settings" on public.website_settings for select to anon, authenticated using (true);
create policy "owner updates website settings" on public.website_settings for update to authenticated using (public.is_owner()) with check (public.is_owner());

create policy "public reads service images" on storage.objects for select to anon, authenticated using (bucket_id='service-images');
create policy "owner uploads service images" on storage.objects for insert to authenticated with check (bucket_id='service-images' and public.is_owner());
create policy "owner updates service images" on storage.objects for update to authenticated using (bucket_id='service-images' and public.is_owner()) with check (bucket_id='service-images' and public.is_owner());
create policy "owner deletes service images" on storage.objects for delete to authenticated using (bucket_id='service-images' and public.is_owner());

-- Add the single owner's existing Supabase Auth user from the SQL editor:
-- insert into public.owner_accounts(user_id) select id from auth.users where email='OWNER_EMAIL';
