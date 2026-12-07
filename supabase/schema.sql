-- SASTA membership portal schema
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'member' check (role in ('member','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.membership_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  application_no text unique not null default ('SASTA-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10))),
  membership_no text unique,
  full_name text not null,
  ic_passport text not null,
  place_of_birth text,
  residential_address text not null,
  mobile_no text not null,
  email text not null,
  profession text,
  office_address text,
  office_phone text,
  position text,
  origin_gurusamy text,
  current_gurusamy text,
  society_name text,
  declaration_accepted boolean not null default false,
  signature_name text,
  signature_date date,
  reason_changing_gurusamy text,
  yatra_years text,
  periya_pathai_yatras text,
  pamba_yatras text,
  makara_jyothi_darshans text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_notes text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,email,full_name)
  values(new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name',''));
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.membership_applications enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.profiles where id=auth.uid() and role='admin');
$$;

create policy "profile self read" on public.profiles for select using (id=auth.uid() or public.is_admin());
create policy "profile self update" on public.profiles for update using (id=auth.uid()) with check (id=auth.uid() and role='member');
create policy "applications own read" on public.membership_applications for select using (user_id=auth.uid() or public.is_admin());
create policy "applications own insert" on public.membership_applications for insert with check (user_id=auth.uid() and status='pending' and declaration_accepted=true);
create policy "applications admin update" on public.membership_applications for update using (public.is_admin()) with check (public.is_admin());
create policy "renewals own read" on public.membership_renewals for select using (
  exists(select 1 from public.membership_applications a where a.id=application_id and (a.user_id=auth.uid() or public.is_admin()))
);



-- Devotee community features: Poojai/events, RSVP and announcements.
create table if not exists public.sasta_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_type text not null default 'Poojai',
  description text,
  event_date date not null,
  event_time text,
  venue text not null,
  address text,
  published boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.sasta_event_rsvps (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.sasta_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(event_id,user_id)
);
create table if not exists public.sasta_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'Announcement',
  body text not null,
  attachment_url text,
  published boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.sasta_events enable row level security;
alter table public.sasta_event_rsvps enable row level security;
alter table public.sasta_announcements enable row level security;

drop policy if exists "published events visible to authenticated" on public.sasta_events;
create policy "published events visible to authenticated" on public.sasta_events
for select to authenticated using (published=true or public.is_admin());
create policy "admins manage events" on public.sasta_events
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "devotee creates own RSVP" on public.sasta_event_rsvps;
create policy "devotee creates own RSVP" on public.sasta_event_rsvps
for insert to authenticated with check (user_id=auth.uid());
create policy "devotee reads own RSVP" on public.sasta_event_rsvps
for select to authenticated using (user_id=auth.uid() or public.is_admin());
create policy "devotee cancels own RSVP" on public.sasta_event_rsvps
for delete to authenticated using (user_id=auth.uid() or public.is_admin());

drop policy if exists "published announcements visible to authenticated" on public.sasta_announcements;
create policy "published announcements visible to authenticated" on public.sasta_announcements
for select to authenticated using (published=true or public.is_admin());
create policy "admins manage announcements" on public.sasta_announcements
for all to authenticated using (public.is_admin()) with check (public.is_admin());


