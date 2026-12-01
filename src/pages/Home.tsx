import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BadgeCheck, BookOpen, FileText, MapPin, Search, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { CorsoCard, type CorsoBreve } from "./Academy";

export function Home() {
  const { data: corsi = [] } = useQuery({
    queryKey: ["corsi-home"],
    enabled: !!supabase,
    queryFn: async () => {
      const { data, error } = await supabase!.from("corsi").select("id, slug, titolo, sottotitolo, formato, modalita, durata, livello, accesso, copertina_url").order("ordine").limit(3);
      if (error) throw error;
      return (data ?? []) as CorsoBreve[];
    },
  });

  return (
    <>
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:py-24 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-tenue">The Five Senses · per il beauty professionale</p>
            <h1 className="mt-4 text-5xl leading-[1.05] text-primario sm:text-6xl">
              Le professioniste giuste, <em className="text-kabul">per il centro giusto.</em>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-tenue">
              TFS Connect mette in contatto estetiste e professioniste con partita IVA e centri estetici che cercano collaborazioni qualificate.
              Profili verificati, ricerca per competenze e zona, Academy e documenti pronti all'uso.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/iscriviti?ruolo=professionista" className="inline-flex h-12 items-center gap-2 rounded-md bg-primario px-6 font-medium text-sfondo hover:bg-inchiostro">
                Sono una professionista <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/iscriviti?ruolo=centro" className="inline-flex h-12 items-center gap-2 rounded-md border border-primario px-6 font-medium text-primario hover:bg-sabbia">
                Sono un centro estetico
              </Link>
            </div>
          </div>
          <div className="relative hidden lg:block" aria-hidden>
            <div className="absolute -right-10 -top-10 h-72 w-72 rounded-full bg-oro/20 blur-3xl" />
            <div className="relative space-y-3">
              <AnteprimaProfilo nome="Giulia R." titolo="Estetista · epilazione laser" zona="Padova e Vicenza" giorni="Sab · Lun" />
              <div className="ml-10"><AnteprimaProfilo nome="Marta B." titolo="Massaggi e trattamenti corpo" zona="Abano Terme" giorni="Mar · Gio · Sab" /></div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-bordo bg-carta">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-2">
          <Colonna
            icona={<UserRound className="h-5 w-5" />}
            titolo="Per le professioniste"
            punti={[
              "Un profilo con competenze, zone in cui lavori e giorni disponibili",
              "Ricevi richieste dai centri e scegli tu se accettare",
              "I tuoi contatti restano privati finché non accetti",
              "Corsi Academy e documenti per lavorare in regola",
            ]}
            link={{ to: "/iscriviti?ruolo=professionista", l: "Crea il tuo profilo" }}
          />
          <Colonna
            icona={<Search className="h-5 w-5" />}
            titolo="Per i centri estetici"
            punti={[
              "Cerca per specializzazione, provincia e disponibilità",
              "Solo profili verificati da TFS",
              "Una richiesta con il periodo che ti serve, risposta in piattaforma",
              "Format e modelli per gestire le collaborazioni",
            ]}
            link={{ to: "/iscriviti?ruolo=centro", l: "Iscrivi il tuo centro" }}
          />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-4xl text-primario">Come funziona</h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          <Passo n={1} icona={<BadgeCheck className="h-5 w-5" />} titolo="Iscrizione e verifica">Ti iscrivi, completi il profilo e TFS lo verifica prima di renderlo visibile.</Passo>
          <Passo n={2} icona={<MapPin className="h-5 w-5" />} titolo="Ricerca e richiesta">Il centro cerca per competenze e zona e invia una richiesta con il periodo e il tipo di collaborazione.</Passo>
          <Passo n={3} icona={<ShieldCheck className="h-5 w-5" />} titolo="Contatto">Se la professionista accetta, entrambi vedono i contatti e definiscono i dettagli.</Passo>
        </ol>
      </section>

      <section className="bg-primario text-sfondo">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-oro"><Sparkles className="h-4 w-4" /> Academy</p>
              <h2 className="mt-3 text-4xl">Formazione per chi lavora nel beauty</h2>
              <p className="mt-2 max-w-xl text-sfondo/75">Corsi online e in presenza, individuali o di gruppo, con materiali scaricabili.</p>
            </div>
            <Link to="/academy" className="inline-flex items-center gap-2 rounded-md bg-oro px-5 py-3 font-medium text-inchiostro hover:bg-oro/90">
              Vai all'Academy <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {corsi.length > 0 && (
            <div className="mt-10 grid gap-4 text-inchiostro md:grid-cols-3">{corsi.map((c) => <CorsoCard key={c.id} c={c} />)}</div>
          )}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-16 md:grid-cols-[auto_1fr] md:items-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-sabbia text-primario"><FileText className="h-6 w-6" /></div>
        <div>
          <h2 className="text-3xl text-primario">Documenti pronti all'uso</h2>
          <p className="mt-2 max-w-2xl text-tenue">
            Nell'area riservata trovi format operativi e modelli scaricabili per organizzare le collaborazioni: documenti standard, schemi informativi e materiali organizzativi.
            Sono strumenti di supporto, non sostituiscono la consulenza di un professionista.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4">
        <div className="rounded-2xl border border-bordo bg-carta px-6 py-12 text-center sm:px-12">
          <BookOpen className="mx-auto h-7 w-7 text-kabul" />
          <h2 className="mt-3 text-4xl text-primario">Entra nella rete TFS Connect</h2>
          <p className="mx-auto mt-2 max-w-lg text-tenue">L'iscrizione è gratuita. Il profilo diventa visibile dopo la verifica di TFS.</p>
          <Link to="/iscriviti" className="mt-6 inline-flex h-12 items-center rounded-md bg-primario px-8 font-medium text-sfondo hover:bg-inchiostro">Iscriviti</Link>
        </div>
      </section>
    </>
  );
}

