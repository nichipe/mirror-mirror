-- Fase 4: riscontri sui consigli del giorno ("Scarta"), usati per migliorare i consigli futuri
-- Eseguire nel SQL Editor di Supabase dopo 0005. Si può rieseguire.

create table if not exists public.suggestion_feedback (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day         date not null,
  -- Capi della combinazione proposta (gli id restano anche se un capo viene eliminato)
  item_ids    uuid[] not null check (cardinality(item_ids) between 1 and 30),
  verdict     text not null default 'rejected' check (verdict in ('rejected')),
  created_at  timestamptz not null default now()
);

create index if not exists suggestion_feedback_user_day_idx on public.suggestion_feedback (user_id, day desc);

alter table public.suggestion_feedback enable row level security;

drop policy if exists "Riscontri: lettura dei propri" on public.suggestion_feedback;
create policy "Riscontri: lettura dei propri" on public.suggestion_feedback
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Riscontri: inserimento dei propri" on public.suggestion_feedback;
create policy "Riscontri: inserimento dei propri" on public.suggestion_feedback
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Riscontri: eliminazione dei propri" on public.suggestion_feedback;
create policy "Riscontri: eliminazione dei propri" on public.suggestion_feedback
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, delete on table public.suggestion_feedback to authenticated;
grant all on table public.suggestion_feedback to service_role;
revoke all on table public.suggestion_feedback from anon;
