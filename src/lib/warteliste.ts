/**
 * Warteliste und Zugangssperre: reine Hilfsfunktionen ohne Supabase-Import, damit Tests sie prüfen.
 * Die Sperre schaltet WARTELISTE_AKTIV. Lokal und in Previews ist sie aus, in Produktion an,
 * auch wenn die Variable fehlt oder falsch geschrieben ist (fail closed).
 */

export const WARTELISTE_PFAD = "/warteliste";

type Umgebung = Record<string, string | undefined>;

export function wartelisteAktiv(env: Umgebung = process.env): boolean {
  const wert = (env.WARTELISTE_AKTIV ?? "").trim().toLowerCase();
  if (wert === "true") return true;
  if (wert === "false") return false;
  // Fehlt oder Tippfehler: nur in der Produktion (Vercel oder Railway) sicherheitshalber gesperrt.
  return env.VERCEL_ENV === "production" || env.RAILWAY_ENVIRONMENT_NAME === "production";
}

/** Claim „zugang“ aus dem Access Token (gesetzt vom Custom Access Token Hook). Fehlt er, gibt es keinen Zugang. */
export function hatZugang(claims: unknown): boolean {
  return typeof claims === "object" && claims !== null && "zugang" in claims && claims.zugang === true;
}

/** E-Mail für die Warteliste: getrimmt, klein, höchstens 254 Zeichen, einfaches Format. Sonst null. */
export function wartelisteEmail(roh: unknown): string | null {
  if (typeof roh !== "string") return null;
  const email = roh.trim().toLowerCase();
  if (email.length < 3 || email.length > 254) return null;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return null;
  return email;
}

export type WartelisteQuelle = "landing" | "warteliste-seite";

export function wartelisteQuelle(roh: unknown): WartelisteQuelle {
  return roh === "landing" ? "landing" : "warteliste-seite";
}

/** Antwort des Formulars. „danke“ kommt auch bei Duplikat, Limit, Honeypot und Serverfehler. */
export type WartelisteStand =
  | { art: "leer" }
  | { art: "danke" }
  | { art: "fehler"; feld: "email" | "einwilligung"; text: string; email: string };

/** Weiterleitung nach dem Anmelde-Link nur auf eigene Pfade, nie auf fremde Seiten. */
export function eigenerPfad(wert: string | null | undefined, standard: string): string {
  if (!wert || !wert.startsWith("/") || wert.startsWith("//") || wert.includes("\\")) return standard;
  return wert;
}
