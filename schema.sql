-- STEPHINTERIORS DATABASE SETUP
-- Run this complete script in Supabase Dashboard > SQL Editor.
-- It enables RLS on every application table. Never expose the service_role key in browser code.

create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  sort_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'PROJECT',
  description text not null default '',
  image_url text not null,
  storage_path text,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (char_length(customer_name) between 1 and 100),
  phone text not null check (char_length(phone) between 5 and 30),
  email text,
  service text not null,
  message text not null check (char_length(message) between 1 and 3000),
  status text not null default 'new' check (status in ('new','contacted','completed')),
  created_at timestamptz not null default now()
);

-- Helper checks the authenticated user's admin membership.
create or replace function public.is_stephinteriors_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

alter table public.admin_users enable row level security;
alter table public.services enable row level security;
alter table public.projects enable row level security;
alter table public.enquiries enable row level security;

-- Admin list: a signed-in user can only see their own admin membership.
drop policy if exists "Admins can read own membership" on public.admin_users;
create policy "Admins can read own membership" on public.admin_users
for select to authenticated using (user_id = (select auth.uid()));

-- Public can view published services/projects; only admins can manage them.
drop policy if exists "Public reads published services" on public.services;
create policy "Public reads published services" on public.services
for select to anon, authenticated using (is_published = true or public.is_stephinteriors_admin());
drop policy if exists "Admins manage services" on public.services;
create policy "Admins manage services" on public.services
for all to authenticated using (public.is_stephinteriors_admin()) with check (public.is_stephinteriors_admin());

drop policy if exists "Public reads published projects" on public.projects;
create policy "Public reads published projects" on public.projects
for select to anon, authenticated using (is_published = true or public.is_stephinteriors_admin());
drop policy if exists "Admins manage projects" on public.projects;
create policy "Admins manage projects" on public.projects
for all to authenticated using (public.is_stephinteriors_admin()) with check (public.is_stephinteriors_admin());

-- Visitors may submit enquiries but cannot read them. Only administrators can read/update/delete.
drop policy if exists "Anyone can submit an enquiry" on public.enquiries;
create policy "Anyone can submit an enquiry" on public.enquiries
for insert to anon, authenticated with check (
  char_length(customer_name) between 1 and 100
  and char_length(phone) between 5 and 30
  and char_length(message) between 1 and 3000
  and status = 'new'
);
drop policy if exists "Admins read enquiries" on public.enquiries;
create policy "Admins read enquiries" on public.enquiries
for select to authenticated using (public.is_stephinteriors_admin());
drop policy if exists "Admins update enquiries" on public.enquiries;
create policy "Admins update enquiries" on public.enquiries
for update to authenticated using (public.is_stephinteriors_admin()) with check (public.is_stephinteriors_admin());
drop policy if exists "Admins delete enquiries" on public.enquiries;
create policy "Admins delete enquiries" on public.enquiries
for delete to authenticated using (public.is_stephinteriors_admin());

-- Create public image bucket. Only admins may upload, change or delete files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('project-images', 'project-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "Public can view project images" on storage.objects;
create policy "Public can view project images" on storage.objects
for select to anon, authenticated using (bucket_id = 'project-images');
drop policy if exists "Admins upload project images" on storage.objects;
create policy "Admins upload project images" on storage.objects
for insert to authenticated with check (bucket_id = 'project-images' and public.is_stephinteriors_admin());
drop policy if exists "Admins update project images" on storage.objects;
create policy "Admins update project images" on storage.objects
for update to authenticated using (bucket_id = 'project-images' and public.is_stephinteriors_admin()) with check (bucket_id = 'project-images' and public.is_stephinteriors_admin());
drop policy if exists "Admins delete project images" on storage.objects;
create policy "Admins delete project images" on storage.objects
for delete to authenticated using (bucket_id = 'project-images' and public.is_stephinteriors_admin());

-- Seed starter services only when table is empty.
insert into public.services (title, description, sort_order)
select * from (values
 ('Living room interiors','TV consoles, feature walls, wall panels and complete living room styling.',1),
 ('Kitchen cabinets','Modern cabinetry, islands, countertops and practical kitchen fit-outs.',2),
 ('Bedroom interiors','Wardrobes, headboards, bedside units and calm bedroom spaces.',3),
 ('Ceilings & lighting','POP designs, ceiling details and coordinated lighting arrangements.',4),
 ('Curtains & blinds','Window treatments, curtain designs, blinds and finishing accessories.',5),
 ('Complete home interiors','Coordinated decoration and fit-out solutions for your entire property.',6)
) as seed(title,description,sort_order)
where not exists (select 1 from public.services);