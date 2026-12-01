import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Client Supabase del progetto dedicato a TFS Connect (null se le variabili non sono impostate). */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;
export const configurato = !!supabase;

/** Il client, oppure un errore chiaro se manca la configurazione. */
export function sb(): SupabaseClient {
  if (!supabase) throw new Error("Piattaforma non ancora collegata al database (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).");
  return supabase;
}

/** Traduce gli errori del database in messaggi comprensibili. */
export function messaggioErrore(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  if (m.includes("Invalid login credentials")) return "Email o password non corrette.";
  if (m.includes("Email not confirmed")) return "Conferma prima l'email: ti abbiamo inviato un link.";
  if (m.includes("User already registered")) return "Esiste già un account con questa email: accedi.";
  if (m.includes("Password should be")) return "La password deve avere almeno 8 caratteri.";
  if (m.includes("richieste_aperta_unica")) return "Hai già una richiesta in attesa con questa professionista.";
  if (m.includes("partita_iva")) return "Partita IVA non valida: servono 11 cifre.";
  if (m.includes("provincia")) return "Provincia non valida: usa la sigla (es. PD).";
  if (m.includes("row-level security") || m.includes("tfs:")) return "Operazione non consentita.";
  return m;
}
