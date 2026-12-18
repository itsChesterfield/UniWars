/**
 * Hub als Schreibtisch (Aufgabe 16c, Leinwand „Neudesign“): Satz aus den Daten, „Jetzt dran“, Prüfungen,
 * Tagesplan mit freier Lücke und Wochenrückblick. Nur Regeln, keine KI, ohne React und Supabase, getestet.
 */
import { berlinDatum, berlinTageZwischen, berlinUhrzeit } from "./zeit.ts";
import { minutenDieseWoche } from "./bereichskopf.ts";
import { SITZT_AB_TAGEN } from "./karteikarten/wiederholung.ts";
import { spuren, type Ereignis } from "./hub-buehne.ts";
import type { Aufgabe } from "./aufgabe.ts";
import { istOffen, istUeberfaellig } from "./aufgabe-regeln.ts";
import { nachDringlichkeit } from "./dringlichkeit.ts";

type Frist = {
  id: string;
  titel: string;
  faellig_am: string;
  erledigt: boolean;
  fach_id: string | null;
  typ?: string | null;
  todo_id?: string | null;
  pruefung_id?: string | null;
  parent_deadline_id?: string | null;
};
type Pruefung = { id: string; titel: string; datum: string; fach_id: string | null; status?: string | null };
type KartenJeFach = { fachId: string | null; anzahl: number }[];

const ZAHLWORT = ["keine", "eine", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];
const zahlwort = (n: number) => ZAHLWORT[n] ?? String(n);
const mitTz = { timeZone: "Europe/Berlin" } as const;

