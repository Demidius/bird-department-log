-- Indexes for the foreign keys that had none (Supabase advisor, architecture review 23.12.2026). Nothing else changes.
create index if not exists app_settings_updated_by_idx on public.app_settings (updated_by);
create index if not exists card_tags_created_by_idx on public.card_tags (created_by);
create index if not exists comments_created_by_idx on public.comments (created_by);
create index if not exists drugs_created_by_idx on public.drugs (created_by);
create index if not exists feedback_alerts_user_idx on public.feedback_alerts (user_id);
create index if not exists feedback_comments_created_by_idx on public.feedback_comments (created_by);
create index if not exists feedback_tasks_created_by_idx on public.feedback_tasks (created_by);
create index if not exists report_subs_created_by_idx on public.report_subs (created_by);
