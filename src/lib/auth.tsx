import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "./supabase";

export type Ruolo = "professionista" | "centro" | "admin";
export type Profilo = {
  id: string; ruolo: Ruolo; stato: "bozza" | "in_revisione" | "approvato" | "sospeso";
  email: string; telefono: string | null; nota_admin: string | null; approvato_at: string | null;
};

type Stato = { sessione: Session | null; pronto: boolean; profilo: Profilo | null; caricaProfilo: boolean; esci: () => Promise<void> };
const Ctx = createContext<Stato>({ sessione: null, pronto: false, profilo: null, caricaProfilo: false, esci: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [sessione, setSessione] = useState<Session | null>(null);
  const [pronto, setPronto] = useState(!supabase);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSessione(data.session); setPronto(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { setSessione(s); qc.invalidateQueries({ queryKey: ["profilo"] }); });
    return () => data.subscription.unsubscribe();
  }, [qc]);

  const uid = sessione?.user.id ?? null;
  const { data: profilo = null, isLoading } = useQuery({
    queryKey: ["profilo", uid],
    enabled: !!uid && !!supabase,
    queryFn: async () => {
      const { data, error } = await supabase!.from("profili").select("id, ruolo, stato, email, telefono, nota_admin, approvato_at").eq("id", uid!).maybeSingle();
      if (error) throw error;
      return data as Profilo | null;
    },
  });

  const esci = async () => { await supabase?.auth.signOut(); qc.clear(); };
  return <Ctx.Provider value={{ sessione, pronto, profilo, caricaProfilo: !!uid && isLoading, esci }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
