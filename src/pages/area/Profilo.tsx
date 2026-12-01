import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Camera, CheckCircle2, Send } from "lucide-react";
import { messaggioErrore, sb } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { FASCE, GIORNI, PROVINCE, PROVINCE_VENETO, partitaIvaValida, type Disponibilita } from "@/lib/dati";
import { AreaTesto, Bottone, Campo, Caricamento, Chips, Input, Scelta, Scheda } from "@/components/ui";
import { Titolo } from "./AreaLayout";

const urlFoto = (path: string | null) => (path ? sb().storage.from("foto").getPublicUrl(path).data.publicUrl : null);

export function Profilo() {
  const { profilo } = useAuth();
  if (!profilo) return null;
  return (
    <>
      <Titolo sotto={profilo.ruolo === "centro" ? "I dati del centro, visibili solo alle professioniste che contatti." : "Il profilo che i centri vedono nella ricerca."}>
        {profilo.ruolo === "centro" ? "Il tuo centro" : "Il tuo profilo"}
      </Titolo>
      <StatoVerifica />
      {profilo.ruolo === "centro" ? <FormCentro /> : profilo.ruolo === "professionista" ? <FormProfessionista /> : (
        <Scheda><p className="text-tenue">Account di amministrazione: usa il menu "Amministrazione".</p></Scheda>
      )}
    </>
  );
}

function StatoVerifica() {
  const { profilo } = useAuth();
  if (!profilo || profilo.ruolo === "admin") return null;
  const testi = {
    bozza: "Completa i dati e premi \"Invia a TFS per la verifica\": il profilo diventa visibile dopo l'approvazione.",
    in_revisione: "Abbiamo ricevuto il profilo: TFS lo sta verificando. Ti avviseremo appena approvato.",
    approvato: profilo.ruolo === "centro" ? "Profilo approvato: puoi cercare professioniste e inviare richieste." : "Profilo approvato: sei visibile ai centri (se non hai scelto di nasconderti).",
    sospeso: "Profilo sospeso da TFS. Scrivici per maggiori informazioni.",
  } as const;
  return (
    <div className={`mb-6 rounded-xl border p-4 text-sm ${profilo.stato === "approvato" ? "border-successo/30 bg-successo/5 text-successo" : profilo.stato === "sospeso" ? "border-errore/30 bg-errore/5 text-errore" : "border-attesa/30 bg-attesa/5 text-attesa"}`}>
      {testi[profilo.stato]}
      {profilo.nota_admin && <p className="mt-2 text-inchiostro"><strong>Nota da TFS:</strong> {profilo.nota_admin}</p>}
    </div>
  );
}

/** Telefono (profilo) + invio in verifica, comuni a professioniste e centri. */
function useProfiloBase() {
  const { profilo } = useAuth();
  const qc = useQueryClient();
  const [telefono, setTelefono] = useState(profilo?.telefono ?? "");
  const salvaBase = async (inVerifica: boolean) => {
    const patch: Record<string, unknown> = { telefono: telefono.trim() || null };
    if (inVerifica && profilo?.stato === "bozza") patch.stato = "in_revisione";
    const { error } = await sb().from("profili").update(patch).eq("id", profilo!.id);
    if (error) throw error;
    qc.invalidateQueries({ queryKey: ["profilo"] });
  };
  return { telefono, setTelefono, salvaBase, stato: profilo?.stato };
}

function AzioniSalva({ carica, mancanti, stato, onSalva }: { carica: boolean; mancanti: string[]; stato?: string; onSalva: (verifica: boolean) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-bordo pt-5">
      <Bottone variante={stato === "bozza" ? "secondario" : "primario"} carica={carica} onClick={() => onSalva(false)}>Salva</Bottone>
      {stato === "bozza" && (
        <Bottone carica={carica} disabled={mancanti.length > 0} onClick={() => onSalva(true)}><Send className="h-4 w-4" />Invia a TFS per la verifica</Bottone>
      )}
      {stato === "bozza" && mancanti.length > 0 && <p className="text-xs text-tenue">Per inviare mancano: {mancanti.join(", ")}.</p>}
    </div>
  );
}

