"use client";

import type { HubDaten } from "@/components/hub/hub-daten";
import type { Tables } from "@/lib/supabase/types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { toggleDeadlineErledigt } from "@/app/deadline/actions";
import { pruefungErgebnis } from "@/app/pruefung/actions";
import { toggleTodoErledigt } from "@/app/todo/actions";
import { planBlockAnlegen, planBlockLoeschen, planBlockWiederherstellen } from "@/app/plan/actions";
import { AbhakListe } from "@/components/hub/freude";
import { PlanBlockPanel } from "@/components/hub/plan-block-panel";
import { Icon } from "@/components/nav-icon";
import { AnpassenLeiste, Rahmen, useUmordnen } from "@/components/hub/hub-anpassen";
import { meldung } from "@/components/meldung";
import { SCHNELL_ERFASSEN } from "@/components/quick-add";
import { fehlerMelden } from "@/lib/analytics";
import { browserWertSchreiben, useBrowserWert } from "@/lib/browser-wert";
import { bestandenSatz, eingeplanteAufgaben, ergebnisOffen, ohneUhrzeit } from "@/lib/einplanen";
import { ABEND_SCHLUESSEL, ABGABE_HALT, ERLEDIGT, abendFrei, abendZeigen, abgabeSatz } from "@/lib/freude";
import { alsNaechstes, dateiTyp, kuerzen, wannKurz, woche, zuletztText } from "@/lib/hub-buehne";
import { fachFarbe } from "@/lib/fach-farben";
import {
  fachKuerzel, hubSatz, jetztDran, jetztStunde, jetztWort, kartenMinuten, mensaZeile, minutenWort, naechsterTermin, planFenster, restZeit, sitztJeFach, tagesplan, uhrText, vierzehnTage, wochenRueckblick,
} from "@/lib/hub-tisch";
import { klausurCluster, vorschlagZeigen } from "@/lib/klausurphase";
import { bewegungReduziert, darstellungWaehlen, usePersoenlich } from "@/lib/personalisierung-store";
import { useAufgabenDetail } from "@/lib/use-aufgaben-detail";
import { berlinDatum, berlinTageZwischen } from "@/lib/zeit";
import { PLAN_RASTER_MIN, bloeckeAlsEreignisse, planbareTage, standardDauer, zeitAus } from "@/lib/tagesplan-bloecke";
import { aufgabenAusZeilen } from "@/lib/aufgaben-liste";
import { naechsteAbgabeOderPruefung } from "@/lib/gewichtung";
import { restzeitGross, absolutesDatum } from "@/lib/countdown";
import { ART_NAMEN } from "@/lib/aufgabe";
import { TerminStatusMarken } from "@/components/termin-status-marken";

const SPAETER_SCHLUESSEL = "universe-ergebnis-spaeter";

const ohne = <T,>(o: Record<string, T>, k: string) => {
  const n = { ...o };
  delete n[k];
  return n;
};

/** Hub-Daten plus Notenschnitt und zuletzt geänderte Dateien (früher in `hub-buehne.tsx`). */
export type BuehneDaten = HubDaten & {
  notenschnitt: number | null;
  dateien: { id: string; name: string; mime_typ: string; geaendert_am: string; fach_id: string | null }[];
};

export type TischDaten = BuehneDaten & {
  /** Lernstand aller Karten je Fach, für „x % der Karten sitzen“ */
  kartenStand: { fachId: string | null; intervall_tage: number }[];
  /** Noten für die Gewichtung in „Jetzt dran“ (gleiche Rechnung wie die Aufgabenliste) */
  noten?: Tables<"note">[];
  /** FEA-139: Plan-Blöcke ab heute (Tabelle plan_block) */
  planBloecke?: Tables<"plan_block">[];
};

/** Kürzel-Chip nur am Anfang einer Zeile (DESIGN.md Abschnitt 3) */
function Kuerzel({ name, farbe, platz = false }: { name: string | null | undefined; farbe: string | null | undefined; platz?: boolean }) {
  if (!name) return platz ? <span className="fach-kuerzel-platz" /> : null;
  return (
    <span className="fach-kuerzel" style={{ "--c": fachFarbe(farbe) ?? "var(--text-2)" } as CSSProperties} title={name}>
      {fachKuerzel(name)}
    </span>
  );
}

/** Restzeit in Gold; in der letzten Stunde tickt sie (einziger tickender Wert im Hub, Mono) */
function Rest({ faellig, serverJetzt, haelt = false }: { faellig: string; serverJetzt: Date; haelt?: boolean }) {
  const [jetzt, setJetzt] = useState(serverJetzt);
  const r = restZeit(faellig, jetzt);
  const tickt = Boolean(r?.tickt);
  useEffect(() => {
    // „Abgabe raus“: die Restzeit hält an, bevor sie zum Satz wird
    if (haelt) return;
    const t = window.setInterval(() => setJetzt(new Date()), tickt ? 1000 : 30_000);
    return () => window.clearInterval(t);
  }, [tickt, haelt]);
  if (!r) return null;
  return (
    <p className={`tisch-rest${haelt ? " haelt" : ""}`}>
      noch <span className={r.tickt ? "tickt" : undefined}>{r.text}</span>
    </p>
  );
}

/**
 * Zentraler Hub als Schreibtisch (Aufgabe 16c, Leinwand „Neudesign“): Satz aus den Daten, „Jetzt dran“ mit
 * „Dazu offen“, Prüfungen bis zur letzten, rechts „Dein Tag“. Ein Fach ist der rote Faden. Ersetzt die Bühne
 * mit Kapiteln (Befund B1, B2: keine Riesenzahl, keine 01/02).
 */
