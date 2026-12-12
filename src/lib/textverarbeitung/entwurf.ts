import type { Tables } from "../supabase/types.ts";

export type Fassung = Pick<Tables<"dokument">, "titel" | "inhalt" | "klartext" | "woerter">;
export type Entwurf = { basis: string; fassung: Fassung };
type Eintrag = { key: string; roh: string; entwurf: Entwurf };

export function dokumentFassung({ titel, inhalt, klartext, woerter }: Fassung): Fassung {
  return { titel, inhalt, klartext, woerter };
}

/** PostgreSQL jsonb kann Objektschlüssel in anderer Reihenfolge liefern. */
export function gleicheFassung(a: Fassung, b: Fassung) {
  function jsonWert(wert: Fassung["inhalt"]): string {
    return JSON.stringify(wert, (_key, v) =>
      v && typeof v === "object" && !Array.isArray(v)
        ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]]))
        : v,
    );
  }
  return a.titel === b.titel && a.klartext.slice(0, 500000) === b.klartext.slice(0, 500000)
    && a.woerter === b.woerter && jsonWert(a.inhalt) === jsonWert(b.inhalt);
}

/** Ein eigener Eintrag je geöffnetem Editor verhindert das Überschreiben anderer Tabs. */
export function entwurfSpeicher(konto: string, dokument: string) {
  const prefix = "universe-entwurf:" + konto + ":" + dokument + ":";
  const key = prefix + crypto.randomUUID();
  const eintraege: Eintrag[] = [];
  let zuletzt: string | null = null;
  try {
    zuletzt = sessionStorage.getItem(prefix);
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(prefix)) continue;
      const roh = localStorage.getItem(k);
      if (!roh) continue;
      try {
        const entwurf = JSON.parse(roh) as Entwurf;
        const text = entwurf?.fassung;
        if (!text || typeof text.titel !== "string" || typeof text.klartext !== "string" || !Number.isFinite(text.woerter)) continue;
        if (!text.inhalt || typeof text.inhalt !== "object" || Array.isArray(text.inhalt) || text.inhalt.type !== "doc") continue;
        if (typeof entwurf.basis !== "string" || !Number.isFinite(Date.parse(entwurf.basis))) continue;
        eintraege.push({ key: k, roh, entwurf });
      } catch { /* Einzelne ungültige Einträge dürfen andere Entwürfe nicht verdecken. */ }
    }
  } catch { /* Bei gesperrtem Speicher steht weiterhin das Speichern auf dem Server zur Verfügung. */ }

  let quelle = eintraege.find((e) => e.key === zuletzt);
  function quelleFreigeben() {
    if (quelle && localStorage.getItem(quelle.key) === quelle.roh) localStorage.removeItem(quelle.key);
    quelle = undefined;
  }
  return {
    eigener: quelle?.entwurf,
    andere: eintraege.filter((e) => e !== quelle),
    merken(entwurf: Entwurf) {
      try {
        localStorage.setItem(key, JSON.stringify(entwurf));
        sessionStorage.setItem(prefix, key);
        quelleFreigeben();
        return true;
      } catch { return false; }
    },
    auswaehlen(eintrag: Eintrag) {
      try {
        if (localStorage.getItem(eintrag.key) !== eintrag.roh) return false;
        sessionStorage.setItem(prefix, eintrag.key);
        return true;
      } catch { return false; }
    },
    entfernen() {
      try {
        localStorage.removeItem(key);
        if (sessionStorage.getItem(prefix) === key) sessionStorage.removeItem(prefix);
        quelleFreigeben();
      } catch { /* Ein übrig gebliebener Entwurf kann erneut abgeglichen werden. */ }
    },
  };
}
