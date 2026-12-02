-- TFS Connect Academy · schema iniziale (release 1)
-- Professioniste con partita IVA e centri estetici, ricerca e richieste di contatto, Academy,
-- area documentale e pagine informative. Ogni iscrizione è approvata dall'amministrazione TFS.

-- ───────────────────────── Tipi ─────────────────────────
DO $$ BEGIN CREATE TYPE public.ruolo_utente AS ENUM ('professionista', 'centro', 'admin'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.stato_profilo AS ENUM ('bozza', 'in_revisione', 'approvato', 'sospeso'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.stato_richiesta AS ENUM ('inviata', 'accettata', 'rifiutata', 'chiusa'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.accesso_corso AS ENUM ('pubblico', 'registrati', 'abilitazione'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.stato_iscrizione AS ENUM ('richiesta', 'attiva', 'revocata'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.destinatari_doc AS ENUM ('tutti', 'professioniste', 'centri'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ───────────────────────── Profili ─────────────────────────
CREATE TABLE IF NOT EXISTS public.profili (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  ruolo public.ruolo_utente NOT NULL,
  stato public.stato_profilo NOT NULL DEFAULT 'bozza',
  email text NOT NULL,
  telefono text,
  nota_admin text,
  approvato_at timestamptz,
  privacy_at timestamptz,
  termini_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.specializzazioni (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL UNIQUE CHECK (char_length(nome) BETWEEN 2 AND 80),
  ordine int NOT NULL DEFAULT 0,
  attiva boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.professioniste (
  id uuid PRIMARY KEY REFERENCES public.profili(id) ON DELETE CASCADE,
  nome text NOT NULL DEFAULT '' CHECK (char_length(nome) <= 80),
  cognome text NOT NULL DEFAULT '' CHECK (char_length(cognome) <= 80),
  partita_iva text CHECK (partita_iva ~ '^[0-9]{11}$'),
  titolo text CHECK (char_length(titolo) <= 120),            -- es. "Estetista specializzata in laser"
  bio text CHECK (char_length(bio) <= 3000),
  anni_esperienza int CHECK (anni_esperienza BETWEEN 0 AND 60),
  comune text CHECK (char_length(comune) <= 80),
  provincia text CHECK (provincia ~ '^[A-Z]{2}$'),
  province_operative text[] NOT NULL DEFAULT '{}',          -- aree di operatività (sigle)
  disponibilita jsonb NOT NULL DEFAULT '{}'::jsonb,          -- { giorni: ["lun",...], fasce: ["mattina","pomeriggio","sera"], note }
  servizi_offerti text CHECK (char_length(servizi_offerti) <= 3000),
  foto_path text,
  visibile boolean NOT NULL DEFAULT true,                     -- la professionista può nascondersi dalla ricerca
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.professionista_specializzazioni (
  professionista_id uuid NOT NULL REFERENCES public.professioniste(id) ON DELETE CASCADE,
  specializzazione_id uuid NOT NULL REFERENCES public.specializzazioni(id) ON DELETE CASCADE,
  PRIMARY KEY (professionista_id, specializzazione_id)
);

CREATE TABLE IF NOT EXISTS public.centri (
  id uuid PRIMARY KEY REFERENCES public.profili(id) ON DELETE CASCADE,
  ragione_sociale text NOT NULL DEFAULT '' CHECK (char_length(ragione_sociale) <= 150),
  partita_iva text CHECK (partita_iva ~ '^[0-9]{11}$'),
  referente text CHECK (char_length(referente) <= 120),
  indirizzo text CHECK (char_length(indirizzo) <= 200),
  comune text CHECK (char_length(comune) <= 80),
  provincia text CHECK (provincia ~ '^[A-Z]{2}$'),
  descrizione text CHECK (char_length(descrizione) <= 3000),
  sito text CHECK (char_length(sito) <= 200),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.richieste_contatto (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  centro_id uuid NOT NULL REFERENCES public.centri(id) ON DELETE CASCADE,
  professionista_id uuid NOT NULL REFERENCES public.professioniste(id) ON DELETE CASCADE,
  messaggio text NOT NULL CHECK (char_length(messaggio) BETWEEN 10 AND 2000),
  periodo text CHECK (char_length(periodo) <= 200),          -- es. "sabati di dicembre"
  stato public.stato_richiesta NOT NULL DEFAULT 'inviata',
  risposta text CHECK (char_length(risposta) <= 1000),
  risposta_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS richieste_professionista_idx ON public.richieste_contatto (professionista_id, created_at DESC);
CREATE INDEX IF NOT EXISTS richieste_centro_idx ON public.richieste_contatto (centro_id, created_at DESC);
-- una sola richiesta aperta per coppia centro/professionista
CREATE UNIQUE INDEX IF NOT EXISTS richieste_aperta_unica ON public.richieste_contatto (centro_id, professionista_id) WHERE stato = 'inviata';

-- ───────────────────────── Academy ─────────────────────────
CREATE TABLE IF NOT EXISTS public.corsi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  titolo text NOT NULL CHECK (char_length(titolo) BETWEEN 3 AND 150),
  sottotitolo text CHECK (char_length(sottotitolo) <= 250),
  descrizione text CHECK (char_length(descrizione) <= 10000),
  formato text NOT NULL DEFAULT 'online' CHECK (formato IN ('online', 'presenza', 'misto')),
  modalita text NOT NULL DEFAULT 'gruppo' CHECK (modalita IN ('individuale', 'gruppo')),
  durata text CHECK (char_length(durata) <= 80),
  livello text CHECK (livello IN ('base', 'intermedio', 'avanzato')),
  docente text CHECK (char_length(docente) <= 120),
  copertina_url text,
  accesso public.accesso_corso NOT NULL DEFAULT 'abilitazione',
  pubblicato boolean NOT NULL DEFAULT false,
  ordine int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.lezioni (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  corso_id uuid NOT NULL REFERENCES public.corsi(id) ON DELETE CASCADE,
  titolo text NOT NULL CHECK (char_length(titolo) BETWEEN 2 AND 150),
  ordine int NOT NULL DEFAULT 0,
  contenuto text CHECK (char_length(contenuto) <= 50000),   -- testo (markdown)
  video_url text CHECK (video_url ~ '^https://'),
  allegato_path text,                                        -- file nel bucket "academy"
  durata_min int CHECK (durata_min BETWEEN 0 AND 1000)
);
CREATE INDEX IF NOT EXISTS lezioni_corso_idx ON public.lezioni (corso_id, ordine);

CREATE TABLE IF NOT EXISTS public.iscrizioni_corsi (
  corso_id uuid NOT NULL REFERENCES public.corsi(id) ON DELETE CASCADE,
  profilo_id uuid NOT NULL REFERENCES public.profili(id) ON DELETE CASCADE,
  stato public.stato_iscrizione NOT NULL DEFAULT 'richiesta',
  created_at timestamptz NOT NULL DEFAULT now(),
  aggiornata_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (corso_id, profilo_id)
);

-- ───────────────────────── Documenti e pagine ─────────────────────────
CREATE TABLE IF NOT EXISTS public.documenti (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titolo text NOT NULL CHECK (char_length(titolo) BETWEEN 3 AND 150),
  descrizione text CHECK (char_length(descrizione) <= 1000),
  categoria text NOT NULL DEFAULT 'Generale' CHECK (char_length(categoria) BETWEEN 2 AND 60),
  file_path text NOT NULL,                                   -- file nel bucket "documenti"
  file_nome text,
  destinatari public.destinatari_doc NOT NULL DEFAULT 'tutti',
  pubblicato boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.pagine (
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  titolo text NOT NULL CHECK (char_length(titolo) BETWEEN 2 AND 150),
  contenuto text NOT NULL DEFAULT '' CHECK (char_length(contenuto) <= 50000),
  pubblicata boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ───────────────────────── Funzioni di supporto ─────────────────────────
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profili WHERE id = auth.uid() AND ruolo = 'admin' AND stato = 'approvato');
$$;

-- Profilo altrui approvato (la tabella profili è leggibile solo dal proprietario)
CREATE OR REPLACE FUNCTION public.profilo_approvato(_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profili WHERE id = _id AND stato = 'approvato');
$$;

CREATE OR REPLACE FUNCTION public.mio_ruolo() RETURNS public.ruolo_utente
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT ruolo FROM public.profili WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.sono_approvato() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profili WHERE id = auth.uid() AND stato = 'approvato');
$$;

-- Nuovo utente: profilo con il ruolo scelto all'iscrizione (mai admin) e scheda vuota del tipo giusto.
CREATE OR REPLACE FUNCTION public.nuovo_utente() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.ruolo_utente;
BEGIN
  r := CASE NEW.raw_user_meta_data->>'ruolo' WHEN 'centro' THEN 'centro'::public.ruolo_utente ELSE 'professionista'::public.ruolo_utente END;
  INSERT INTO public.profili (id, ruolo, email, privacy_at, termini_at)
  VALUES (NEW.id, r, coalesce(NEW.email, ''),
          CASE WHEN (NEW.raw_user_meta_data->>'privacy') = 'true' THEN now() END,
          CASE WHEN (NEW.raw_user_meta_data->>'termini') = 'true' THEN now() END)
  ON CONFLICT (id) DO NOTHING;
  IF r = 'centro' THEN
    INSERT INTO public.centri (id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  ELSE
    INSERT INTO public.professioniste (id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tfs_nuovo_utente ON auth.users;
CREATE TRIGGER tfs_nuovo_utente AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.nuovo_utente();

-- Profilo: l'utente non cambia da sé ruolo, stato (tranne bozza → in_revisione) né note dell'amministrazione.
CREATE OR REPLACE FUNCTION public.proteggi_profilo() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  IF public.is_admin() THEN
    IF NEW.stato = 'approvato' AND OLD.stato IS DISTINCT FROM 'approvato' THEN NEW.approvato_at := now(); END IF;
    RETURN NEW;
  END IF;
  IF auth.uid() IS NULL THEN RETURN NEW; END IF; -- service role / SQL
  IF NEW.ruolo IS DISTINCT FROM OLD.ruolo OR NEW.nota_admin IS DISTINCT FROM OLD.nota_admin
     OR NEW.approvato_at IS DISTINCT FROM OLD.approvato_at OR NEW.email IS DISTINCT FROM OLD.email THEN
    RAISE EXCEPTION 'tfs:campo_riservato';
  END IF;
  IF NEW.stato IS DISTINCT FROM OLD.stato AND NOT (OLD.stato = 'bozza' AND NEW.stato = 'in_revisione') THEN
    RAISE EXCEPTION 'tfs:stato_riservato';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tfs_proteggi_profilo ON public.profili;
CREATE TRIGGER tfs_proteggi_profilo BEFORE UPDATE ON public.profili FOR EACH ROW EXECUTE FUNCTION public.proteggi_profilo();

-- Richiesta: la professionista risponde (accetta/rifiuta), il centro può solo chiuderla; il resto non cambia.
CREATE OR REPLACE FUNCTION public.proteggi_richiesta() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.is_admin() OR auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF NEW.centro_id IS DISTINCT FROM OLD.centro_id OR NEW.professionista_id IS DISTINCT FROM OLD.professionista_id
     OR NEW.messaggio IS DISTINCT FROM OLD.messaggio OR NEW.periodo IS DISTINCT FROM OLD.periodo OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'tfs:richiesta_non_modificabile';
  END IF;
  IF auth.uid() = OLD.professionista_id THEN
    IF OLD.stato <> 'inviata' OR NEW.stato NOT IN ('accettata', 'rifiutata') THEN RAISE EXCEPTION 'tfs:risposta_non_valida'; END IF;
    NEW.risposta_at := now();
  ELSIF auth.uid() = OLD.centro_id THEN
    IF NEW.stato <> 'chiusa' OR NEW.risposta IS DISTINCT FROM OLD.risposta THEN RAISE EXCEPTION 'tfs:solo_chiusura'; END IF;
  ELSE
    RAISE EXCEPTION 'tfs:non_autorizzato';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tfs_proteggi_richiesta ON public.richieste_contatto;
CREATE TRIGGER tfs_proteggi_richiesta BEFORE UPDATE ON public.richieste_contatto FOR EACH ROW EXECUTE FUNCTION public.proteggi_richiesta();

-- Iscrizione al corso: l'utente la richiede (stato "richiesta"), solo l'amministrazione la attiva o revoca.
CREATE OR REPLACE FUNCTION public.proteggi_iscrizione() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.aggiornata_at := now();
  IF public.is_admin() OR auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    -- corsi "registrati": accesso subito; "abilitazione": serve l'ok di TFS
    NEW.stato := CASE WHEN (SELECT accesso FROM public.corsi WHERE id = NEW.corso_id) = 'abilitazione' THEN 'richiesta' ELSE 'attiva' END;
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'tfs:iscrizione_riservata';
END $$;
DROP TRIGGER IF EXISTS tfs_proteggi_iscrizione ON public.iscrizioni_corsi;
CREATE TRIGGER tfs_proteggi_iscrizione BEFORE INSERT OR UPDATE ON public.iscrizioni_corsi FOR EACH ROW EXECUTE FUNCTION public.proteggi_iscrizione();

CREATE OR REPLACE FUNCTION public.tocca_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
DROP TRIGGER IF EXISTS tfs_upd_professioniste ON public.professioniste;
CREATE TRIGGER tfs_upd_professioniste BEFORE UPDATE ON public.professioniste FOR EACH ROW EXECUTE FUNCTION public.tocca_updated_at();
DROP TRIGGER IF EXISTS tfs_upd_centri ON public.centri;
CREATE TRIGGER tfs_upd_centri BEFORE UPDATE ON public.centri FOR EACH ROW EXECUTE FUNCTION public.tocca_updated_at();
DROP TRIGGER IF EXISTS tfs_upd_corsi ON public.corsi;
CREATE TRIGGER tfs_upd_corsi BEFORE UPDATE ON public.corsi FOR EACH ROW EXECUTE FUNCTION public.tocca_updated_at();
DROP TRIGGER IF EXISTS tfs_upd_pagine ON public.pagine;
CREATE TRIGGER tfs_upd_pagine BEFORE UPDATE ON public.pagine FOR EACH ROW EXECUTE FUNCTION public.tocca_updated_at();

-- Contatti della professionista: il centro li vede solo dopo che lei ha accettato la richiesta.
CREATE OR REPLACE FUNCTION public.contatti_richiesta(_richiesta uuid)
RETURNS TABLE (email text, telefono text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.email, p.telefono
  FROM public.richieste_contatto r JOIN public.profili p ON p.id = r.professionista_id
  WHERE r.id = _richiesta AND r.stato = 'accettata' AND (r.centro_id = auth.uid() OR public.is_admin());
$$;

-- Contatti del centro per la professionista: dopo che lei ha accettato.
CREATE OR REPLACE FUNCTION public.contatti_centro_richiesta(_richiesta uuid)
RETURNS TABLE (email text, telefono text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.email, p.telefono
  FROM public.richieste_contatto r JOIN public.profili p ON p.id = r.centro_id
  WHERE r.id = _richiesta AND r.stato = 'accettata' AND (r.professionista_id = auth.uid() OR public.is_admin());
$$;

-- ───────────────────────── Sicurezza (RLS) ─────────────────────────
ALTER TABLE public.profili ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.specializzazioni ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professioniste ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professionista_specializzazioni ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.centri ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.richieste_contatto ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corsi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lezioni ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.iscrizioni_corsi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documenti ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagine ENABLE ROW LEVEL SECURITY;

-- profili
DROP POLICY IF EXISTS profili_select ON public.profili;
CREATE POLICY profili_select ON public.profili FOR SELECT TO authenticated USING (id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS profili_update ON public.profili;
CREATE POLICY profili_update ON public.profili FOR UPDATE TO authenticated USING (id = auth.uid() OR public.is_admin()) WITH CHECK (id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS profili_delete_admin ON public.profili;
CREATE POLICY profili_delete_admin ON public.profili FOR DELETE TO authenticated USING (public.is_admin());

-- specializzazioni: elenco pubblico, gestione admin
DROP POLICY IF EXISTS spec_select ON public.specializzazioni;
CREATE POLICY spec_select ON public.specializzazioni FOR SELECT TO anon, authenticated USING (attiva OR public.is_admin());
DROP POLICY IF EXISTS spec_admin ON public.specializzazioni;
CREATE POLICY spec_admin ON public.specializzazioni FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- professioniste: la propria scheda; i centri approvati vedono quelle approvate e visibili
DROP POLICY IF EXISTS prof_select ON public.professioniste;
CREATE POLICY prof_select ON public.professioniste FOR SELECT TO authenticated USING (
  id = auth.uid() OR public.is_admin()
  OR (visibile AND public.mio_ruolo() = 'centro' AND public.sono_approvato()
      AND public.profilo_approvato(professioniste.id))
);
DROP POLICY IF EXISTS prof_update ON public.professioniste;
CREATE POLICY prof_update ON public.professioniste FOR UPDATE TO authenticated USING (id = auth.uid() OR public.is_admin()) WITH CHECK (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS profspec_select ON public.professionista_specializzazioni;
CREATE POLICY profspec_select ON public.professionista_specializzazioni FOR SELECT TO authenticated USING (
  professionista_id = auth.uid() OR public.is_admin()
  OR EXISTS (SELECT 1 FROM public.professioniste x WHERE x.id = professionista_id) -- stessa visibilità della scheda (RLS di professioniste)
);
DROP POLICY IF EXISTS profspec_write ON public.professionista_specializzazioni;
CREATE POLICY profspec_write ON public.professionista_specializzazioni FOR ALL TO authenticated
  USING (professionista_id = auth.uid() OR public.is_admin()) WITH CHECK (professionista_id = auth.uid() OR public.is_admin());

-- centri: la propria scheda; la professionista vede il centro che le ha scritto
DROP POLICY IF EXISTS centri_select ON public.centri;
CREATE POLICY centri_select ON public.centri FOR SELECT TO authenticated USING (
  id = auth.uid() OR public.is_admin()
  OR EXISTS (SELECT 1 FROM public.richieste_contatto r WHERE r.centro_id = centri.id AND r.professionista_id = auth.uid())
);
DROP POLICY IF EXISTS centri_update ON public.centri;
CREATE POLICY centri_update ON public.centri FOR UPDATE TO authenticated USING (id = auth.uid() OR public.is_admin()) WITH CHECK (id = auth.uid() OR public.is_admin());

-- richieste di contatto
DROP POLICY IF EXISTS rich_select ON public.richieste_contatto;
CREATE POLICY rich_select ON public.richieste_contatto FOR SELECT TO authenticated
  USING (centro_id = auth.uid() OR professionista_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS rich_insert ON public.richieste_contatto;
CREATE POLICY rich_insert ON public.richieste_contatto FOR INSERT TO authenticated WITH CHECK (
  centro_id = auth.uid() AND public.mio_ruolo() = 'centro' AND public.sono_approvato() AND stato = 'inviata'
  AND public.profilo_approvato(professionista_id)
  AND EXISTS (SELECT 1 FROM public.professioniste x WHERE x.id = professionista_id AND x.visibile)
);
DROP POLICY IF EXISTS rich_update ON public.richieste_contatto;
CREATE POLICY rich_update ON public.richieste_contatto FOR UPDATE TO authenticated
  USING (centro_id = auth.uid() OR professionista_id = auth.uid() OR public.is_admin())
  WITH CHECK (centro_id = auth.uid() OR professionista_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS rich_delete_admin ON public.richieste_contatto;
CREATE POLICY rich_delete_admin ON public.richieste_contatto FOR DELETE TO authenticated USING (public.is_admin());

-- corsi: catalogo pubblico dei corsi pubblicati
DROP POLICY IF EXISTS corsi_select ON public.corsi;
CREATE POLICY corsi_select ON public.corsi FOR SELECT TO anon, authenticated USING (pubblicato OR public.is_admin());
DROP POLICY IF EXISTS corsi_admin ON public.corsi;
CREATE POLICY corsi_admin ON public.corsi FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- lezioni: secondo l'accesso del corso
CREATE OR REPLACE FUNCTION public.puo_vedere_corso(_corso uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_admin() OR EXISTS (
    SELECT 1 FROM public.corsi c WHERE c.id = _corso AND c.pubblicato AND (
      c.accesso = 'pubblico'
      OR (c.accesso = 'registrati' AND public.sono_approvato())
      OR (c.accesso = 'abilitazione' AND public.sono_approvato() AND EXISTS (
            SELECT 1 FROM public.iscrizioni_corsi i WHERE i.corso_id = c.id AND i.profilo_id = auth.uid() AND i.stato = 'attiva'))
    ));
$$;
-- elenco lezioni (titoli) visibile a tutti per i corsi pubblicati; il contenuto si legge con lezioni_corso()
DROP POLICY IF EXISTS lezioni_select ON public.lezioni;
CREATE POLICY lezioni_select ON public.lezioni FOR SELECT TO anon, authenticated USING (public.puo_vedere_corso(corso_id));
DROP POLICY IF EXISTS lezioni_admin ON public.lezioni;
CREATE POLICY lezioni_admin ON public.lezioni FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Programma del corso (titoli e durata) per la pagina pubblica, anche senza accesso ai contenuti.
CREATE OR REPLACE FUNCTION public.programma_corso(_corso uuid)
RETURNS TABLE (id uuid, titolo text, ordine int, durata_min int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT l.id, l.titolo, l.ordine, l.durata_min FROM public.lezioni l JOIN public.corsi c ON c.id = l.corso_id
  WHERE l.corso_id = _corso AND (c.pubblicato OR public.is_admin()) ORDER BY l.ordine, l.titolo;
$$;

-- iscrizioni
DROP POLICY IF EXISTS iscr_select ON public.iscrizioni_corsi;
CREATE POLICY iscr_select ON public.iscrizioni_corsi FOR SELECT TO authenticated USING (profilo_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS iscr_insert ON public.iscrizioni_corsi;
CREATE POLICY iscr_insert ON public.iscrizioni_corsi FOR INSERT TO authenticated WITH CHECK (
  (profilo_id = auth.uid() AND public.sono_approvato() AND EXISTS (SELECT 1 FROM public.corsi c WHERE c.id = corso_id AND c.pubblicato))
  OR public.is_admin()
);
DROP POLICY IF EXISTS iscr_admin ON public.iscrizioni_corsi;
CREATE POLICY iscr_admin ON public.iscrizioni_corsi FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS iscr_delete ON public.iscrizioni_corsi;
CREATE POLICY iscr_delete ON public.iscrizioni_corsi FOR DELETE TO authenticated USING (public.is_admin() OR (profilo_id = auth.uid() AND stato = 'richiesta'));

-- documenti: utenti approvati, secondo i destinatari
CREATE OR REPLACE FUNCTION public.puo_vedere_documento(_dest public.destinatari_doc) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_admin() OR (public.sono_approvato() AND (
    _dest = 'tutti' OR (_dest = 'professioniste' AND public.mio_ruolo() = 'professionista') OR (_dest = 'centri' AND public.mio_ruolo() = 'centro')));
$$;
DROP POLICY IF EXISTS doc_select ON public.documenti;
CREATE POLICY doc_select ON public.documenti FOR SELECT TO authenticated USING ((pubblicato AND public.puo_vedere_documento(destinatari)) OR public.is_admin());
DROP POLICY IF EXISTS doc_admin ON public.documenti;
CREATE POLICY doc_admin ON public.documenti FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- pagine informative
DROP POLICY IF EXISTS pagine_select ON public.pagine;
CREATE POLICY pagine_select ON public.pagine FOR SELECT TO anon, authenticated USING (pubblicata OR public.is_admin());
DROP POLICY IF EXISTS pagine_admin ON public.pagine;
CREATE POLICY pagine_admin ON public.pagine FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Permessi di base (Supabase): RLS decide le righe.
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.specializzazioni, public.corsi, public.lezioni, public.pagine TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION public.programma_corso(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.contatti_richiesta(uuid), public.contatti_centro_richiesta(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.nuovo_utente() FROM PUBLIC;

-- ───────────────────────── Storage ─────────────────────────
-- foto profilo (pubbliche), documenti e allegati Academy (privati, con link firmati)
INSERT INTO storage.buckets (id, name, public) VALUES ('foto', 'foto', true) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('documenti', 'documenti', false) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('academy', 'academy', false) ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS foto_proprie ON storage.objects;
CREATE POLICY foto_proprie ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'foto' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'foto' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS documenti_lettura ON storage.objects;
CREATE POLICY documenti_lettura ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'documenti' AND EXISTS (SELECT 1 FROM public.documenti d WHERE d.file_path = name AND ((d.pubblicato AND public.puo_vedere_documento(d.destinatari)) OR public.is_admin()))
);
DROP POLICY IF EXISTS academy_lettura ON storage.objects;
CREATE POLICY academy_lettura ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'academy' AND EXISTS (SELECT 1 FROM public.lezioni l WHERE l.allegato_path = name AND public.puo_vedere_corso(l.corso_id))
);
DROP POLICY IF EXISTS admin_file ON storage.objects;
CREATE POLICY admin_file ON storage.objects FOR ALL TO authenticated
  USING (bucket_id IN ('documenti', 'academy', 'foto') AND public.is_admin())
  WITH CHECK (bucket_id IN ('documenti', 'academy', 'foto') AND public.is_admin());

-- ───────────────────────── Dati iniziali ─────────────────────────
INSERT INTO public.specializzazioni (nome, ordine) VALUES
  ('Epilazione laser', 10), ('Trattamenti viso', 20), ('Trattamenti corpo', 30), ('Massaggi', 40),
  ('Crioterapia', 50), ('Onicotecnica', 60), ('Extension ciglia e laminazione', 70), ('Make-up', 80),
  ('Dermopigmentazione', 90), ('Estetica di base', 100), ('Trattamenti olistici', 110)
ON CONFLICT (nome) DO NOTHING;

INSERT INTO public.pagine (slug, titolo, contenuto, pubblicata) VALUES
  ('come-funziona', 'Come funziona', E'## Per le professioniste\n\n1. Ti iscrivi e completi il profilo: competenze, zone in cui lavori, disponibilità.\n2. TFS verifica i dati e approva il profilo.\n3. I centri ti trovano e ti scrivono: decidi tu se accettare.\n\n## Per i centri estetici\n\n1. Ti iscrivi con i dati del centro.\n2. Dopo l''approvazione cerchi professioniste per competenza e zona.\n3. Invii una richiesta: se la professionista accetta, vi scambiate i contatti.', true),
  ('privacy', 'Informativa privacy', E'*Testo da completare a cura di TFS SRL prima della pubblicazione.*', false),
  ('termini', 'Termini di utilizzo', E'*Testo da completare a cura di TFS SRL prima della pubblicazione.*', false)
ON CONFLICT (slug) DO NOTHING;
