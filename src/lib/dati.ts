/** Sigle delle province italiane (Veneto in testa). */
export const PROVINCE_VENETO = ["PD", "VE", "VI", "TV", "VR", "RO", "BL"];
export const PROVINCE = [
  ...PROVINCE_VENETO,
  "AG", "AL", "AN", "AO", "AP", "AQ", "AR", "AT", "AV", "BA", "BG", "BI", "BN", "BO", "BR", "BS", "BT", "BZ", "CA", "CB", "CE", "CH",
  "CL", "CN", "CO", "CR", "CS", "CT", "CZ", "EN", "FC", "FE", "FG", "FI", "FM", "FR", "GE", "GO", "GR", "IM", "IS", "KR", "LC", "LE",
  "LI", "LO", "LT", "LU", "MB", "MC", "ME", "MI", "MN", "MO", "MS", "MT", "NA", "NO", "NU", "OR", "PA", "PC", "PE", "PG", "PI", "PN",
  "PO", "PR", "PT", "PU", "PV", "PZ", "RA", "RC", "RE", "RG", "RI", "RM", "RN", "SA", "SI", "SO", "SP", "SR", "SS", "SU", "SV", "TA",
  "TE", "TN", "TO", "TP", "TR", "TS", "UD", "VA", "VB", "VC", "VT",
];

export const GIORNI = [
  { k: "lun", l: "Lun" }, { k: "mar", l: "Mar" }, { k: "mer", l: "Mer" }, { k: "gio", l: "Gio" },
  { k: "ven", l: "Ven" }, { k: "sab", l: "Sab" }, { k: "dom", l: "Dom" },
] as const;
export const FASCE = [{ k: "mattina", l: "Mattina" }, { k: "pomeriggio", l: "Pomeriggio" }, { k: "sera", l: "Sera" }] as const;

export type Disponibilita = { giorni?: string[]; fasce?: string[]; note?: string };

export const STATO_PROFILO: Record<string, { l: string; tono: "neutro" | "attesa" | "ok" | "errore" }> = {
  bozza: { l: "Da completare", tono: "neutro" },
  in_revisione: { l: "In verifica da TFS", tono: "attesa" },
  approvato: { l: "Approvato", tono: "ok" },
  sospeso: { l: "Sospeso", tono: "errore" },
};
export const STATO_RICHIESTA: Record<string, { l: string; tono: "neutro" | "attesa" | "ok" | "errore" }> = {
  inviata: { l: "In attesa di risposta", tono: "attesa" },
  accettata: { l: "Accettata", tono: "ok" },
  rifiutata: { l: "Non disponibile", tono: "errore" },
  chiusa: { l: "Chiusa", tono: "neutro" },
};
export const ACCESSO_CORSO: Record<string, string> = {
  pubblico: "Libero",
  registrati: "Per iscritte e centri",
  abilitazione: "Su abilitazione TFS",
};
export const FORMATO: Record<string, string> = { online: "Online", presenza: "In presenza", misto: "Online + presenza" };
export const MODALITA: Record<string, string> = { individuale: "Individuale", gruppo: "Di gruppo" };

export const dataIt = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" }) : "";

/** Slug da un titolo: "Laser – livello base" → "laser-livello-base". */
export const slugDa = (t: string) =>
  t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

/** Partita IVA italiana: 11 cifre con cifra di controllo valida. */
export function partitaIvaValida(p: string) {
  if (!/^\d{11}$/.test(p)) return false;
  let s = 0;
  for (let i = 0; i < 10; i++) {
    let n = Number(p[i]);
    if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9; }
    s += n;
  }
  return (10 - (s % 10)) % 10 === Number(p[10]);
}
