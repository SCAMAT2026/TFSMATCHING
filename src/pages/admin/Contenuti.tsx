import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, Eye, EyeOff, Plus, Trash2, Upload } from "lucide-react";
import { messaggioErrore, sb } from "@/lib/supabase";
import { dataIt, slugDa } from "@/lib/dati";
import { AreaTesto, Bottone, Campo, Caricamento, Errore, Etichetta, Input, Modale, Scelta, Scheda } from "@/components/ui";
import { Titolo } from "../area/AreaLayout";
import { scaricaDocumento } from "../area/DocumentiCorsi";

const DESTINATARI: Record<string, string> = { tutti: "Tutti", professioniste: "Solo professioniste", centri: "Solo centri" };

export function AdminDocumenti() {
  const qc = useQueryClient();
  const [nuovo, setNuovo] = useState(false);
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["admin-documenti"],
    queryFn: async () => {
      const { data, error } = await sb().from("documenti").select("*").order("categoria").order("titolo");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
  const pubblica = useMutation({
    mutationFn: async ({ id, v }: { id: string; v: boolean }) => { const { error } = await sb().from("documenti").update({ pubblicato: v }).eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-documenti"] }),
  });
  const elimina = useMutation({
    mutationFn: async (d: any) => {
      const { error } = await sb().from("documenti").delete().eq("id", d.id);
      if (error) throw error;
      await sb().storage.from("documenti").remove([d.file_path]);
    },
    onSuccess: () => { toast.success("Documento eliminato"); qc.invalidateQueries({ queryKey: ["admin-documenti"] }); },
    onError: (e) => toast.error(messaggioErrore(e)),
  });
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Titolo sotto="Format e modelli scaricabili dagli iscritti approvati.">Documenti</Titolo>
        <Bottone onClick={() => setNuovo(true)}><Upload className="h-4 w-4" />Carica documento</Bottone>
      </div>
      {error ? <Errore e={error} /> : isLoading ? <Caricamento /> : (
        <div className="divide-y divide-bordo rounded-xl border border-bordo bg-carta">
          {data.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-primario">{d.titolo}</p>
                <p className="text-xs text-tenue">{d.categoria} · {DESTINATARI[d.destinatari]} · {dataIt(d.created_at)}</p>
              </div>
              <Etichetta tono={d.pubblicato ? "ok" : "neutro"}>{d.pubblicato ? "Pubblicato" : "Nascosto"}</Etichetta>
              <button type="button" className="rounded p-2 text-tenue hover:bg-sabbia" title="Scarica" onClick={() => scaricaDocumento(d.file_path, d.file_nome)}><Download className="h-4 w-4" /></button>
              <button type="button" className="rounded p-2 text-tenue hover:bg-sabbia" title={d.pubblicato ? "Nascondi" : "Pubblica"} onClick={() => pubblica.mutate({ id: d.id, v: !d.pubblicato })}>{d.pubblicato ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
              <button type="button" className="rounded p-2 text-errore hover:bg-errore/10" title="Elimina" onClick={() => { if (window.confirm(`Eliminare "${d.titolo}"?`)) elimina.mutate(d); }}><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          {!data.length && <p className="p-4 text-sm text-tenue">Nessun documento caricato.</p>}
        </div>
      )}
      {nuovo && <NuovoDocumento categorie={[...new Set(data.map((d) => d.categoria as string))]} onClose={() => setNuovo(false)} />}
    </>
  );
}

function NuovoDocumento({ categorie, onClose }: { categorie: string[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ titolo: "", descrizione: "", categoria: categorie[0] ?? "Collaborazioni", destinatari: "tutti" });
  const [file, setFile] = useState<File | null>(null);
  const carica = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Scegli il file.");
      if (file.size > 25 * 1024 * 1024) throw new Error("File troppo grande (max 25 MB).");
      const path = `${slugDa(f.categoria) || "generale"}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, "_")}`;
      const up = await sb().storage.from("documenti").upload(path, file, { contentType: file.type });
      if (up.error) throw up.error;
      const { error } = await sb().from("documenti").insert({ ...f, descrizione: f.descrizione || null, file_path: path, file_nome: file.name });
      if (error) { await sb().storage.from("documenti").remove([path]); throw error; }
    },
    onSuccess: () => { toast.success("Documento pubblicato"); qc.invalidateQueries({ queryKey: ["admin-documenti"] }); onClose(); },
    onError: (e) => toast.error(messaggioErrore(e)),
  });
  return (
    <Modale titolo="Carica documento" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); carica.mutate(); }}>
        <Campo etichetta="File"><input type="file" required onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block text-sm" /></Campo>
        <Campo etichetta="Titolo"><Input required minLength={3} maxLength={150} value={f.titolo} onChange={(e) => setF({ ...f, titolo: e.target.value })} /></Campo>
        <Campo etichetta="Categoria" aiuto="Es. Collaborazioni, Privacy, Organizzazione">
          <Input list="categorie-doc" required minLength={2} maxLength={60} value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })} />
          <datalist id="categorie-doc">{categorie.map((c) => <option key={c} value={c} />)}</datalist>
        </Campo>
        <Campo etichetta="Per chi"><Scelta value={f.destinatari} onChange={(e) => setF({ ...f, destinatari: e.target.value })}>{Object.entries(DESTINATARI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Scelta></Campo>
        <Campo etichetta="Descrizione"><AreaTesto className="min-h-20" maxLength={1000} value={f.descrizione} onChange={(e) => setF({ ...f, descrizione: e.target.value })} /></Campo>
        <Bottone type="submit" className="w-full" carica={carica.isPending}><Upload className="h-4 w-4" />Carica e pubblica</Bottone>
      </form>
    </Modale>
  );
}

