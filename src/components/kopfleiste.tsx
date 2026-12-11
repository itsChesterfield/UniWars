"use client";

import { Suspense, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, NavIcon } from "@/components/nav-icon";
import { FaecherImHub } from "@/components/dateiablage/material-faecher";
import { NotificationBell } from "@/components/notification-bell";
import { IdeaFlagAuto } from "@/components/idee/idea-flag-auto";
import { ProfilAvatar, avatarName } from "@/components/profil-avatar";
import { befehleOeffnen } from "@/components/befehlspalette";
import { hubAusPfad } from "@/lib/hubs/navigation";
import { studioOeffnen } from "@/lib/ki/studio-kontext";
import { useJetzt, useTimerZustand } from "@/lib/work-station/timer-store";
import { datumZeile } from "@/lib/hub-tisch";
import { alsUhr, anzeigeZeit, istFlow } from "@/lib/work-station/timer";
import type { Tables } from "@/lib/supabase/types";
import { useOnline } from "@/lib/online";
import { track } from "@/lib/analytics";
import { designWaehlen, usePersoenlich, useSystemDunkel } from "@/lib/personalisierung-store";
import { DESIGN_NAMEN, STANDARD_DARSTELLUNG, sichtbaresDesign, type Darstellung, type Theme } from "@/lib/personalisierung";

/** Fokus-Timer, solange er läuft oder pausiert ist; führt zur Work Station. Dort tickt schon die große Uhr,
 * darum steht er dann nicht in der Kopfleiste (höchstens ein tickender Wert pro Ansicht, DESIGN.md Abschnitt 7). */
function FokusStatus() {
  const zustand = useTimerZustand();
  const jetzt = useJetzt(Boolean(zustand?.laeuft));
  const pfad = usePathname();
  if (pfad.startsWith("/work-station")) return null;
  if (!zustand || (!zustand.laeuft && zustand.restMs === zustand.dauerMs)) return null;
  return (
    <Link href="/work-station" className="timerstatus" data-pausiert={zustand.laeuft ? undefined : ""}>
      <span className="vh">
        {istFlow(zustand) ? (zustand.laeuft ? "Flow läuft seit" : "Flow pausiert bei") : zustand.laeuft ? "Fokus läuft, noch" : "Fokus pausiert, noch"}
      </span>
      <span className="zahl">{alsUhr(anzeigeZeit(zustand, jetzt))}</span>
    </Link>
  );
}

/** „Sonntag, 6. Dezember“ und leiser „KW 49, 10:53“; minütlich, erst im Browser, damit Server und Browser nicht auseinanderlaufen. */
function Heute() {
  const [text, setText] = useState({ tag: "", rest: "" });
  useEffect(() => {
    const setzen = () => {
      const jetzt = new Date();
      const [tag, kw] = datumZeile(jetzt).split(", KW ");
      const uhr = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" }).format(jetzt);
      setText({ tag, rest: `KW ${kw}, ${uhr}` });
    };
    setzen();
    // auf den Minutenwechsel ausrichten, dann minütlich
    let id = 0;
    const start = window.setTimeout(() => {
      setzen();
      id = window.setInterval(setzen, 60_000);
    }, 60_000 - (Date.now() % 60_000));
    return () => {
      window.clearTimeout(start);
      window.clearInterval(id);
    };
  }, []);
  return (
    <span className="heute">
      {text.tag} <span className="heute-rest">{text.rest}</span>
    </span>
  );
}

/** Design-Schalter: nur, wenn er in der Personalisierung eingeschaltet ist (Standard aus). */
function DesignSchalter({ theme }: { theme: Theme }) {
  const [laeuft, starte] = useTransition();
  const jetzt = sichtbaresDesign(usePersoenlich("theme", theme), useSystemDunkel());
  const anderes = jetzt === "DUNKEL" ? "HELL" : "DUNKEL";
  return (
    <button
      type="button"
      className="symbolknopf"
      aria-label={`${DESIGN_NAMEN[anderes]} verwenden`}
      title={`${DESIGN_NAMEN[anderes]} verwenden`}
      disabled={laeuft}
      onClick={() =>
        starte(async () => {
          track("theme_gewechselt", { theme: anderes, ort: "kopfleiste" });
          await designWaehlen(anderes);
        })
      }
    >
      {jetzt === "DUNKEL" ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="butt" strokeLinejoin="miter" aria-hidden>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19" />
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="butt" strokeLinejoin="miter" aria-hidden>
          <path d="M21 13A8.5 8.5 0 1 1 11 3a6.5 6.5 0 0 0 10 10Z" />
        </svg>
      )}
    </button>
  );
}

