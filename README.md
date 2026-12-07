# Mirror Mirror

PWA per organizzare il guardaroba, creare abbinamenti e ricevere l'outfit del giorno.
Next.js 16 · Tailwind CSS 4 · Supabase · Vercel. Roadmap in [ROADMAP.md](ROADMAP.md).

## Struttura

```
src/
  proxy.ts                 # protegge le route e rinnova la sessione Supabase
  app/
    (auth)/login, signup   # login con username o email + password, registrazione
    (auth)/actions.ts      # server action: login, signup, logout
    auth/confirm/route.ts  # destinazione dei link nelle email di Supabase
    (app)/                 # area riservata con tab bar: Oggi, Armadio, Outfit, Profilo
    manifest.ts            # manifest PWA
  lib/supabase/            # client browser, server, proxy e admin
  lib/auth.ts              # getCurrentProfile()
supabase/migrations/       # schema SQL (da eseguire su Supabase)
public/sw.js, public/icons # service worker e icone (rigenerabili con scripts/generate-icons.mjs)
```

## 1. Supabase

1. Crea un progetto su [supabase.com](https://supabase.com) (regione EU, es. Frankfurt).
2. **SQL Editor** → incolla ed esegui [`supabase/migrations/0001_profiles.sql`](supabase/migrations/0001_profiles.sql).
3. **Authentication → Sign In / Providers → Email**: lascia attivo il provider Email.
   *Confirm email* attivo è consigliato (ma puoi disattivarlo durante lo sviluppo).
4. **Authentication → URL Configuration**:
   - Site URL: `http://localhost:3000` (poi l'URL di Vercel)
   - Redirect URLs: `http://localhost:3000/**` e `https://<tuo-progetto>.vercel.app/**`
5. **Authentication → Emails → Confirm signup**: sostituisci il link con
   ```html
   <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/">Conferma il tuo account</a>
   ```
   Così la conferma funziona anche se apri la mail su un altro dispositivo o browser.
6. **Project Settings → API Keys**: copia URL, *publishable key* e *secret key*.

> Le email di default di Supabase hanno limiti molto bassi (poche email/ora). Per l'uso reale configura un SMTP (es. Resend) in **Authentication → Emails → SMTP Settings**.

## 2. Sviluppo locale

```powershell
copy .env.example .env.local   # poi inserisci le chiavi
npm install
npm run dev
```

## 3. Deploy su Vercel

1. Pubblica il repository su GitHub e importalo su [vercel.com/new](https://vercel.com/new).
2. Aggiungi le variabili d'ambiente di `.env.example` (con `NEXT_PUBLIC_SITE_URL` = URL di produzione).
3. Aggiorna Site URL / Redirect URLs su Supabase con il dominio Vercel.

## 4. Installazione sul telefono

- **iPhone (Safari)**: apri l'URL → Condividi → *Aggiungi alla schermata Home*.
- **Android (Chrome)**: menu ⋮ → *Installa app*.

Il service worker è registrato solo in produzione (`npm run build && npm start` o su Vercel).
