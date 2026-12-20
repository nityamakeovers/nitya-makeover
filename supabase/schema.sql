create extension if not exists pgcrypto;
create table if not exists public.profiles(id uuid primary key references auth.users(id) on delete cascade,full_name text,role text not null default 'staff' check(role in('owner','admin','staff')));
create table if not exists public.services(id uuid primary key default gen_random_uuid(),name text not null,category text not null,price numeric(10,2),price_unit text not null default 'per service',description text not null default '',image_url text,active boolean not null default true,sort_order int not null default 0,created_at timestamptz default now());
create table if not exists public.bookings(id uuid primary key default gen_random_uuid(),customer_name text not null,phone text not null,service_name text not null,preferred_date date not null,preferred_time text not null,service_location text not null,notes text default '',status text not null default 'pending' check(status in('pending','confirmed','completed','cancelled')),created_at timestamptz default now());
create table if not exists public.gallery(id uuid primary key default gen_random_uuid(),title text not null,category text not null,image_url text not null,alt_text text default '',published boolean default true,sort_order int default 0);
create or replace function public.is_team() returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from public.profiles where id=auth.uid() and role in('owner','admin','staff'));$$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from public.profiles where id=auth.uid() and role in('owner','admin'));$$;
alter table public.profiles enable row level security; alter table public.services enable row level security; alter table public.bookings enable row level security; alter table public.gallery enable row level security;
create policy "profiles team read" on public.profiles for select to authenticated using(public.is_team());
create policy "admins manage profiles" on public.profiles for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy "public active services" on public.services for select to anon,authenticated using(active=true or public.is_team());
create policy "admins manage services" on public.services for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy "public booking requests" on public.bookings for insert to anon,authenticated with check(status='pending');
create policy "team read bookings" on public.bookings for select to authenticated using(public.is_team());
create policy "team update bookings" on public.bookings for update to authenticated using(public.is_team()) with check(public.is_team());
create policy "admins delete bookings" on public.bookings for delete to authenticated using(public.is_admin());
create policy "public gallery" on public.gallery for select to anon,authenticated using(published=true or public.is_team());
create policy "admins manage gallery" on public.gallery for all to authenticated using(public.is_admin()) with check(public.is_admin());
insert into storage.buckets(id,name,public) values('service-images','service-images',true) on conflict do nothing;
create policy "public images" on storage.objects for select to anon,authenticated using(bucket_id='service-images');
create policy "team upload" on storage.objects for insert to authenticated with check(bucket_id='service-images' and public.is_team());
create policy "team edit images" on storage.objects for update to authenticated using(bucket_id='service-images' and public.is_team()) with check(bucket_id='service-images' and public.is_team());
create policy "team delete images" on storage.objects for delete to authenticated using(bucket_id='service-images' and public.is_team());
-- Invite team members through Supabase Auth, then assign each profile:
-- insert into public.profiles(id,full_name,role) select id,'Nitya','owner' from auth.users where email='OWNER_EMAIL';
-- Use role 'admin' or 'staff' for additional invited accounts.