export function AdminContenuti() {
  return (
    <>
      <Titolo sotto="Pagine informative (come funziona, privacy, termini) e specializzazioni della ricerca.">Pagine e categorie</Titolo>
      <div className="space-y-8"><Pagine /><Specializzazioni /></div>
    </>
  );
}

function Pagine() {
  const [aperta, setAperta] = useState<any | null>(null);
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-pagine"],
    queryFn: async () => {
      const { data, error } = await sb().from("pagine").select("*").order("slug");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
  return (
    <section>
      <div className="flex items-center justify-between"><h2 className="text-2xl text-primario">Pagine</h2>
        <Bottone piccolo variante="secondario" onClick={() => setAperta({ slug: "", titolo: "", contenuto: "", pubblicata: false, nuova: true })}><Plus className="h-4 w-4" />Pagina</Bottone></div>
      {isLoading ? <Caricamento /> : (
        <div className="mt-3 divide-y divide-bordo rounded-xl border border-bordo bg-carta">
          {data.map((p) => (
            <button key={p.slug} type="button" onClick={() => setAperta(p)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-sabbia/50">
              <span className="min-w-0 flex-1"><span className="font-medium text-primario">{p.titolo}</span><span className="ml-2 text-xs text-tenue">/p/{p.slug}</span></span>
              <Etichetta tono={p.pubblicata ? "ok" : "attesa"}>{p.pubblicata ? "Pubblicata" : "Da completare"}</Etichetta>
            </button>
          ))}
        </div>
      )}
      {aperta && <FormPagina p={aperta} onClose={() => setAperta(null)} />}
    </section>
  );
}

function FormPagina({ p, onClose }: { p: any; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState(p);
  const salva = useMutation({
    mutationFn: async () => {
      const dati = { slug: f.nuova ? slugDa(f.slug || f.titolo) : f.slug, titolo: f.titolo.trim(), contenuto: f.contenuto, pubblicata: f.pubblicata };
      const r = f.nuova ? await sb().from("pagine").insert(dati) : await sb().from("pagine").update(dati).eq("slug", f.slug);
      if (r.error) throw r.error;
    },
    onSuccess: () => { toast.success("Pagina salvata"); qc.invalidateQueries({ queryKey: ["admin-pagine"] }); qc.invalidateQueries({ queryKey: ["pagina"] }); onClose(); },
    onError: (e) => toast.error(messaggioErrore(e)),
  });
  return (
    <Modale titolo={f.nuova ? "Nuova pagina" : f.titolo} onClose={onClose} larga>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); salva.mutate(); }}>
        <Campo etichetta="Titolo"><Input required value={f.titolo} onChange={(e) => setF({ ...f, titolo: e.target.value })} /></Campo>
        {f.nuova && <Campo etichetta="Indirizzo" aiuto={`/p/${slugDa(f.slug || f.titolo) || "…"}`}><Input value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} /></Campo>}
        <Campo etichetta="Contenuto (Markdown)"><AreaTesto className="min-h-72 font-mono text-sm" maxLength={50000} value={f.contenuto} onChange={(e) => setF({ ...f, contenuto: e.target.value })} /></Campo>
        <label className="flex items-center gap-2 text-sm text-primario"><input type="checkbox" checked={f.pubblicata} onChange={(e) => setF({ ...f, pubblicata: e.target.checked })} />Pubblicata</label>
        <Bottone type="submit" carica={salva.isPending}>Salva</Bottone>
      </form>
    </Modale>
  );
}

