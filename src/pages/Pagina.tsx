import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import Markdown from "react-markdown";
import { sb, supabase } from "@/lib/supabase";
import { Caricamento, Errore, Vuoto } from "@/components/ui";

/** Pagina informativa gestita dall'amministrazione (come funziona, privacy, termini…). */
export function Pagina({ slugFisso }: { slugFisso?: string }) {
  const params = useParams();
  const slug = slugFisso ?? params.slug!;
  const { data, isLoading, error } = useQuery({
    queryKey: ["pagina", slug],
    enabled: !!supabase,
    queryFn: async () => {
      const { data, error } = await sb().from("pagine").select("titolo, contenuto, updated_at").eq("slug", slug).maybeSingle();
      if (error) throw error;
      return data as { titolo: string; contenuto: string; updated_at: string } | null;
    },
  });
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      {error ? <Errore e={error} /> : isLoading ? <Caricamento /> : !data ? (
        <Vuoto titolo="Pagina non disponibile" azione={<Link to="/" className="underline">Torna alla home</Link>} />
      ) : (
        <>
          <h1 className="text-5xl text-primario">{data.titolo}</h1>
          <div className="prosa mt-8 text-inchiostro"><Markdown>{data.contenuto}</Markdown></div>
          <p className="mt-10 text-xs text-tenue">Aggiornata il {new Date(data.updated_at).toLocaleDateString("it-IT")}</p>
        </>
      )}
    </div>
  );
}
