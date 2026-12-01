import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Inbox, Pause, Search, Undo2 } from "lucide-react";
import { messaggioErrore, sb } from "@/lib/supabase";
import { STATO_PROFILO, STATO_RICHIESTA, dataIt, partitaIvaValida } from "@/lib/dati";
import { Bottone, Caricamento, Errore, Etichetta, Input, Modale, Scelta, Scheda } from "@/components/ui";
import { Titolo } from "../area/AreaLayout";

type Riga = {
  id: string; ruolo: string; stato: string; email: string; telefono: string | null; nota_admin: string | null; created_at: string; approvato_at: string | null;
  professioniste: any | null; centri: any | null;
};

const nome = (r: Riga) => r.ruolo === "centro"
  ? r.centri?.ragione_sociale || "(centro senza nome)"
  : `${r.professioniste?.nome ?? ""} ${r.professioniste?.cognome ?? ""}`.trim() || "(senza nome)";

export function AdminPanoramica() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-panoramica"],
    queryFn: async () => {
      const conta = async (t: string, f?: (q: any) => any) => {
        let q = sb().from(t).select("*", { count: "exact", head: true });
        if (f) q = f(q);
        const { count, error } = await q;
        if (error) throw error;
        return count ?? 0;
      };
      const [revisione, pro, centri, aperte, accettate, abilitare, corsi, documenti] = await Promise.all([
        conta("profili", (q) => q.eq("stato", "in_revisione")),
        conta("profili", (q) => q.eq("ruolo", "professionista").eq("stato", "approvato")),
        conta("profili", (q) => q.eq("ruolo", "centro").eq("stato", "approvato")),
        conta("richieste_contatto", (q) => q.eq("stato", "inviata")),
        conta("richieste_contatto", (q) => q.eq("stato", "accettata")),
        conta("iscrizioni_corsi", (q) => q.eq("stato", "richiesta")),
        conta("corsi", (q) => q.eq("pubblicato", true)),
        conta("documenti", (q) => q.eq("pubblicato", true)),
      ]);
      return { revisione, pro, centri, aperte, accettate, abilitare, corsi, documenti };
    },
  });
  const box = (l: string, v: number | undefined, evid = false) => (
    <div className={`rounded-xl border p-4 ${evid && v ? "border-attesa/50 bg-attesa/5" : "border-bordo bg-carta"}`}>
      <p className="text-xs text-tenue">{l}</p><p className="mt-1 font-serif text-4xl text-primario">{v ?? "—"}</p>
    </div>
  );
  return (
    <>
      <Titolo sotto="Lo stato della piattaforma TFS Connect.">Amministrazione</Titolo>
      {error ? <Errore e={error} /> : isLoading ? <Caricamento /> : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {box("Profili da verificare", data?.revisione, true)}
          {box("Professioniste approvate", data?.pro)}
          {box("Centri approvati", data?.centri)}
          {box("Accessi Academy da abilitare", data?.abilitare, true)}
          {box("Richieste in attesa", data?.aperte)}
          {box("Collaborazioni avviate", data?.accettate)}
          {box("Corsi pubblicati", data?.corsi)}
          {box("Documenti pubblicati", data?.documenti)}
        </div>
      )}
    </>
  );
}

