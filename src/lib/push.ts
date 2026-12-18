/**
 * FEA-163: reine Regeln für Push-Benachrichtigungen. Ohne Next.js und ohne Browser-APIs,
 * damit auch die Edge Function `vorlesung-push` (Deno) sie nutzen kann.
 */

export type PushAbo = { endpoint: string; p256dh: string; auth: string };

/** Nachricht, wie sie der Service Worker anzeigt (`public/sw.js`) */
export type PushNachricht = { titel: string; text: string; url: string; tag: string };

const BASE64URL = /^[A-Za-z0-9_-]+$/;

/** Öffentlicher VAPID-Schlüssel (Base64-URL) als Bytes für `pushManager.subscribe` */
export function vapidSchluessel(base64url: string): Uint8Array<ArrayBuffer> {
  const sauber = base64url.trim().replace(/=+$/, "");
  if (!sauber || !BASE64URL.test(sauber)) throw new Error("Ungültiger VAPID-Schlüssel");
  const base64 = sauber.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (sauber.length % 4)) % 4);
  const roh = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(roh.length));
  for (let i = 0; i < roh.length; i++) bytes[i] = roh.charCodeAt(i);
  return bytes;
}

/** Prüft ein Abo aus dem Browser (`PushSubscription.toJSON()`); null, wenn etwas fehlt oder nicht passt */
export function aboLesen(eingabe: unknown): PushAbo | null {
  if (!eingabe || typeof eingabe !== "object") return null;
  const { endpoint, keys } = eingabe as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  const p256dh = keys?.p256dh;
  const auth = keys?.auth;
  if (typeof endpoint !== "string" || !endpoint.startsWith("https://") || endpoint.length < 10 || endpoint.length > 1000) return null;
  try {
    new URL(endpoint);
  } catch {
    return null;
  }
  if (typeof p256dh !== "string" || !BASE64URL.test(p256dh) || p256dh.length < 10 || p256dh.length > 200) return null;
  if (typeof auth !== "string" || !BASE64URL.test(auth) || auth.length < 8 || auth.length > 100) return null;
  return { endpoint, p256dh, auth };
}

/** Kurzer Gerätename für die Liste der Abos, z. B. „Chrome auf Windows“ (höchstens 100 Zeichen) */
export function geraetName(userAgent: string): string {
  const ua = userAgent || "";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Browser";
  const system = /iPhone|iPad|iPod/.test(ua)
    ? "iOS"
    : /Android/.test(ua)
      ? "Android"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS X|Macintosh/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : null;
  return (system ? `${browser} auf ${system}` : browser).slice(0, 100);
}

/**
 * Text der Erinnerung vor einer Vorlesung: „Mathe 1 in 5 Min · Raum A 101“ bzw. „· Online“.
 * Ein Klick öffnet den Vorlesungsmodus des Termins.
 */
export function vorlesungNachricht(v: { eintragId: string; datum: string; fach: string; minuten: number; raum: string | null; online: boolean }): PushNachricht {
  const ort = v.online ? "Online" : v.raum?.trim() || null;
  const minuten = Math.max(1, Math.round(v.minuten));
  const titel = `${v.fach.trim() || "Vorlesung"} in ${minuten} Min${ort ? ` · ${ort}` : ""}`;
  return {
    titel: titel.slice(0, 120),
    text: "Tippen öffnet den Vorlesungsmodus.",
    url: `/vorlesung/${encodeURIComponent(v.eintragId)}?datum=${encodeURIComponent(v.datum)}`,
    tag: `vorlesung-${v.eintragId}-${v.datum}`,
  };
}
