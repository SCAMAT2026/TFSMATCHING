import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Mail, Phone, X } from "lucide-react";
import { messaggioErrore, sb } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { STATO_RICHIESTA, dataIt } from "@/lib/dati";
import { Bottone, Caricamento, Errore, Etichetta, Input, Scheda, Vuoto } from "@/components/ui";
import { Titolo } from "./AreaLayout";

type Richiesta = {
  id: string; messaggio: string; periodo: string | null; stato: string; risposta: string | null; risposta_at: string | null; created_at: string;
  centri: { ragione_sociale: string; comune: string | null; provincia: string | null; descrizione: string | null; sito: string | null; referente: string | null } | null;
  professioniste: { nome: string; cognome: string; titolo: string | null } | null;
};

export function Richieste() {
  const { profilo } = useAuth();
  const centro = profilo?.ruolo === "centro";
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["richieste", profilo?.id],
    queryFn: async () => {
      const { data, error } = await sb().from("richieste_contatto")
        .select("id, messaggio, periodo, stato, risposta, risposta_at, created_at, centri(ragione_sociale, comune, provincia, descrizione, sito, referente), professioniste(nome, cognome, titolo)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Richiesta[];
    },
  });
  return (
    <>
      <Titolo sotto={centro ? "Le richieste che hai inviato alle professioniste." : "I centri che vorrebbero collaborare con te. Accetta per scambiarvi i contatti."}>
        {centro ? "Richieste inviate" : "Richieste ricevute"}
      </Titolo>
      {error ? <Errore e={error} /> : isLoading ? <Caricamento /> : !data.length ? (
        <Vuoto titolo="Nessuna richiesta" testo={centro ? "Cerca una professionista e inviale una richiesta." : "Quando un centro ti scrive, la richiesta compare qui."}
          azione={centro ? <Link to="/area/cerca" className="underline">Cerca professioniste</Link> : undefined} />
      ) : (
        <div className="space-y-4">{data.map((r) => <CartaRichiesta key={r.id} r={r} centro={centro} />)}</div>
      )}
    </>
  );
}

function CartaRichiesta({ r, centro }: { r: Richiesta; centro: boolean }) {
  const qc = useQueryClient();
  const [risposta, setRisposta] = useState("");
  const st = STATO_RICHIESTA[r.stato];
  const { data: contatti } = useQuery({
    queryKey: ["contatti", r.id],
    enabled: r.stato === "accettata",
    queryFn: async () => {
      const { data, error } = await sb().rpc(centro ? "contatti_richiesta" : "contatti_centro_richiesta", { _richiesta: r.id });
      if (error) throw error;
      return (data?.[0] ?? null) as { email: string; telefono: string | null } | null;
    },
  });
  const aggiorna = useMutation({
    mutationFn: async (stato: "accettata" | "rifiutata" | "chiusa") => {
      const patch: Record<string, unknown> = { stato };
      if (!centro) patch.risposta = risposta.trim() || null;
      const { error } = await sb().from("richieste_contatto").update(patch).eq("id", r.id);
      if (error) throw error;
      return stato;
    },
    onSuccess: (s) => { toast.success(s === "accettata" ? "Richiesta accettata: ora vedete i contatti" : s === "rifiutata" ? "Risposta inviata" : "Richiesta chiusa"); qc.invalidateQueries({ queryKey: ["richieste"] }); },
    onError: (e) => toast.error(messaggioErrore(e)),
  });
  const chi = centro
    ? `${r.professioniste?.nome ?? ""} ${r.professioniste?.cognome ?? ""}`.trim() || "Professionista"
    : r.centri?.ragione_sociale || "Centro estetico";
  return (
    <Scheda>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-serif text-2xl text-primario">{chi}</p>
          <p className="text-xs text-tenue">
            {centro ? r.professioniste?.titolo : [r.centri?.comune, r.centri?.provincia].filter(Boolean).join(" · ")}
            {" · "}{dataIt(r.created_at)}
          </p>
        </div>
        <Etichetta tono={st.tono}>{st.l}</Etichetta>
      </div>
      {r.periodo && <p className="mt-3 text-sm font-medium text-primario">{r.periodo}</p>}
      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-inchiostro">{r.messaggio}</p>
      {!centro && r.centri?.descrizione && <p className="mt-3 whitespace-pre-line rounded-md bg-sabbia/60 p-3 text-xs text-tenue">{r.centri.descrizione}</p>}
      {r.risposta && <p className="mt-3 border-l-2 border-oro pl-3 text-sm italic text-tenue">{r.risposta}</p>}

      {r.stato === "accettata" && contatti && (
        <div className="mt-4 flex flex-wrap gap-4 rounded-md bg-successo/10 p-3 text-sm text-primario">
          <a href={`mailto:${contatti.email}`} className="inline-flex items-center gap-1.5 underline"><Mail className="h-4 w-4" />{contatti.email}</a>
          {contatti.telefono && <a href={`tel:${contatti.telefono}`} className="inline-flex items-center gap-1.5 underline"><Phone className="h-4 w-4" />{contatti.telefono}</a>}
          {!centro && r.centri?.referente && <span>Referente: {r.centri.referente}</span>}
        </div>
      )}

      {!centro && r.stato === "inviata" && (
        <div className="mt-4 space-y-3 border-t border-bordo pt-4">
          <Input placeholder="Una riga di risposta (facoltativa)" maxLength={1000} value={risposta} onChange={(e) => setRisposta(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Bottone piccolo carica={aggiorna.isPending} onClick={() => aggiorna.mutate("accettata")}><Check className="h-4 w-4" />Accetta e condividi i contatti</Bottone>
            <Bottone piccolo variante="secondario" carica={aggiorna.isPending} onClick={() => aggiorna.mutate("rifiutata")}><X className="h-4 w-4" />Non sono disponibile</Bottone>
          </div>
        </div>
      )}
      {centro && ["inviata", "accettata"].includes(r.stato) && (
        <div className="mt-4 border-t border-bordo pt-3">
          <Bottone piccolo variante="fantasma" carica={aggiorna.isPending} onClick={() => { if (window.confirm("Chiudere questa richiesta?")) aggiorna.mutate("chiusa"); }}>Chiudi richiesta</Bottone>
        </div>
      )}
    </Scheda>
  );
}
