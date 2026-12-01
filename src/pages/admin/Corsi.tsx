import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Check, ExternalLink, Paperclip, Pencil, Plus, Trash2, X } from "lucide-react";
import { messaggioErrore, sb } from "@/lib/supabase";
import { ACCESSO_CORSO, FORMATO, MODALITA, dataIt, slugDa } from "@/lib/dati";
import { AreaTesto, Bottone, Campo, Caricamento, Errore, Etichetta, Input, Modale, Scelta, Scheda } from "@/components/ui";
import { Titolo } from "../area/AreaLayout";

type Corso = {
  id: string; slug: string; titolo: string; sottotitolo: string | null; descrizione: string | null; formato: string; modalita: string;
  durata: string | null; livello: string | null; docente: string | null; copertina_url: string | null; accesso: string; pubblicato: boolean; ordine: number;
};
type Lezione = { id: string; corso_id: string; titolo: string; ordine: number; contenuto: string | null; video_url: string | null; allegato_path: string | null; durata_min: number | null };

const nuovoCorso = (): Partial<Corso> => ({ titolo: "", slug: "", formato: "online", modalita: "gruppo", accesso: "abilitazione", pubblicato: false, ordine: 0 });

export function AdminCorsi() {
  const [modifica, setModifica] = useState<Partial<Corso> | null>(null);
  const [aperto, setAperto] = useState<string | null>(null);
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["admin-corsi"],
    queryFn: async () => {
      const { data, error } = await sb().from("corsi").select("*").order("ordine").order("titolo");
      if (error) throw error;
      return (data ?? []) as Corso[];
    },
  });
  const corso = data.find((c) => c.id === aperto) ?? null;
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Titolo sotto="Catalogo, lezioni e accessi ai corsi.">Academy</Titolo>
        <Bottone onClick={() => setModifica(nuovoCorso())}><Plus className="h-4 w-4" />Nuovo corso</Bottone>
      </div>
      {error ? <Errore e={error} /> : isLoading ? <Caricamento /> : (
        <div className="space-y-3">
          {data.map((c) => (
            <Scheda key={c.id} className="p-4 sm:p-4">
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setAperto(aperto === c.id ? null : c.id)}>
                  <p className="font-medium text-primario">{c.titolo}</p>
                  <p className="text-xs text-tenue">{FORMATO[c.formato]} · {MODALITA[c.modalita]} · {ACCESSO_CORSO[c.accesso]}</p>
                </button>
                <Etichetta tono={c.pubblicato ? "ok" : "neutro"}>{c.pubblicato ? "Pubblicato" : "Bozza"}</Etichetta>
                <Link to={`/academy/${c.slug}`} target="_blank" className="rounded-md p-2 text-tenue hover:bg-sabbia" title="Apri pagina"><ExternalLink className="h-4 w-4" /></Link>
                <Bottone piccolo variante="secondario" onClick={() => setModifica(c)}><Pencil className="h-4 w-4" />Modifica</Bottone>
                <Bottone piccolo variante="fantasma" onClick={() => setAperto(aperto === c.id ? null : c.id)}>{aperto === c.id ? "Chiudi" : "Lezioni e iscritti"}</Bottone>
              </div>
              {aperto === c.id && corso && <div className="mt-4 grid gap-6 border-t border-bordo pt-4 lg:grid-cols-2"><Lezioni corso={corso} /><Iscrizioni corso={corso} /></div>}
            </Scheda>
          ))}
          {!data.length && <p className="py-8 text-sm text-tenue">Nessun corso: crea il primo.</p>}
        </div>
      )}
      {modifica && <FormCorso c={modifica} onClose={() => setModifica(null)} />}
    </>
  );
}

