# Mirror Mirror – Roadmap di progetto

PWA (installabile su iPhone/Android) per organizzare il guardaroba, creare abbinamenti e ricevere consigli outfit giornalieri.

## Stack proposto

| Area | Scelta | Perché |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | Nativo su Vercel, server actions, API routes |
| UI | **Tailwind CSS + shadcn/ui** | Componenti mobile-first veloci da comporre |
| Auth + DB + Storage | **Supabase** (Postgres, Auth, Storage) | Login, database e foto in un unico servizio, piano free sufficiente |
| PWA | **Serwist** (service worker) + `manifest.webmanifest` | Installazione "Aggiungi a Home" su iOS/Android, cache offline |
| Rimozione sfondo foto | **@imgly/background-removal** (client-side) | Capi "scontornati" per il builder visuale, gratis e senza server |
| Builder abbinamenti | **dnd-kit** o **react-konva** | Drag & drop / canvas dei capi sovrapposti |
| Meteo | **Open-Meteo API** | Gratuita, senza API key, previsioni orarie |
| AI (opzionale) | **Claude API** (vision) | Auto-tagging dei capi dalla foto, spiegazione del consiglio |

## Modello dati (bozza)

- **items**: id, user_id, nome, categoria (top / bottom / capospalla / abito / scarpe / accessorio), sottocategoria, colori[], pattern, materiale, brand, taglia, stagioni[], `warmth` (1–5), impermeabile, formalità (1–5 / occasioni[]), foto_url, foto_cutout_url, data_acquisto, note, archiviato
- **outfits**: id, user_id, nome, occasione, preferito, layout (posizioni dei capi nel canvas, JSON)
- **outfit_items**: outfit_id, item_id, layer/posizione
- **wear_log**: id, user_id, data, outfit_id?, item_ids[]
- **user_prefs**: città/coordinate, sensibilità al freddo, giorni minimi tra riutilizzi, orario notifica

Tutte le tabelle protette da Row Level Security (ogni utente vede solo i propri dati).

## Fasi

### Fase 0 – Fondamenta (≈ 1 settimana)
- [x] Repo Git + progetto Next.js, Tailwind, ESLint (shadcn/ui quando servono componenti complessi)
- [x] Schema iniziale (profili) + RLS, variabili d'ambiente — [ ] creare il progetto Supabase
- [x] Login (username o email + password; social login in futuro), route protette
- [ ] Deploy su Vercel collegato al repo (preview per ogni branch)
- [x] Base PWA: manifest, icone, splash, theme color, layout mobile con tab bar
- ✅ *Fatto quando*: login dall'iPhone, app installata in Home e aperta a schermo intero

### Fase 1 – Armadio (≈ 2 settimane)
- [x] Aggiunta capo: foto da fotocamera/galleria, compressione, upload su Storage (bucket privato)
- [x] Rimozione sfondo automatica (con anteprima e scelta "Usa originale")
- [x] Form attributi (categoria, tipo, colori, stagioni, calore, stile, impermeabile, dettagli)
- [x] Elenco a griglia con ricerca, filtri per categoria e archivio
- [x] Pagina dettaglio: foto, attributi, preferito, modifica/archivia/elimina
- [x] Statistiche di utilizzo (n° utilizzi, ultimo utilizzo) nel dettaglio del capo
- [ ] Filtri per colore e stagione nell'elenco
- ✅ *Fatto quando*: tutto l'armadio è catalogabile dal telefono

### Fase 2 – Abbinamenti (≈ 2 settimane)
- [x] Builder visuale: "manichino a strati" (capospalla / top / abito / bottom / scarpe + accessori) con carosello per slot e "Mescola"
- [x] Modalità libera: tela con trascinamento, ridimensiona, porta avanti/indietro
- [x] Salvataggio outfit (nome, occasione, preferito, note) + elenco con filtri e dettaglio outfit
- [x] Dal dettaglio capo: "outfit che contengono questo capo" e "Crea outfit" con il capo già scelto
- ✅ *Fatto quando*: creo e salvo un outfit vedendo i capi insieme

### Fase 3 – Diario "cosa ho indossato" (≈ 1 settimana)
- [x] Pulsante "Indosso oggi" (da outfit o selezione libera di capi; anche per ieri, se ci si è dimenticati)
- [x] Statistiche: capi più/meno usati, capi dimenticati (anche nel dettaglio del capo: n° utilizzi, ultimo utilizzo)
- ✅ *Fatto quando*: i capi indossati vengono registrati e alimentano la rotazione (prerequisito della Fase 4)

*Esclusi per scelta*: calendario/storico consultabile, prezzo e costo per utilizzo. Il meteo non viene salvato nel diario: arriva con la Fase 4.

### Fase 4 – Consiglio del giorno (≈ 2 settimane)
- [ ] Meteo del giorno (Open-Meteo) da posizione o città salvata: min/max, pioggia, vento
- [ ] Motore di raccomandazione a punteggio:
  - **temperatura** → somma del `warmth` dei capi nel range corretto (corretto per sensibilità al freddo)
  - **pioggia** → preferenza capi impermeabili / scarpe adatte
  - **rotazione** → penalità per capi indossati negli ultimi N giorni, bonus per capi poco usati
  - **occasione** → filtro per formalità (lavoro, tempo libero, evento) eventualmente dal giorno della settimana
  - **colori** → regole di compatibilità (neutri + max 1–2 colori accesi, armonie)
  - **feedback** → outfit apprezzati/scartati pesano sui consigli futuri
- [ ] Home con 3 proposte, "Indosso questo" / "Cambia capo" / "Scarta"
- [ ] (Opzionale) spiegazione testuale generata con Claude
- ✅ *Fatto quando*: ogni mattina l'app propone outfit sensati e variati

### Fase 5 – Rifinitura PWA (≈ 1 settimana)
- [ ] Cache offline di armadio e immagini
- [ ] Notifica push mattutina con il consiglio (iOS ≥ 16.4 con app installata) via cron Vercel
- [ ] Test su Android (Chrome) e iOS (Safari), dark mode, accessibilità
- [ ] Performance (immagini ottimizzate, lazy loading)

### Backlog / idee future
- Auto-tagging del capo dalla foto con Claude vision (categoria, colori, materiale)
- Valigia per viaggi (meteo della destinazione + durata)
- Lista desideri / "cosa manca nel mio armadio"
- Stato lavanderia (capo in lavatoria → escluso dai consigli)
- Import da foto multiple / scontrini

## Ordine di sviluppo consigliato
0 → 1 → 2 → 3 → 4 → 5. La Fase 3 viene prima dei consigli perché la rotazione ha bisogno dello storico.
