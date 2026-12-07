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
