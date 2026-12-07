-- Fase 3: diario "cosa ho indossato" (un registro per giorno) e statistiche di utilizzo
-- Eseguire nel SQL Editor di Supabase dopo 0004. Si può rieseguire.

-- ── Giorni registrati ───────────────────────────────────────────────────────
create table if not exists public.wear_log (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  worn_on     date not null,
  -- Outfit da cui è partita la scelta (facoltativo: i capi possono essere scelti uno per uno)
  outfit_id   uuid references public.outfits (id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (user_id, worn_on)
);

-- ── Capi indossati quel giorno ──────────────────────────────────────────────
create table if not exists public.wear_log_items (
  wear_id  uuid not null references public.wear_log (id) on delete cascade,
  item_id  uuid not null references public.items (id) on delete cascade,
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  primary key (wear_id, item_id)
);

create index if not exists wear_log_items_item_idx on public.wear_log_items (item_id);

-- ── Sicurezza ───────────────────────────────────────────────────────────────
alter table public.wear_log enable row level security;
alter table public.wear_log_items enable row level security;

drop policy if exists "Diario: lettura dei propri" on public.wear_log;
create policy "Diario: lettura dei propri" on public.wear_log
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Diario: inserimento dei propri" on public.wear_log;
create policy "Diario: inserimento dei propri" on public.wear_log
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (outfit_id is null
         or exists (select 1 from public.outfits o where o.id = outfit_id and o.user_id = (select auth.uid())))
  );

drop policy if exists "Diario: eliminazione dei propri" on public.wear_log;
create policy "Diario: eliminazione dei propri" on public.wear_log
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Capi diario: lettura dei propri" on public.wear_log_items;
create policy "Capi diario: lettura dei propri" on public.wear_log_items
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Capi diario: inserimento dei propri" on public.wear_log_items;
create policy "Capi diario: inserimento dei propri" on public.wear_log_items
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.wear_log w where w.id = wear_id and w.user_id = (select auth.uid()))
    and exists (select 1 from public.items i where i.id = item_id and i.user_id = (select auth.uid()))
  );

drop policy if exists "Capi diario: eliminazione dei propri" on public.wear_log_items;
create policy "Capi diario: eliminazione dei propri" on public.wear_log_items
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, delete on table public.wear_log to authenticated;
grant select, insert, delete on table public.wear_log_items to authenticated;
grant all on table public.wear_log to service_role;
grant all on table public.wear_log_items to service_role;
revoke all on table public.wear_log from anon;
revoke all on table public.wear_log_items from anon;

-- ── Registrazione di un giorno, in un'unica operazione ──────────────────────
-- Sostituisce l'eventuale registrazione dello stesso giorno. Gira con i permessi
-- dell'utente (security invoker), quindi valgono le regole qui sopra.
create or replace function public.log_wear(p_worn_on date, p_outfit_id uuid, p_item_ids uuid[])
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_item_ids is null or cardinality(p_item_ids) = 0 then
    raise exception 'Scegli almeno un capo';
  end if;
  if p_worn_on > current_date + 1 then
    raise exception 'Data non valida';
  end if;

  delete from public.wear_log where user_id = auth.uid() and worn_on = p_worn_on;

  insert into public.wear_log (worn_on, outfit_id)
  values (p_worn_on, p_outfit_id)
  returning id into v_id;

  insert into public.wear_log_items (wear_id, item_id)
  select distinct v_id, unnest(p_item_ids);

  return v_id;
end;
$$;

revoke all on function public.log_wear(date, uuid, uuid[]) from public, anon;
grant execute on function public.log_wear(date, uuid, uuid[]) to authenticated;

-- ── Statistiche per capo: quante volte e l'ultima volta che è stato indossato ─
create or replace view public.item_wear_stats
with (security_invoker = true) as
select wli.item_id,
       count(*)::int    as wear_count,
       max(wl.worn_on)  as last_worn_on
from public.wear_log_items wli
join public.wear_log wl on wl.id = wli.wear_id
group by wli.item_id;

grant select on public.item_wear_stats to authenticated;
revoke all on public.item_wear_stats from anon;
