-- Più materiali per capo: la colonna `material` (testo singolo) diventa `materials` (elenco).
-- Eseguire nel SQL Editor di Supabase. Si può rieseguire.

alter table public.items
  add column if not exists materials text[] not null default '{}';

-- Copia il materiale esistente nel nuovo elenco, poi elimina la vecchia colonna
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'items' and column_name = 'material'
  ) then
    update public.items
      set materials = array[trim(material)]
      where material is not null and trim(material) <> '' and materials = '{}';
    alter table public.items drop column material;
  end if;
end $$;

alter table public.items drop constraint if exists items_materials_check;
alter table public.items add constraint items_materials_check
  check (cardinality(materials) <= 5);
