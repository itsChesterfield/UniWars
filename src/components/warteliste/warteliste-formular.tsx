"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { wartelisteEintragen } from "@/app/warteliste/actions";
import { AnmeldeKnopf } from "@/components/anmeldung/anmelde-knopf";
import { Icon } from "@/components/nav-icon";
import type { WartelisteQuelle, WartelisteStand } from "@/lib/warteliste";

const START: WartelisteStand = { art: "leer" };

// <div> statt <p>, damit die Absatz-Regeln der Landingpage (.uni-intro p) die Meldung nicht treffen
function FeldFehler({ id, text }: { id: string; text: string }) {
  return (
    <div id={id} className="anm-feld-fehler" role="alert">
      <Icon name="warnung" groesse={14} />
      <span>{text}</span>
    </div>
  );
}

/**
 * Eintrag in die Warteliste, gemeinsam für Landingpage und /warteliste.
 * Nach dem Absenden steht immer derselbe Dank da, egal ob die Adresse neu war.
 */
export function WartelisteFormular({
  quelle,
  variante,
  feldname = "E-Mail",
}: {
  quelle: WartelisteQuelle;
  variante: "landing" | "seite";
  feldname?: string;
}) {
  const [stand, absenden] = useActionState(wartelisteEintragen, START);
  const id = useId();
  // Auch der Dank ist ein <div> (siehe FeldFehler)
  const dankRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (stand.art === "danke") dankRef.current?.focus();
  }, [stand]);

  if (stand.art === "danke") {
    return (
      <div ref={dankRef} tabIndex={-1} className={`wl-danke wl-${variante}`} role="status">
        <Icon name="haken" groesse={16} />
        <span>Danke, du stehst auf der Liste.</span>
      </div>
    );
  }

  const fehler = stand.art === "fehler" ? stand : null;
  const emailFehler = fehler?.feld === "email";
  const einwilligungFehler = fehler?.feld === "einwilligung";

  return (
    <form action={absenden} className={`wl wl-${variante}`}>
      <input type="hidden" name="quelle" value={quelle} />
      {/* Honeypot: für Menschen unsichtbar und nicht per Tab erreichbar */}
      <div className="wl-honig" aria-hidden="true">
        <label htmlFor={`${id}-webseite`}>Webseite</label>
        <input id={`${id}-webseite`} name="webseite" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      <div className="anm-feld">
        <label htmlFor={`${id}-email`}>{feldname}</label>
        <div className="wl-zeile">
          <input
            id={`${id}-email`}
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            placeholder="name@hochschule.de"
            defaultValue={fehler?.email}
            aria-invalid={emailFehler || undefined}
            aria-describedby={emailFehler ? `${id}-fehler` : undefined}
          />
          <AnmeldeKnopf laedtText="Wird eingetragen">Eintragen</AnmeldeKnopf>
        </div>
        {emailFehler && <FeldFehler id={`${id}-fehler`} text={fehler.text} />}
      </div>

      <label className="anm-bleiben wl-einwilligung">
        <input
          type="checkbox"
          name="einwilligung"
          value="ja"
          required
          aria-invalid={einwilligungFehler || undefined}
          aria-describedby={einwilligungFehler ? `${id}-fehler` : undefined}
        />
        <span>
          Ich bin einverstanden, dass UniVerse meine E-Mail-Adresse für die Warteliste speichert.
          <small>
            Mehr dazu in der <a className="link" href="/datenschutz#warteliste">Datenschutzerklärung</a>.
          </small>
        </span>
      </label>
      {einwilligungFehler && <FeldFehler id={`${id}-fehler`} text={fehler.text} />}

    </form>
  );
}