function AnteprimaProfilo({ nome, titolo, zona, giorni }: { nome: string; titolo: string; zona: string; giorni: string }) {
  return (
    <div className="rounded-xl border border-bordo bg-white p-5 shadow-[0_20px_50px_-25px_rgba(58,49,42,0.35)]">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-sabbia font-serif text-lg text-primario">{nome[0]}</div>
        <div>
          <p className="font-medium text-primario">{nome} <BadgeCheck className="ml-0.5 inline h-4 w-4 text-successo" /></p>
          <p className="text-sm text-tenue">{titolo}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-sabbia px-2.5 py-1 text-primario"><MapPin className="mr-1 inline h-3 w-3" />{zona}</span>
        <span className="rounded-full bg-sabbia px-2.5 py-1 text-primario">{giorni}</span>
      </div>
    </div>
  );
}

function Colonna({ icona, titolo, punti, link }: { icona: React.ReactNode; titolo: string; punti: string[]; link: { to: string; l: string } }) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primario text-sfondo">{icona}</span>
        <h2 className="text-3xl text-primario">{titolo}</h2>
      </div>
      <ul className="mt-5 space-y-2.5">
        {punti.map((p) => <li key={p} className="flex gap-2.5 text-tenue"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-oro" />{p}</li>)}
      </ul>
      <Link to={link.to} className="mt-6 inline-flex items-center gap-1.5 font-medium text-primario underline-offset-4 hover:underline">{link.l} <ArrowRight className="h-4 w-4" /></Link>
    </div>
  );
}

function Passo({ n, icona, titolo, children }: { n: number; icona: React.ReactNode; titolo: string; children: React.ReactNode }) {
  return (
    <li className="rounded-xl border border-bordo bg-carta p-6">
      <div className="flex items-center justify-between text-kabul">{icona}<span className="font-serif text-4xl text-oro">{n}</span></div>
      <h3 className="mt-4 text-2xl text-primario">{titolo}</h3>
      <p className="mt-2 text-sm leading-relaxed text-tenue">{children}</p>
    </li>
  );
}
