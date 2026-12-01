import { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { configurato } from "@/lib/supabase";
import { cx } from "./ui";

const voci = [
  { to: "/come-funziona", l: "Come funziona" },
  { to: "/academy", l: "Academy" },
];

export function Layout() {
  const { sessione, profilo } = useAuth();
  const [aperto, setAperto] = useState(false);
  const loc = useLocation();
  const area = profilo?.ruolo === "admin" ? "/admin" : "/area";
  return (
    <div className="flex min-h-dvh flex-col">
      {!configurato && (
        <div className="bg-attesa/15 px-4 py-2 text-center text-xs text-attesa">
          Anteprima: piattaforma non ancora collegata al database.
        </div>
      )}
      <header className="sticky top-0 z-30 border-b border-bordo/70 bg-sfondo/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
          <Link to="/" className="flex items-center gap-3" onClick={() => setAperto(false)}>
            <img src="/monogramma.svg" alt="" className="h-9 w-auto" />
            <span className="leading-tight">
              <span className="block font-serif text-xl text-primario">TFS Connect</span>
              <span className="block text-[10px] uppercase tracking-[0.25em] text-tenue">Academy</span>
            </span>
          </Link>
          <nav className="ml-auto hidden items-center gap-1 md:flex">
            {voci.map((v) => (
              <NavLink key={v.to} to={v.to} className={({ isActive }) => cx("rounded-md px-3 py-2 text-sm", isActive ? "text-primario font-semibold" : "text-tenue hover:text-primario")}>{v.l}</NavLink>
            ))}
            {sessione ? (
              <Link to={area} className="ml-2 rounded-md bg-primario px-4 py-2 text-sm font-medium text-sfondo hover:bg-inchiostro">Area riservata</Link>
            ) : (
              <>
                <Link to="/accedi" className="rounded-md px-3 py-2 text-sm text-primario hover:bg-sabbia">Accedi</Link>
                <Link to="/iscriviti" className="ml-1 rounded-md bg-primario px-4 py-2 text-sm font-medium text-sfondo hover:bg-inchiostro">Iscriviti</Link>
              </>
            )}
          </nav>
          <button type="button" className="ml-auto rounded-md p-2 md:hidden" aria-label="Menu" onClick={() => setAperto((v) => !v)}>
            {aperto ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {aperto && (
          <nav className="border-t border-bordo bg-sfondo px-4 py-3 md:hidden" onClick={() => setAperto(false)}>
            {voci.map((v) => <Link key={v.to} to={v.to} className="block py-2 text-primario">{v.l}</Link>)}
            {sessione ? <Link to={area} className="block py-2 font-semibold text-primario">Area riservata</Link> : (
              <>
                <Link to="/accedi" className="block py-2 text-primario">Accedi</Link>
                <Link to="/iscriviti" className="block py-2 font-semibold text-primario">Iscriviti</Link>
              </>
            )}
          </nav>
        )}
      </header>
      <main key={loc.pathname.split("/")[1]} className="flex-1"><Outlet /></main>
      <footer className="mt-16 border-t border-bordo bg-carta">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm text-tenue sm:grid-cols-3">
          <div className="space-y-2">
            <img src="/logo.svg" alt="The Five Senses" className="h-3.5 w-auto opacity-80" />
            <p>TFS Connect Academy è un progetto di TFS SRL · The Five Senses, Abano Terme (PD).</p>
          </div>
          <div className="space-y-1.5">
            <p className="font-medium text-primario">Piattaforma</p>
            <Link to="/come-funziona" className="block hover:text-primario">Come funziona</Link>
            <Link to="/academy" className="block hover:text-primario">Academy</Link>
            <Link to="/iscriviti" className="block hover:text-primario">Iscriviti</Link>
          </div>
          <div className="space-y-1.5">
            <p className="font-medium text-primario">Informazioni</p>
            <Link to="/p/privacy" className="block hover:text-primario">Privacy</Link>
            <Link to="/p/termini" className="block hover:text-primario">Termini di utilizzo</Link>
            <a href="https://www.tfsabano.com" className="block hover:text-primario">tfsabano.com</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