function FormProfessionista() {
  const { profilo } = useAuth();
  const qc = useQueryClient();
  const base = useProfiloBase();
  const { data: specializzazioni = [] } = useQuery({
    queryKey: ["specializzazioni"],
    queryFn: async () => {
      const { data, error } = await sb().from("specializzazioni").select("id, nome").eq("attiva", true).order("ordine");
      if (error) throw error;
      return data as Array<{ id: string; nome: string }>;
    },
  });
  const { data, isLoading } = useQuery({
    queryKey: ["mia-scheda", profilo!.id],
    queryFn: async () => {
      const [s, sp] = await Promise.all([
        sb().from("professioniste").select("*").eq("id", profilo!.id).single(),
        sb().from("professionista_specializzazioni").select("specializzazione_id").eq("professionista_id", profilo!.id),
      ]);
      if (s.error) throw s.error;
      return { scheda: s.data, spec: (sp.data ?? []).map((x) => x.specializzazione_id as string) };
    },
  });
  const [f, setF] = useState<any>(null);
  const [spec, setSpec] = useState<string[]>([]);
  useEffect(() => { if (data) { setF({ ...data.scheda, disponibilita: data.scheda.disponibilita ?? {} }); setSpec(data.spec); } }, [data]);

  const salva = useMutation({
    mutationFn: async (verifica: boolean) => {
      if (f.partita_iva && !partitaIvaValida(f.partita_iva)) throw new Error("Partita IVA non valida.");
      const { error } = await sb().from("professioniste").update({
        nome: f.nome.trim(), cognome: f.cognome.trim(), partita_iva: f.partita_iva || null, titolo: f.titolo || null,
        bio: f.bio || null, anni_esperienza: f.anni_esperienza === "" || f.anni_esperienza == null ? null : Number(f.anni_esperienza),
        comune: f.comune || null, provincia: f.provincia || null, province_operative: f.province_operative ?? [],
        disponibilita: f.disponibilita, servizi_offerti: f.servizi_offerti || null, visibile: f.visibile,
      }).eq("id", profilo!.id);
      if (error) throw error;
      const togli = data!.spec.filter((x) => !spec.includes(x));
      const metti = spec.filter((x) => !data!.spec.includes(x));
      if (togli.length) { const r = await sb().from("professionista_specializzazioni").delete().eq("professionista_id", profilo!.id).in("specializzazione_id", togli); if (r.error) throw r.error; }
      if (metti.length) { const r = await sb().from("professionista_specializzazioni").insert(metti.map((s) => ({ professionista_id: profilo!.id, specializzazione_id: s }))); if (r.error) throw r.error; }
      await base.salvaBase(verifica);
      return verifica;
    },
    onSuccess: (v) => { toast.success(v ? "Profilo inviato a TFS per la verifica" : "Profilo salvato"); qc.invalidateQueries({ queryKey: ["mia-scheda"] }); },
    onError: (e) => toast.error(messaggioErrore(e)),
  });
  const caricaFoto = useMutation({
    mutationFn: async (file: File) => {
      if (file.size > 3 * 1024 * 1024) throw new Error("Foto troppo grande (max 3 MB).");
      const path = `${profilo!.id}/foto-${Date.now()}.${(file.name.split(".").pop() || "jpg").toLowerCase()}`;
      const up = await sb().storage.from("foto").upload(path, file, { upsert: true, contentType: file.type });
      if (up.error) throw up.error;
      const { error } = await sb().from("professioniste").update({ foto_path: path }).eq("id", profilo!.id);
      if (error) throw error;
      return path;
    },
    onSuccess: (p) => { setF((x: any) => ({ ...x, foto_path: p })); toast.success("Foto aggiornata"); },
    onError: (e) => toast.error(messaggioErrore(e)),
  });

  if (isLoading || !f) return <Caricamento />;
  const set = (k: string, v: unknown) => setF((x: any) => ({ ...x, [k]: v }));
  const disp: Disponibilita = f.disponibilita ?? {};
  const setDisp = (p: Partial<Disponibilita>) => set("disponibilita", { ...disp, ...p });
  const mancanti = [
    !f.nome?.trim() && "nome", !f.cognome?.trim() && "cognome", !partitaIvaValida(f.partita_iva ?? "") && "partita IVA",
    !f.provincia && "provincia", !spec.length && "almeno una specializzazione", !base.telefono.trim() && "telefono",
  ].filter(Boolean) as string[];
  const altreProvince = (f.province_operative ?? []).filter((p: string) => !PROVINCE_VENETO.includes(p));
  const foto = urlFoto(f.foto_path);

  return (
    <Scheda className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="h-20 w-20 overflow-hidden rounded-full bg-sabbia">
          {foto ? <img src={foto} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center font-serif text-3xl text-primario">{(f.nome || "?")[0]}</div>}
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-bordo bg-white px-3 py-2 text-sm text-primario hover:bg-sabbia">
          <Camera className="h-4 w-4" />{caricaFoto.isPending ? "Caricamento…" : "Cambia foto"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && caricaFoto.mutate(e.target.files[0])} />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etichetta="Nome"><Input value={f.nome} maxLength={80} onChange={(e) => set("nome", e.target.value)} /></Campo>
        <Campo etichetta="Cognome"><Input value={f.cognome} maxLength={80} onChange={(e) => set("cognome", e.target.value)} /></Campo>
        <Campo etichetta="Partita IVA" errore={f.partita_iva && !partitaIvaValida(f.partita_iva) ? "Partita IVA non valida" : undefined} aiuto="Visibile solo a TFS.">
          <Input inputMode="numeric" maxLength={11} value={f.partita_iva ?? ""} onChange={(e) => set("partita_iva", e.target.value.replace(/\D/g, ""))} />
        </Campo>
        <Campo etichetta="Telefono" aiuto="Lo vede il centro solo dopo che accetti una richiesta."><Input type="tel" value={base.telefono} onChange={(e) => base.setTelefono(e.target.value)} /></Campo>
        <Campo etichetta="Qualifica" className="sm:col-span-2" aiuto="Es. Estetista specializzata in epilazione laser">
          <Input value={f.titolo ?? ""} maxLength={120} onChange={(e) => set("titolo", e.target.value)} />
        </Campo>
        <Campo etichetta="Comune"><Input value={f.comune ?? ""} maxLength={80} onChange={(e) => set("comune", e.target.value)} /></Campo>
        <Campo etichetta="Provincia">
          <Scelta value={f.provincia ?? ""} onChange={(e) => set("provincia", e.target.value)}>
            <option value="">—</option>{PROVINCE.map((p) => <option key={p}>{p}</option>)}
          </Scelta>
        </Campo>
        <Campo etichetta="Anni di esperienza"><Input type="number" min={0} max={60} value={f.anni_esperienza ?? ""} onChange={(e) => set("anni_esperienza", e.target.value)} /></Campo>
      </div>

      <Campo etichetta="Specializzazioni">
        <Chips opzioni={specializzazioni.map((s) => ({ k: s.id, l: s.nome }))} valori={spec} onChange={setSpec} />
      </Campo>
      <Campo etichetta="Province in cui lavori" aiuto={altreProvince.length ? `Anche: ${altreProvince.join(", ")}` : "Veneto; per altre province scegli qui sotto."}>
        <Chips opzioni={PROVINCE_VENETO.map((p) => ({ k: p, l: p }))} valori={f.province_operative ?? []} onChange={(v) => set("province_operative", [...v.filter((p) => PROVINCE_VENETO.includes(p)), ...altreProvince])} />
        <Scelta className="mt-2 max-w-48" value="" onChange={(e) => e.target.value && set("province_operative", [...new Set([...(f.province_operative ?? []), e.target.value])])}>
          <option value="">Aggiungi altra provincia…</option>{PROVINCE.filter((p) => !PROVINCE_VENETO.includes(p)).map((p) => <option key={p}>{p}</option>)}
        </Scelta>
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etichetta="Giorni disponibili"><Chips opzioni={GIORNI.map((g) => ({ k: g.k, l: g.l }))} valori={disp.giorni ?? []} onChange={(v) => setDisp({ giorni: v })} /></Campo>
        <Campo etichetta="Fasce orarie"><Chips opzioni={FASCE.map((g) => ({ k: g.k, l: g.l }))} valori={disp.fasce ?? []} onChange={(v) => setDisp({ fasce: v })} /></Campo>
      </div>
      <Campo etichetta="Note sulla disponibilità" aiuto="Es. disponibile da febbraio, solo sabati alterni"><Input value={disp.note ?? ""} maxLength={200} onChange={(e) => setDisp({ note: e.target.value })} /></Campo>
      <Campo etichetta="Servizi che offri" aiuto="Trattamenti, macchinari che sai usare, tipo di collaborazione che cerchi.">
        <AreaTesto value={f.servizi_offerti ?? ""} maxLength={3000} onChange={(e) => set("servizi_offerti", e.target.value)} />
      </Campo>
      <Campo etichetta="Presentazione"><AreaTesto value={f.bio ?? ""} maxLength={3000} onChange={(e) => set("bio", e.target.value)} /></Campo>
      <label className="flex items-center gap-2.5 text-sm text-primario">
        <input type="checkbox" checked={f.visibile} onChange={(e) => set("visibile", e.target.checked)} />
        Visibile ai centri nella ricerca {f.visibile && base.stato === "approvato" && <CheckCircle2 className="h-4 w-4 text-successo" />}
      </label>
      <AzioniSalva carica={salva.isPending} mancanti={mancanti} stato={base.stato} onSalva={(v) => salva.mutate(v)} />
    </Scheda>
  );
}

function FormCentro() {
  const { profilo } = useAuth();
  const qc = useQueryClient();
  const base = useProfiloBase();
  const { data, isLoading } = useQuery({
    queryKey: ["mio-centro", profilo!.id],
    queryFn: async () => {
      const { data, error } = await sb().from("centri").select("*").eq("id", profilo!.id).single();
      if (error) throw error;
      return data;
    },
  });
  const [f, setF] = useState<any>(null);
  useEffect(() => { if (data) setF(data); }, [data]);
  const salva = useMutation({
    mutationFn: async (verifica: boolean) => {
      if (f.partita_iva && !partitaIvaValida(f.partita_iva)) throw new Error("Partita IVA non valida.");
      const { error } = await sb().from("centri").update({
        ragione_sociale: f.ragione_sociale.trim(), partita_iva: f.partita_iva || null, referente: f.referente || null,
        indirizzo: f.indirizzo || null, comune: f.comune || null, provincia: f.provincia || null, descrizione: f.descrizione || null, sito: f.sito || null,
      }).eq("id", profilo!.id);
      if (error) throw error;
      await base.salvaBase(verifica);
      return verifica;
    },
    onSuccess: (v) => { toast.success(v ? "Dati inviati a TFS per la verifica" : "Dati salvati"); qc.invalidateQueries({ queryKey: ["mio-centro"] }); },
    onError: (e) => toast.error(messaggioErrore(e)),
  });
  if (isLoading || !f) return <Caricamento />;
  const set = (k: string, v: unknown) => setF((x: any) => ({ ...x, [k]: v }));
  const mancanti = [
    !f.ragione_sociale?.trim() && "ragione sociale", !partitaIvaValida(f.partita_iva ?? "") && "partita IVA",
    !f.referente?.trim() && "referente", !f.comune?.trim() && "comune", !f.provincia && "provincia", !base.telefono.trim() && "telefono",
  ].filter(Boolean) as string[];
  return (
    <Scheda className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etichetta="Nome del centro / ragione sociale" className="sm:col-span-2"><Input value={f.ragione_sociale} maxLength={150} onChange={(e) => set("ragione_sociale", e.target.value)} /></Campo>
        <Campo etichetta="Partita IVA" errore={f.partita_iva && !partitaIvaValida(f.partita_iva) ? "Partita IVA non valida" : undefined}>
          <Input inputMode="numeric" maxLength={11} value={f.partita_iva ?? ""} onChange={(e) => set("partita_iva", e.target.value.replace(/\D/g, ""))} />
        </Campo>
        <Campo etichetta="Referente"><Input value={f.referente ?? ""} maxLength={120} onChange={(e) => set("referente", e.target.value)} /></Campo>
        <Campo etichetta="Telefono" aiuto="Lo vede la professionista dopo aver accettato."><Input type="tel" value={base.telefono} onChange={(e) => base.setTelefono(e.target.value)} /></Campo>
        <Campo etichetta="Sito o pagina social"><Input value={f.sito ?? ""} maxLength={200} onChange={(e) => set("sito", e.target.value)} /></Campo>
        <Campo etichetta="Indirizzo" className="sm:col-span-2"><Input value={f.indirizzo ?? ""} maxLength={200} onChange={(e) => set("indirizzo", e.target.value)} /></Campo>
        <Campo etichetta="Comune"><Input value={f.comune ?? ""} maxLength={80} onChange={(e) => set("comune", e.target.value)} /></Campo>
        <Campo etichetta="Provincia">
          <Scelta value={f.provincia ?? ""} onChange={(e) => set("provincia", e.target.value)}><option value="">—</option>{PROVINCE.map((p) => <option key={p}>{p}</option>)}</Scelta>
        </Campo>
      </div>
      <Campo etichetta="Presentazione del centro" aiuto="La vedono le professioniste che contatti."><AreaTesto value={f.descrizione ?? ""} maxLength={3000} onChange={(e) => set("descrizione", e.target.value)} /></Campo>
      <AzioniSalva carica={salva.isPending} mancanti={mancanti} stato={base.stato} onSalva={(v) => salva.mutate(v)} />
    </Scheda>
  );
}
