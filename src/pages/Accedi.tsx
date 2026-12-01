import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Search, UserRound } from "lucide-react";
import { messaggioErrore, sb } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { Bottone, Campo, Input, Scheda, cx } from "@/components/ui";

const Contenitore = ({ titolo, sotto, children }: { titolo: string; sotto?: string; children: React.ReactNode }) => (
  <div className="mx-auto max-w-md px-4 py-14">
    <h1 className="text-center text-4xl text-primario">{titolo}</h1>
    {sotto && <p className="mt-2 text-center text-sm text-tenue">{sotto}</p>}
    <Scheda className="mt-8">{children}</Scheda>
  </div>
);

export function Accedi() {
  const [q] = useSearchParams();
  const nav = useNavigate();
  const { sessione } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const dopo = q.get("dopo")?.startsWith("/") ? q.get("dopo")! : "/area";
  const accedi = useMutation({
    mutationFn: async () => {
      const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
    },
    onSuccess: () => nav(dopo, { replace: true }),
    onError: (e) => toast.error(messaggioErrore(e)),
  });
  if (sessione) return <Navigate to={dopo} replace />;
  return (
    <Contenitore titolo="Accedi" sotto="Area riservata di professioniste, centri e TFS.">
      <form className="space-y-4" onSubmit={(e: FormEvent) => { e.preventDefault(); accedi.mutate(); }}>
        <Campo etichetta="Email"><Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Campo>
        <Campo etichetta="Password"><Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Campo>
        <Bottone type="submit" className="w-full" carica={accedi.isPending}>Accedi</Bottone>
      </form>
      <div className="mt-5 flex justify-between text-sm">
        <Link to="/password-dimenticata" className="text-tenue hover:text-primario">Password dimenticata?</Link>
        <Link to="/iscriviti" className="font-medium text-primario underline-offset-4 hover:underline">Iscriviti</Link>
      </div>
    </Contenitore>
  );
}

export function Iscriviti() {
  const [q] = useSearchParams();
  const { sessione } = useAuth();
  const [ruolo, setRuolo] = useState<"professionista" | "centro">(q.get("ruolo") === "centro" ? "centro" : "professionista");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [privacy, setPrivacy] = useState(false);
  const [termini, setTermini] = useState(false);
  const [inviata, setInviata] = useState(false);
  const iscrivi = useMutation({
    mutationFn: async () => {
      if (password.length < 8) throw new Error("Password should be at least 8 characters");
      const { data, error } = await sb().auth.signUp({
        email: email.trim(), password,
        options: { data: { ruolo, privacy: String(privacy), termini: String(termini) }, emailRedirectTo: `${window.location.origin}/area` },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (d) => { if (!d.session) setInviata(true); },
    onError: (e) => toast.error(messaggioErrore(e)),
  });
  if (sessione) return <Navigate to="/area" replace />;
  if (inviata) return (
    <Contenitore titolo="Controlla la tua email">
      <p className="text-center text-tenue">Ti abbiamo inviato un link a <strong className="text-primario">{email}</strong> per confermare l'iscrizione. Poi accedi e completa il profilo.</p>
    </Contenitore>
  );
  return (
    <Contenitore titolo="Iscriviti" sotto="Gratuita. Il profilo diventa visibile dopo la verifica di TFS.">
      <div className="grid grid-cols-2 gap-2">
        {([["professionista", "Professionista", UserRound], ["centro", "Centro estetico", Search]] as const).map(([k, l, I]) => (
          <button key={k} type="button" onClick={() => setRuolo(k)} aria-pressed={ruolo === k}
            className={cx("flex flex-col items-center gap-1.5 rounded-lg border p-4 text-sm transition-colors", ruolo === k ? "border-primario bg-primario text-sfondo" : "border-bordo bg-white text-primario hover:border-oro")}>
            <I className="h-5 w-5" />{l}
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs text-tenue">
        {ruolo === "professionista" ? "Per estetiste e professioniste del beauty con partita IVA." : "Per centri estetici e saloni che cercano collaborazioni."}
      </p>
      <form className="mt-5 space-y-4" onSubmit={(e) => { e.preventDefault(); iscrivi.mutate(); }}>
        <Campo etichetta="Email"><Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Campo>
        <Campo etichetta="Password" aiuto="Almeno 8 caratteri."><Input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /></Campo>
        <label className="flex items-start gap-2.5 text-sm text-tenue">
          <input type="checkbox" required className="mt-1" checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} />
          <span>Ho letto l'<Link to="/p/privacy" target="_blank" className="underline">informativa privacy</Link>.</span>
        </label>
        <label className="flex items-start gap-2.5 text-sm text-tenue">
          <input type="checkbox" required className="mt-1" checked={termini} onChange={(e) => setTermini(e.target.checked)} />
          <span>Accetto i <Link to="/p/termini" target="_blank" className="underline">termini di utilizzo</Link>.</span>
        </label>
        <Bottone type="submit" className="w-full" carica={iscrivi.isPending} disabled={!privacy || !termini}>Crea l'account</Bottone>
      </form>
      <p className="mt-5 text-center text-sm text-tenue">Hai già un account? <Link to="/accedi" className="font-medium text-primario underline">Accedi</Link></p>
    </Contenitore>
  );
}

export function PasswordDimenticata() {
  const [email, setEmail] = useState("");
  const [inviata, setInviata] = useState(false);
  const invia = useMutation({
    mutationFn: async () => {
      const { error } = await sb().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/nuova-password` });
      if (error) throw error;
    },
    onSuccess: () => setInviata(true),
    onError: (e) => toast.error(messaggioErrore(e)),
  });
  return (
    <Contenitore titolo="Password dimenticata">
      {inviata ? <p className="text-center text-tenue">Se l'indirizzo è registrato riceverai un link per impostare una nuova password.</p> : (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); invia.mutate(); }}>
          <Campo etichetta="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Campo>
          <Bottone type="submit" className="w-full" carica={invia.isPending}>Inviami il link</Bottone>
        </form>
      )}
    </Contenitore>
  );
}

export function NuovaPassword() {
  const nav = useNavigate();
  const [password, setPassword] = useState("");
  const salva = useMutation({
    mutationFn: async () => {
      const { error } = await sb().auth.updateUser({ password });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Password aggiornata"); nav("/area"); },
    onError: (e) => toast.error(messaggioErrore(e)),
  });
  return (
    <Contenitore titolo="Nuova password">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); salva.mutate(); }}>
        <Campo etichetta="Nuova password" aiuto="Almeno 8 caratteri."><Input type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></Campo>
        <Bottone type="submit" className="w-full" carica={salva.isPending}>Salva</Bottone>
      </form>
    </Contenitore>
  );
}
