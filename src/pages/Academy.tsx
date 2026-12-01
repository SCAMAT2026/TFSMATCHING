import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Markdown from "react-markdown";
import { toast } from "sonner";
import { Clock, Download, GraduationCap, Lock, PlayCircle, Users } from "lucide-react";
import { messaggioErrore, sb, supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { ACCESSO_CORSO, FORMATO, MODALITA } from "@/lib/dati";
import { Bottone, Caricamento, Errore, Etichetta, Vuoto } from "@/components/ui";

export type CorsoBreve = {
  id: string; slug: string; titolo: string; sottotitolo: string | null; formato: string; modalita: string;
  durata: string | null; livello: string | null; accesso: string; copertina_url: string | null;
};

export function CorsoCard({ c }: { c: CorsoBreve }) {
  return (
    <Link to={`/academy/${c.slug}`} className="group flex flex-col overflow-hidden rounded-xl border border-bordo bg-carta transition-shadow hover:shadow-[0_20px_50px_-25px_rgba(58,49,42,0.4)]">
      <div className="aspect-[16/9] bg-sabbia">
        {c.copertina_url ? <img src={c.copertina_url} alt="" className="h-full w-full object-cover" /> : (
          <div className="flex h-full items-center justify-center"><GraduationCap className="h-10 w-10 text-oro" /></div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap gap-1.5">
          <Etichetta>{FORMATO[c.formato] ?? c.formato}</Etichetta>
          <Etichetta>{MODALITA[c.modalita] ?? c.modalita}</Etichetta>
          {c.livello && <Etichetta tono="oro">{c.livello}</Etichetta>}
        </div>
        <h3 className="mt-3 text-2xl leading-tight text-primario group-hover:underline">{c.titolo}</h3>
        {c.sottotitolo && <p className="mt-1 text-sm text-tenue">{c.sottotitolo}</p>}
        <p className="mt-auto pt-4 text-xs text-tenue">{c.durata ? `${c.durata} · ` : ""}{ACCESSO_CORSO[c.accesso]}</p>
      </div>
    </Link>
  );
}

export function Academy() {
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["corsi"],
    enabled: !!supabase,
    queryFn: async () => {
      const { data, error } = await sb().from("corsi").select("id, slug, titolo, sottotitolo, formato, modalita, durata, livello, accesso, copertina_url").order("ordine").order("titolo");
      if (error) throw error;
      return (data ?? []) as CorsoBreve[];
    },
  });
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-xs uppercase tracking-[0.3em] text-tenue">TFS Connect</p>
      <h1 className="mt-2 text-5xl text-primario">Academy</h1>
      <p className="mt-3 max-w-2xl text-tenue">Contenuti formativi per professioniste e centri: corsi online e in presenza, individuali o di gruppo.</p>
      <div className="mt-10">
        {error ? <Errore e={error} /> : isLoading ? <Caricamento /> : !data.length ? (
          <Vuoto titolo="I corsi stanno arrivando" testo="Il catalogo dell'Academy sarà pubblicato a breve." />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{data.map((c) => <CorsoCard key={c.id} c={c} />)}</div>
        )}
      </div>
    </div>
  );
}

type Lezione = { id: string; titolo: string; ordine: number; durata_min: number | null; contenuto?: string | null; video_url?: string | null; allegato_path?: string | null };

/** Link video incorporabile (YouTube, Vimeo); altrimenti il link diretto. */
function videoEmbed(url: string) {
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vi = url.match(/vimeo\.com\/(\d+)/);
  if (vi) return `https://player.vimeo.com/video/${vi[1]}`;
  return null;
}

