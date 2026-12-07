-- Fase 1: capi dell'armadio + archivio foto
-- Eseguire nel SQL Editor di Supabase. Si può rieseguire.

-- ── Tabella capi ────────────────────────────────────────────────────────────
create table if not exists public.items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 80),
  category      text not null
                check (category in ('top', 'bottom', 'dress', 'outerwear', 'shoes', 'accessory')),
  subcategory   text check (char_length(subcategory) <= 40),
  colors        text[] not null default '{}',
  pattern       text check (char_length(pattern) <= 30),
  material      text check (char_length(material) <= 60),
  brand         text check (char_length(brand) <= 60),
  size          text check (char_length(size) <= 20),
  seasons       text[] not null default '{}',
  warmth        smallint not null default 3 check (warmth between 1 and 5),
  formality     smallint not null default 2 check (formality between 1 and 5),
  waterproof    boolean not null default false,
  price         numeric(10, 2) check (price >= 0),
  purchased_on  date,
  notes         text check (char_length(notes) <= 1000),
  photo_path    text,   -- foto originale (compressa)
  cutout_path   text,   -- foto senza sfondo, se disponibile
  thumb_path    text,   -- miniatura per gli elenchi
  favorite      boolean not null default false,
  archived_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists items_user_category_idx
  on public.items (user_id, category, created_at desc);

drop trigger if exists items_set_updated_at on public.items;
create trigger items_set_updated_at
  before update on public.items
  for each row execute function public.set_updated_at();

-- ── Sicurezza: ogni utente vede e modifica solo i propri capi ───────────────
alter table public.items enable row level security;

drop policy if exists "Capi: lettura dei propri" on public.items;
create policy "Capi: lettura dei propri" on public.items
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Capi: inserimento dei propri" on public.items;
create policy "Capi: inserimento dei propri" on public.items
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Capi: modifica dei propri" on public.items;
create policy "Capi: modifica dei propri" on public.items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Capi: eliminazione dei propri" on public.items;
create policy "Capi: eliminazione dei propri" on public.items
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on table public.items to authenticated;
grant all on table public.items to service_role;
revoke all on table public.items from anon;

-- ── Storage: bucket privato "wardrobe", file in <user_id>/<item_id>/... ─────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wardrobe', 'wardrobe', false, 10485760, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Wardrobe: lettura dei propri file" on storage.objects;
create policy "Wardrobe: lettura dei propri file" on storage.objects
  for select to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Wardrobe: caricamento dei propri file" on storage.objects;
create policy "Wardrobe: caricamento dei propri file" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Wardrobe: modifica dei propri file" on storage.objects;
create policy "Wardrobe: modifica dei propri file" on storage.objects
  for update to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Wardrobe: eliminazione dei propri file" on storage.objects;
create policy "Wardrobe: eliminazione dei propri file" on storage.objects
  for delete to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);