export function AdminUtenti() {
  const [filtro, setFiltro] = useState("in_revisione");
  const [ruolo, setRuolo] = useState("");
  const [cerca, setCerca] = useState("");
  const [aperto, setAperto] = useState<Riga | null>(null);
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["admin-utenti"],
    queryFn: async () => {
      const { data, error } = await sb().from("profili")
        .select("id, ruolo, stato, email, telefono, nota_admin, created_at, approvato_at, professioniste(*), centri(*)")
        .order("created_at", { ascending: false }).limit(2000);
      if (error) throw error;
      return (data ?? []) as unknown as Riga[];
    },
  });
  const elenco = useMemo(() => {
    const t = cerca.trim().toLowerCase();
    return data.filter((r) => (!filtro || r.stato === filtro) && (!ruolo || r.ruolo === ruolo) && (!t || `${nome(r)} ${r.email}`.toLowerCase().includes(t)));
  }, [data, filtro, ruolo, cerca]);
  return (
    <>
      <Titolo sotto="Verifica e approva professioniste e centri prima che diventino visibili.">Iscritti</Titolo>
      <div className="flex flex-wrap gap-2">
        <Scelta className="w-auto" value={filtro} onChange={(e) => setFiltro(e.target.value)}>
          <option value="">Tutti gli stati</option>{Object.entries(STATO_PROFILO).map(([k, v]) => <option key={k} value={k}>{v.l}</option>)}
        </Scelta>
        <Scelta className="w-auto" value={ruolo} onChange={(e) => setRuolo(e.target.value)}>
          <option value="">Professioniste e centri</option><option value="professionista">Professioniste</option><option value="centro">Centri</option><option value="admin">Amministratori</option>
        </Scelta>
        <div className="relative min-w-56 flex-1"><Search className="absolute left-3 top-3.5 h-4 w-4 text-tenue" /><Input className="pl-9" placeholder="Nome o email" value={cerca} onChange={(e) => setCerca(e.target.value)} /></div>
      </div>
      <div className="mt-4">
        {error ? <Errore e={error} /> : isLoading ? <Caricamento /> : !elenco.length ? <p className="py-8 text-sm text-tenue">Nessun iscritto in questa vista.</p> : (
          <div className="divide-y divide-bordo rounded-xl border border-bordo bg-carta">
            {elenco.map((r) => (
              <button key={r.id} type="button" onClick={() => setAperto(r)} className="flex w-full flex-wrap items-center gap-3 p-4 text-left hover:bg-sabbia/50">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-primario">{nome(r)}</p>
                  <p className="truncate text-xs text-tenue">{r.ruolo === "centro" ? "Centro" : r.ruolo === "admin" ? "Admin" : "Professionista"} · {r.email} · iscritto il {dataIt(r.created_at)}</p>
                </div>
                <Etichetta tono={STATO_PROFILO[r.stato].tono}>{STATO_PROFILO[r.stato].l}</Etichetta>
              </button>
            ))}
          </div>
        )}
      </div>
      {aperto && <DettaglioIscritto r={aperto} onClose={() => setAperto(null)} />}
    </>
  );
}

function DettaglioIscritto({ r, onClose }: { r: Riga; onClose: () => void }) {
  const qc = useQueryClient();
  const [nota, setNota] = useState(r.nota_admin ?? "");
  const cambia = useMutation({
    mutationFn: async (stato: string) => {
      const { error } = await sb().from("profili").update({ stato, nota_admin: nota.trim() || null }).eq("id", r.id);
      if (error) throw error;
      return stato;
    },
    onSuccess: (s) => { toast.success(s === "approvato" ? "Profilo approvato" : s === "sospeso" ? "Profilo sospeso" : "Profilo aggiornato"); qc.invalidateQueries({ queryKey: ["admin-utenti"] }); qc.invalidateQueries({ queryKey: ["admin-panoramica"] }); onClose(); },
    onError: (e) => toast.error(messaggioErrore(e)),
  });
  const p = r.professioniste, c = r.centri;
  const riga = (l: string, v: unknown) => (v == null || v === "" || (Array.isArray(v) && !v.length) ? null : (
    <div className="grid grid-cols-[9rem_1fr] gap-2 py-1.5 text-sm"><span className="text-tenue">{l}</span><span className="whitespace-pre-line text-inchiostro">{Array.isArray(v) ? v.join(", ") : String(v)}</span></div>
  ));
  const piva = p?.partita_iva ?? c?.partita_iva;
  return (
    <Modale titolo={nome(r)} onClose={onClose} larga>
      <div className="flex flex-wrap gap-2"><Etichetta tono={STATO_PROFILO[r.stato].tono}>{STATO_PROFILO[r.stato].l}</Etichetta>{r.approvato_at && <Etichetta>approvato il {dataIt(r.approvato_at)}</Etichetta>}</div>
      <div className="mt-4 divide-y divide-bordo">
        {riga("Email", r.email)}{riga("Telefono", r.telefono)}
        {piva && <div className="grid grid-cols-[9rem_1fr] gap-2 py-1.5 text-sm"><span className="text-tenue">Partita IVA</span>
          <span>{piva} {partitaIvaValida(piva) ? <Etichetta tono="ok">formato valido</Etichetta> : <Etichetta tono="errore">non valida</Etichetta>}</span></div>}
        {p && <>{riga("Qualifica", p.titolo)}{riga("Comune", [p.comune, p.provincia].filter(Boolean).join(" "))}{riga("Province", p.province_operative)}{riga("Esperienza", p.anni_esperienza ? `${p.anni_esperienza} anni` : null)}{riga("Servizi", p.servizi_offerti)}{riga("Presentazione", p.bio)}{riga("Visibile in ricerca", p.visibile ? "Sì" : "No")}</>}
        {c && <>{riga("Referente", c.referente)}{riga("Indirizzo", [c.indirizzo, c.comune, c.provincia].filter(Boolean).join(", "))}{riga("Sito", c.sito)}{riga("Presentazione", c.descrizione)}</>}
      </div>
      <p className="mt-3 text-xs text-tenue">Verifica la partita IVA anche sul sito dell'Agenzia delle Entrate (VIES / verifica partita IVA) prima di approvare.</p>
      {r.ruolo !== "admin" && (
        <div className="mt-5 space-y-3 border-t border-bordo pt-4">
          <label className="block space-y-1.5"><span className="text-sm font-medium text-primario">Nota per l'iscritto (la vede nel suo profilo)</span>
            <Input value={nota} maxLength={500} placeholder="Es. manca la partita IVA corretta" onChange={(e) => setNota(e.target.value)} /></label>
          <div className="flex flex-wrap gap-2">
            {r.stato !== "approvato" && <Bottone piccolo carica={cambia.isPending} onClick={() => cambia.mutate("approvato")}><Check className="h-4 w-4" />Approva</Bottone>}
            {r.stato !== "bozza" && <Bottone piccolo variante="secondario" carica={cambia.isPending} onClick={() => cambia.mutate("bozza")}><Undo2 className="h-4 w-4" />Rimanda da completare</Bottone>}
            {r.stato !== "sospeso" && <Bottone piccolo variante="pericolo" carica={cambia.isPending} onClick={() => { if (window.confirm("Sospendere il profilo? Non sarà più visibile e non potrà usare la piattaforma.")) cambia.mutate("sospeso"); }}><Pause className="h-4 w-4" />Sospendi</Bottone>}
            {r.stato === "approvato" && <Bottone piccolo variante="fantasma" carica={cambia.isPending} onClick={() => cambia.mutate("approvato")}>Salva nota</Bottone>}
          </div>
        </div>
      )}
    </Modale>
  );
}

