import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarDays, MapPin, Search, Send } from "lucide-react";
import { messaggioErrore, sb } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { FASCE, GIORNI, PROVINCE, type Disponibilita } from "@/lib/dati";
import { AreaTesto, Bottone, Campo, Caricamento, Errore, Etichetta, Input, Modale, Scelta, Vuoto } from "@/components/ui";
import { Titolo } from "./AreaLayout";

export type SchedaPro = {
  id: string; nome: string; cognome: string; titolo: string | null; bio: string | null; anni_esperienza: number | null;
  comune: string | null; provincia: string | null; province_operative: string[]; disponibilita: Disponibilita;
  servizi_offerti: string | null; foto_path: string | null;
  professionista_specializzazioni: Array<{ specializzazione_id: string }>;
};

const giornoL = (k: string) => GIORNI.find((g) => g.k === k)?.l ?? k;
const fasciaL = (k: string) => FASCE.find((g) => g.k === k)?.l ?? k;

export function Ricerca() {
  const { profilo } = useAuth();
  const [spec, setSpec] = useState("");
  const [prov, setProv] = useState("");
  const [giorno, setGiorno] = useState("");
  const [testo, setTesto] = useState("");
  const [aperta, setAperta] = useState<SchedaPro | null>(null);

  const { data: specializzazioni = [] } = useQuery({
    queryKey: ["specializzazioni"],
    queryFn: async () => {
      const { data, error } = await sb().from("specializzazioni").select("id, nome").eq("attiva", true).order("ordine");
      if (error) throw error;
      return data as Array<{ id: string; nome: string }>;
    },
  });
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["ricerca-pro"],
    enabled: profilo?.stato === "approvato",
    queryFn: async () => {
      const { data, error } = await sb().from("professioniste")
        .select("id, nome, cognome, titolo, bio, anni_esperienza, comune, provincia, province_operative, disponibilita, servizi_offerti, foto_path, professionista_specializzazioni(specializzazione_id)")
        .neq("id", profilo!.id).order("updated_at", { ascending: false }).limit(500);
      if (error) throw error;
      return (data ?? []) as unknown as SchedaPro[];
    },
  });
  const nomeSpec = useMemo(() => new Map(specializzazioni.map((s) => [s.id, s.nome])), [specializzazioni]);
  const risultati = useMemo(() => {
    const t = testo.trim().toLowerCase();
    return data.filter((p) =>
      (!spec || p.professionista_specializzazioni.some((s) => s.specializzazione_id === spec))
      && (!prov || p.provincia === prov || p.province_operative.includes(prov))
      && (!giorno || (p.disponibilita?.giorni ?? []).includes(giorno))
      && (!t || `${p.nome} ${p.cognome} ${p.titolo ?? ""} ${p.servizi_offerti ?? ""} ${p.comune ?? ""}`.toLowerCase().includes(t)));
  }, [data, spec, prov, giorno, testo]);

  if (profilo?.stato !== "approvato") return (
    <>
      <Titolo>Cerca professioniste</Titolo>
      <Vuoto titolo="Ricerca disponibile dopo l'approvazione" testo="Completa i dati del centro e inviali a TFS: dopo la verifica potrai cercare e contattare le professioniste." />
    </>
  );
  return (
    <>
      <Titolo sotto="Solo profili verificati da TFS.">Cerca professioniste</Titolo>
      <div className="grid gap-3 rounded-xl border border-bordo bg-carta p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Campo etichetta="Specializzazione">
          <Scelta value={spec} onChange={(e) => setSpec(e.target.value)}><option value="">Tutte</option>{specializzazioni.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</Scelta>
        </Campo>
        <Campo etichetta="Provincia">
          <Scelta value={prov} onChange={(e) => setProv(e.target.value)}><option value="">Tutte</option>{PROVINCE.map((p) => <option key={p}>{p}</option>)}</Scelta>
        </Campo>
        <Campo etichetta="Disponibile il">
          <Scelta value={giorno} onChange={(e) => setGiorno(e.target.value)}><option value="">Qualsiasi giorno</option>{GIORNI.map((g) => <option key={g.k} value={g.k}>{g.l}</option>)}</Scelta>
        </Campo>
        <Campo etichetta="Parola chiave">
          <div className="relative"><Search className="absolute left-3 top-3.5 h-4 w-4 text-tenue" /><Input className="pl-9" placeholder="es. laser, ciglia" value={testo} onChange={(e) => setTesto(e.target.value)} /></div>
        </Campo>
      </div>

      <p className="mt-5 text-sm text-tenue">{isLoading ? "" : `${risultati.length} ${risultati.length === 1 ? "professionista" : "professioniste"}`}</p>
      {error ? <Errore e={error} /> : isLoading ? <Caricamento /> : !risultati.length ? (
        <div className="mt-3"><Vuoto titolo="Nessun risultato" testo="Prova ad allargare i filtri: un'altra provincia o qualsiasi giorno." /></div>
      ) : (
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          {risultati.map((p) => (
            <button key={p.id} type="button" onClick={() => setAperta(p)} className="rounded-xl border border-bordo bg-carta p-5 text-left transition-shadow hover:shadow-[0_20px_50px_-25px_rgba(58,49,42,0.35)]">
              <IntestazionePro p={p} />
              <div className="mt-3 flex flex-wrap gap-1.5">
                {p.professionista_specializzazioni.slice(0, 4).map((s) => <Etichetta key={s.specializzazione_id}>{nomeSpec.get(s.specializzazione_id)}</Etichetta>)}
              </div>
              {(p.disponibilita?.giorni?.length ?? 0) > 0 && (
                <p className="mt-3 text-xs text-tenue"><CalendarDays className="mr-1 inline h-3.5 w-3.5" />{p.disponibilita.giorni!.map(giornoL).join(" · ")}</p>
              )}
            </button>
          ))}
        </div>
      )}
      {aperta && <DettaglioPro p={aperta} nomeSpec={nomeSpec} onClose={() => setAperta(null)} />}
    </>
  );
}

