import { Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import { FileText, GraduationCap, Inbox, LogOut, Search, Shield, UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { STATO_PROFILO } from "@/lib/dati";
import { Caricamento, Etichetta, cx } from "@/components/ui";

/** Area riservata: richiede l'accesso; menu diverso per professioniste, centri e amministrazione. */
export function AreaLayout({ soloAdmin = false }: { soloAdmin?: boolean }) {
  const { sessione, pronto, profilo, caricaProfilo, esci } = useAuth();
  const loc = useLocation();
  if (!pronto || caricaProfilo) return <div className="mx-auto max-w-6xl px-4"><Caricamento /></div>;
  if (!sessione) return <Navigate to={`/accedi?dopo=${encodeURIComponent(loc.pathname)}`} replace />;
  if (!profilo) return <div className="mx-auto max-w-6xl px-4 py-12 text-tenue">Profilo in preparazione: ricarica la pagina tra qualche secondo.</div>;
  const admin = profilo.ruolo === "admin" && profilo.stato === "approvato";
  if (soloAdmin && !admin) return <Navigate to="/area" replace />;

  const voci = admin && soloAdmin ? [
    { to: "/admin", l: "Panoramica", i: Shield, fine: true },
    { to: "/admin/utenti", l: "Iscritti", i: UserRound },
    { to: "/admin/richieste", l: "Richieste di contatto", i: Inbox },
    { to: "/admin/corsi", l: "Academy", i: GraduationCap },
    { to: "/admin/documenti", l: "Documenti", i: FileText },
    { to: "/admin/contenuti", l: "Pagine e categorie", i: FileText },
  ] : [
    { to: "/area", l: "Il mio profilo", i: UserRound, fine: true },
    ...(profilo.ruolo === "centro" ? [{ to: "/area/cerca", l: "Cerca professioniste", i: Search }] : []),
    { to: "/area/richieste", l: profilo.ruolo === "centro" ? "Richieste inviate" : "Richieste ricevute", i: Inbox },
    { to: "/area/corsi", l: "I miei corsi", i: GraduationCap },
    { to: "/area/documenti", l: "Documenti", i: FileText },
    ...(admin ? [{ to: "/admin", l: "Amministrazione", i: Shield }] : []),
  ];
  const stato = STATO_PROFILO[profilo.stato];
  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 md:grid-cols-[14rem_1fr]">
      <aside className="space-y-4">
        <div className="rounded-xl border border-bordo bg-carta p-4">
          <p className="truncate text-sm font-medium text-primario">{profilo.email}</p>
          <p className="mt-0.5 text-xs capitalize text-tenue">{profilo.ruolo === "centro" ? "Centro estetico" : profilo.ruolo === "admin" ? "Amministrazione TFS" : "Professionista"}</p>
          {profilo.ruolo !== "admin" && <div className="mt-2"><Etichetta tono={stato.tono}>{stato.l}</Etichetta></div>}
        </div>
        <nav className="flex gap-1 overflow-x-auto md:flex-col">
          {voci.map(({ to, l, i: I, fine }) => (
            <NavLink key={to} to={to} end={fine}
              className={({ isActive }) => cx("flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-sm", isActive ? "bg-primario text-sfondo" : "text-primario hover:bg-sabbia")}>
              <I className="h-4 w-4" />{l}
            </NavLink>
          ))}
          <button type="button" onClick={esci} className="flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm text-tenue hover:bg-sabbia">
            <LogOut className="h-4 w-4" />Esci
          </button>
        </nav>
      </aside>
      <section className="min-w-0"><Outlet /></section>
    </div>
  );
}

export const Titolo = ({ children, sotto }: { children: React.ReactNode; sotto?: React.ReactNode }) => (
  <div className="mb-6">
    <h1 className="text-4xl text-primario">{children}</h1>
    {sotto && <p className="mt-1 text-sm text-tenue">{sotto}</p>}
  </div>
);