/**
 * Design B3: Kopfleiste über der Arbeitsfläche (DESIGN.md Abschnitt 4), auf allen Seiten gleich (Aufgabe 19):
 * links der Ort, in der Mitte die Eingabe für alles auf der Achse der Notch, rechts Fokus-Timer, Idee,
 * Benachrichtigungen und das Datum. Offline steht als Satz da. Keine Lernserie, kein Zahlen-Badge (Aufgabe 17).
 * Am Handy kommen UniVerse Studio und das Profil dazu, weil die Symbolleiste dort fehlt.
 */
export function Kopfleiste({
  name,
  avatarUrl = null,
  kiVerfuegbar = false,
  theme = "HELL",
  darstellung = STANDARD_DARSTELLUNG,
  benachrichtigungen,
  einladungen,
}: {
  name: string;
  avatarUrl?: string | null;
  kiVerfuegbar?: boolean;
  theme?: Theme;
  darstellung?: Darstellung;
  benachrichtigungen: Tables<"benachrichtigung">[];
  einladungen: Tables<"einladung">[];
}) {
  const pfad = usePathname();
  const online = useOnline();
  const designSchalter = usePersoenlich("darstellung", darstellung).design_schalter;
  const { hub, unterseite } = hubAusPfad(pfad);
  const titel = hub?.name ?? (pfad.startsWith("/einstellungen") ? "Einstellungen" : "UniVerse");
  // Im Hub steht der Ort schon als Satz in der Überschrift; die Kopfzeile zeigt dort die Zeit (Entwurf 6.12.)

  return (
    <header className="kopfleiste">
      <div className="kopf-links">
      <div className="pfad">
        {hub && <NavIcon path={hub.icon} groesse={16} />}
        {unterseite ? (
          <>
            <Link href="/" className="pfad-zurueck">
              {titel}
            </Link>
            <span className="pfad-trenn" aria-hidden>
              /
            </span>
            <span>{unterseite}</span>
          </>
        ) : (
          <span>{titel}</span>
        )}
      </div>
      <Suspense fallback={null}><FaecherImHub /></Suspense>
      </div>
      {/* Eingabe für alles: öffnet die Palette, die Art, Fach, Datum, Zeit und Ort ohne KI erkennt (Aufgabe 17, Schritt 5) */}
      <button
        type="button"
        className="eingabe-alles"
        onClick={() => befehleOeffnen()}
        aria-keyshortcuts="Control+K Meta+K Control+O Meta+O"
      >
        <Icon name="plus" groesse={16} />
        <span className="eingabe-alles-text">
          Neu oder suchen<span className="eingabe-alles-beispiel">, z. B. Klausur Statistik 4.2. 10 c.t.</span>
        </span>
        <span className="eingabe-alles-kuerzel" aria-hidden>
          Strg K
        </span>
      </button>

      <div className="kopf-rechts">
      <div className="status">
        <FokusStatus />
        {designSchalter && <DesignSchalter theme={theme} />}
        {/* Idee-Flagge in der Kopfleiste statt schwebend unten rechts: dort lag sie auf Knöpfen (Testbefund 1.12.) */}
        <IdeaFlagAuto />
        <NotificationBell initial={benachrichtigungen} initialEinladungen={einladungen} />
        {/* Offline steht rechts an der Stelle des Datums, damit Pfad und Eingabe auf ihrer Achse bleiben (Prüfung 11.12.) */}
        {online ? (
          <Heute />
        ) : (
          <p className="offline-satz" role="status" title="Offline. Speichern geht erst wieder mit Verbindung.">
            Offline<span className="offline-lang">. Speichern geht erst wieder mit Verbindung.</span>
          </p>
        )}
      </div>

      {kiVerfuegbar && (
        <button type="button" className="symbolknopf nur-mobil" aria-label="UniVerse Studio" onClick={() => studioOeffnen()}>
          {/* Studio als Fadenkreuz wie in der Seitenleiste, kein Funkeln (DESIGN.md Abschnitt 9) */}
          <Icon name="studio" groesse={18} />
        </button>
      )}
      <Link href="/einstellungen" className="nur-mobil kopf-profil" aria-label={avatarName(name, avatarUrl, `Profil und Einstellungen, ${name}`)}>
        <ProfilAvatar name={name} url={avatarUrl} groesse={28} />
      </Link>
      </div>
      <span className="ladespur" aria-hidden>
        <i />
      </span>
    </header>
  );
}
