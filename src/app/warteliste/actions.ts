"use server";

import { createHmac, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { adminClient } from "@/lib/supabase/admin";
import { wartelisteEmail, wartelisteQuelle, type WartelisteStand } from "@/lib/warteliste";

// Ohne WARTELISTE_IP_SALZ gilt ein zufälliges Salz pro Server-Instanz: Die IP wird trotzdem nie im
// Klartext gespeichert, das Limit wirkt dann aber nur innerhalb einer Instanz.
let ersatzSalz: string | null = null;
function salz(): string {
  const wert = process.env.WARTELISTE_IP_SALZ;
  if (wert && wert.length >= 16) return wert;
  if (!ersatzSalz) {
    console.error("[warteliste] WARTELISTE_IP_SALZ fehlt oder ist zu kurz, nutze zufälliges Salz pro Instanz");
    ersatzSalz = randomBytes(32).toString("hex");
  }
  return ersatzSalz;
}

function ipHash(kopf: Headers): string {
  // x-real-ip setzt der Proxy des Hosters (Railway); ob er einen Wert aus der Anfrage überschreibt, siehe docs/railway.md.
  const ip = kopf.get("x-real-ip") ?? kopf.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unbekannt";
  return createHmac("sha256", salz()).update(ip).digest("hex");
}

/**
 * Eintrag in die Warteliste. Die Antwort ist immer „danke“, auch bei schon eingetragener Adresse,
 * erreichtem Limit, ausgefülltem Honeypot oder Serverfehler. Nur Eingabefehler (Format, Häkchen)
 * kommen zurück, denn die verraten nichts über andere Adressen.
 *
 * Keine Anmeldung nötig: Die Funktion schreibt ausschließlich über public.warteliste_eintragen,
 * die nur der Service-Key ausführen darf (Abweichung von AGENTS.md 3.4, siehe PR).
 */
export async function wartelisteEintragen(_vorher: WartelisteStand, formData: FormData): Promise<WartelisteStand> {
  const danke: WartelisteStand = { art: "danke" };

  // Honeypot: Menschen sehen das Feld nicht, Bots füllen es aus
  if (String(formData.get("webseite") ?? "") !== "") return danke;

  // Nach einem Eingabefehler bleibt die getippte Adresse im Feld stehen
  const eingabe = String(formData.get("email") ?? "").trim().slice(0, 254);
  const email = wartelisteEmail(eingabe);
  if (!email) return { art: "fehler", feld: "email", text: "Bitte gib eine gültige E-Mail-Adresse ein.", email: eingabe };
  if (formData.get("einwilligung") !== "ja") {
    return { art: "fehler", feld: "einwilligung", text: "Bitte bestätige die Datenschutzerklärung.", email: eingabe };
  }

  try {
    const { error } = await adminClient().rpc("warteliste_eintragen", {
      p_email: email,
      p_quelle: wartelisteQuelle(formData.get("quelle")),
      p_ip_hash: ipHash(await headers()),
      p_einwilligung: true,
    });
    if (error) console.error("[warteliste] Eintragen fehlgeschlagen:", error.code);
  } catch (err) {
    console.error("[warteliste] Eintragen fehlgeschlagen:", err instanceof Error ? err.message : "unbekannt");
  }
  return danke;
}
