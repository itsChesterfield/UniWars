-- FEA-139: Index für den Fremdschlüssel plan_block.fach_id (Supabase-Advisor „unindexed foreign key“).
-- Beschleunigt „on delete set null“, wenn ein Fach gelöscht wird.
create index if not exists plan_block_fach_idx on public.plan_block (fach_id) where fach_id is not null;