function Specializzazioni() {
  const qc = useQueryClient();
  const [nome, setNome] = useState("");
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["admin-spec"],
    queryFn: async () => {
      const { data, error } = await sb().from("specializzazioni").select("*").order("ordine").order("nome");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
  const aggiorna = () => { qc.invalidateQueries({ queryKey: ["admin-spec"] }); qc.invalidateQueries({ queryKey: ["specializzazioni"] }); };
  const aggiungi = useMutation({
    mutationFn: async () => {
      const { error } = await sb().from("specializzazioni").insert({ nome: nome.trim(), ordine: (data.at(-1)?.ordine ?? 0) + 10 });
      if (error) throw error;
    },
    onSuccess: () => { setNome(""); aggiorna(); },
    onError: (e) => toast.error(messaggioErrore(e).includes("duplicate") ? "Esiste già." : messaggioErrore(e)),
  });
  const attiva = useMutation({
    mutationFn: async ({ id, v }: { id: string; v: boolean }) => { const { error } = await sb().from("specializzazioni").update({ attiva: v }).eq("id", id); if (error) throw error; },
    onSuccess: aggiorna,
  });
  return (
    <section>
      <h2 className="text-2xl text-primario">Specializzazioni</h2>
      <p className="text-sm text-tenue">Le competenze che le professioniste scelgono e i centri filtrano.</p>
      {error ? <Errore e={error} /> : isLoading ? <Caricamento /> : (
        <Scheda className="mt-3 space-y-4">
          <div className="flex flex-wrap gap-2">
            {data.map((s) => (
              <button key={s.id} type="button" onClick={() => attiva.mutate({ id: s.id, v: !s.attiva })} title={s.attiva ? "Disattiva" : "Riattiva"}
                className={`rounded-full border px-3 py-1 text-sm ${s.attiva ? "border-bordo bg-white text-primario" : "border-dashed border-bordo text-tenue line-through"}`}>{s.nome}</button>
            ))}
          </div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (nome.trim().length >= 2) aggiungi.mutate(); }}>
            <Input placeholder="Nuova specializzazione" maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />
            <Bottone type="submit" variante="secondario" carica={aggiungi.isPending}><Plus className="h-4 w-4" />Aggiungi</Bottone>
          </form>
          <p className="text-xs text-tenue">Tocca una specializzazione per disattivarla (resta sui profili che già la usano, ma non si sceglie più).</p>
        </Scheda>
      )}
    </section>
  );
}
