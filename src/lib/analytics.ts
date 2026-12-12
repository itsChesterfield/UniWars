import type { PostHog } from "posthog-js";

type Nutzer = { id: string; username: string };
export type Einwilligung = "granted" | "denied" | "pending";
const speicher = "universe-nutzungsanalyse";
const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const meldung = "universe-einwilligung";
let lokal: Einwilligung | undefined;
let sdk: PostHog | undefined;
let laedt: Promise<void> | undefined;
let aktuellerNutzer: Nutzer | null = null;

export function einwilligungsStatus(): Einwilligung {
  if (typeof window === "undefined") return "pending";
  if (lokal) return lokal;
  const alt = "__ph_opt_in_out_" + key;
  try {
    const wert = localStorage.getItem(speicher);
    if (wert === "granted" || wert === "denied") return wert;
    const bisher = localStorage.getItem(alt) ?? document.cookie.split("; ").find((c) => c.startsWith(alt + "="))?.slice(alt.length + 1);
    if (bisher === "1") return "granted";
    if (bisher === "0") return "denied";
  } catch { /* In einem privaten Kontext bleibt die Auswahl im Speicher des Tabs. */ }
  return "pending";
}

function identifizieren() {
  if (!sdk || !aktuellerNutzer || einwilligungsStatus() !== "granted") return;
  if (sdk.get_property("$user_state") === "identified") {
    if (sdk.get_distinct_id() === aktuellerNutzer.id) return;
    sdk.reset();
    sdk.opt_in_capturing({ captureEventName: false });
  }
  sdk.identify(aktuellerNutzer.id, { username: aktuellerNutzer.username });
}

async function starten() {
  if (!key || sdk || einwilligungsStatus() !== "granted") return;
  laedt ??= import("posthog-js").then(({ PostHog }) => {
    if (einwilligungsStatus() !== "granted") return;
    sdk = new PostHog().init(key, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com",
      defaults: "2025-05-24",
      opt_out_capturing_by_default: true,
      opt_out_persistence_by_default: true,
      capture_exceptions: true,
      person_profiles: "identified_only",
      before_send: (event) => einwilligungsStatus() === "granted" ? event : null,
    });
    sdk.opt_in_capturing({ captureEventName: false });
    identifizieren();
  }).catch(() => { /* Ein blockiertes Analyseskript darf die App nicht unterbrechen. */ }).finally(() => { laedt = undefined; });
  await laedt;
}

function aktualisieren() {
  if (einwilligungsStatus() === "granted") {
    void starten();
  } else if (sdk) {
    sdk.opt_out_capturing();
    void sdk.shutdown();
    sdk = undefined;
  }
  window.dispatchEvent(new Event(meldung));
}

export function analyseStarten() {
  window.addEventListener("storage", (e) => {
    if (e.key === speicher || e.key === null) {
      lokal = undefined;
      aktualisieren();
    }
  });
  aktualisieren();
}

export function einwilligungAbonnieren(callback: () => void) {
  window.addEventListener(meldung, callback);
  return () => window.removeEventListener(meldung, callback);
}

function entscheiden(wert: Einwilligung) {
  lokal = wert;
  try { localStorage.setItem(speicher, wert); } catch { /* Auswahl gilt für diesen Tab. */ }
  aktualisieren();
}

export function einwilligen() { entscheiden("granted"); }
export function ablehnen() { entscheiden("denied"); }

export function nutzerSetzen(nutzer: Nutzer) {
  aktuellerNutzer = nutzer;
  identifizieren();
}

export function abmelden() {
  track("abgemeldet");
  aktuellerNutzer = null;
  if (sdk && einwilligungsStatus() === "granted") {
    sdk.reset();
    sdk.opt_in_capturing({ captureEventName: false });
  }
}

export function track(event: string, properties?: Record<string, unknown>) {
  if (einwilligungsStatus() === "granted") sdk?.capture(event, properties);
}

export function fehlerMelden(error: unknown, properties?: Record<string, unknown>) {
  if (einwilligungsStatus() === "granted") sdk?.captureException(error, properties);
}