export function HubTisch({ d }: { d: TischDaten }) {
  const [jetzt, setJetzt] = useState(() => new Date(d.serverJetzt));
  useEffect(() => {
    // Ruhig: Die Jetzt-Linie springt im Minutentakt, ohne Animation (DESIGN.md Abschnitt 7)
    const t = window.setInterval(() => setJetzt(new Date()), 60_000);
    const sofort = window.setTimeout(() => setJetzt(new Date()), 0);
    return () => {
      window.clearInterval(t);
      window.clearTimeout(sofort);
    };
  }, []);
  const router = useRouter();
  const { oeffne } = useAufgabenDetail();
  const fach = (id: string | null) => d.faecher.find((f) => f.id === id);
  const fachName = (id: string | null) => fach(id)?.name ?? null;

  // FEA-139: Plan-Blöcke lokal zuerst, bis der Server sie liefert; Einplanen legt einen Block an (Rückgängig 7 s an der Zeile)
  const [bloecke, setBloecke] = useState<Tables<"plan_block">[]>(() => d.planBloecke ?? []);
  const [bloeckeServer, setBloeckeServer] = useState(d.planBloecke);
  if (d.planBloecke !== bloeckeServer) {
    setBloeckeServer(d.planBloecke);
    setBloecke(d.planBloecke ?? []);
  }
  const [planRueck, setPlanRueck] = useState<{ aufgabeId: string; blockId: string } | null>(null);
  const [entferntRueck, setEntferntRueck] = useState<Tables<"plan_block"> | null>(null);
  const [panel, setPanel] = useState<Tables<"plan_block"> | null>(null);
  const [tagWahl, setTagWahl] = useState<string | null>(null);
  const flug = useRef<{ id: string; rect: DOMRect } | null>(null);
  const planUhr = useRef(0);
  const entferntUhr = useRef(0);
  useEffect(
    () => () => {
      window.clearTimeout(planUhr.current);
      window.clearTimeout(entferntUhr.current);
    },
    [],
  );
  const todos = d.todos;

  const kartenJeFach = useMemo(() => d.karten.stapel.map((s) => ({ fachId: s.fachId, anzahl: s.anzahl })), [d.karten]);
  const tage = woche({ stundenplan: d.stundenplan, ausnahmen: d.ausnahmen, deadlines: d.deadlines, pruefungen: d.pruefungen, todos, fachName }, jetzt);
  const heute = tage.find((t) => t.heute);
  const tag = heute ?? tage[0];

  // Alle Aufgaben wie in der Aufgabenliste: „Jetzt dran“ ist die dringendste, die Art ist egal (Max 11.12.)
  const alleAufgaben = useMemo(() => aufgabenAusZeilen({ todos: d.todos, deadlines: d.deadlines, pruefungen: d.pruefungen, noten: d.noten ?? [] }), [d.todos, d.deadlines, d.pruefungen, d.noten]);
  const jLive = jetztDran({ aufgaben: alleAufgaben, pruefungen: d.pruefungen, karten: kartenJeFach }, jetzt);
  // Abgabe raus: Jetzt dran bleibt mit dem Satz stehen, bis Rückgängig abgelaufen ist
  const [abgabe, setAbgabe] = useState<{ j: NonNullable<typeof jLive>; satz: string | null } | null>(null);
  const abgabeUhren = useRef<number[]>([]);
  useEffect(() => () => abgabeUhren.current.forEach((t) => window.clearTimeout(t)), []);
  const j = abgabe?.j ?? jLive;
  const jFach = j ? fach(j.fachId) : undefined;
  const sitzt = sitztJeFach(d.kartenStand);
  const vierzehn = vierzehnTage(d, jetzt);

  // Voller Tag: weitere Fristen heute stehen statt „Dazu offen“ unter Jetzt dran
  // Teile von „Jetzt dran“ stehen schon in dessen Fortschritt, darum hier nicht noch einmal
  const teileVonJetzt = new Set(
    j ? [...d.deadlines.filter((x) => x.parent_deadline_id === j.id || x.todo_id === j.id || x.pruefung_id === j.id).map((x) => x.id), ...d.todos.filter((x) => x.parent_id === j.id).map((x) => x.id)] : [],
  );
  const danach = alsNaechstes({ ...d, todos }, jetzt).filter(
    (e) => e.id !== j?.id && !teileVonJetzt.has(e.id) && e.quelle !== "pruefung" && e.wann && berlinTageZwischen(jetzt, new Date(e.wann)) <= 0,
  );

  // Lücke im Tagesplan: Lernrunde zum Fach von Jetzt dran, wenn dort Karten fällig sind
  const lernFach = j?.fachId ? kartenJeFach.filter((k) => k.fachId === j.fachId).reduce((n, k) => n + k.anzahl, 0) : 0;
  // Dein Tag: ab eine Stunde vor jetzt, nur volle Stunden (Entwurf 6.12.)
  const heuteIso = berlinDatum(jetzt);
  const tagEreignisse = tag.heute
    ? [...tag.ereignisse, ...eingeplanteAufgaben(todos, jetzt), ...bloeckeAlsEreignisse(bloecke, heuteIso)].sort((a, b) => a.von - b.von)
    : tag.ereignisse;
  const fenster = planFenster(tag.heute ? jetzt : null, tagEreignisse.filter((e) => e.art !== "frist"));
  // Status je Unterrichtsblock (FEA-130): Ausfall, Online, Gastvortrag
  const statusJe = new Map(tag.ereignisse.filter((e) => e.status).map((e) => [e.id, e.status]));
  const plan = tagesplan(tagEreignisse, tag.heute ? jetzt : null, lernFach && jFach ? { fach: jFach.name, minuten: kartenMinuten(lernFach) } : null, false, fenster);
  const stunde = tag.heute ? jetztStunde(jetzt) : null;
  const linie = stunde !== null && stunde >= fenster.von && stunde <= fenster.bis ? stunde : null;
  const luecke = plan.find((b) => b.art === "luecke");
  const mensa = mensaZeile(plan, d.mensa ?? null, tag.heute ? jetzt : null);
  // Mensa gewählt, aber kein Speiseplan geladen: mittags ein leiser Fehler mit „Erneut versuchen“ (Zustand Fehler, Entwurf 6.12.)
  const mensaFehler = Boolean(d.mensaGewaehlt && !d.mensa && stunde !== null && stunde >= 11 && stunde < 14);
  // Wochenrückblick nur sonntags und montags (Entwurf 6.12.), sonst eigene Ansicht
  const rueckblickTag = ["So", "Mo"].includes(tag.kurz);
  const unterzeile = naechsterTermin(heute?.ereignisse ?? [], jetzt);

  // Dein Tag blättert über die planbaren Tage (FEA-139): heute bis 14 Tage voraus, andere Tage ohne Jetzt-Linie, Lücke und Mensa
  const planTage = planbareTage(jetzt);
  const ansichtDatum = tagWahl && tagWahl !== heuteIso && planTage.includes(tagWahl) ? tagWahl : null;
  const ansichtIndex = ansichtDatum ? planTage.indexOf(ansichtDatum) : 0;
  const anderer = (() => {
    if (!ansichtDatum) return null;
    const t = woche({ stundenplan: d.stundenplan, ausnahmen: d.ausnahmen, deadlines: d.deadlines, pruefungen: d.pruefungen, todos, fachName }, new Date(`${ansichtDatum}T12:00:00Z`)).find((x) => x.datum === ansichtDatum);
    const ereignisse = [...(t?.ereignisse ?? []), ...bloeckeAlsEreignisse(bloecke, ansichtDatum)].sort((a, b) => a.von - b.von);
    const spanne = ereignisse.map((e) => ({ von: e.von, bis: e.art === "frist" ? e.von + 1 : e.bis }));
    const f = {
      von: Math.max(0, Math.min(8, ...spanne.map((e) => Math.floor(e.von)))),
      bis: Math.min(24, Math.max(20, ...spanne.map((e) => Math.ceil(e.bis)))),
    };
    return {
      ereignisse,
      fenster: f,
      plan: tagesplan(ereignisse, null, null, false, f).filter((b) => b.art !== "luecke"),
      status: new Map((t?.ereignisse ?? []).filter((e) => e.status).map((e) => [e.id, e.status])),
    };
  })();
  const zFenster = anderer?.fenster ?? fenster;
  const zPlan = anderer?.plan ?? plan;
  const zStatus = anderer?.status ?? statusJe;
  const zHeute = !anderer;
  const tagTitel = (datum: string) =>
    planTage.indexOf(datum) === 1
      ? "Morgen"
      : new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${datum}T12:00:00Z`));

  // Klausurphase (Personalisierung): Vorschlag bleibt, jetzt bei den Prüfungen
  const darstellung = usePersoenlich("darstellung", d.darstellung);
  const cluster = useMemo(() => klausurCluster(d.pruefungen, jetzt), [d.pruefungen, jetzt]);
  const klausurVorschlag = darstellung.klausur_vorschlag && vorschlagZeigen(cluster, darstellung.klausurphase, jetzt);

  // Hub anpassen (16d): Abschnitte zeigen, ausblenden, verschieben; wirkt sofort, gespeichert in der Darstellung
  const wahl = darstellung.hub;
  const [bearbeiten, setBearbeiten] = useState(false);
  const hubSetzen = (w: typeof wahl) => darstellungWaehlen({ ...darstellung, hub: w });
  const merken = useUmordnen(wahl.reihe.join(","));
  useEffect(() => {
    if (!bearbeiten) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setBearbeiten(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [bearbeiten]);
  const r = { bearbeiten, wahl, setzen: hubSetzen, merken };

  // Countdown zur nächsten Abgabe oder Prüfung (Paket 5); steht sie schon unter Jetzt dran, die danach
  const naechsteGrosse = useMemo(
    () =>
      naechsteAbgabeOderPruefung(
        alleAufgaben.filter((a) => !(j?.art === "aufgabe" && a.quelle === j.quelle && a.id === j.id)),
        jetzt,
      ),
    [alleAufgaben, j, jetzt],
  );
  const grosseRest = naechsteGrosse?.fertigBis ? restzeitGross(naechsteGrosse.fertigBis, jetzt.getTime()) : null;

  const [speiseplan, setSpeiseplan] = useState(false);
  const naechsteFrist = d.deadlines
    .filter((x) => !x.erledigt && !x.parent_deadline_id && new Date(x.faellig_am).getTime() > jetzt.getTime())
    .sort((a, b) => a.faellig_am.localeCompare(b.faellig_am))[0];

  // Lokal zuerst (Freude-Moment „Aufgabe erledigt“): der Server wird erst gefragt, wenn die Zeile ausgeglitten ist
  const speichern = async (id: string, erledigt: boolean) => {
    try {
      await toggleDeadlineErledigt(id, erledigt);
      router.refresh();
      return true;
    } catch (e) {
      fehlerMelden(e, { ort: "hub_abhaken" });
      meldung(erledigt ? "Die Frist ließ sich nicht abhaken." : "Die Frist ließ sich nicht wieder öffnen.", "fehler", () => speichern(id, erledigt));
      return false;
    }
  };

  // „Jetzt dran“ abhaken: Fristen und Abgaben über die Deadline, Aufgaben über das To-do
  const jetztSpeichern = async (jf: Extract<NonNullable<typeof jLive>, { art: "aufgabe" }>, erledigt: boolean) => {
    if (jf.quelle === "deadline") return speichern(jf.id, erledigt);
    try {
      await toggleTodoErledigt(jf.id, erledigt);
      router.refresh();
      return true;
    } catch (e) {
      fehlerMelden(e, { ort: "hub_abhaken" });
      meldung(erledigt ? "Die Aufgabe ließ sich nicht abhaken." : "Die Aufgabe ließ sich nicht wieder öffnen.", "fehler");
      return false;
    }
  };

  const abgeben = (jf: NonNullable<typeof jLive>) => {
    if (jf.art !== "aufgabe" || jf.quelle === "pruefung") return;
    setAbgabe({ j: jf, satz: null });
    abgabeUhren.current = [
      window.setTimeout(async () => {
        setAbgabe({ j: jf, satz: jf.faellig ? abgabeSatz(jf.faellig, new Date(), jf.abgabe) : jf.abgabe ? "Als abgegeben markiert." : "Erledigt." });
        if (!(await jetztSpeichern(jf, true))) {
          setAbgabe(null);
          return;
        }
        abgabeUhren.current.push(window.setTimeout(() => setAbgabe(null), ERLEDIGT.rueckgaengig));
      }, ABGABE_HALT),
    ];
  };
  const abgabeZurueck = async () => {
    if (!abgabe) return;
    abgabeUhren.current.forEach((t) => window.clearTimeout(t));
    if (abgabe.satz && abgabe.j.art === "aufgabe" && !(await jetztSpeichern(abgabe.j, false))) return;
    setAbgabe(null);
  };

  // Einplanen (FEA-139): Block in der Lücke, Dauer aus der Zeitschätzung (sonst eine Stunde), höchstens so lang wie die Lücke
  const einplanen = async (e: { id: string; quelle: "todo" | "deadline"; titel: string; fachId: string | null }, ev: MouseEvent<HTMLButtonElement>) => {
    if (!luecke) return;
    const beginn = Math.ceil(luecke.von * (60 / PLAN_RASTER_MIN) - 1e-9) / (60 / PLAN_RASTER_MIN);
    const platz = Math.floor(((luecke.bis - beginn) * 60) / PLAN_RASTER_MIN) * PLAN_RASTER_MIN;
    if (platz < PLAN_RASTER_MIN) return;
    const aufgabe = e.quelle === "todo" ? d.todos.find((t) => t.id === e.id) : d.deadlines.find((x) => x.id === e.id);
    const dauer = Math.min(platz, standardDauer({ zeitschaetzungMin: aufgabe?.zeitschaetzung_min }));
    const vorlaeufig: Tables<"plan_block"> = {
      id: `neu-${e.id}`,
      user_id: "",
      datum: heuteIso,
      von: zeitAus(beginn),
      bis: zeitAus(beginn + dauer / 60),
      titel: e.titel.slice(0, 200),
      fach_id: e.fachId,
      aufgabe_typ: e.quelle,
      aufgabe_id: e.id,
      erledigt: false,
      erstellt_am: new Date().toISOString(),
      geaendert_am: new Date().toISOString(),
    };
    const zeile = ev.currentTarget.closest("li");
    if (zeile) flug.current = { id: vorlaeufig.id, rect: zeile.getBoundingClientRect() };
    setBloecke((alt) => [...alt, vorlaeufig]);
    setPlanRueck({ aufgabeId: e.id, blockId: vorlaeufig.id });
    window.clearTimeout(planUhr.current);
    const weg = (text: string) => {
      setBloecke((alt) => alt.filter((x) => x.id !== vorlaeufig.id));
      setPlanRueck(null);
      meldung(text, "fehler");
    };
    try {
      const r = await planBlockAnlegen({ datum: heuteIso, von: vorlaeufig.von, dauerMin: dauer, titel: vorlaeufig.titel, fachId: e.fachId, aufgabeTyp: e.quelle, aufgabeId: e.id });
      if (!r.ok) return weg(r.fehler);
      setBloecke((alt) => alt.map((x) => (x.id === vorlaeufig.id ? r.daten : x)));
      setPlanRueck({ aufgabeId: e.id, blockId: r.daten.id });
      router.refresh();
      planUhr.current = window.setTimeout(() => setPlanRueck(null), ERLEDIGT.rueckgaengig);
    } catch (err) {
      fehlerMelden(err, { ort: "hub_einplanen" });
      weg("Die Aufgabe ließ sich nicht einplanen.");
    }
  };
  const einplanenZurueck = async () => {
    const p = planRueck;
    if (!p || p.blockId.startsWith("neu-")) return;
    window.clearTimeout(planUhr.current);
    try {
      const r = await planBlockLoeschen(p.blockId);
      if (!r.ok) throw new Error(r.fehler);
      setBloecke((alt) => alt.filter((x) => x.id !== p.blockId));
      setPlanRueck(null);
      router.refresh();
    } catch (err) {
      fehlerMelden(err, { ort: "hub_einplanen" });
      meldung("Das ließ sich nicht rückgängig machen.", "fehler", () => einplanenZurueck());
    }
  };
  const blockEntfernt = (alt: Tables<"plan_block">) => {
    setBloecke((b) => b.filter((x) => x.id !== alt.id));
    setEntferntRueck(alt);
    window.clearTimeout(entferntUhr.current);
    entferntUhr.current = window.setTimeout(() => setEntferntRueck(null), ERLEDIGT.rueckgaengig);
  };
  const entfernenZurueck = async () => {
    const alt = entferntRueck;
    if (!alt) return;
    window.clearTimeout(entferntUhr.current);
    try {
      const r = await planBlockWiederherstellen(alt);
      if (!r.ok) throw new Error(r.fehler);
      setBloecke((b) => [...b, r.daten]);
      setEntferntRueck(null);
      router.refresh();
    } catch (err) {
      fehlerMelden(err, { ort: "hub_plan_wiederherstellen" });
      meldung("Der Block ließ sich nicht wiederherstellen.", "fehler", () => entfernenZurueck());
    }
  };

  // Freier Abend: ab 16 Uhr nichts mehr offen; die Bewegung höchstens einmal am Tag
  const frei = Boolean(tag.heute) && abendFrei({
    stunde,
    termineOffen: plan.filter((b) => b.art !== "luecke" && !b.vorbei).length,
    fristenOffen: danach.length + d.deadlines.filter((x) => !x.erledigt && berlinTageZwischen(jetzt, new Date(x.faellig_am)) === 0).length,
    kartenFaellig: kartenJeFach.reduce((n, k) => n + k.anzahl, 0),
  });
  const abendGesehen = useBrowserWert(ABEND_SCHLUESSEL, heuteIso);
  const abendKommt = abendZeigen(frei, abendGesehen, heuteIso);
  useEffect(() => {
    if (!abendKommt) return;
    const t = window.setTimeout(() => browserWertSchreiben(ABEND_SCHLUESSEL, heuteIso), 400);
    return () => window.clearTimeout(t);
  }, [abendKommt, heuteIso]);

  // Eingeplantes kommt aus der Liste: der neue Block gleitet in 240 ms von der Zeile an seinen Platz
  useLayoutEffect(() => {
    const f = flug.current;
    if (!f) return;
    const block = document.querySelector<HTMLElement>(`[data-block="${f.id}"]`);
    if (!block) return;
    flug.current = null;
    const r = block.getBoundingClientRect();
    const ruhig = bewegungReduziert() || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    block.animate(
      ruhig
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ transform: `translate(${f.rect.left - r.left}px, ${f.rect.top - r.top}px)`, opacity: 0.4 }, { transform: "none", opacity: 1 }],
      { duration: ruhig ? 120 : 240, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
    );
  }, [bloecke]);

  // Bestanden: Ergebnis-Abfrage nach der Klausur; der Moment steht 7 s, dann wandert das Fach in „Bestanden in diesem Semester“
  const [ergebnis, setErgebnis] = useState<Record<string, "BESTANDEN" | "NICHT_BESTANDEN">>({});
  const spaeterRoh = useBrowserWert(SPAETER_SCHLUESSEL, "");
  const spaeter = spaeterRoh.startsWith(`${heuteIso}:`) ? spaeterRoh.slice(heuteIso.length + 1).split(",") : [];
  const offenErgebnis = ergebnisOffen(d.pruefungen, jetzt).filter((p) => !spaeter.includes(p.id) || ergebnis[p.id]);
  const ergebnisSetzen = async (id: string, status: "BESTANDEN" | "NICHT_BESTANDEN" | null) => {
    try {
      await pruefungErgebnis(id, status ?? "ANSTEHEND");
      setErgebnis((o) => (status ? { ...o, [id]: status } : ohne(o, id)));
      router.refresh();
      if (status) window.setTimeout(() => setErgebnis((o) => ohne(o, id)), ERLEDIGT.rueckgaengig);
    } catch (err) {
      fehlerMelden(err, { ort: "hub_ergebnis" });
      meldung("Das Ergebnis ließ sich nicht speichern.", "fehler", () => ergebnisSetzen(id, status));
    }
  };

  return (
    <div className="tisch">
      {bearbeiten ? <AnpassenLeiste wahl={wahl} setzen={hubSetzen} fertig={() => setBearbeiten(false)} /> : null}
      <div className={`tisch-raster${!bearbeiten && wahl.aus.includes("tag") ? " ohne-tag" : ""}`}>
      <div className="tisch-haupt">
        <header className="tisch-kopf">
          <h1 className="tisch-satz">{hubSatz({ deadlines: d.deadlines, pruefungen: d.pruefungen, heute: heute?.ereignisse ?? [] }, jetzt)}</h1>
          {unterzeile ? <p className="tisch-unter">{unterzeile}</p> : null}
          {rueckblickTag ? <p className="tisch-unter leise">{wochenRueckblick(d.lernSessions, jetzt)}</p> : null}
        </header>

        <section className="tisch-jetzt" aria-labelledby="tisch-jetzt-titel">
          {j ? (
            <>
              <h2 id="tisch-jetzt-titel" className="tisch-jetzt-titel">
                {j.art === "karten" ? `Lernrunde ${jFach?.name ?? j.titel}` : j.titel}
              </h2>
              <p className="tisch-jetzt-meta">
                {jFach && <span className="fach-quadrat" style={{ "--c": fachFarbe(jFach.farbe) ?? "var(--text-3)" } as CSSProperties} aria-hidden="true" />}
                {j.art === "karten"
                  ? `Vorschlag für ${j.titel}, ${j.karten === 1 ? "1 Karte" : `${j.karten} Karten`} fällig`
                  : `Jetzt dran${jFach ? `, ${jFach.name}` : ""}${j.faellig ? `, ${jetztWort(j)} ${wannKurz(j.faellig, jetzt)}` : ""}`}
              </p>
              {j.art === "aufgabe" ? (
                <div className="tisch-fortschritt">
                  {j.teile.gesamt ? (
                    <>
                      <span className="tisch-segmente" style={{ "--c": fachFarbe(jFach?.farbe) ?? "var(--text)" } as CSSProperties} aria-hidden="true">
                        {Array.from({ length: j.teile.gesamt }, (_, i) => (
                          <i key={i} className={i < j.teile.erledigt ? "an" : undefined} />
                        ))}
                      </span>
                      <p className="tisch-meta">
                        {j.teile.erledigt} von {j.teile.gesamt} Abschnitten
                      </p>
                    </>
                  ) : null}
                  {abgabe?.satz ? (
                    <p className="tisch-rest tisch-abgabe-satz" role="status">
                      {abgabe.satz}
                    </p>
                  ) : (
                    j.faellig && <Rest faellig={j.faellig} serverJetzt={jetzt} haelt={Boolean(abgabe)} />
                  )}
                </div>
              ) : null}
              <div className="tisch-knoepfe">
                {j.art === "karten" ? (
                  <>
                    <Link className="knopf haupt" href={j.fachId ? `/karteikarten/lernen?fachId=${j.fachId}` : "/karteikarten/lernen"}>
                      Runde starten, etwa {minutenWort(j.minuten)}
                    </Link>
                    <button type="button" className="knopf neben" onClick={() => oeffne("pruefung", j.id)}>
                      Prüfung ansehen
                    </button>
                  </>
                ) : abgabe?.satz ? (
                  <button type="button" className="knopf neben" onClick={abgabeZurueck}>
                    Rückgängig
                  </button>
                ) : (
                  <>
                    <button type="button" className="knopf haupt" onClick={() => oeffne(j.quelle, j.id)}>
                      Öffnen
                    </button>
                    {j.quelle !== "pruefung" && (
                      <button type="button" className="knopf neben" disabled={Boolean(abgabe)} onClick={() => abgeben(j)}>
                        {j.abgabe ? "Als abgegeben markieren" : "Erledigt"}
                      </button>
                    )}
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              {/* Der Satz darüber sagt schon, dass nichts ansteht; hier steht der nächste Schritt (Befund 11.12.: doppelte Aussage) */}
              <h2 id="tisch-jetzt-titel" className="tisch-jetzt-titel">
                Leg fest, was als Nächstes kommt.
              </h2>
              <p className="tisch-jetzt-meta">
                {naechsteFrist ? `Die nächste Frist ist ${wannKurz(naechsteFrist.faellig_am, jetzt)}: ${naechsteFrist.titel}.` : "Keine Frist und keine fälligen Karten."}
              </p>
              <div className="tisch-knoepfe">
                <button type="button" className="knopf haupt" onClick={() => window.dispatchEvent(new CustomEvent(SCHNELL_ERFASSEN, { detail: { quelle: "hub" } }))}>
                  Aufgabe erfassen
                </button>
              </div>
            </>
          )}
        </section>

        {naechsteGrosse && grosseRest ? (
          <section className="tisch-countdown" aria-labelledby="tisch-countdown-titel">
            <h2 id="tisch-countdown-titel" className="tisch-abschnitt">
              Nächste {naechsteGrosse.art === "PRUEFUNG" ? "Prüfung" : "Abgabe"}
            </h2>
            <button type="button" className="tisch-countdown-zeile" onClick={() => oeffne(naechsteGrosse.quelle, naechsteGrosse.id)}>
              <span className="tisch-countdown-text">
                <span className="tisch-countdown-titel">{naechsteGrosse.titel}</span>
                <span className="tisch-meta">
                  <span className={`aufgabe-art ${naechsteGrosse.art === "PRUEFUNG" ? "pruefung" : "abgabe"}`}>{ART_NAMEN[naechsteGrosse.art]}</span>
                  {[fachName(naechsteGrosse.fachId), absolutesDatum(naechsteGrosse.fertigBis as string, jetzt.getTime())].filter(Boolean).join(", ")}
                </span>
              </span>
              <span className="tisch-countdown-zahl">
                <span className="sr-only">noch </span>
                {grosseRest.wert}
                <small>{grosseRest.einheit}</small>
              </span>
            </button>
          </section>
        ) : null}

        <Rahmen id="danach" {...r}>
        {danach.length ? (
          <section className="tisch-danach" aria-labelledby="tisch-danach-titel">
            <div className="tisch-abschnitt-kopf">
              <h2 id="tisch-danach-titel" className="tisch-abschnitt">
                Danach heute
              </h2>
              {luecke ? <p className="tisch-meta">frei ist {uhrText(luecke.von)} bis {uhrText(luecke.bis)} Uhr</p> : null}
            </div>
            <AbhakListe
              max={3}
              speichern={speichern}
              zeilen={danach.map((e) => ({
                id: e.id,
                titel: e.titel,
                abhakbar: e.quelle === "deadline",
                vorne: <Kuerzel name={fachName(e.fachId)} farbe={fach(e.fachId)?.farbe} platz />,
                meta:
                  planRueck?.aufgabeId === e.id ? (
                    <>
                      eingeplant um {bloecke.find((x) => x.id === planRueck.blockId)?.von.slice(0, 5) ?? ""}{" "}
                      <button type="button" className="tisch-link tisch-einplanen" disabled={planRueck.blockId.startsWith("neu-")} onClick={einplanenZurueck}>
                        Rückgängig
                      </button>
                    </>
                  ) : (e.quelle === "deadline" || (e.quelle === "todo" && e.wann && ohneUhrzeit(e.wann))) &&
                    luecke &&
                    !frei &&
                    !bloecke.some((x) => x.aufgabe_id === e.id && x.datum === heuteIso && !x.erledigt) ? (
                    <>
                      {wannKurz(e.wann, jetzt)}{" "}
                      <button type="button" className="tisch-link tisch-einplanen" onClick={(ev) => einplanen({ id: e.id, quelle: e.quelle as "todo" | "deadline", titel: e.titel, fachId: e.fachId }, ev)}>
                        Einplanen
                      </button>
                    </>
                  ) : (
                    wannKurz(e.wann, jetzt)
                  ),
                oeffnen: () => oeffne(e.quelle, e.id),
              }))}
            />
            {danach.length > 3 ? (
              <Link className="tisch-link" href="/aufgaben">
                {danach.length - 3} weitere in Aufgaben
              </Link>
            ) : null}
          </section>
        ) : null}
        </Rahmen>
      </div>

      <Rahmen id="tag" {...r}>
      <aside className="tisch-tag" aria-labelledby="tisch-tag-titel">
        <div className="tisch-abschnitt-kopf">
          <h2 id="tisch-tag-titel" className="tisch-abschnitt">
            {ansichtDatum ? tagTitel(ansichtDatum) : "Dein Tag"}
          </h2>
          <div className="tisch-tag-blaettern">
            <p className="tisch-meta">ab {zFenster.von} Uhr</p>
            <button
              type="button"
              className="symbolknopf"
              aria-label="Vorheriger Tag"
              disabled={ansichtIndex === 0}
              onClick={() => setTagWahl(ansichtIndex <= 1 ? null : planTage[ansichtIndex - 1])}
            >
              <Icon name="pfeil-links" groesse={16} />
            </button>
            <button
              type="button"
              className="symbolknopf"
              aria-label="Nächster Tag"
              disabled={ansichtIndex >= planTage.length - 1}
              onClick={() => setTagWahl(planTage[ansichtIndex + 1])}
            >
              <Icon name="pfeil-rechts" groesse={16} />
            </button>
          </div>
        </div>
        {entferntRueck ? (
          <p className="tisch-meta" role="status">
            {entferntRueck.titel} entfernt.{" "}
            <button type="button" className="tisch-link tisch-einplanen" onClick={entfernenZurueck}>
              Rückgängig
            </button>
          </p>
        ) : null}
        {zPlan.filter((block) => block.ausgefallen).map((block) => (
          <p key={block.id} className="tisch-meta">
            <span className="termin-ausfall">{block.titel}</span> fällt aus, {uhrText(block.von)} bis {uhrText(block.bis)} Uhr
          </p>
        ))}
        <div className="tisch-plan" style={{ "--stunden": zFenster.bis - zFenster.von } as CSSProperties}>
          {Array.from({ length: zFenster.bis - zFenster.von + 1 }, (_, i) => zFenster.von + i).map((h) => (
            <span key={h} className="tisch-uhr" style={{ "--h": h - zFenster.von } as CSSProperties}>
              {h % 24}:00
            </span>
          ))}
          {zPlan.filter((block) => !block.ausgefallen).map((b) => {
            const stil = { "--von": b.von - zFenster.von, "--dauer": b.bis - b.von, "--spur": b.spur, "--spuren": b.spuren, "--c": fachFarbe(fach(b.fachId)?.farbe) ?? "var(--text-3)" } as CSSProperties;
            // Freier Abend: der Satz ersetzt die Lücken-Zeile
            if (b.art === "luecke" && frei) return null;
            return b.art === "luecke" ? (
              <p key={b.id} className="tisch-vorschlag" style={stil}>
                {b.titel}. {b.unter}.
                {lernFach && j?.fachId ? (
                  <Link className="tisch-link" href={`/karteikarten/lernen?fachId=${j.fachId}`}>
                    Übernehmen
                  </Link>
                ) : null}
              </p>
            ) : b.art === "plan" ? (
              <button
                key={b.id}
                type="button"
                data-block={b.id}
                className={`tisch-block plan${b.bis - b.von < 1.25 ? " kurz" : ""}${b.erledigt ? " erledigt" : ""}`}
                style={stil}
                disabled={b.id.startsWith("neu-")}
                aria-label={`Plan-Block ${b.titel}, ${uhrText(b.von)} bis ${uhrText(b.bis)} Uhr${b.erledigt ? ", erledigt" : ""}`}
                onClick={() => setPanel(bloecke.find((x) => x.id === b.id) ?? null)}
              >
                <span className="tisch-block-titel">
                  <span>{b.titel}</span>
                </span>
                <span className="tisch-meta">
                  {uhrText(b.von)} bis {uhrText(b.bis)}
                  {b.erledigt ? ", erledigt" : ""}
                </span>
              </button>
            ) : (
              <div
                key={b.id}
                data-block={b.id}
                className={`tisch-block ${b.art}${b.bis - b.von < 1.25 ? " kurz" : ""}${b.vorbei ? " vorbei" : ""}`}
                style={stil}
              >
                <span className="tisch-block-titel">
                  <span>{b.titel}</span>
                  <TerminStatusMarken status={zStatus.get(b.id)} />
                </span>
                {b.unter ? <span className="tisch-meta">{b.unter}</span> : null}
              </div>
            );
          })}
          {mensa && zHeute ? (
            <p className="tisch-vorschlag" style={{ "--von": mensa.von - fenster.von, "--dauer": 0.5 } as CSSProperties}>
              {mensa.text}
              <button type="button" className="tisch-link" aria-expanded={speiseplan} aria-controls="tisch-speiseplan" onClick={() => setSpeiseplan((x) => !x)}>
                Speiseplan
              </button>
            </p>
          ) : null}
          {mensaFehler && zHeute && stunde !== null ? (
            <p className="tisch-vorschlag" role="status" style={{ "--von": Math.max(11, stunde) - fenster.von } as CSSProperties}>
              Speiseplan gerade nicht erreichbar.
              <button type="button" className="tisch-link" onClick={() => router.refresh()}>
                Erneut versuchen
              </button>
            </p>
          ) : null}
          {mensa && zHeute && speiseplan && d.mensa ? (
            <div id="tisch-speiseplan" className="tisch-speiseplan ebene" role="dialog" aria-label={`Speiseplan ${d.mensa.mensa}`} style={{ "--von": mensa.von - fenster.von + 0.5 } as CSSProperties}>
              <ul>
                {d.mensa.gerichte.map((g) => (
                  <li key={g.name}>
                    <span>{g.name}</span>
                    <span className="tisch-meta">{g.preis === null ? "" : g.preis.toFixed(2).replace(".", ",")}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {frei && zHeute && linie !== null ? (
            <>
              <span className={`tisch-frei${abendKommt ? " kommt" : ""}`} style={{ "--von": linie - fenster.von } as CSSProperties} aria-hidden="true" />
              <p className={`tisch-vorschlag tisch-frei-satz${abendKommt ? " kommt" : ""}`} style={{ "--von": linie - fenster.von + 0.25 } as CSSProperties}>
                Der Abend ist frei.
              </p>
            </>
          ) : null}
          {linie !== null && zHeute ? (
            <span className="tisch-jetztlinie" style={{ "--von": linie - fenster.von } as CSSProperties}>
              <span>{uhrText(Math.floor(linie * 60) / 60).replace(/^(\d+)$/, "$1:00")}</span>
            </span>
          ) : null}
        </div>
        {panel ? (
          <PlanBlockPanel
            key={panel.id}
            block={panel}
            jetzt={jetzt}
            schliessen={() => setPanel(null)}
            gespeichert={(neu) => setBloecke((alt) => alt.map((x) => (x.id === neu.id ? neu : x)))}
            entfernt={blockEntfernt}
          />
        ) : null}
      </aside>
      </Rahmen>
      </div>

      {/* 10 Tage und Lernstand links in der gewählten Reihenfolge, Zuletzt rechts unter Dein Tag (Aufgabe 19) */}
      <div className="tisch-unten">
      <Rahmen id="tage" platz="links" ordnung={wahl.reihe.indexOf("tage")} {...r}>
      <section className="tisch-tage" aria-labelledby="tisch-tage-titel">
        <div className="tisch-abschnitt-kopf links">
          <h2 id="tisch-tage-titel" className="tisch-abschnitt">
            Nächste 10 Tage
          </h2>
          <p className="tisch-meta">{vierzehn.satz}</p>
        </div>
        {/* Die Datumsleiste bleibt auch ohne Einträge stehen (Didi 13.12.) */}
        <div className="tisch-tage-rollen">
        <ol className="tisch-tage-achse" style={{ gridTemplateColumns: vierzehn.tage.map((t) => (t.wochenende && !t.eintraege.length ? "minmax(0, 0.5fr)" : "minmax(0, 1fr)")).join(" ") }}>
          {vierzehn.tage.map((t) => (
            <li key={t.datum} className={t.wochenende ? "we" : undefined}>
              <p className="tisch-tage-tag">{t.kurz}</p>
              {t.eintraege.map((e) => (
                <button key={e.id} type="button" className={`tisch-tage-ein${e.pruefung ? " pruefung" : ""}`} title={e.titel} onClick={() => oeffne(e.pruefung ? "pruefung" : "deadline", e.id)}>
                  <span className="tisch-tage-titel">
                    <span className="fach-quadrat" style={{ "--c": fachFarbe(fach(e.fachId)?.farbe) ?? "var(--text-3)" } as CSSProperties} aria-hidden="true" />
                    <span>{e.titel}</span>
                  </span>
                  <span className="tisch-meta">{e.zeit}</span>
                </button>
              ))}
            </li>
          ))}
        </ol>
        </div>
      </section>
      </Rahmen>

      <Rahmen id="lernstand" platz="links" ordnung={wahl.reihe.indexOf("lernstand")} {...r}>
        {/* Lernstand je Prüfung steht seit 11.12. im Fortschritt; hier bleiben nur die Fragen rund um die Klausur */}
        {offenErgebnis.length || (klausurVorschlag && cluster) ? (
        <section className="tisch-lernstand" aria-labelledby="tisch-lernstand-titel">
          <h2 id="tisch-lernstand-titel" className="tisch-abschnitt">
            Klausuren
          </h2>
          {offenErgebnis.length ? (
            <ul>
              {offenErgebnis.map((p) => {
                const f = fach(p.fach_id);
                const name = f?.name ?? p.titel;
                const e = ergebnis[p.id];
                return e === "BESTANDEN" ? (
                  <li key={p.id} className="tisch-lz tisch-bestanden" role="status">
                    <div>
                      <p className="tisch-lz-name">
                        <Kuerzel name={name} farbe={f?.farbe} />
                        {name}
                      </p>
                      <p className="tisch-meta">{bestandenSatz(name, p.fach_id, d.lernSessions, jetzt)}</p>
                    </div>
                    <span className="tisch-balken tisch-bestanden-balken" style={{ "--c": fachFarbe(f?.farbe) ?? "var(--text)", "--anteil": sitzt.get(p.fach_id ?? "")?.gesamt ? (sitzt.get(p.fach_id ?? "")?.sitzt ?? 0) / (sitzt.get(p.fach_id ?? "")?.gesamt ?? 1) : 0 } as CSSProperties} aria-hidden="true">
                      <i />
                      <b />
                    </span>
                    <button type="button" className="knopf leise klein" onClick={() => ergebnisSetzen(p.id, null)}>
                      Rückgängig
                    </button>
                  </li>
                ) : e === "NICHT_BESTANDEN" ? (
                  <li key={p.id} className="tisch-lz-leer" role="status">
                    {name}: nicht bestanden eingetragen.{" "}
                    <button type="button" className="tisch-link" onClick={() => ergebnisSetzen(p.id, null)}>
                      Rückgängig
                    </button>
                  </li>
                ) : (
                  <li key={p.id} className="tisch-lz-leer tisch-ergebnis">
                    <span>
                      {name}, Klausur {wannKurz(p.datum, jetzt) === "überfällig" ? `am ${p.datum.slice(8, 10)}.${p.datum.slice(5, 7)}.` : ""}: Wie ist es gelaufen?
                    </span>
                    <button type="button" className="knopf neben klein" onClick={() => ergebnisSetzen(p.id, "BESTANDEN")}>
                      Bestanden
                    </button>
                    <button type="button" className="knopf leise klein" onClick={() => ergebnisSetzen(p.id, "NICHT_BESTANDEN")}>
                      Nicht bestanden
                    </button>
                    <button type="button" className="knopf leise klein" onClick={() => browserWertSchreiben(SPAETER_SCHLUESSEL, `${heuteIso}:${[...spaeter, p.id].join(",")}`)}>
                      Später
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {klausurVorschlag && cluster ? (
            <p className="tisch-klausur tisch-ergebnis">
              <span>Ab jetzt kann der Hub in die Klausurphase wechseln.</span>
              <button type="button" className="knopf neben klein" onClick={() => darstellungWaehlen({ ...darstellung, klausurphase: { bis: cluster.bis } })}>
                Klausurphase starten
              </button>
              <button type="button" className="knopf leise klein" onClick={() => darstellungWaehlen({ ...darstellung, klausurphase: { abgelehnt: cluster.erste.id } })}>
                Nicht jetzt
              </button>
            </p>
          ) : null}
        </section>
        ) : null}
      </Rahmen>

      <Rahmen id="zuletzt" platz="rechts" ordnung={wahl.reihe.indexOf("zuletzt")} {...r}>
        {d.dateien.length ? (
          <section className="tisch-zuletzt" aria-labelledby="tisch-zuletzt-titel">
            <h2 id="tisch-zuletzt-titel" className="tisch-abschnitt">
              Zuletzt geöffnet
            </h2>
            <ul>
              {d.dateien.slice(0, 3).map((f) => {
                const typ = dateiTyp(f.mime_typ, f.name);
                return (
                  <li key={f.id}>
                    <Link href={typ === "PDF" ? `/pdf-reader/${f.id}` : "/dateiablage"}>
                      <span className="tisch-zuletzt-name">{kuerzen(f.name.replace(/\.[^.]+$/, ""), 48)}</span>
                      <span className="tisch-meta">
                        {typ}, {zuletztText(f.geaendert_am, jetzt)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </Rahmen>
      </div>
      {bearbeiten ? null : (
        <p className="hub-anpassen-auf">
          <button type="button" className="knopf leise klein" onClick={() => setBearbeiten(true)}>
            Hub anpassen
          </button>
        </p>
      )}
    </div>
  );
}
