-- Fase 2: abbinamenti (outfit) e capi che li compongono
-- Eseguire nel SQL Editor di Supabase dopo 0003. Si può rieseguire.

-- ── Outfit ──────────────────────────────────────────────────────────────────
create table if not exists public.outfits (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  occasion    text check (char_length(occasion) <= 40),
  favorite    boolean not null default false,
  -- Editor con cui è stato composto: 'layers' (strati) o 'free' (libero)
  mode        text not null default 'layers' check (mode in ('layers', 'free')),
  notes       text check (char_length(notes) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists outfits_user_idx on public.outfits (user_id, created_at desc);

drop trigger if exists outfits_set_updated_at on public.outfits;
create trigger outfits_set_updated_at
  before update on public.outfits
  for each row execute function public.set_updated_at();

-- ── Capi dell'outfit, con la posizione nella composizione ───────────────────
-- x, y: centro del capo (0–1, rispetto a larghezza e altezza della tela 3:4)
-- w: larghezza del riquadro del capo (0–1 rispetto alla larghezza della tela)
-- z: ordine di sovrapposizione (più alto = davanti)
create table if not exists public.outfit_items (
  outfit_id  uuid not null references public.outfits (id) on delete cascade,
  item_id    uuid not null references public.items (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  x          real not null default 0.5 check (x between -0.5 and 1.5),
  y          real not null default 0.5 check (y between -0.5 and 1.5),
  w          real not null default 0.4 check (w between 0.05 and 1.5),
  z          smallint not null default 0,
  primary key (outfit_id, item_id)
);

create index if not exists outfit_items_item_idx on public.outfit_items (item_id);

-- ── Sicurezza ───────────────────────────────────────────────────────────────
alter table public.outfits enable row level security;
alter table public.outfit_items enable row level security;

drop policy if exists "Outfit: lettura dei propri" on public.outfits;
create policy "Outfit: lettura dei propri" on public.outfits
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Outfit: inserimento dei propri" on public.outfits;
create policy "Outfit: inserimento dei propri" on public.outfits
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Outfit: modifica dei propri" on public.outfits;
create policy "Outfit: modifica dei propri" on public.outfits
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Outfit: eliminazione dei propri" on public.outfits;
create policy "Outfit: eliminazione dei propri" on public.outfits
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Un capo si può aggiungere solo a un proprio outfit, e solo se il capo è proprio
drop policy if exists "Capi outfit: lettura dei propri" on public.outfit_items;
create policy "Capi outfit: lettura dei propri" on public.outfit_items
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Capi outfit: inserimento dei propri" on public.outfit_items;
create policy "Capi outfit: inserimento dei propri" on public.outfit_items
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.outfits o where o.id = outfit_id and o.user_id = (select auth.uid()))
    and exists (select 1 from public.items i where i.id = item_id and i.user_id = (select auth.uid()))
  );

drop policy if exists "Capi outfit: eliminazione dei propri" on public.outfit_items;
create policy "Capi outfit: eliminazione dei propri" on public.outfit_items
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on table public.outfits to authenticated;
grant select, insert, delete on table public.outfit_items to authenticated;
grant all on table public.outfits to service_role;
grant all on table public.outfit_items to service_role;
revoke all on table public.outfits from anon;
revoke all on table public.outfit_items from anon;