function FormCorso({ c, onClose }: { c: Partial<Corso>; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<Partial<Corso>>(c);
  const set = (k: keyof Corso, v: unknown) => setF((x) => ({ ...x, [k]: v }));
  const salva = useMutation({
    mutationFn: async () => {
      const dati = {
        titolo: f.titolo?.trim(), slug: (f.slug?.trim() || slugDa(f.titolo ?? "")), sottotitolo: f.sottotitolo || null, descrizione: f.descrizione || null,
        formato: f.formato, modalita: f.modalita, durata: f.durata || null, livello: f.livello || null, docente: f.docente || null,
        copertina_url: f.copertina_url || null, accesso: f.accesso, pubblicato: !!f.pubblicato, ordine: Number(f.ordine) || 0,
      };
      const r = f.id ? await sb().from("corsi").update(dati).eq("id", f.id) : await sb().from("corsi").insert(dati);
      if (r.error) throw r.error;
    },
    onSuccess: () => { toast.success("Corso salvato"); qc.invalidateQueries({ queryKey: ["admin-corsi"] }); onClose(); },
    onError: (e) => toast.error(messaggioErrore(e).includes("slug") ? "Indirizzo (slug) non valido o già usato." : messaggioErrore(e)),
  });
  const elimina = useMutation({
    mutationFn: async () => { const { error } = await sb().from("corsi").delete().eq("id", f.id!); if (error) throw error; },
    onSuccess: () => { toast.success("Corso eliminato"); qc.invalidateQueries({ queryKey: ["admin-corsi"] }); onClose(); },
    onError: (e) => toast.error(messaggioErrore(e)),
  });
  return (
    <Modale titolo={f.id ? "Modifica corso" : "Nuovo corso"} onClose={onClose} larga>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); salva.mutate(); }}>
        <Campo etichetta="Titolo"><Input required minLength={3} maxLength={150} value={f.titolo ?? ""} onChange={(e) => set("titolo", e.target.value)} /></Campo>
        <Campo etichetta="Indirizzo della pagina" aiuto={`/academy/${f.slug || slugDa(f.titolo ?? "") || "…"}`}>
          <Input value={f.slug ?? ""} placeholder={slugDa(f.titolo ?? "")} onChange={(e) => set("slug", slugDa(e.target.value))} />
        </Campo>
        <Campo etichetta="Sottotitolo"><Input maxLength={250} value={f.sottotitolo ?? ""} onChange={(e) => set("sottotitolo", e.target.value)} /></Campo>
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo etichetta="Formato"><Scelta value={f.formato} onChange={(e) => set("formato", e.target.value)}>{Object.entries(FORMATO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Scelta></Campo>
          <Campo etichetta="Modalità"><Scelta value={f.modalita} onChange={(e) => set("modalita", e.target.value)}>{Object.entries(MODALITA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Scelta></Campo>
          <Campo etichetta="Livello"><Scelta value={f.livello ?? ""} onChange={(e) => set("livello", e.target.value)}><option value="">—</option><option value="base">base</option><option value="intermedio">intermedio</option><option value="avanzato">avanzato</option></Scelta></Campo>
          <Campo etichetta="Durata"><Input placeholder="es. 6 ore" maxLength={80} value={f.durata ?? ""} onChange={(e) => set("durata", e.target.value)} /></Campo>
          <Campo etichetta="Docente"><Input maxLength={120} value={f.docente ?? ""} onChange={(e) => set("docente", e.target.value)} /></Campo>
          <Campo etichetta="Ordine nel catalogo"><Input type="number" value={f.ordine ?? 0} onChange={(e) => set("ordine", e.target.value)} /></Campo>
        </div>
        <Campo etichetta="Accesso ai contenuti" aiuto="Libero: tutti. Per iscritte e centri: profili approvati. Su abilitazione: TFS attiva ogni iscrizione.">
          <Scelta value={f.accesso} onChange={(e) => set("accesso", e.target.value)}>{Object.entries(ACCESSO_CORSO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Scelta>
        </Campo>
        <Campo etichetta="Immagine di copertina (link)"><Input type="url" placeholder="https://…" value={f.copertina_url ?? ""} onChange={(e) => set("copertina_url", e.target.value)} /></Campo>
        <Campo etichetta="Descrizione" aiuto="Testo con formattazione Markdown (## titoli, - elenchi, **grassetto**)."><AreaTesto className="min-h-40" maxLength={10000} value={f.descrizione ?? ""} onChange={(e) => set("descrizione", e.target.value)} /></Campo>
        <label className="flex items-center gap-2 text-sm text-primario"><input type="checkbox" checked={!!f.pubblicato} onChange={(e) => set("pubblicato", e.target.checked)} />Pubblicato nel catalogo</label>
        <div className="flex flex-wrap justify-between gap-2 border-t border-bordo pt-4">
          {f.id ? <Bottone type="button" variante="pericolo" carica={elimina.isPending} onClick={() => { if (window.confirm("Eliminare il corso con lezioni e iscrizioni?")) elimina.mutate(); }}><Trash2 className="h-4 w-4" />Elimina</Bottone> : <span />}
          <Bottone type="submit" carica={salva.isPending}>Salva corso</Bottone>
        </div>
      </form>
    </Modale>
  );
}

function Lezioni({ corso }: { corso: Corso }) {
  const qc = useQueryClient();
  const [modifica, setModifica] = useState<Partial<Lezione> | null>(null);
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-lezioni", corso.id],
    queryFn: async () => {
      const { data, error } = await sb().from("lezioni").select("*").eq("corso_id", corso.id).order("ordine");
      if (error) throw error;
      return (data ?? []) as Lezione[];
    },
  });
  const sposta = useMutation({
    mutationFn: async ({ i, d }: { i: number; d: -1 | 1 }) => {
      const a = data[i], b = data[i + d];
      if (!a || !b) return;
      const r1 = await sb().from("lezioni").update({ ordine: b.ordine === a.ordine ? a.ordine + d : b.ordine }).eq("id", a.id);
      const r2 = await sb().from("lezioni").update({ ordine: a.ordine }).eq("id", b.id);
      if (r1.error || r2.error) throw r1.error ?? r2.error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-lezioni", corso.id] }),
  });
  return (
    <div>
      <div className="flex items-center justify-between"><h3 className="text-xl text-primario">Lezioni</h3>
        <Bottone piccolo variante="secondario" onClick={() => setModifica({ corso_id: corso.id, ordine: (data.at(-1)?.ordine ?? 0) + 1, titolo: "" })}><Plus className="h-4 w-4" />Lezione</Bottone></div>
      {isLoading ? <Caricamento /> : (
        <ol className="mt-2 divide-y divide-bordo rounded-lg border border-bordo bg-white">
          {data.map((l, i) => (
            <li key={l.id} className="flex items-center gap-2 p-2.5 text-sm">
              <span className="w-5 text-xs text-tenue">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate text-primario">{l.titolo}</span>
              {l.allegato_path && <Paperclip className="h-3.5 w-3.5 text-tenue" />}
              <button type="button" className="p-1 text-tenue disabled:opacity-30" disabled={i === 0} onClick={() => sposta.mutate({ i, d: -1 })} aria-label="Su"><ArrowUp className="h-3.5 w-3.5" /></button>
              <button type="button" className="p-1 text-tenue disabled:opacity-30" disabled={i === data.length - 1} onClick={() => sposta.mutate({ i, d: 1 })} aria-label="Giù"><ArrowDown className="h-3.5 w-3.5" /></button>
              <button type="button" className="p-1 text-primario" onClick={() => setModifica(l)} aria-label="Modifica"><Pencil className="h-3.5 w-3.5" /></button>
            </li>
          ))}
          {!data.length && <li className="p-3 text-sm text-tenue">Nessuna lezione.</li>}
        </ol>
      )}
      {modifica && <FormLezione l={modifica} onClose={() => setModifica(null)} />}
    </div>
  );
}

function FormLezione({ l, onClose }: { l: Partial<Lezione>; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<Partial<Lezione>>(l);
  const [file, setFile] = useState<File | null>(null);
  const set = (k: keyof Lezione, v: unknown) => setF((x) => ({ ...x, [k]: v }));
  const salva = useMutation({
    mutationFn: async () => {
      let allegato = f.allegato_path ?? null;
      if (file) {
        if (file.size > 50 * 1024 * 1024) throw new Error("File troppo grande (max 50 MB).");
        allegato = `${f.corso_id}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, "_")}`;
        const up = await sb().storage.from("academy").upload(allegato, file, { contentType: file.type });
        if (up.error) throw up.error;
      }
      const dati = { corso_id: f.corso_id, titolo: f.titolo?.trim(), ordine: Number(f.ordine) || 0, contenuto: f.contenuto || null,
        video_url: f.video_url?.trim() || null, allegato_path: allegato, durata_min: f.durata_min ? Number(f.durata_min) : null };
      const r = f.id ? await sb().from("lezioni").update(dati).eq("id", f.id) : await sb().from("lezioni").insert(dati);
      if (r.error) throw r.error;
    },
    onSuccess: () => { toast.success("Lezione salvata"); qc.invalidateQueries({ queryKey: ["admin-lezioni", f.corso_id] }); onClose(); },
    onError: (e) => toast.error(messaggioErrore(e).includes("video_url") ? "Il link del video deve iniziare con https://" : messaggioErrore(e)),
  });
  const elimina = useMutation({
    mutationFn: async () => { const { error } = await sb().from("lezioni").delete().eq("id", f.id!); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-lezioni", f.corso_id] }); onClose(); },
  });
  return (
    <Modale titolo={f.id ? "Modifica lezione" : "Nuova lezione"} onClose={onClose} larga>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); salva.mutate(); }}>
        <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
          <Campo etichetta="Titolo"><Input required minLength={2} maxLength={150} value={f.titolo ?? ""} onChange={(e) => set("titolo", e.target.value)} /></Campo>
          <Campo etichetta="Durata (min)"><Input type="number" min={0} value={f.durata_min ?? ""} onChange={(e) => set("durata_min", e.target.value)} /></Campo>
        </div>
        <Campo etichetta="Video (link YouTube, Vimeo o file)" aiuto="Per video riservati usa link non in elenco."><Input type="url" placeholder="https://…" value={f.video_url ?? ""} onChange={(e) => set("video_url", e.target.value)} /></Campo>
        <Campo etichetta="Contenuto" aiuto="Markdown: ## titoli, - elenchi, **grassetto**."><AreaTesto className="min-h-48" maxLength={50000} value={f.contenuto ?? ""} onChange={(e) => set("contenuto", e.target.value)} /></Campo>
        <Campo etichetta="Materiale scaricabile" aiuto={f.allegato_path && !file ? `Attuale: ${f.allegato_path.split("/").pop()}` : "PDF, slide, schede (max 50 MB)."}>
          <input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block text-sm" />
        </Campo>
        <div className="flex flex-wrap justify-between gap-2 border-t border-bordo pt-4">
          {f.id ? <Bottone type="button" variante="pericolo" onClick={() => { if (window.confirm("Eliminare la lezione?")) elimina.mutate(); }}><Trash2 className="h-4 w-4" />Elimina</Bottone> : <span />}
          <Bottone type="submit" carica={salva.isPending}>Salva lezione</Bottone>
        </div>
      </form>
    </Modale>
  );
}

function Iscrizioni({ corso }: { corso: Corso }) {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-iscrizioni", corso.id],
    queryFn: async () => {
      const { data, error } = await sb().from("iscrizioni_corsi").select("profilo_id, stato, created_at, profili(email, ruolo)").eq("corso_id", corso.id).order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
  const cambia = useMutation({
    mutationFn: async ({ id, stato }: { id: string; stato: string }) => {
      const { error } = await sb().from("iscrizioni_corsi").update({ stato }).eq("corso_id", corso.id).eq("profilo_id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-iscrizioni", corso.id] }); qc.invalidateQueries({ queryKey: ["admin-panoramica"] }); },
    onError: (e) => toast.error(messaggioErrore(e)),
  });
  return (
    <div>
      <h3 className="text-xl text-primario">Iscritti ({data.length})</h3>
      {isLoading ? <Caricamento /> : (
        <ul className="mt-2 divide-y divide-bordo rounded-lg border border-bordo bg-white">
          {data.map((i) => (
            <li key={i.profilo_id} className="flex flex-wrap items-center gap-2 p-2.5 text-sm">
              <span className="min-w-0 flex-1 truncate">{i.profili?.email}<span className="ml-1 text-xs text-tenue">· {dataIt(i.created_at)}</span></span>
              <Etichetta tono={i.stato === "attiva" ? "ok" : i.stato === "richiesta" ? "attesa" : "errore"}>{i.stato}</Etichetta>
              {i.stato !== "attiva" && <button type="button" className="rounded p-1 text-successo hover:bg-successo/10" title="Abilita" onClick={() => cambia.mutate({ id: i.profilo_id, stato: "attiva" })}><Check className="h-4 w-4" /></button>}
              {i.stato !== "revocata" && <button type="button" className="rounded p-1 text-errore hover:bg-errore/10" title="Revoca" onClick={() => cambia.mutate({ id: i.profilo_id, stato: "revocata" })}><X className="h-4 w-4" /></button>}
            </li>
          ))}
          {!data.length && <li className="p-3 text-sm text-tenue">Nessun iscritto.</li>}
        </ul>
      )}
    </div>
  );
}
