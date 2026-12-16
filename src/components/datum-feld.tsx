"use client";

/**
 * FEA-185: Eigenes Datumsfeld statt Browser-Datumsauswahl (Designregeln: keine Browser-Bauteile).
 * Tippen in TT.MM.JJJJ (auch „16.12.“, „morgen“), Pfeil hoch/runter verschiebt um einen Tag,
 * Kalender als schwebende Ebene. Wert nach außen wie beim nativen Feld:
 * art „datum“ → „JJJJ-MM-TT“, art „zeit“ → „JJJJ-MM-TTTHH:MM“, leer → "".
 */
import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/nav-icon";
import { MONATE, WOCHENTAGE_KURZ, datumAnzeigen, datumLesen, monatsRaster, tageVerschieben, zeitLesen } from "@/lib/datum-eingabe";
import { berlinDatum } from "@/lib/zeit";

type Props = {
  value: string;
  onChange: (wert: string) => void;
  art?: "datum" | "zeit";
  id?: string;
  required?: boolean;
  /** frühestes Datum „JJJJ-MM-TT“ */
  min?: string;
  autoFocus?: boolean;
  /** Klasse der Eingabefelder (z. B. „field“), damit sie aussehen wie ihre Nachbarn */
  className?: string;
  /** Datum ohne Jahr, das schon vorbei ist, gilt fürs nächste Jahr (Standard bei art „zeit“: Fristen, Termine) */
  zukunft?: boolean;
  /** Uhrzeit, wenn nur ein Datum getippt wurde (art „zeit“) */
  standardZeit?: string;
  "aria-label"?: string;
  title?: string;
};

