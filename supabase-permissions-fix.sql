-- PrepPilot: repair missing Postgres table privileges (Supabase error 42501).
-- Run this once in Supabase Dashboard > SQL Editor using the project owner role.
-- RLS remains enabled and continues to isolate every row by auth.uid().

revoke all on table public.user_data from anon, public;
revoke all on table public.exam_documents from anon, public;
grant usage on schema public to authenticated;
grant select, insert, update on table public.user_data to authenticated;
grant select, insert, delete on table public.exam_documents to authenticated;
