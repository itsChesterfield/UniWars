"use client";

import { useId, useState, useTransition } from "react";
import { vorleseStimmeSetzen } from "@/app/settings/actions";
import { VORLESE_STIMMEN, type VorleseStimme } from "@/lib/ki/stimme";
import { track } from "@/lib/analytics";

/** Vorlesen: weibliche oder männliche Stimme. Speichert jede Wahl sofort. */
export function StimmeWahl({ start }: { start: VorleseStimme }) {
  const name = useId();
  const [wert, setWert] = useState<VorleseStimme>(start);
  const [meldung, setMeldung] = useState<{ ok: boolean } | null>(null);
  const [laeuft, starten] = useTransition();

  function setzen(neu: VorleseStimme) {
    const alt = wert;
    setWert(neu);
    setMeldung(null);
    starten(async () => {
      const ergebnis = await vorleseStimmeSetzen(neu).catch(() => ({ ok: false }));
      if (!ergebnis.ok) setWert(alt);
      else track("vorlese_stimme_gesetzt", { stimme: neu });
      setMeldung(ergebnis);
    });
  }

  return (
    <div className="ort-wahl" aria-busy={laeuft}>
      <fieldset className="ts-wahl">
        <legend>Stimme</legend>
        {VORLESE_STIMMEN.map((s) => (
          <label key={s.wert}>
            <input type="radio" name={name} value={s.wert} checked={wert === s.wert} onChange={() => setzen(s.wert)} />
            {s.text}
          </label>
        ))}
      </fieldset>
      {meldung &&
        (meldung.ok ? (
          <p className="einst-ok" role="status">
            Gespeichert.
          </p>
        ) : (
          <p className="formular-fehler" role="alert">
            Speichern hat nicht geklappt.
          </p>
        ))}
    </div>
  );
}
