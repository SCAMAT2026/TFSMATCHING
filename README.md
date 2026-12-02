# TFS Connect Academy

Piattaforma web di TFS SRL (The Five Senses) che mette in contatto professioniste dell'estetica con partita IVA e centri estetici, con sezione Academy, area documentale e pannello di amministrazione. Progetto descritto nell'Allegato C (DGR Veneto n. 246 del 16/04/2026).

## Cosa c'è nella prima release

| Modulo (Allegato C) | Dove nel codice |
|---|---|
| Area professioniste: registrazione, profilo, competenze, zone, disponibilità | `src/pages/Accedi.tsx`, `src/pages/area/Profilo.tsx` |
| Area centri: ricerca con filtri, richieste di contatto | `src/pages/area/Ricerca.tsx`, `src/pages/area/Richieste.tsx` |
| Dashboard amministrativa: approvazione iscritti, richieste, categorie, pagine | `src/pages/admin/*` |
| Academy: catalogo, pagine corso, lezioni, accessi | `src/pages/Academy.tsx`, `src/pages/admin/Corsi.tsx` |
| Area documentale: format e modelli scaricabili | `src/pages/area/DocumentiCorsi.tsx`, `src/pages/admin/Contenuti.tsx` |
| Database, sicurezza e file | `supabase/migrations/` |

Regole principali (applicate dal database, non solo dall'interfaccia):
- ogni profilo è visibile ad altri solo dopo l'approvazione di TFS; nessuno può auto-approvarsi o cambiarsi ruolo;
- i centri approvati vedono le professioniste approvate e visibili; email e telefono si scambiano solo quando la professionista accetta una richiesta;
- corsi: accesso *libero*, *per iscritti approvati* o *su abilitazione* (TFS attiva l'iscrizione);
- documenti e allegati in bucket privati, scaricabili con link temporanei dagli utenti autorizzati.

## Messa online

1. **Supabase**: crea un progetto nuovo e dedicato (non quello del CRM), regione UE.
2. Esegui `supabase/migrations/20261201000000_tfs_connect_base.sql` (SQL editor oppure `supabase db push`).
3. In *Authentication → URL configuration* imposta l'indirizzo del sito (es. `https://connect.tfsabano.com`) come Site URL e redirect.
4. **Hosting statico** (Netlify, Vercel o Cloudflare Pages): build `npm run build`, cartella `dist`, variabili:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`: la **publishable key** (`sb_publishable_…`) o la chiave legacy *anon*; mai la secret/service role
5. **Primo amministratore**: iscriviti dal sito, poi nel SQL editor di Supabase:
   ```sql
   UPDATE public.profili SET ruolo = 'admin', stato = 'approvato' WHERE email = 'indirizzo@tfsabano.com';
   DELETE FROM public.professioniste WHERE id = (SELECT id FROM public.profili WHERE email = 'indirizzo@tfsabano.com');
   ```
6. Da *Amministrazione → Pagine e categorie* completa e pubblica **Privacy** e **Termini** (sono bozze vuote), poi carica corsi e documenti.

## Sviluppo

```bash
npm install
cp .env.example .env.local   # inserisci URL e chiave anon
npm run dev
npm run typecheck && npm test && npm run build
```

Test del database su Postgres locale (simula le parti di Supabase usate):

```bash
psql -d prova -f supabase/tests/stub_supabase.sql -f supabase/migrations/20261201000000_tfs_connect_base.sql -f supabase/tests/scenario.sql
```