export function AdminRichieste() {
  const [stato, setStato] = useState("");
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["admin-richieste"],
    queryFn: async () => {
      const { data, error } = await sb().from("richieste_contatto")
        .select("id, stato, periodo, messaggio, risposta, created_at, risposta_at, centri(ragione_sociale, comune), professioniste(nome, cognome)")
        .order("created_at", { ascending: false }).limit(1000);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
  const elenco = data.filter((r) => !stato || r.stato === stato);
  return (
    <>
      <Titolo sotto="Supervisione dei contatti tra centri e professioniste.">Richieste di contatto</Titolo>
      <Scelta className="w-auto" value={stato} onChange={(e) => setStato(e.target.value)}>
        <option value="">Tutte</option>{Object.entries(STATO_RICHIESTA).map(([k, v]) => <option key={k} value={k}>{v.l}</option>)}
      </Scelta>
      <div className="mt-4">
        {error ? <Errore e={error} /> : isLoading ? <Caricamento /> : !elenco.length ? <p className="py-8 text-sm text-tenue"><Inbox className="mr-1 inline h-4 w-4" />Nessuna richiesta.</p> : (
          <div className="space-y-3">
            {elenco.map((r) => (
              <Scheda key={r.id} className="p-4 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm"><strong className="text-primario">{r.centri?.ragione_sociale || "Centro"}</strong> → <strong className="text-primario">{`${r.professioniste?.nome ?? ""} ${r.professioniste?.cognome ?? ""}`}</strong></p>
                  <Etichetta tono={STATO_RICHIESTA[r.stato].tono}>{STATO_RICHIESTA[r.stato].l}</Etichetta>
                </div>
                <p className="mt-1 text-xs text-tenue">{dataIt(r.created_at)}{r.periodo ? ` · ${r.periodo}` : ""}{r.risposta_at ? ` · risposta il ${dataIt(r.risposta_at)}` : ""}</p>
                <p className="mt-2 line-clamp-3 text-sm text-inchiostro">{r.messaggio}</p>
              </Scheda>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