export function fotoPro(path: string | null) {
  return path ? sb().storage.from("foto").getPublicUrl(path).data.publicUrl : null;
}

function IntestazionePro({ p }: { p: SchedaPro }) {
  const foto = fotoPro(p.foto_path);
  const zone = [...new Set([p.provincia, ...p.province_operative].filter(Boolean))];
  return (
    <div className="flex items-center gap-3">
      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full bg-sabbia">
        {foto ? <img src={foto} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center font-serif text-2xl text-primario">{p.nome[0] ?? "?"}</div>}
      </div>
      <div className="min-w-0">
        <p className="truncate font-medium text-primario">{p.nome} {p.cognome}</p>
        {p.titolo && <p className="truncate text-sm text-tenue">{p.titolo}</p>}
        <p className="mt-0.5 text-xs text-tenue"><MapPin className="mr-0.5 inline h-3 w-3" />{[p.comune, zone.join(", ")].filter(Boolean).join(" · ")}{p.anni_esperienza ? ` · ${p.anni_esperienza} anni di esperienza` : ""}</p>
      </div>
    </div>
  );
}

function DettaglioPro({ p, nomeSpec, onClose }: { p: SchedaPro; nomeSpec: Map<string, string>; onClose: () => void }) {
  const { profilo } = useAuth();
  const qc = useQueryClient();
  const [messaggio, setMessaggio] = useState("");
  const [periodo, setPeriodo] = useState("");
  const invia = useMutation({
    mutationFn: async () => {
      if (messaggio.trim().length < 10) throw new Error("Scrivi qualche riga in più (almeno 10 caratteri).");
      const { error } = await sb().from("richieste_contatto").insert({ centro_id: profilo!.id, professionista_id: p.id, messaggio: messaggio.trim(), periodo: periodo.trim() || null });
      if (error) throw error;
    },
    onSuccess: () => { toast.success(`Richiesta inviata a ${p.nome}`); qc.invalidateQueries({ queryKey: ["richieste"] }); onClose(); },
    onError: (e) => toast.error(messaggioErrore(e)),
  });
  const d = p.disponibilita ?? {};
  return (
    <Modale titolo={`${p.nome} ${p.cognome}`} onClose={onClose} larga>
      <IntestazionePro p={p} />
      <div className="mt-4 flex flex-wrap gap-1.5">{p.professionista_specializzazioni.map((s) => <Etichetta key={s.specializzazione_id}>{nomeSpec.get(s.specializzazione_id)}</Etichetta>)}</div>
      {(d.giorni?.length || d.fasce?.length || d.note) && (
        <p className="mt-4 text-sm text-primario"><CalendarDays className="mr-1 inline h-4 w-4" />
          {[d.giorni?.map(giornoL).join(", "), d.fasce?.map(fasciaL).join(", ").toLowerCase(), d.note].filter(Boolean).join(" · ")}</p>
      )}
      {p.servizi_offerti && <><h3 className="mt-5 text-xl text-primario">Servizi</h3><p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-tenue">{p.servizi_offerti}</p></>}
      {p.bio && <><h3 className="mt-5 text-xl text-primario">Presentazione</h3><p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-tenue">{p.bio}</p></>}
      <form className="mt-6 space-y-3 border-t border-bordo pt-5" onSubmit={(e) => { e.preventDefault(); invia.mutate(); }}>
        <h3 className="text-xl text-primario">Invia una richiesta</h3>
        <Campo etichetta="Periodo e tipo di collaborazione" aiuto="Es. sabati di gennaio, sostituzione maternità, giornate laser">
          <Input value={periodo} maxLength={200} onChange={(e) => setPeriodo(e.target.value)} />
        </Campo>
        <Campo etichetta="Messaggio"><AreaTesto value={messaggio} maxLength={2000} required onChange={(e) => setMessaggio(e.target.value)} placeholder="Presenta il centro e cosa cerchi." /></Campo>
        <p className="text-xs text-tenue">I contatti diretti si scambiano solo se {p.nome} accetta.</p>
        <Bottone type="submit" carica={invia.isPending}><Send className="h-4 w-4" />Invia richiesta</Bottone>
      </form>
    </Modale>
  );
}