/** ISO-Kalenderwoche zu einem Kalendertag JJJJ-MM-TT */
export function kalenderwoche(datum: string): number {
  const [j, m, t] = datum.split("-").map(Number);
  const d = new Date(Date.UTC(j, m - 1, t));
  const wt = (d.getUTCDay() + 6) % 7;
  // Donnerstag derselben Woche bestimmt das Jahr; gezählt wird ab dem 1. Januar dieses Jahres
  d.setUTCDate(d.getUTCDate() - wt + 3);
  return 1 + Math.floor((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86_400_000 / 7);
}

/** „Freitag, 4. Dezember, KW 49“ */
export function datumZeile(jetzt: Date): string {
  const tag = new Intl.DateTimeFormat("de-DE", { ...mitTz, weekday: "long", day: "numeric", month: "long" }).format(jetzt);
  return `${tag}, KW ${kalenderwoche(berlinDatum(jetzt))}`;
}

/** „Abgabe“ nur, wenn alle gemeinten Fristen Abgaben sind, sonst „Frist“ */
const wort = (fristen: Frist[], n: number) => {
  const abgabe = fristen.length > 0 && fristen.every((f) => f.typ === "ABGABE");
  return n === 1 ? (abgabe ? "Abgabe" : "Frist") : abgabe ? "Abgaben" : "Fristen";
};

/** Hauptfristen: offen und keine Unteraufgabe */
const hauptfristen = (fristen: Frist[]) => fristen.filter((f) => !f.erledigt && !f.parent_deadline_id && !f.todo_id && !f.pruefung_id);
const anstehend = (p: Pruefung[], jetzt: Date) =>
  p.filter((x) => (x.status ?? "ANSTEHEND") === "ANSTEHEND" && new Date(x.datum).getTime() >= jetzt.getTime()).sort((a, b) => a.datum.localeCompare(b.datum));

/** Etwa 0,4 Minuten je Karte: 36 Karten sind etwa 14 Minuten */
export const kartenMinuten = (n: number) => Math.max(1, Math.round(n * 0.4));

/** „1 Minute“, „14 Minuten“ */
export const minutenWort = (n: number) => (n === 1 ? "1 Minute" : `${n} Minuten`);

export type JetztDran =
  | {
      art: "aufgabe";
      quelle: Aufgabe["quelle"];
      id: string;
      titel: string;
      fachId: string | null;
      faellig: string | null;
      abgabe: boolean;
      pruefung: boolean;
      teile: { erledigt: number; gesamt: number };
    }
  | { art: "karten"; id: string; titel: string; fachId: string | null; karten: number; minuten: number; pruefung: string }
  | null;

/**
 * Regel (Max 11.12.): Die Art ist egal, oben steht, was die Dringlichkeit am höchsten einstuft (dieselbe Rechnung
 * wie die Aufgabenliste: Aufgaben, Abgaben und Prüfungen). Termine sind keine Aufgaben und zählen nicht;
 * Überfälliges liegt wie in der Liste im eigenen Ordner und verdrängt nicht, was jetzt ansteht.
 * Ist nichts offen: die nächste Prüfung, zu deren Fach Karten fällig sind, als Vorschlag.
 */
export function jetztDran(d: { aufgaben: readonly Aufgabe[]; pruefungen: Pruefung[]; karten: KartenJeFach }, jetzt: Date): JetztDran {
  const kandidaten = d.aufgaben.filter((a) => istOffen(a) && !istUeberfaellig(a, jetzt) && a.deadlineTyp !== "TERMIN");
  const oben = nachDringlichkeit(kandidaten, jetzt, d.aufgaben)[0];
  if (oben) {
    return {
      art: "aufgabe",
      quelle: oben.quelle,
      id: oben.id,
      titel: oben.titel,
      fachId: oben.fachId,
      faellig: oben.fertigBis,
      abgabe: oben.art === "ABGABE",
      pruefung: oben.art === "PRUEFUNG",
      teile: oben.unteraufgaben,
    };
  }
  for (const p of anstehend(d.pruefungen, jetzt)) {
    const karten = d.karten.filter((k) => k.fachId && k.fachId === p.fach_id).reduce((n, k) => n + k.anzahl, 0);
    if (karten > 0) return { art: "karten", id: p.id, titel: p.titel, fachId: p.fach_id, karten, minuten: kartenMinuten(karten), pruefung: p.datum };
  }
  return null;
}

/** „Abgabe“, „Prüfung“ oder „fällig“ vor dem Zeitpunkt in „Jetzt dran“ */
export function jetztWort(j: Extract<JetztDran, { art: "aufgabe" }>): string {
  return j.abgabe ? "Abgabe" : j.pruefung ? "Prüfung" : "fällig";
}

/** Meta-Zeile unter dem Fortschritt von „Jetzt dran“ */
export function jetztMeta(j: Exclude<JetztDran, null>, jetzt: Date): string {
  if (j.art === "karten") return `${j.karten === 1 ? "1 Karte" : `${j.karten} Karten`} fällig, Prüfung ${abstandText(j.pruefung, jetzt)}`;
  const teile: string[] = [];
  if (j.teile.gesamt) teile.push(`${j.teile.erledigt} von ${j.teile.gesamt} Teilen`);
  if (!j.faellig) return teile.join(", ");
  const wann = new Date(j.faellig);
  const tage = berlinTageZwischen(jetzt, wann);
  const uhr = berlinUhrzeit(wann);
  const was = jetztWort(j);
  if (wann.getTime() < jetzt.getTime()) teile.push(tage === 0 ? `${was} war ${uhr}` : "überfällig");
  else if (tage === 0) teile.push(`${was} ${uhr}`, `noch ${dauerLang((wann.getTime() - jetzt.getTime()) / 60_000)}`);
  else teile.push(`${was} ${abstandText(j.faellig, jetzt)}`);
  return teile.join(", ");
}

/** „1 Stunde 40“, „45 Minuten“, „2 Stunden“ */
export function dauerLang(minuten: number, mitMinutenWort = false): string {
  const m = Math.max(0, Math.round(minuten));
  const h = Math.floor(m / 60);
  const r = m % 60;
  const min = `${r} ${r === 1 ? "Minute" : "Minuten"}`;
  if (h === 0) return min;
  const std = `${h} ${h === 1 ? "Stunde" : "Stunden"}`;
  return r === 0 ? std : `${std} ${mitMinutenWort ? min : r}`;
}

/** „morgen“, „in 12 Tagen“, „in 7 Wochen“, „in 2 Monaten“ */
export function abstandText(iso: string, jetzt: Date): string {
  const t = berlinTageZwischen(jetzt, new Date(iso));
  if (t <= 0) return "heute";
  if (t === 1) return "morgen";
  if (t < 21) return `in ${t} Tagen`;
  if (t < 60) return `in ${Math.round(t / 7)} Wochen`;
  return `in ${Math.round(t / 30)} Monaten`;
}

/** Überschrift des Hubs als Satz aus den Daten. Keine Witze, keine Floskeln, keine Gedankenstriche. */
export function hubSatz(d: { deadlines: Frist[]; pruefungen: Pruefung[]; heute: Ereignis[] }, jetzt: Date): string {
  const offen = hauptfristen(d.deadlines);
  const ueberListe = offen.filter((f) => new Date(f.faellig_am).getTime() < jetzt.getTime());
  const ueber = ueberListe.length;
  if (ueber) {
    const w = wort(ueberListe, ueber);
    return ueber === 1 ? `Eine ${w} ist überfällig.` : `${zahlwort(ueber)[0].toUpperCase()}${zahlwort(ueber).slice(1)} ${w} sind überfällig.`;
  }
  const heuteListe = offen.filter((f) => berlinTageZwischen(jetzt, new Date(f.faellig_am)) === 0);
  const heute = heuteListe.length;
  const freitag = new Intl.DateTimeFormat("de-DE", { ...mitTz, weekday: "long" }).format(jetzt) === "Freitag";
  if (heute) return `Noch ${heute === 1 ? "eine" : zahlwort(heute)} ${wort(heuteListe, heute)} heute${freitag ? ", dann ist Wochenende." : "."}`;
  const stunde = Number(berlinUhrzeit(jetzt).slice(0, 2)) + Number(berlinUhrzeit(jetzt).slice(3)) / 60;
  const spaeter = d.heute.filter((e) => e.art !== "frist" && e.bis > stunde).length;
  if (spaeter) return `Heute noch ${spaeter === 1 ? "ein Termin" : `${zahlwort(spaeter)} Termine`}, keine Frist.`;
  const naechste = anstehend(d.pruefungen, jetzt)[0];
  if (naechste && berlinTageZwischen(jetzt, new Date(naechste.datum)) <= 7) return `${naechste.titel} ist ${abstandText(naechste.datum, jetzt)}.`;
  return d.heute.length ? "Für heute ist alles erledigt." : "Heute gibt es keinen Termin und keine Frist.";
}

export type Pruefungsspalte = {
  id: string;
  fachId: string | null;
  titel: string;
  wann: string;
  lage: number;
  felder: number;
  sitzt: string;
  faellig: number;
  /** Anteil der Karten, die sitzen (0 bis 1), und die Dosis für heute als Satz; null ohne Karten */
  anteil: number;
  dosis: string | null;
};

/** Anteil der Karten je Fach, die „sitzen“ (Abstand ab 7 Tagen, wie in den Karteikarten) */
export function sitztJeFach(karten: { fachId: string | null; intervall_tage: number }[]): Map<string, { sitzt: number; gesamt: number }> {
  const m = new Map<string, { sitzt: number; gesamt: number }>();
  for (const k of karten) {
    if (!k.fachId) continue;
    const s = m.get(k.fachId) ?? { sitzt: 0, gesamt: 0 };
    s.gesamt++;
    if (k.intervall_tage >= SITZT_AB_TAGEN) s.sitzt++;
    m.set(k.fachId, s);
  }
  return m;
}

/** Prüfungen bis zur letzten: je Fach die nächste, höchstens drei, mit Lage auf der Zeitleiste (0 heute, 1 letzte) */
export function pruefungsLeiste(
  d: { pruefungen: Pruefung[]; sitzt: Map<string, { sitzt: number; gesamt: number }>; karten: KartenJeFach; fachName: (id: string | null) => string | null },
  jetzt: Date,
): { spalten: Pruefungsspalte[]; bis: string | null } {
  const gesehen = new Set<string>();
  const naechste = anstehend(d.pruefungen, jetzt).filter((p) => {
    const k = p.fach_id ?? p.id;
    if (gesehen.has(k)) return false;
    gesehen.add(k);
    return true;
  }).slice(0, 3);
  if (!naechste.length) return { spalten: [], bis: null };
  const letzte = naechste[naechste.length - 1].datum;
  const spanne = Math.max(1, berlinTageZwischen(jetzt, new Date(letzte)));
  // „Mi 16. Dez“: Wochentag und Monat ohne Abkürzungspunkt
  const teil = (o: Intl.DateTimeFormatOptions, d: Date) => new Intl.DateTimeFormat("de-DE", { ...mitTz, ...o }).format(d).replace(".", "");
  const kurz = (d: Date) => `${teil({ weekday: "short" }, d)} ${teil({ day: "numeric" }, d)}. ${teil({ month: "short" }, d)}`;
  return {
    bis: new Intl.DateTimeFormat("de-DE", { ...mitTz, month: "long" }).format(new Date(letzte)),
    spalten: naechste.map((p): Pruefungsspalte => {
      const s = p.fach_id ? d.sitzt.get(p.fach_id) : undefined;
      const anteil = s && s.gesamt ? s.sitzt / s.gesamt : 0;
      return {
        id: p.id,
        fachId: p.fach_id,
        titel: d.fachName(p.fach_id) ?? p.titel,
        wann: `${kurz(new Date(p.datum))}, ${abstandText(p.datum, jetzt)}`,
        lage: Math.min(1, berlinTageZwischen(jetzt, new Date(p.datum)) / spanne),
        felder: Math.round(anteil * 10),
        sitzt: s && s.gesamt ? `${Math.round(anteil * 100)} % der Karten sitzen` : "Noch keine Karten",
        faellig: d.karten.filter((k) => k.fachId && k.fachId === p.fach_id).reduce((n, k) => n + k.anzahl, 0),
        anteil,
        dosis: null,
      };
    }),
  };
}

/** Tagesplan 8 bis 20 Uhr (Leinwand: 36,67 px je Stunde) */
export const TAGESPLAN = { von: 8, bis: 20 };

export type Block = {
  id: string;
  art: Ereignis["art"] | "luecke";
  titel: string;
  unter: string;
  fachId: string | null;
  von: number;
  bis: number;
  ausgefallen?: boolean;
  /** Plan-Block abgehakt (FEA-139): bleibt sichtbar, belegt aber keine Lücke mehr */
  erledigt?: boolean;
  vorbei: boolean;
  /** Spalte bei Überschneidung und Zahl der Spalten in dieser Gruppe (0 und 1 ohne Überschneidung) */
  spur: number;
  spuren: number;
};

/** „17:30“ oder „20“ */
export function uhrText(h: number): string {
  const std = Math.floor(h);
  const min = Math.round((h - std) * 60);
  return min ? `${std}:${String(min).padStart(2, "0")}` : String(std);
}

/**
 * Blöcke des Tages im Rahmen 8 bis 20 Uhr, dazu die längste freie Lücke ab jetzt (mindestens eine Stunde).
 * Die Lücke schlägt die Lernrunde zum Fach von „Jetzt dran“ vor, wenn dort Karten fällig sind.
 * `jetzt` nur für heute; ein vergangener Tag ist ganz vorbei und hat keine Lücke mehr.
 */
export function tagesplan(
  ereignisse: Ereignis[],
  jetzt: Date | null,
  vorschlag: { fach: string; minuten: number } | null,
  vergangen = false,
  fenster: { von: number; bis: number } = TAGESPLAN,
): Block[] {
  const { von: v0, bis: b0 } = fenster;
  const stunde = jetzt ? Number(berlinUhrzeit(jetzt).slice(0, 2)) + Number(berlinUhrzeit(jetzt).slice(3)) / 60 : v0;
  const roh = ereignisse
    .map((e) => {
      const bis = e.art === "frist" ? e.von + 0.92 : e.bis;
      const unter = e.art === "frist" ? [e.uhr ? `fällig ${e.uhr}` : "", e.ort].filter(Boolean).join(", ") : e.ort;
      return {
        id: e.id,
        art: e.art,
        ausgefallen: e.status?.besonderheit === "AUSFALL",
        ...(e.art === "plan" ? { erledigt: Boolean(e.erledigt) } : {}),
        titel: e.titel,
        unter,
        fachId: e.fachId,
        von: Math.max(v0, e.von),
        bis: Math.min(b0, bis),
        vorbei: vergangen || (jetzt !== null && bis <= stunde),
      };
    })
    .filter((b) => b.bis > b.von);
  // Überschneidungen nebeneinander: Spalte je Block, Spaltenzahl je zusammenhängender Gruppe
  const mitSpur = spuren(roh.filter((block) => !block.ausgefallen), 0);
  const bloecke: Block[] = mitSpur.map((b) => {
    const gruppe = mitSpur.filter((x) => x.von < b.bis && x.bis > b.von);
    return { ...b, spuren: Math.max(...gruppe.map((x) => x.spur)) + 1 };
  });
  // Ausfälle sind Hinweise über der Zeitachse. Sie belegen auch bei Überschneidungen keine Spalte.
  for (const block of roh) {
    if (block.ausgefallen) bloecke.push({ ...block, spur: 0, spuren: 1 });
  }
  if (vergangen) return bloecke.sort((a, b) => a.von - b.von);
  // Längste Lücke ab jetzt
  const ab = Math.max(v0, Math.ceil(stunde * 2) / 2);
  const belegt = bloecke.filter((b) => !b.ausgefallen && !b.erledigt && b.bis > ab).sort((a, b) => a.von - b.von);
  let start = ab;
  let beste: { von: number; bis: number } | null = null;
  // Lücken beginnen zur vollen Viertelstunde („Frei von 10 bis 20 Uhr“ statt „von 9:55“)
  const viertel = (h: number) => Math.ceil(h * 4 - 1e-9) / 4;
  for (const b of [...belegt, { von: b0, bis: b0 }]) {
    const anfang = viertel(start);
    if (b.von - anfang >= 1 && (!beste || b.von - anfang > beste.bis - beste.von)) beste = { von: anfang, bis: b.von };
    start = Math.max(start, b.bis);
  }
  if (beste) {
    bloecke.push({
      id: "luecke",
      art: "luecke",
      titel: `Frei von ${uhrText(beste.von)} bis ${uhrText(beste.bis)} Uhr`,
      unter: vorschlag ? `Lernrunde ${vorschlag.fach} einplanen, etwa ${minutenWort(vorschlag.minuten)}` : "Zeit für Liegengebliebenes",
      fachId: null,
      von: beste.von,
      bis: beste.bis,
      vorbei: false,
      spur: 0,
      spuren: 1,
    });
  }
  return bloecke.sort((a, b) => a.von - b.von);
}

/** Lage der Jetzt-Linie in Stunden, null außerhalb des Rahmens */
export function jetztStunde(jetzt: Date): number | null {
  const s = Number(berlinUhrzeit(jetzt).slice(0, 2)) + Number(berlinUhrzeit(jetzt).slice(3)) / 60;
  return s >= TAGESPLAN.von && s <= TAGESPLAN.bis ? s : null;
}

/** „Diese Woche 4 Stunden 10 Minuten gelernt, 40 Minuten mehr als letzte.“ */
export function wochenRueckblick(sessions: { start: string; dauer_minuten: number }[], jetzt: Date): string {
  const diese = minutenDieseWoche(sessions, jetzt);
  const letzte = minutenDieseWoche(sessions, new Date(jetzt.getTime() - 7 * 86_400_000));
  if (!diese && !letzte) return "Diese Woche noch nichts gelernt.";
  const satz = diese ? `Diese Woche ${dauerLang(diese, true)} gelernt` : "Diese Woche noch nichts gelernt";
  if (!letzte) return `${satz}.`;
  const diff = diese - letzte;
  if (diff === 0) return `${satz}, genauso viel wie letzte.`;
  return `${satz}, ${dauerLang(Math.abs(diff), true)} ${diff > 0 ? "mehr" : "weniger"} als letzte.`;
}

/** Dateien zum Fach von „Jetzt dran“, sonst die zuletzt geöffneten (Rückfall ohne neues Feld) */
export function dazuOffen<T extends { fach_id: string | null }>(dateien: T[], fachId: string | null, max = 3): { titel: string; dateien: T[] } {
  const passend = fachId ? dateien.filter((x) => x.fach_id === fachId) : [];
  return passend.length ? { titel: "Dazu offen", dateien: passend.slice(0, max) } : { titel: "Zuletzt offen", dateien: dateien.slice(0, max) };
}

/** Stunden als Kommazahl in Berlin */
const stundeVon = (jetzt: Date) => Number(berlinUhrzeit(jetzt).slice(0, 2)) + Number(berlinUhrzeit(jetzt).slice(3)) / 60;

/** Fachkürzel aus dem Namen (kein eigenes Feld): „Klinische Psychologie“ KP, „Methodenlehre“ ME */
export function fachKuerzel(name: string | null | undefined): string {
  const woerter = (name ?? "").split(/[\s-]+/).filter((w) => /^\p{L}/u.test(w) && w.length > 2);
  if (woerter.length >= 2) return (woerter[0][0] + woerter[1][0]).toUpperCase();
  const w = woerter[0] ?? (name ?? "").trim();
  return w.slice(0, 2).toUpperCase() || "?";
}

/** Fenster von „Dein Tag“ (Entwurf 6.12.): heute ab eine Stunde vor jetzt, nur volle Stunden, mindestens bis 20 Uhr */
export function planFenster(jetzt: Date | null, ereignisse: { von: number; bis: number }[] = []): { von: number; bis: number } {
  if (!jetzt) return TAGESPLAN;
  let von = Math.min(20, Math.max(6, Math.floor(stundeVon(jetzt)) - 1));
  // Ein Termin, der vor dem Fenster beginnt und hineinreicht, wird nicht abgeschnitten: das Fenster beginnt mit ihm (Didi 11.12.)
  const angeschnitten = ereignisse.filter((e) => e.von < von && e.bis > von).map((e) => Math.floor(e.von));
  if (angeschnitten.length) von = Math.max(6, Math.min(von, ...angeschnitten));
  return { von, bis: Math.min(24, Math.max(20, von + 5)) };
}

/** Restzeit bis zur Frist: „2 Std. 9 Min.“; in der letzten Stunde „48:12“ und tickend; vorbei null */
export function restZeit(faellig: string, jetzt: Date): { text: string; tickt: boolean } | null {
  const ms = new Date(faellig).getTime() - jetzt.getTime();
  if (ms <= 0) return null;
  if (ms < 3_600_000) {
    const s = Math.floor(ms / 1000);
    return { text: `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`, tickt: true };
  }
  const min = Math.floor(ms / 60_000);
  const h = Math.floor(min / 60);
  const m = min % 60;
  return { text: m ? `${h} Std. ${m} Min.` : `${h} Std.`, tickt: false };
}

/** Unterzeile unter dem Satz: der nächste Termin heute; leer, wenn heute gar keiner war (der Satz sagt es dann schon) */
export function naechsterTermin(heute: Ereignis[], jetzt: Date): string {
  const s = stundeVon(jetzt);
  const termine = heute.filter((e) => e.art !== "frist");
  const n = termine.filter((e) => e.von > s).sort((a, b) => a.von - b.von)[0];
  if (!n) return termine.length ? "Heute kein Termin mehr." : "";
  return `Als Nächstes: ${n.titel} um ${uhrText(n.von).replace(/^(\d+)$/, "$1 Uhr")}${n.ort ? `, ${n.ort}` : ""}.`;
}

/**
 * Mensa als Vorschlag (Variante A, Didi 6.12.): eine leise Zeile in der ersten freien halben Stunde zwischen 11 und 14 Uhr,
 * nur heute, nur mit Speiseplan. Öffnungszeiten kennt der Speiseplan nicht, darum steht keine Uhrzeit dabei.
 */
export function mensaZeile(
  plan: Block[],
  mensa: { mensa: string; heute: boolean; gerichte: { name: string; preis: number | null }[] } | null,
  jetzt: Date | null,
): { von: number; text: string } | null {
  if (!mensa?.heute || !mensa.gerichte.length || !jetzt) return null;
  const belegt = plan.filter((b) => b.art !== "luecke" && !b.ausgefallen).sort((a, b) => a.von - b.von);
  let start = Math.max(11, Math.ceil(stundeVon(jetzt) * 4) / 4);
  for (const b of [...belegt, { von: 14, bis: 14 }]) {
    if (b.bis <= start) continue;
    if (Math.min(b.von, 14) - start >= 0.5) {
      const g = mensa.gerichte[0];
      const preis = g.preis === null ? "" : ` ${g.preis.toFixed(2).replace(".", ",")}`;
      return { von: start, text: `Mittag: ${mensa.mensa}, ${g.name}${preis}` };
    }
    start = Math.max(start, b.bis);
    if (start >= 13.5) break;
  }
  return null;
}

/** Lernstand je Prüfung mit der Dosis von heute: „62 % sitzen. Heute 24 Karten, etwa 8 Min.“ */
export function mitDosis(spalten: Pruefungsspalte[], sitzt: Map<string, { sitzt: number; gesamt: number }>): Pruefungsspalte[] {
  return spalten.map((x) => {
    const s = x.fachId ? sitzt.get(x.fachId) : undefined;
    if (!s?.gesamt) return { ...x, dosis: null };
    const heute = x.faellig ? ` Heute ${x.faellig === 1 ? "1 Karte" : `${x.faellig} Karten`}, etwa ${kartenMinuten(x.faellig)} Min.` : " Heute ist nichts fällig.";
    return { ...x, dosis: `${Math.round(x.anteil * 100)} % sitzen.${heute}` };
  });
}

export type VierzehnTag = { datum: string; kurz: string; wochenende: boolean; eintraege: { id: string; titel: string; fachId: string | null; zeit: string; pruefung: boolean }[] };

/** Nächste Tage ab morgen (im Hub 10, Aufgabe 19): Fristen und Prüfungen je Tag, dazu die Überschrift „4 Fristen und eine Klausur“ */
export function vierzehnTage(d: { deadlines: Frist[]; pruefungen: Pruefung[] }, jetzt: Date, anzahl = 10): { tage: VierzehnTag[]; satz: string } {
  const heute = berlinDatum(jetzt);
  const tage: VierzehnTag[] = [];
  for (let i = 1; i <= anzahl; i++) {
    const t = new Date(jetzt.getTime() + i * 86_400_000);
    const wt = new Intl.DateTimeFormat("de-DE", { ...mitTz, weekday: "short" }).format(t).replace(".", "");
    tage.push({ datum: berlinDatum(t), kurz: `${wt} ${Number(berlinDatum(t).slice(8))}.`, wochenende: wt === "Sa" || wt === "So", eintraege: [] });
  }
  const tag = (iso: string) => tage.find((x) => x.datum === berlinDatum(new Date(iso)));
  let fristen = 0;
  let klausuren = 0;
  for (const f of hauptfristen(d.deadlines)) {
    const t = tag(f.faellig_am);
    if (!t || berlinDatum(new Date(f.faellig_am)) === heute) continue;
    fristen++;
    t.eintraege.push({ id: f.id, titel: f.titel, fachId: f.fach_id, zeit: berlinUhrzeit(new Date(f.faellig_am)), pruefung: false });
  }
  for (const p of anstehend(d.pruefungen, jetzt)) {
    const t = tag(p.datum);
    if (!t) continue;
    klausuren++;
    t.eintraege.push({ id: p.id, titel: p.titel, fachId: p.fach_id, zeit: berlinUhrzeit(new Date(p.datum)), pruefung: true });
  }
  for (const t of tage) t.eintraege.sort((a, b) => a.zeit.localeCompare(b.zeit));
  const teile = [fristen ? (fristen === 1 ? "eine Frist" : `${zahlwort(fristen)} Fristen`) : "", klausuren ? (klausuren === 1 ? "eine Klausur" : `${zahlwort(klausuren)} Klausuren`) : ""].filter(Boolean);
  return { tage, satz: teile.length ? `ab morgen: ${teile.join(" und ")}` : "ab morgen nichts mit Frist" };
}
