import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, FileText, GraduationCap } from "lucide-react";
import { sb } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { dataIt } from "@/lib/dati";
import { Bottone, Caricamento, Errore, Etichetta, Vuoto } from "@/components/ui";
import { Titolo } from "./AreaLayout";

type Documento = { id: string; titolo: string; descrizione: string | null; categoria: string; file_path: string; file_nome: string | null; created_at: string };

export async function scaricaDocumento(path: string, nome?: string | null) {
  const { data, error } = await sb().storage.from("documenti").createSignedUrl(path, 120, { download: nome ?? true });
  if (error || !data) { toast.error("Documento non disponibile."); return; }
  window.location.assign(data.signedUrl);
}

export function Documenti() {
  const { profilo } = useAuth();
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["documenti", profilo?.id],
    enabled: profilo?.stato === "approvato" || profilo?.ruolo === "admin",
    queryFn: async () => {
      const { data, error } = await sb().from("documenti").select("id, titolo, descrizione, categoria, file_path, file_nome, created_at").eq("pubblicato", true).order("categoria").order("titolo");
      if (error) throw error;
      return (data ?? []) as Documento[];
    },
  });
  const categorie = [...new Set(data.map((d) => d.categoria))];
  return (
    <>
      <Titolo sotto="Format operativi e modelli per organizzare le collaborazioni. Strumenti di supporto: non sostituiscono la consulenza di un professionista.">Documenti</Titolo>
      {profilo?.stato !== "approvato" && profilo?.ruolo !== "admin" ? (
        <Vuoto titolo="Disponibili dopo l'approvazione" testo="I documenti si sbloccano quando TFS approva il tuo profilo." />
      ) : error ? <Errore e={error} /> : isLoading ? <Caricamento /> : !data.length ? (
        <Vuoto titolo="Nessun documento per ora" testo="TFS pubblicherà qui modelli e format scaricabili." />
      ) : (
        <div className="space-y-8">
          {categorie.map((c) => (
            <section key={c}>
              <h2 className="text-2xl text-primario">{c}</h2>
              <div className="mt-3 divide-y divide-bordo rounded-xl border border-bordo bg-carta">
                {data.filter((d) => d.categoria === c).map((d) => (
                  <div key={d.id} className="flex flex-wrap items-center gap-3 p-4">
                    <FileText className="h-5 w-5 shrink-0 text-kabul" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-primario">{d.titolo}</p>
                      {d.descrizione && <p className="text-sm text-tenue">{d.descrizione}</p>}
                      <p className="text-xs text-tenue">{dataIt(d.created_at)}</p>
                    </div>
                    <Bottone piccolo variante="secondario" onClick={() => scaricaDocumento(d.file_path, d.file_nome)}><Download className="h-4 w-4" />Scarica</Bottone>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

export function MieiCorsi() {
  const { profilo } = useAuth();
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["miei-corsi", profilo?.id],
    queryFn: async () => {
      const { data, error } = await sb().from("iscrizioni_corsi").select("stato, created_at, corsi(slug, titolo, sottotitolo)").eq("profilo_id", profilo!.id).order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Array<{ stato: string; created_at: string; corsi: { slug: string; titolo: string; sottotitolo: string | null } | null }>;
    },
  });
  return (
    <>
      <Titolo sotto="I corsi a cui sei iscritta o hai chiesto l'accesso.">I miei corsi</Titolo>
      {error ? <Errore e={error} /> : isLoading ? <Caricamento /> : !data.length ? (
        <Vuoto titolo="Nessun corso" testo="Scopri il catalogo dell'Academy." azione={<Link to="/academy" className="underline">Vai all'Academy</Link>} />
      ) : (
        <div className="space-y-3">
          {data.filter((x) => x.corsi).map((x) => (
            <Link key={x.corsi!.slug} to={`/academy/${x.corsi!.slug}`} className="flex items-center gap-4 rounded-xl border border-bordo bg-carta p-4 hover:border-oro">
              <GraduationCap className="h-6 w-6 text-kabul" />
              <div className="min-w-0 flex-1"><p className="font-medium text-primario">{x.corsi!.titolo}</p>{x.corsi!.sottotitolo && <p className="text-sm text-tenue">{x.corsi!.sottotitolo}</p>}</div>
              <Etichetta tono={x.stato === "attiva" ? "ok" : x.stato === "richiesta" ? "attesa" : "errore"}>{x.stato === "attiva" ? "Attivo" : x.stato === "richiesta" ? "In attesa" : "Revocato"}</Etichetta>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
