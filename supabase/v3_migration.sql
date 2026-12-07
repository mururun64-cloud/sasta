-- Apply this file to an existing SASTA v2.5 Supabase project.
-- Back up your database first.
-- SASTA v3 membership approval, monthly dues, donations and receipt workflow
alter table public.profiles add column if not exists mobile_no text;
alter table public.profiles add column if not exists approval_status text not null default 'pending' check (approval_status in ('pending','approved','rejected'));
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('member','admin','super_admin'));

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.profiles where id=auth.uid() and role in ('admin','super_admin') and approval_status='approved');
$$;
create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.profiles where id=auth.uid() and role='super_admin' and approval_status='approved');
$$;

-- Refresh contact details and leave all new accounts pending administrator approval.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,email,full_name,mobile_no,approval_status,role)
  values(new.id,new.email,coalesce(new.raw_user_meta_data->>'full_name',''),coalesce(new.raw_user_meta_data->>'mobile_no',''),'pending','member');
  return new;
end; $$;

-- A member may update contact/profile fields, never their role or approval state.
drop policy if exists "profile self update" on public.profiles;
drop policy if exists "profile self read" on public.profiles;
create policy "profile self read" on public.profiles for select to authenticated using (id=auth.uid() or public.is_admin());
drop policy if exists "admins update profiles" on public.profiles;
create policy "admins update profiles" on public.profiles for update to authenticated
using (public.is_admin()) with check (public.is_admin() and (role <> 'super_admin' or public.is_super_admin()));

create table if not exists public.membership_payments (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 member_name text not null, amount numeric(12,2) not null check(amount>0), payment_month text not null,
 payment_method text not null default 'Bank transfer', reference_no text, proof_url text,
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 receipt_no text unique, approved_at timestamptz, approved_by uuid references auth.users(id), created_at timestamptz not null default now(),
 unique(user_id,payment_month)
);
alter table public.membership_payments enable row level security;
drop policy if exists "member views own membership payments" on public.membership_payments;
create policy "member views own membership payments" on public.membership_payments for select to authenticated using(user_id=auth.uid() or public.is_admin());
drop policy if exists "member submits own membership payments" on public.membership_payments;
create policy "member submits own membership payments" on public.membership_payments for insert to authenticated with check(user_id=auth.uid() and status='pending' and receipt_no is null);
drop policy if exists "admins manage membership payments" on public.membership_payments;
create policy "admins manage membership payments" on public.membership_payments for all to authenticated using(public.is_admin()) with check(public.is_admin());

create table if not exists public.sasta_donations (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 donor_name text not null, amount numeric(12,2) not null check(amount>0), purpose text not null default 'General donation',
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 show_public boolean not null default false, receipt_no text unique, approved_at timestamptz, approved_by uuid references auth.users(id),
 created_at timestamptz not null default now()
);
alter table public.sasta_donations enable row level security;
drop policy if exists "donors read own and public approved donations" on public.sasta_donations;
create policy "donors read own and public approved donations" on public.sasta_donations for select to authenticated
using(user_id=auth.uid() or (status='approved' and show_public=true) or public.is_admin());
drop policy if exists "members submit donations" on public.sasta_donations;
create policy "members submit donations" on public.sasta_donations for insert to authenticated
with check(user_id=auth.uid() and status='pending' and show_public=false and receipt_no is null);
drop policy if exists "admins manage donations" on public.sasta_donations;
create policy "admins manage donations" on public.sasta_donations for all to authenticated using(public.is_admin()) with check(public.is_admin());

-- Publicly displayed donation totals are limited to approved, opted-in entries.

-- Enforce mobile number shape and reserve role changes for the Super Admin.
alter table public.profiles drop constraint if exists profiles_mobile_no_format;
alter table public.profiles add constraint profiles_mobile_no_format
 check (mobile_no is null or mobile_no ~ '^\+?[0-9][0-9 -]{7,17}$');
create or replace function public.protect_profile_role()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.role is distinct from old.role and not public.is_super_admin() then
   raise exception 'Only the Super Admin can change administrator roles';
 end if;
 return new;
end; $$;
drop trigger if exists protect_profile_role_before_update on public.profiles;
create trigger protect_profile_role_before_update before update on public.profiles
for each row execute function public.protect_profile_role();
