-- Permessi espliciti sulla tabella profiles.
-- Alcuni progetti Supabase non concedono più in automatico i permessi sulle nuove tabelle
-- ai ruoli dell'API: senza questi grant la lettura del profilo fallisce anche con RLS corretta.
-- Lo script si può eseguire più volte.

grant usage on schema public to anon, authenticated, service_role;

-- Utenti autenticati: leggono e modificano solo il proprio profilo (lo garantiscono le policy RLS).
grant select, update on table public.profiles to authenticated;

-- Server (chiave segreta): accesso completo, usato per login con username e riparazione profili.
grant all on table public.profiles to service_role;

-- Gli utenti anonimi non devono leggere i profili.
revoke all on table public.profiles from anon;
