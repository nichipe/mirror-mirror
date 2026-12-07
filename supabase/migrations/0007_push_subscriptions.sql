-- Fase 5: notifica mattutina con il consiglio del giorno
-- Eseguire nel SQL Editor di Supabase dopo 0006. Si può rieseguire.
--
-- Una riga per dispositivo su cui la notifica è attiva. La posizione (arrotondata a ~1 km)
-- è l'ultima letta dal telefono quando si apre l'app, e serve solo per il meteo della
-- notifica: si cancella insieme all'iscrizione, o resta vuota se il permesso di posizione
-- viene revocato.

create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  lat         double precision check (lat between -90 and 90),
  lon         double precision check (lon between -180 and 180),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  last_sent_on date
);

create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

drop trigger if exists push_subscriptions_set_updated_at on public.push_subscriptions;
create trigger push_subscriptions_set_updated_at
  before update on public.push_subscriptions
  for each row execute function public.set_updated_at();

alter table public.push_subscriptions enable row level security;

drop policy if exists "Notifiche: lettura delle proprie" on public.push_subscriptions;
create policy "Notifiche: lettura delle proprie" on public.push_subscriptions
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Notifiche: inserimento delle proprie" on public.push_subscriptions;
create policy "Notifiche: inserimento delle proprie" on public.push_subscriptions
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Notifiche: modifica delle proprie" on public.push_subscriptions;
create policy "Notifiche: modifica delle proprie" on public.push_subscriptions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Notifiche: eliminazione delle proprie" on public.push_subscriptions;
create policy "Notifiche: eliminazione delle proprie" on public.push_subscriptions
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on table public.push_subscriptions to authenticated;
grant all on table public.push_subscriptions to service_role;
revoke all on table public.push_subscriptions from anon;

-- Il cron gira con la chiave segreta (service_role) e legge i dati di tutti gli utenti
-- per comporre i consigli: servono i permessi di lettura sulle tabelle coinvolte.
grant select on table public.items, public.outfits, public.outfit_items,
  public.wear_log, public.wear_log_items, public.suggestion_feedback to service_role;