export function Corso() {
  const { slug } = useParams();
  const { sessione, profilo } = useAuth();
  const qc = useQueryClient();
  const { data: corso, isLoading, error } = useQuery({
    queryKey: ["corso", slug],
    enabled: !!supabase,
    queryFn: async () => {
      const { data, error } = await sb().from("corsi").select("*").eq("slug", slug!).maybeSingle();
      if (error) throw error;
      return data as (CorsoBreve & { descrizione: string | null; docente: string | null }) | null;
    },
  });
  const { data: programma = [] } = useQuery({
    queryKey: ["programma", corso?.id],
    enabled: !!corso,
    queryFn: async () => {
      const { data, error } = await sb().rpc("programma_corso", { _corso: corso!.id });
      if (error) throw error;
      return (data ?? []) as Lezione[];
    },
  });
  // contenuti: la RLS restituisce le lezioni solo a chi ha accesso
  const { data: lezioni = [] } = useQuery({
    queryKey: ["lezioni", corso?.id, sessione?.user.id],
    enabled: !!corso,
    queryFn: async () => {
      const { data, error } = await sb().from("lezioni").select("id, titolo, ordine, durata_min, contenuto, video_url, allegato_path").eq("corso_id", corso!.id).order("ordine");
      if (error) throw error;
      return (data ?? []) as Lezione[];
    },
  });
  const { data: iscrizione } = useQuery({
    queryKey: ["iscrizione", corso?.id, sessione?.user.id],
    enabled: !!corso && !!sessione,
    queryFn: async () => {
      const { data } = await sb().from("iscrizioni_corsi").select("stato").eq("corso_id", corso!.id).eq("profilo_id", sessione!.user.id).maybeSingle();
      return (data?.stato as string | undefined) ?? null;
    },
  });
  const iscriviti = useMutation({
    mutationFn: async () => {
      const { error } = await sb().from("iscrizioni_corsi").insert({ corso_id: corso!.id, profilo_id: sessione!.user.id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(corso?.accesso === "abilitazione" ? "Richiesta inviata: TFS ti abiliterà al corso." : "Iscrizione fatta: buona formazione!");
      qc.invalidateQueries({ queryKey: ["iscrizione"] });
      qc.invalidateQueries({ queryKey: ["lezioni"] });
    },
    onError: (e) => toast.error(messaggioErrore(e)),
  });
  const scarica = async (path: string) => {
    const { data, error } = await sb().storage.from("academy").createSignedUrl(path, 120);
    if (error || !data) return toast.error("File non disponibile.");
    window.open(data.signedUrl, "_blank", "noopener");
  };

  if (error) return <div className="mx-auto max-w-4xl px-4 py-12"><Errore e={error} /></div>;
  if (isLoading) return <div className="mx-auto max-w-4xl px-4"><Caricamento /></div>;
  if (!corso) return <div className="mx-auto max-w-4xl px-4 py-12"><Vuoto titolo="Corso non trovato" azione={<Link to="/academy" className="underline">Torna all'Academy</Link>} /></div>;

  const accesso = lezioni.length > 0;
  const approvato = profilo?.stato === "approvato";
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <Link to="/academy" className="text-sm text-tenue hover:text-primario">← Academy</Link>
      <div className="mt-4 flex flex-wrap gap-1.5">
        <Etichetta>{FORMATO[corso.formato]}</Etichetta><Etichetta>{MODALITA[corso.modalita]}</Etichetta>
        {corso.livello && <Etichetta tono="oro">{corso.livello}</Etichetta>}
        <Etichetta tono={corso.accesso === "pubblico" ? "ok" : "neutro"}>{ACCESSO_CORSO[corso.accesso]}</Etichetta>
      </div>
      <h1 className="mt-3 text-5xl leading-tight text-primario">{corso.titolo}</h1>
      {corso.sottotitolo && <p className="mt-2 text-lg text-tenue">{corso.sottotitolo}</p>}
      <div className="mt-4 flex flex-wrap gap-4 text-sm text-tenue">
        {corso.durata && <span><Clock className="mr-1 inline h-4 w-4" />{corso.durata}</span>}
        {corso.docente && <span><Users className="mr-1 inline h-4 w-4" />{corso.docente}</span>}
      </div>
      {corso.descrizione && <div className="prosa mt-8"><Markdown>{corso.descrizione}</Markdown></div>}

      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-3xl text-primario">Programma</h2>
          {!accesso && (
            !sessione ? <Link to={`/accedi?dopo=/academy/${corso.slug}`} className="text-sm font-medium underline">Accedi per partecipare</Link>
            : !approvato ? <span className="text-sm text-tenue">Il corso sarà disponibile dopo l'approvazione del tuo profilo.</span>
            : iscrizione === "richiesta" ? <Etichetta tono="attesa">Richiesta inviata · in attesa di abilitazione</Etichetta>
            : iscrizione === "revocata" ? <Etichetta tono="errore">Accesso non attivo</Etichetta>
            : corso.accesso !== "pubblico" && <Bottone carica={iscriviti.isPending} onClick={() => iscriviti.mutate()}>{corso.accesso === "abilitazione" ? "Richiedi l'accesso" : "Iscriviti al corso"}</Bottone>
          )}
        </div>
        {accesso ? (
          <div className="mt-5 space-y-3">
            {lezioni.map((l, i) => (
              <details key={l.id} className="group rounded-xl border border-bordo bg-carta" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center gap-3 p-4">
                  <PlayCircle className="h-5 w-5 shrink-0 text-kabul" />
                  <span className="flex-1 font-medium text-primario">{l.titolo}</span>
                  {l.durata_min ? <span className="text-xs text-tenue">{l.durata_min} min</span> : null}
                </summary>
                <div className="border-t border-bordo p-4">
                  {l.video_url && (videoEmbed(l.video_url)
                    ? <div className="aspect-video overflow-hidden rounded-lg bg-inchiostro"><iframe src={videoEmbed(l.video_url)!} title={l.titolo} className="h-full w-full" allow="fullscreen; picture-in-picture" /></div>
                    : <a href={l.video_url} target="_blank" rel="noreferrer" className="underline">Apri il video</a>)}
                  {l.contenuto && <div className="prosa mt-3"><Markdown>{l.contenuto}</Markdown></div>}
                  {l.allegato_path && <Bottone variante="secondario" piccolo className="mt-3" onClick={() => scarica(l.allegato_path!)}><Download className="h-4 w-4" />Materiale della lezione</Bottone>}
                </div>
              </details>
            ))}
          </div>
        ) : (
          <ol className="mt-5 divide-y divide-bordo rounded-xl border border-bordo bg-carta">
            {programma.map((l) => (
              <li key={l.id} className="flex items-center gap-3 p-4 text-sm">
                <Lock className="h-4 w-4 text-tenue" /><span className="flex-1 text-primario">{l.titolo}</span>
                {l.durata_min ? <span className="text-xs text-tenue">{l.durata_min} min</span> : null}
              </li>
            ))}
            {!programma.length && <li className="p-4 text-sm text-tenue">Programma in preparazione.</li>}
          </ol>
        )}
      </section>
    </div>
  );
}
