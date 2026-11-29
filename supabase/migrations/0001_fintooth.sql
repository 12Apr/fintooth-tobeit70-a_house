-- FinTooth: schema + RLS + Storage + Realtime. Run once in Supabase SQL Editor (re-runnable).
-- All writes go through Next.js server actions (server-side DB connection). Browsers get read-only RLS access to a few rows.
create extension if not exists btree_gist;
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text, full_name text, avatar_url text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
alter table public.profiles add column if not exists app_role text not null default 'patient';
alter table public.profiles add column if not exists onboarded_at timestamptz;
do $$ begin alter table public.profiles add constraint profiles_app_role_check check (app_role in ('patient','doctor','admin'));
exception when duplicate_object then null; end $$;

create table if not exists public.doctor_profiles (
  id uuid primary key references public.profiles(id) on delete cascade,
  license_number text, specialty text,
  experience_years integer check (experience_years between 0 and 70),
  experience_text text, education text, bio text,
  status text not null default 'incomplete' check (status in ('incomplete','pending','approved','rejected')),
  rejected_reason text, reviewed_by uuid references public.profiles(id), reviewed_at timestamptz,
  rating_avg numeric(3,2) not null default 0, review_count integer not null default 0,
  slot_minutes integer not null default 30 check (slot_minutes in (15,20,30,45,60)),
  created_at timestamptz not null default now());
create index if not exists doctor_profiles_status_idx on public.doctor_profiles(status);

create table if not exists public.doctor_availability (
  doctor_id uuid not null references public.doctor_profiles(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null, end_time time not null check (end_time > start_time),
  primary key (doctor_id, weekday));

-- personal/medical fields live AES-256-GCM encrypted in data_enc (key only on the Next.js server)
create table if not exists public.passports (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  data_enc text not null, last_dental_check date, insurance_reset_date date,
  avatar_path text, insurance_card_path text, updated_at timestamptz not null default now());

create table if not exists public.teeth_customs (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  customs jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());

create table if not exists public.symptom_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  zone smallint not null check (zone between 1 and 6), tooth_number smallint,
  symptoms text[] not null default '{}', pain smallint not null check (pain between 0 and 10),
  note text, customs jsonb not null default '{}'::jsonb, created_at timestamptz not null default now());
create index if not exists symptom_reports_user_idx on public.symptom_reports(user_id, created_at desc);

create table if not exists public.treatment_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  tooth_number smallint not null, category text not null check (category in ('medical','cosmetic')),
  title text not null, diagnosis text, performed_at date not null default current_date,
  clinic_name text, dentist_name text, status text not null default 'Done' check (status in ('Done','Pending')),
  before_note text, after_note text, components jsonb not null default '[]'::jsonb,
  total_cost numeric(10,2) not null default 0, created_at timestamptz not null default now());
create index if not exists treatment_records_user_idx on public.treatment_records(user_id, tooth_number);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  doctor_id uuid not null references public.doctor_profiles(id) on delete cascade,
  starts_at timestamptz not null, ends_at timestamptz not null check (ends_at > starts_at),
  status text not null default 'booked' check (status in ('booked','completed','cancelled')),
  reason text, ended_at timestamptz, patient_gcal_event_id text, doctor_gcal_event_id text,
  created_at timestamptz not null default now());
create index if not exists appointments_patient_idx on public.appointments(patient_id, starts_at);
create index if not exists appointments_doctor_idx on public.appointments(doctor_id, starts_at);
do $$ begin alter table public.appointments add constraint appointments_doctor_no_overlap
  exclude using gist (doctor_id with =, tstzrange(starts_at, ends_at, '[)') with &&) where (status <> 'cancelled');
exception when duplicate_object then null; end $$;
do $$ begin alter table public.appointments add constraint appointments_patient_no_overlap
  exclude using gist (patient_id with =, tstzrange(starts_at, ends_at, '[)') with &&) where (status <> 'cancelled');
