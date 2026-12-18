"use client";

import { useEffect, useState } from "react";
import { pushAboGehoertMir, pushAboLoeschen, pushAboSpeichern } from "@/app/(hubs)/einstellungen/push-actions";
import { vapidSchluessel } from "@/lib/push";
import { fehlerMelden, track } from "@/lib/analytics";

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

type Lage = { art: "laedt" } | { art: "aus"; grund: string } | { art: "bereit"; an: boolean };

function istApple() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent);
}

/** Warum Push hier nicht geht; null, wenn es geht */
function hindernis(): string | null {
  if (!VAPID) return "Auf diesem Server noch nicht eingerichtet.";
  const kann = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (!kann) return istApple() ? "Auf dem iPhone nur, wenn UniVerse zum Home-Bildschirm hinzugefügt wurde." : "Dieser Browser kann keine Benachrichtigungen zeigen.";
  if (Notification.permission === "denied") return "Benachrichtigungen sind für UniVerse im Browser blockiert. Du kannst sie in den Website-Einstellungen erlauben.";
  return null;
}

async function registrierung() {
  // Im fertigen Build meldet `ServiceWorkerAnmelden` den Worker schon an; sonst hier nachholen
  const vorhanden = await navigator.serviceWorker.getRegistration("/");
  if (!vorhanden) await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  return navigator.serviceWorker.ready;
}

async function aktuellesAbo() {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return reg ? reg.pushManager.getSubscription() : null;
}

/**
 * FEA-163: Schalter „Erinnerung vor Vorlesungen“. Einschalten fragt die Erlaubnis des Browsers und speichert das Abo
 * dieses Geräts, Ausschalten löscht es. Andere Geräte bleiben, wie sie sind.
 */
export function PushEinstellung() {
  const [lage, setLage] = useState<Lage>({ art: "laedt" });
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    const grund = hindernis();
    if (grund) {
      void Promise.resolve().then(() => setLage({ art: "aus", grund }));
      return;
    }
    // Das Browser-Abo gilt nur als an, wenn es in der Datenbank zu diesem Konto gehört (anderes Konto, gleicher Browser)
    aktuellesAbo()
      .then(async (abo) => setLage({ art: "bereit", an: Boolean(abo) && Notification.permission === "granted" && (await pushAboGehoertMir(abo?.endpoint)) }))
      .catch(() => setLage({ art: "bereit", an: false }));
  }, []);

  async function einschalten() {
    const erlaubnis = await Notification.requestPermission();
    if (erlaubnis !== "granted") {
      const grund = hindernis();
      if (grund) setLage({ art: "aus", grund });
      else setFehler("Ohne Erlaubnis des Browsers kann UniVerse nicht erinnern.");
      return;
    }
    const reg = await registrierung();
    const abo = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidSchluessel(VAPID) }));
    const antwort = await pushAboSpeichern(abo.toJSON(), navigator.userAgent);
    if (!antwort.ok) {
      await abo.unsubscribe().catch(() => undefined);
      setFehler(antwort.fehler);
      return;
    }
    setLage({ art: "bereit", an: true });
    track("push_vorlesung_an");
  }

  async function ausschalten() {
    const abo = await aktuellesAbo();
    if (abo) {
      const antwort = await pushAboLoeschen(abo.endpoint);
      if (!antwort.ok) {
        setFehler(antwort.fehler);
        return;
      }
      await abo.unsubscribe().catch(() => undefined);
    }
    setLage({ art: "bereit", an: false });
    track("push_vorlesung_aus");
  }

  async function umschalten() {
    if (lage.art !== "bereit" || laeuft) return;
    setLaeuft(true);
    setFehler(null);
    try {
      await (lage.an ? ausschalten() : einschalten());
    } catch (err) {
      fehlerMelden(err, { ort: "push_umschalten" });
      setFehler("Das hat nicht geklappt. Versuch es bitte noch einmal.");
    } finally {
      setLaeuft(false);
    }
  }

  const an = lage.art === "bereit" && lage.an;
  return (
    <div className="einst-zeile">
      <span>
        Erinnerung vor Vorlesungen
        <small>
          {lage.art === "aus"
            ? lage.grund
            : "Fünf Minuten vor Beginn eine Benachrichtigung auf diesem Gerät. Auf dem iPhone nur, wenn UniVerse zum Home-Bildschirm hinzugefügt wurde."}
        </small>
        {fehler && (
          <small className="formular-fehler" role="alert">
            {fehler}
          </small>
        )}
      </span>
      <button
        type="button"
        className="schalter"
        role="switch"
        aria-checked={an}
        aria-label="Erinnerung vor Vorlesungen"
        aria-busy={laeuft || lage.art === "laedt"}
        disabled={lage.art !== "bereit" || laeuft}
        onClick={() => void umschalten()}
      />
    </div>
  );
}
