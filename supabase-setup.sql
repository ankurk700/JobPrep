-- PrepPilot v2: run the entire script in Supabase Dashboard > SQL Editor.
-- This stores all tracker records in one private per-user JSON row and documents in private Storage.
create table if not exists public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.user_data enable row level security;
drop policy if exists "Users can read their own PrepPilot data" on public.user_data;
drop policy if exists "Users can insert their own PrepPilot data" on public.user_data;
drop policy if exists "Users can update their own PrepPilot data" on public.user_data;
create policy "Users can read their own PrepPilot data" on public.user_data for select to authenticated using (auth.uid() = user_id);
create policy "Users can insert their own PrepPilot data" on public.user_data for insert to authenticated with check (auth.uid() = user_id);
create policy "Users can update their own PrepPilot data" on public.user_data for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.exam_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_id text not null,
  exam_name text not null,
  document_type text not null,
  file_name text not null,
  storage_path text not null unique,
  created_at timestamptz not null default now()
);
alter table public.exam_documents enable row level security;
drop policy if exists "Users can view their own exam documents" on public.exam_documents;
drop policy if exists "Users can add their own exam documents" on public.exam_documents;
drop policy if exists "Users can delete their own exam documents" on public.exam_documents;
create policy "Users can view their own exam documents" on public.exam_documents for select to authenticated using (auth.uid() = user_id);
create policy "Users can add their own exam documents" on public.exam_documents for insert to authenticated with check (auth.uid() = user_id);
create policy "Users can delete their own exam documents" on public.exam_documents for delete to authenticated using (auth.uid() = user_id);

-- Table privileges are separate from RLS policies. Grant only the operations
-- PrepPilot needs to the authenticated role; RLS still restricts each row to auth.uid().
revoke all on table public.user_data from anon, public;
revoke all on table public.exam_documents from anon, public;
grant usage on schema public to authenticated;
grant select, insert, update on table public.user_data to authenticated;
grant select, insert, delete on table public.exam_documents to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('admit-cards', 'admit-cards', false, 12582912, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do update set public = false, file_size_limit = 12582912, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "Users can view own PrepPilot uploads" on storage.objects;
drop policy if exists "Users can upload own PrepPilot files" on storage.objects;
drop policy if exists "Users can delete own PrepPilot files" on storage.objects;
create policy "Users can view own PrepPilot uploads" on storage.objects for select to authenticated using (bucket_id = 'admit-cards' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users can upload own PrepPilot files" on storage.objects for insert to authenticated with check (bucket_id = 'admit-cards' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users can delete own PrepPilot files" on storage.objects for delete to authenticated using (bucket_id = 'admit-cards' and (storage.foldername(name))[1] = auth.uid()::text);