export function DatumFeld({ value, onChange, art = "datum", id, required, min, autoFocus, className, standardZeit = "23:59", zukunft = art === "zeit", title, ...rest }: Props) {
  const mitZeit = art === "zeit";
  const datumTeil = value.slice(0, 10);
  const zeitTeil = mitZeit ? value.slice(11, 16) : "";

  // Getippter Text bleibt stehen, bis er gültig ist; ändert sich der Wert von außen, folgt der Text.
  const [text, setText] = useState(() => datumAnzeigen(datumTeil));
  const [zeitText, setZeitText] = useState(zeitTeil);
  const [bekannt, setBekannt] = useState(value);
  if (value !== bekannt) {
    setBekannt(value);
    setText(datumAnzeigen(datumTeil));
    setZeitText(zeitTeil);
  }
  const [ungueltig, setUngueltig] = useState(false);
  const [offen, setOffen] = useState<{ jahr: number; monat: number; heute: string } | null>(null);
  const huelle = useRef<HTMLSpanElement>(null);
  const ebeneId = useId();
  const label = rest["aria-label"];

  function melden(datum: string | null, zeit: string) {
    if (!datum) return onChange("");
    onChange(mitZeit ? `${datum}T${zeit || standardZeit}` : datum);
  }

  function datumGetippt(roh: string) {
    setText(roh);
    if (!roh.trim()) {
      setUngueltig(false);
      return melden(null, "");
    }
    const iso = datumLesen(roh, berlinDatum(), zukunft);
    if (iso && (!min || iso >= min)) {
      setUngueltig(false);
      melden(iso, zeitLesen(zeitText) ?? "");
    }
  }

  function datumVerlassen() {
    if (!text.trim()) return setUngueltig(false);
    const iso = datumLesen(text, berlinDatum(), zukunft);
    if (iso && (!min || iso >= min)) {
      setText(datumAnzeigen(iso));
      if (mitZeit && !zeitLesen(zeitText)) setZeitText(standardZeit);
      setUngueltig(false);
    } else setUngueltig(true);
  }

  function zeitGetippt(roh: string) {
    setZeitText(roh);
    const z = zeitLesen(roh);
    if (z && datumTeil) melden(datumTeil, z);
  }

  function verschieben(tage: number) {
    const basis = datumTeil || berlinDatum();
    const neu = tageVerschieben(basis, datumTeil ? tage : 0);
    if (min && neu < min) return;
    setText(datumAnzeigen(neu));
    setUngueltig(false);
    melden(neu, zeitLesen(zeitText) ?? "");
  }

  function kalenderUmschalten() {
    if (offen) return setOffen(null);
    const heute = berlinDatum();
    const basis = datumTeil || heute;
    setOffen({ jahr: Number(basis.slice(0, 4)), monat: Number(basis.slice(5, 7)), heute });
  }

  function waehlen(iso: string) {
    setText(datumAnzeigen(iso));
    setUngueltig(false);
    if (mitZeit && !zeitLesen(zeitText)) setZeitText(standardZeit);
    melden(iso, zeitLesen(zeitText) ?? "");
    setOffen(null);
  }

  function blaettern(schritt: number) {
    setOffen((o) => {
      if (!o) return o;
      const m = o.monat + schritt;
      return { ...o, jahr: o.jahr + Math.floor((m - 1) / 12), monat: ((m - 1 + 120) % 12) + 1 };
    });
  }

  useEffect(() => {
    if (!offen) return;
    const weg = (e: PointerEvent) => {
      if (!huelle.current?.contains(e.target as Node)) setOffen(null);
    };
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOffen(null);
      }
    };
    document.addEventListener("pointerdown", weg);
    document.addEventListener("keydown", taste, true);
    return () => {
      document.removeEventListener("pointerdown", weg);
      document.removeEventListener("keydown", taste, true);
    };
  }, [offen]);

  return (
    <span className={`datumsfeld${mitZeit ? " mit-zeit" : ""}`} ref={huelle}>
      <input
        id={id}
        className={className}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="TT.MM.JJJJ"
        value={text}
        required={required}
        autoFocus={autoFocus}
        aria-label={label}
        title={title}
        aria-invalid={ungueltig || undefined}
        onChange={(e) => datumGetippt(e.target.value)}
        onBlur={datumVerlassen}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            verschieben(e.key === "ArrowUp" ? 1 : -1);
          }
        }}
      />
      {mitZeit && (
        <input
          className={`df-zeit${className ? ` ${className}` : ""}`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="HH:MM"
          value={zeitText}
          aria-label={label ? `${label}, Uhrzeit` : "Uhrzeit"}
          onChange={(e) => zeitGetippt(e.target.value)}
          onBlur={() => {
            const z = zeitLesen(zeitText);
            setZeitText(z ?? (datumTeil ? zeitTeil : ""));
          }}
        />
      )}
      <button
        type="button"
        className="df-kalender"
        aria-label="Kalender öffnen"
        aria-expanded={offen !== null}
        aria-controls={offen ? ebeneId : undefined}
        onClick={kalenderUmschalten}
      >
        <Icon name="termine" groesse={16} />
      </button>
      {offen && (
        <div className="df-ebene" id={ebeneId} role="dialog" aria-label="Datum wählen">
          <div className="df-kopf">
            <button type="button" className="df-blaettern" aria-label="Voriger Monat" onClick={() => blaettern(-1)}>
              <Icon name="runter" groesse={16} className="df-links" />
            </button>
            <span aria-live="polite">
              {MONATE[offen.monat - 1]} {offen.jahr}
            </span>
            <button type="button" className="df-blaettern" aria-label="Nächster Monat" onClick={() => blaettern(1)}>
              <Icon name="runter" groesse={16} className="df-rechts" />
            </button>
          </div>
          <div className="df-raster" role="grid">
            <div className="df-woche" role="row">
              {WOCHENTAGE_KURZ.map((w) => (
                <span key={w} role="columnheader" className="df-wt">
                  {w}
                </span>
              ))}
            </div>
            {monatsRaster(offen.jahr, offen.monat).map((woche, i) => (
              <div className="df-woche" role="row" key={i}>
                {woche.map((tag, j) =>
                  tag ? (
                    <button
                      key={tag}
                      type="button"
                      role="gridcell"
                      className="df-tag"
                      aria-selected={tag === datumTeil}
                      aria-current={tag === offen.heute ? "date" : undefined}
                      aria-label={datumAnzeigen(tag)}
                      disabled={Boolean(min && tag < min)}
                      onClick={() => waehlen(tag)}
                    >
                      {Number(tag.slice(8))}
                    </button>
                  ) : (
                    <span key={`l${j}`} role="gridcell" />
                  ),
                )}
              </div>
            ))}
          </div>
          <button type="button" className="knopf leise klein df-heute" disabled={Boolean(min && offen.heute < min)} onClick={() => waehlen(offen.heute)}>
            Heute
          </button>
        </div>
      )}
    </span>
  );
}

/** Nur Uhrzeit (Stundenplan): tippt „9“, „930“, „9:30“, gibt „HH:MM“ zurück, leer → "". */
export function UhrzeitFeld({ value, onChange, id, required, className, ...rest }: { value: string; onChange: (wert: string) => void; id?: string; required?: boolean; className?: string; "aria-label"?: string }) {
  const [text, setText] = useState(value.slice(0, 5));
  const [bekannt, setBekannt] = useState(value);
  if (value !== bekannt) {
    setBekannt(value);
    setText(value.slice(0, 5));
  }
  return (
    <input
      id={id}
      className={`df-uhrzeit${className ? ` ${className}` : ""}`}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder="HH:MM"
      required={required}
      aria-label={rest["aria-label"]}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const z = zeitLesen(e.target.value);
        if (z) onChange(z);
        else if (!e.target.value.trim()) onChange("");
      }}
      onBlur={() => setText(zeitLesen(text) ?? value.slice(0, 5))}
    />
  );
}
