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
public/sw.js               # service worker
public/icons, public/brand # icone e immagini generate da design/brand con scripts/generate-brand.mjs
design/brand/              # immagini originali (logo-login = logo ufficiale, logo-header, sfondi del login)
```

## 1. Supabase

1. Crea un progetto su [supabase.com](https://supabase.com) (regione EU, es. Frankfurt).
2. **SQL Editor** → esegui in ordine gli script in [`supabase/migrations`](supabase/migrations) (`0001_profiles.sql`, `0002_profiles_grants.sql`, `0003_items.sql`, `0004_outfits.sql`, `0005_wear_log.sql`, `0006_suggestion_feedback.sql`, `0007_push_subscriptions.sql`, `0008_item_materials.sql`, …).
   Lo script `0003_items.sql` crea anche il bucket privato **wardrobe** per le foto dei capi.
3. **Authentication → Sign In / Providers → Email**: lascia attivo il provider Email.
   *Confirm email* attivo è consigliato (ma puoi disattivarlo durante lo sviluppo).
4. **Authentication → URL Configuration**:
   - Site URL: `http://localhost:3000` (poi l'URL di Vercel)
   - Redirect URLs: `http://localhost:3000/**` e `https://<tuo-progetto>.vercel.app/**`
5. **Project Settings → API Keys**: copia URL, *publishable key* e *secret key*.

Il template dell'email di conferma può restare quello di default: `/auth/confirm` gestisce il link
standard di Supabase. Se il link viene aperto in un browser diverso da quello usato per registrarsi
(es. registrazione dall'app installata, link aperto in Safari), l'email risulta comunque confermata
e l'app chiede solo di accedere.

### Email: SMTP personalizzato (prima di aprire l'app ad altri utenti)

Senza SMTP personalizzato Supabase invia le email **solo agli indirizzi dei membri del team del progetto**
e con un limite di poche email all'ora: va bene per i tuoi test, non per altri utenti.
In **Authentication → Emails → SMTP Settings** configura un provider, ad esempio:

| Provider | Piano gratuito | Serve un dominio? |
|---|---|---|
| [Resend](https://resend.com) | 3.000 email/mese | Sì, per inviare a chiunque |
| [Brevo](https://brevo.com) | 300 email/giorno | No, basta verificare l'indirizzo mittente |
| Gmail (password per le app) | ~500 email/giorno | No, il mittente è il tuo Gmail |

#### Configurazione con Gmail

1. Crea un account Gmail dedicato all'app (es. `mirrormirror.app@gmail.com`).
2. Su [myaccount.google.com/security](https://myaccount.google.com/security) attiva la
   **Verifica in due passaggi** (obbligatoria per il passo successivo).
3. Su [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords) crea una
   **password per le app** (nome: "Supabase"): Google mostra 16 caratteri, copiali senza spazi.
4. Su Supabase, **Authentication → Emails → SMTP Settings** → *Enable custom SMTP*:

   | Campo | Valore |
   |---|---|
   | Sender email | l'indirizzo Gmail creato al punto 1 |
   | Sender name | `Mirror Mirror` |
   | Host | `smtp.gmail.com` |
   | Port | `465` |
   | Username | l'indirizzo Gmail creato al punto 1 |
   | Password | la password per le app del punto 3 (non quella di Gmail) |

5. In **Authentication → Rate Limits** alza il limite di email all'ora (es. 30): con l'SMTP
   personalizzato il default è basso.

#### Email di conferma personalizzata

Il template è in [`supabase/templates/confirm-signup.html`](supabase/templates/confirm-signup.html)
(si può aprire nel browser per un'anteprima). Su **Authentication → Emails → Confirm signup**:

- **Subject**: `Conferma il tuo account Mirror Mirror`
- **Message body**: incolla il contenuto del file (da `<!DOCTYPE html>` in poi).

Il link usa `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/`
(la conferma fa anche l'accesso, su qualsiasi dispositivo) e il logo è preso da
`{{ .SiteURL }}/icons/icon-192.png`: imposta come **Site URL** l'indirizzo pubblico dell'app
(Vercel), altrimenti nelle email il logo non si vede e il link punta a localhost.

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
4. Notifica mattutina: genera le chiavi con `npx web-push generate-vapid-keys` (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`) e imposta `CRON_SECRET` con una stringa casuale lunga: Vercel la usa per chiamare `/api/cron/morning`, pianificato in [`vercel.json`](vercel.json) alle 5 e alle 6 UTC (parte solo quando a Roma sono le 7). Per provarla subito:
   ```powershell
   curl.exe -H "Authorization: Bearer <CRON_SECRET>" "https://<dominio>/api/cron/morning?force=1"
   ```

## 4. Installazione sul telefono

- **iPhone (Safari)**: apri l'URL → Condividi → *Aggiungi alla schermata Home*.
- **Android (Chrome)**: menu ⋮ → *Installa app*.

Il service worker è registrato solo in produzione (`npm run build && npm start` o su Vercel).

## Licenze

La rimozione dello sfondo dalle foto usa [`@imgly/background-removal`](https://github.com/imgly/background-removal-js),
distribuita con licenza **AGPL-3.0**: chi usa l'app deve poter accedere al suo codice sorgente.
Per questo il repository è pubblico e la pagina Profilo contiene il link "Codice sorgente".
Il modello di rimozione (circa 40 MB) viene scaricato dal browser al primo utilizzo e poi resta in cache.

