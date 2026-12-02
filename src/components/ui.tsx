import { useEffect } from "react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";

export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(" ");

type Variante = "primario" | "secondario" | "fantasma" | "pericolo";
const VARIANTI: Record<Variante, string> = {
  primario: "bg-primario text-sfondo hover:bg-inchiostro",
  secondario: "border border-bordo bg-white/60 text-primario hover:bg-sabbia",
  fantasma: "text-primario hover:bg-sabbia",
  pericolo: "text-errore hover:bg-errore/10",
};

export function Bottone({ variante = "primario", piccolo, carica, className, children, ...p }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; piccolo?: boolean; carica?: boolean }) {
  return (
    <button
      {...p}
      disabled={p.disabled || carica}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        piccolo ? "h-8 px-3 text-sm" : "h-11 px-5 text-sm",
        VARIANTI[variante], className,
      )}
    >
      {carica && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

const campo = "w-full rounded-md border border-bordo bg-white px-3 text-[15px] text-inchiostro placeholder:text-tenue/70 focus:border-oro focus:outline-none disabled:bg-sabbia/50";

export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(campo, "h-11", className)} />;
export const AreaTesto = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cx(campo, "min-h-28 py-2.5 leading-relaxed", className)} />;
export const Scelta = ({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...p} className={cx(campo, "h-11", className)}>{children}</select>
);

export function Campo({ etichetta, aiuto, errore, children, className }: { etichetta: string; aiuto?: string; errore?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block space-y-1.5", className)}>
      <span className="text-sm font-medium text-primario">{etichetta}</span>
      {children}
      {errore ? <span className="block text-xs text-errore">{errore}</span> : aiuto ? <span className="block text-xs text-tenue">{aiuto}</span> : null}
    </label>
  );
}

export const Scheda = ({ className, children }: { className?: string; children: ReactNode }) => (
  <div className={cx("rounded-xl border border-bordo bg-carta p-5 sm:p-6", className)}>{children}</div>
);

const TONI = {
  neutro: "bg-sabbia text-primario",
  attesa: "bg-attesa/15 text-attesa",
  ok: "bg-successo/15 text-successo",
  errore: "bg-errore/10 text-errore",
  oro: "bg-oro/25 text-primario",
};
export const Etichetta = ({ tono = "neutro", children }: { tono?: keyof typeof TONI; children: ReactNode }) => (
  <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", TONI[tono])}>{children}</span>
);

export const Vuoto = ({ titolo, testo, azione }: { titolo: string; testo?: string; azione?: ReactNode }) => (
  <div className="rounded-xl border border-dashed border-bordo px-6 py-12 text-center">
    <p className="font-serif text-2xl text-primario">{titolo}</p>
    {testo && <p className="mx-auto mt-2 max-w-md text-sm text-tenue">{testo}</p>}
    {azione && <div className="mt-5">{azione}</div>}
  </div>
);

export const Caricamento = () => (
  <div className="flex items-center gap-2 py-10 text-sm text-tenue"><Loader2 className="h-4 w-4 animate-spin" /> Caricamento…</div>
);

export const Errore = ({ e }: { e: unknown }) => (
  <p role="alert" className="rounded-md bg-errore/10 px-3 py-2 text-sm text-errore">{(e as Error)?.message ?? String(e)}</p>
);

/** Pulsanti a scelta multipla (giorni, fasce, specializzazioni, province). */
export function Chips({ opzioni, valori, onChange }: { opzioni: Array<{ k: string; l: string }>; valori: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {opzioni.map((o) => {
        const on = valori.includes(o.k);
        return (
          <button key={o.k} type="button" aria-pressed={on}
            onClick={() => onChange(on ? valori.filter((x) => x !== o.k) : [...valori, o.k])}
            className={cx("rounded-full border px-3 py-1 text-sm transition-colors", on ? "border-primario bg-primario text-sfondo" : "border-bordo bg-white hover:border-oro")}>
            {o.l}
          </button>
        );
      })}
    </div>
  );
}

/** Finestra modale semplice (chiude con Esc o clic sullo sfondo). */
export function Modale({ titolo, onClose, children, larga }: { titolo: string; onClose: () => void; children: ReactNode; larga?: boolean }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    const prima = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = prima; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-inchiostro/40 p-0 sm:items-center sm:p-4" onClick={onClose}
      role="dialog" aria-modal="true" aria-label={titolo}>
      <div className={cx("max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl bg-sfondo p-5 shadow-xl sm:rounded-2xl sm:p-7", larga ? "sm:max-w-2xl" : "sm:max-w-lg")}
        onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-3xl leading-tight text-primario">{titolo}</h2>
          <button type="button" onClick={onClose} className="rounded-md px-2 py-1 text-tenue hover:bg-sabbia" aria-label="Chiudi">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}
