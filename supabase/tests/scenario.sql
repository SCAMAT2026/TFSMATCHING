-- Scenario: admin, professionista, centro; approvazione, ricerca, richiesta, contatti, Academy, documenti.
\set ON_ERROR_STOP on
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-00000000000a', 'admin@tfs.it', '{"ruolo":"admin"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'giulia@pro.it', '{"ruolo":"professionista","privacy":"true","termini":"true"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'centro@bello.it', '{"ruolo":"centro","privacy":"true","termini":"true"}'),
  ('00000000-0000-0000-0000-0000000000c2', 'altro@centro.it', '{"ruolo":"centro"}');
-- "admin" nei metadati NON basta: diventa professionista. L'admin si nomina da SQL.
SELECT ruolo, stato FROM profili WHERE email = 'admin@tfs.it';
UPDATE profili SET ruolo = 'admin', stato = 'approvato' WHERE email = 'admin@tfs.it';
DELETE FROM professioniste WHERE id = '00000000-0000-0000-0000-00000000000a';

CREATE OR REPLACE FUNCTION pg_temp.come(u text) RETURNS void LANGUAGE sql AS $$ SELECT set_config('request.jwt.claim.sub', u, false) $$;

-- la professionista compila e invia in revisione
SET ROLE authenticated; SELECT pg_temp.come('00000000-0000-0000-0000-0000000000b1');
UPDATE professioniste SET nome='Giulia', cognome='Rossi', partita_iva='01234567890', provincia='PD', province_operative='{PD,VI}', titolo='Estetista laser' WHERE id = auth.uid();
INSERT INTO professionista_specializzazioni SELECT auth.uid(), id FROM specializzazioni WHERE nome='Epilazione laser';
UPDATE profili SET stato='in_revisione', telefono='3331112222' WHERE id = auth.uid();
DO $$ BEGIN UPDATE profili SET stato='approvato' WHERE id = auth.uid(); RAISE EXCEPTION 'FALLITO: si è auto-approvata'; EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'tfs:%' THEN RAISE; END IF; END $$;
DO $$ BEGIN UPDATE profili SET ruolo='admin' WHERE id = auth.uid(); RAISE EXCEPTION 'FALLITO: ruolo cambiato'; EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'tfs:%' THEN RAISE; END IF; END $$;

-- il centro (non ancora approvato) non vede professioniste
SELECT pg_temp.come('00000000-0000-0000-0000-0000000000c1');
UPDATE centri SET ragione_sociale='Centro Bello', provincia='PD' WHERE id = auth.uid();
SELECT 'centro non approvato vede' AS caso, count(*) FROM professioniste;

-- l'admin approva entrambi
SELECT pg_temp.come('00000000-0000-0000-0000-00000000000a');
UPDATE profili SET stato='approvato' WHERE email IN ('giulia@pro.it','centro@bello.it');
SELECT email, stato, approvato_at IS NOT NULL AS data_approvazione FROM profili ORDER BY email;

-- il centro approvato trova la professionista e scrive
SELECT pg_temp.come('00000000-0000-0000-0000-0000000000c1');
SELECT 'centro approvato vede' AS caso, nome, cognome, (SELECT count(*) FROM professionista_specializzazioni) AS spec FROM professioniste;
SELECT 'centro vede profili altrui' AS caso, count(*) FROM profili;
INSERT INTO richieste_contatto (centro_id, professionista_id, messaggio, periodo)
  VALUES (auth.uid(), '00000000-0000-0000-0000-0000000000b1', 'Ciao Giulia, cerchiamo supporto laser', 'sabati di gennaio');
SELECT 'contatti prima di accettare' AS caso, count(*) FROM contatti_richiesta((SELECT id FROM richieste_contatto LIMIT 1));

-- un altro centro non approvato non può scrivere
SELECT pg_temp.come('00000000-0000-0000-0000-0000000000c2');
DO $$ BEGIN INSERT INTO richieste_contatto (centro_id, professionista_id, messaggio) VALUES (auth.uid(), '00000000-0000-0000-0000-0000000000b1', 'messaggio di prova lungo'); RAISE EXCEPTION 'FALLITO: centro non approvato ha scritto'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
SELECT 'altro centro vede richieste' AS caso, count(*) FROM richieste_contatto;

-- la professionista vede la richiesta e il centro, accetta
SELECT pg_temp.come('00000000-0000-0000-0000-0000000000b1');
SELECT 'prof vede centro' AS caso, ragione_sociale FROM centri;
DO $$ BEGIN UPDATE richieste_contatto SET messaggio='cambiato'; RAISE EXCEPTION 'FALLITO: messaggio cambiato'; EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'tfs:%' THEN RAISE; END IF; END $$;
UPDATE richieste_contatto SET stato='accettata', risposta='Volentieri!';
SELECT 'contatti centro per prof' AS caso, * FROM contatti_centro_richiesta((SELECT id FROM richieste_contatto LIMIT 1));

SELECT pg_temp.come('00000000-0000-0000-0000-0000000000c1');
SELECT 'contatti dopo accettazione' AS caso, * FROM contatti_richiesta((SELECT id FROM richieste_contatto LIMIT 1));
DO $$ BEGIN UPDATE richieste_contatto SET stato='accettata'; RAISE EXCEPTION 'FALLITO'; EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'tfs:%' THEN RAISE; END IF; END $$;

-- Academy
SELECT pg_temp.come('00000000-0000-0000-0000-00000000000a');
INSERT INTO corsi (slug, titolo, accesso, pubblicato) VALUES ('laser-base', 'Laser base', 'abilitazione', true), ('benvenuto', 'Benvenuto', 'pubblico', true), ('bozza', 'Bozza', 'pubblico', false);
INSERT INTO lezioni (corso_id, titolo, ordine, contenuto) SELECT id, 'Lezione 1', 1, 'segreto' FROM corsi;
INSERT INTO documenti (titolo, file_path, destinatari) VALUES ('Contratto tipo', 'contratti/tipo.pdf', 'tutti'), ('Solo centri', 'c/x.pdf', 'centri');
INSERT INTO storage.objects (bucket_id, name) VALUES ('documenti', 'contratti/tipo.pdf'), ('documenti', 'c/x.pdf');

RESET ROLE; SET ROLE anon; SELECT set_config('request.jwt.claim.sub', '', false);
SELECT 'anon catalogo' AS caso, string_agg(slug, ',' ORDER BY slug) FROM corsi;
SELECT 'anon lezioni leggibili' AS caso, count(*) FROM lezioni;
SELECT 'anon programma laser' AS caso, count(*) FROM programma_corso((SELECT id FROM corsi WHERE slug='laser-base'));

RESET ROLE; SET ROLE authenticated; SELECT pg_temp.come('00000000-0000-0000-0000-0000000000b1');
SELECT 'prof lezioni prima' AS caso, count(*) FROM lezioni;
INSERT INTO iscrizioni_corsi (corso_id, profilo_id, stato) SELECT id, auth.uid(), 'attiva' FROM corsi WHERE slug='laser-base';
SELECT 'iscrizione forzata attiva?' AS caso, stato FROM iscrizioni_corsi;
SELECT 'prof documenti' AS caso, string_agg(titolo, ',') FROM documenti;
SELECT 'prof file' AS caso, string_agg(name, ',') FROM storage.objects;

SELECT pg_temp.come('00000000-0000-0000-0000-00000000000a');
UPDATE iscrizioni_corsi SET stato='attiva';
SELECT pg_temp.come('00000000-0000-0000-0000-0000000000b1');
SELECT 'prof lezioni dopo' AS caso, count(*) FROM lezioni;
SELECT pg_temp.come('00000000-0000-0000-0000-0000000000c1');
SELECT 'centro documenti' AS caso, string_agg(titolo, ',' ORDER BY titolo) FROM documenti;
SELECT 'FINE' AS esito;