exception when duplicate_object then null; end $$;

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('text','image','video','diagram','passport','system')),
  body text check (char_length(body) <= 4000), media_path text, meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now());
create index if not exists messages_appt_idx on public.messages(appointment_id, created_at);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references public.appointments(id) on delete cascade,
  patient_id uuid not null references public.profiles(id) on delete cascade,
  doctor_id uuid not null references public.doctor_profiles(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5), comment text check (char_length(comment) <= 1000),
  created_at timestamptz not null default now());
create index if not exists reviews_doctor_idx on public.reviews(doctor_id, created_at desc);

create table if not exists public.google_tokens (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  refresh_token_enc text not null, scopes text, updated_at timestamptz not null default now());

create table if not exists public.passport_access_log (
  id bigint generated always as identity primary key,
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  doctor_id uuid not null, patient_id uuid not null, accessed_at timestamptz not null default now());

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare v_type text := coalesce(new.raw_user_meta_data->>'account_type','patient'); v_lic text;
begin
  if v_type not in ('patient','doctor') then v_type := 'patient'; end if; -- admin can never be self-assigned
  insert into public.profiles(id, email, full_name, avatar_url, app_role)
  values (new.id, new.email, left(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),120),
          new.raw_user_meta_data->>'avatar_url', v_type) on conflict (id) do nothing;
  if v_type = 'doctor' then
    v_lic := nullif(left(trim(coalesce(new.raw_user_meta_data->>'license_number','')),32),'');
    insert into public.doctor_profiles(id, license_number, status)
    values (new.id, v_lic, case when v_lic is null then 'incomplete' else 'pending' end) on conflict (id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.protect_profile_columns() returns trigger language plpgsql as $$
begin
  if current_user in ('anon','authenticated') then
    if tg_op = 'INSERT' then new.app_role := 'patient'; new.onboarded_at := null;
    else new.app_role := old.app_role; new.onboarded_at := old.onboarded_at; end if;
  end if; return new;
end $$;
drop trigger if exists protect_profile_columns on public.profiles;
create trigger protect_profile_columns before insert or update on public.profiles for each row execute function public.protect_profile_columns();

create or replace function public.validate_review() returns trigger language plpgsql security definer set search_path = public as $$
declare a public.appointments;
begin
  select * into a from public.appointments where id = new.appointment_id;
  if a.id is null or a.status <> 'completed' or a.patient_id <> new.patient_id or a.doctor_id <> new.doctor_id then raise exception 'review not allowed'; end if;
  return new;
end $$;
drop trigger if exists validate_review on public.reviews;
create trigger validate_review before insert on public.reviews for each row execute function public.validate_review();

create or replace function public.refresh_doctor_rating() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.doctor_profiles d set
    rating_avg = coalesce((select round(avg(rating)::numeric,2) from public.reviews r where r.doctor_id = new.doctor_id),0),
    review_count = (select count(*) from public.reviews r where r.doctor_id = new.doctor_id)
  where d.id = new.doctor_id; return new;
end $$;
drop trigger if exists refresh_doctor_rating on public.reviews;
create trigger refresh_doctor_rating after insert or update on public.reviews for each row execute function public.refresh_doctor_rating();

-- RLS: deny-by-default for browser roles
alter table public.profiles enable row level security; alter table public.doctor_profiles enable row level security;
alter table public.doctor_availability enable row level security; alter table public.passports enable row level security;
alter table public.teeth_customs enable row level security; alter table public.symptom_reports enable row level security;
alter table public.treatment_records enable row level security; alter table public.appointments enable row level security;
alter table public.messages enable row level security; alter table public.reviews enable row level security;
alter table public.google_tokens enable row level security; alter table public.passport_access_log enable row level security;
revoke all on public.doctor_profiles, public.doctor_availability, public.passports, public.teeth_customs, public.symptom_reports,
  public.treatment_records, public.reviews, public.google_tokens, public.passport_access_log from anon, authenticated;
revoke all on public.appointments, public.messages from anon, authenticated;
grant select on public.appointments, public.messages to authenticated;

drop policy if exists ft_appointments_participant_read on public.appointments;
create policy ft_appointments_participant_read on public.appointments for select to authenticated using (auth.uid() in (patient_id, doctor_id));
drop policy if exists ft_messages_participant_read on public.messages;
create policy ft_messages_participant_read on public.messages for select to authenticated
  using (exists (select 1 from public.appointments a where a.id = messages.appointment_id and auth.uid() in (a.patient_id, a.doctor_id)));
drop policy if exists ft_profiles_self_read on public.profiles;
create policy ft_profiles_self_read on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists ft_profiles_counterpart_read on public.profiles;
create policy ft_profiles_counterpart_read on public.profiles for select to authenticated
  using (exists (select 1 from public.appointments a where (a.patient_id = auth.uid() and a.doctor_id = profiles.id) or (a.doctor_id = auth.uid() and a.patient_id = profiles.id)));

-- Realtime (chat rows + private WebRTC signalling channel "call:<appointment_id>")
do $$ begin alter publication supabase_realtime add table public.messages; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.appointments; exception when duplicate_object then null; end $$;
drop policy if exists ft_call_read on realtime.messages;
create policy ft_call_read on realtime.messages for select to authenticated using (realtime.topic() like 'call:%' and exists (
  select 1 from public.appointments a where a.id::text = split_part(realtime.topic(), ':', 2) and auth.uid() in (a.patient_id, a.doctor_id) and a.status = 'booked'));
drop policy if exists ft_call_write on realtime.messages;
create policy ft_call_write on realtime.messages for insert to authenticated with check (realtime.topic() like 'call:%' and exists (
  select 1 from public.appointments a where a.id::text = split_part(realtime.topic(), ':', 2) and auth.uid() in (a.patient_id, a.doctor_id) and a.status = 'booked'));

-- Storage: all buckets private
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
 ('passport-avatars','passport-avatars',false,3145728,array['image/jpeg','image/png','image/webp']),
 ('insurance-cards','insurance-cards',false,5242880,array['image/jpeg','image/png','image/webp']),
 ('consult-media','consult-media',false,52428800,array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public=false, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists ft_avatar_owner on storage.objects;
create policy ft_avatar_owner on storage.objects for all to authenticated
  using (bucket_id='passport-avatars' and (storage.foldername(name))[1]=auth.uid()::text)
  with check (bucket_id='passport-avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists ft_avatar_doctor_read on storage.objects;
create policy ft_avatar_doctor_read on storage.objects for select to authenticated using (bucket_id='passport-avatars' and exists (
  select 1 from public.appointments a where a.doctor_id=auth.uid() and a.patient_id::text=(storage.foldername(name))[1] and a.status='booked'
   and now() between a.starts_at - interval '15 minutes' and a.ends_at + interval '2 hours'));
drop policy if exists ft_card_owner on storage.objects;
create policy ft_card_owner on storage.objects for all to authenticated
  using (bucket_id='insurance-cards' and (storage.foldername(name))[1]=auth.uid()::text)
  with check (bucket_id='insurance-cards' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists ft_media_read on storage.objects;
create policy ft_media_read on storage.objects for select to authenticated using (bucket_id='consult-media' and exists (
  select 1 from public.appointments a where a.id::text=(storage.foldername(name))[1] and auth.uid() in (a.patient_id, a.doctor_id)));
drop policy if exists ft_media_insert on storage.objects;
create policy ft_media_insert on storage.objects for insert to authenticated with check (bucket_id='consult-media' and (storage.foldername(name))[2]=auth.uid()::text and exists (
  select 1 from public.appointments a where a.id::text=(storage.foldername(name))[1] and auth.uid() in (a.patient_id, a.doctor_id) and a.status='booked'));

-- First admin (run manually): update public.profiles set app_role='admin' where email='you@example.com';