-- Dedicated Guru Swamy recognition directory
create table if not exists public.sasta_guruswamy_profiles (
  id uuid primary key default gen_random_uuid(),
  guru_name text not null,
  honorific_title text not null,
  title_conferred_by text not null,
  title_conferred_date date,
  title_conferred_location text,
  spiritual_lineage text,
  years_perum_pathai integer check (years_perum_pathai is null or years_perum_pathai >= 0),
  years_sirum_pathai integer check (years_sirum_pathai is null or years_sirum_pathai >= 0),
  total_mala_dharanam integer check (total_mala_dharanam is null or total_mala_dharanam >= 0),
  total_sabarimala_yatras integer check (total_sabarimala_yatras is null or total_sabarimala_yatras >= 0),
  devotees_guided integer check (devotees_guided is null or devotees_guided >= 0),
  biography text,
  photo_url text,
  featured boolean not null default false,
  published boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.sasta_guruswamy_profiles enable row level security;
drop policy if exists "published Guru Swamy profiles visible to devotees" on public.sasta_guruswamy_profiles;
create policy "published Guru Swamy profiles visible to devotees" on public.sasta_guruswamy_profiles
for select to authenticated using (published=true or public.is_admin());
drop policy if exists "admins manage Guru Swamy profiles" on public.sasta_guruswamy_profiles;
create policy "admins manage Guru Swamy profiles" on public.sasta_guruswamy_profiles
for all to authenticated using (public.is_admin()) with check (public.is_admin());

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
-- SASTA v4: application editing, proof uploads, official receipts, donations and Guru Swamy workflow.
-- Run in Supabase SQL Editor after the existing schema.sql / v3 migration.

-- Applications: members may revise or remove only rejected submissions; admins may manage all.
drop policy if exists "applications own update rejected" on public.membership_applications;
drop policy if exists "applications own delete rejected" on public.membership_applications;
drop policy if exists "applications admin delete" on public.membership_applications;
create policy "applications own update rejected" on public.membership_applications
for update to authenticated
using (user_id = auth.uid() and status = 'rejected')
with check (user_id = auth.uid() and status = 'pending' and declaration_accepted = true);
create policy "applications own delete rejected" on public.membership_applications
for delete to authenticated
using (user_id = auth.uid() and status = 'rejected');
create policy "applications admin delete" on public.membership_applications
for delete to authenticated using (public.is_admin());

-- Private file storage. Object names must begin with the authenticated user's UUID.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sasta-payment-proofs', 'sasta-payment-proofs', false, 5242880,
        array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false, file_size_limit=5242880,
  allowed_mime_types=array['application/pdf','image/jpeg','image/png','image/webp'];

drop policy if exists "SASTA members upload own proofs" on storage.objects;
drop policy if exists "SASTA members and admins read proofs" on storage.objects;
drop policy if exists "SASTA admins delete proofs" on storage.objects;
create policy "SASTA members upload own proofs" on storage.objects
for insert to authenticated
with check (bucket_id='sasta-payment-proofs' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "SASTA members and admins read proofs" on storage.objects
for select to authenticated
using (bucket_id='sasta-payment-proofs' and ((storage.foldername(name))[1]=auth.uid()::text or public.is_admin()));
create policy "SASTA admins delete proofs" on storage.objects
for delete to authenticated
using (bucket_id='sasta-payment-proofs' and public.is_admin());

-- Membership and donation payment details.
alter table public.membership_payments add column if not exists proof_path text;
alter table public.membership_payments add column if not exists payer_contact text;
alter table public.membership_payments add column if not exists payer_email text;
alter table public.membership_payments add column if not exists email_sent_at timestamptz;

alter table public.sasta_donations add column if not exists contact_no text;
alter table public.sasta_donations add column if not exists donor_email text;
alter table public.sasta_donations add column if not exists payment_method text not null default 'Cash';
alter table public.sasta_donations add column if not exists reference_no text;
alter table public.sasta_donations add column if not exists proof_path text;
alter table public.sasta_donations add column if not exists email_sent_at timestamptz;
alter table public.sasta_donations drop constraint if exists sasta_donations_payment_method_check;
alter table public.sasta_donations add constraint sasta_donations_payment_method_check
check (payment_method in ('Cash','Cheque','Online transfer'));

-- Extend Guru Swamy profiles. Existing published profiles are marked approved for continuity.
alter table public.sasta_guruswamy_profiles add column if not exists guru_contact_no text;
alter table public.sasta_guruswamy_profiles add column if not exists status text not null default 'pending';
alter table public.sasta_guruswamy_profiles drop constraint if exists sasta_guruswamy_profiles_status_check;
alter table public.sasta_guruswamy_profiles add constraint sasta_guruswamy_profiles_status_check
check (status in ('pending','approved','rejected'));
update public.sasta_guruswamy_profiles set status='approved' where published=true and status='pending';
update public.sasta_guruswamy_profiles set published=(status='approved');

-- Monthly receipt sequence, separately counted for membership receipts and donation receipts.
create table if not exists public.sasta_receipt_counters (
  receipt_type text not null check (receipt_type in ('membership','donation')),
  receipt_month text not null check (receipt_month ~ '^20[0-9]{2}(0[1-9]|1[0-2])$'),
  last_number bigint not null default 0 check (last_number >= 0),
  primary key (receipt_type, receipt_month)
);
alter table public.sasta_receipt_counters enable row level security;

create or replace function public.next_sasta_receipt_number(p_type text, p_for_date date default current_date)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_month text;
  v_next bigint;
  v_prefix text;
begin
  if not public.is_admin() then
    raise exception 'Only an approved SASTA administrator can issue receipts';
  end if;
  if p_type not in ('membership','donation') then
    raise exception 'Invalid receipt type';
  end if;
  v_month := to_char(coalesce(p_for_date, current_date), 'YYYYMM');
  insert into public.sasta_receipt_counters(receipt_type, receipt_month, last_number)
  values (p_type, v_month, 1)
  on conflict (receipt_type, receipt_month)
  do update set last_number = public.sasta_receipt_counters.last_number + 1
  returning last_number into v_next;
  v_prefix := case when p_type='membership' then 'SASTA-MR' else 'SASTA-DR' end;
  return v_prefix || '-' || v_month || '-' || lpad(v_next::text, 5, '0');
end;
$$;
revoke all on function public.next_sasta_receipt_number(text,date) from public;
grant execute on function public.next_sasta_receipt_number(text,date) to authenticated;

-- Keep the existing member-submission policies but make sure the new columns remain member-owned.
-- Receipt numbers, approvals, and email timestamps remain admin-controlled by the existing admin policies.
