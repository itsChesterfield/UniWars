/**
 * Eingabe für alles (Aufgabe 17, Schritt 5): eine Zeile wie „Klausur Statistik 4.2. 10 c.t. HS 3“ ohne KI lesen.
 * Erkennt Art, Fach, deutsches Datum, Uhrzeit mit c.t. und s.t., Zeitspanne, Raum und Dauer. Was nicht erkannt wird,
 * bleibt Titel. Die Dauer wird nach Art angenommen und so gekennzeichnet, wenn sie nicht dasteht.
 * Rein und mit fester Uhr testbar; die Palette zeigt das Ergebnis als Chips und legt erst auf Enter an.
 */
import { berlinDatum, berlinMitternacht } from "./zeit.ts";
import { fachKuerzel } from "./hub-tisch.ts";

export type EingabeArt = "PRUEFUNG" | "ABGABE" | "FRIST" | "TERMIN" | "AUFGABE";

export type Erkannt = {
  art: EingabeArt;
  /** Wort, an dem die Art erkannt wurde (null: nichts erkannt, Standard Aufgabe) */
  artWort: string | null;
  fach: { id: string; name: string } | null;
  /** Kalendertag in Berlin, JJJJ-MM-TT */
  datum: string | null;
  /** „Do 4. Feb.“ */
  datumText: string | null;
  /** Minuten ab Mitternacht; bei c.t. schon um 15 Minuten verschoben */
  von: number | null;
  bis: number | null;
  ct: boolean;
  raum: string | null;
  dauer: { minuten: number; angenommen: boolean } | null;
  /** Beginn als ISO-Zeitpunkt (Abgabe ohne Uhrzeit: 23:59), null ohne Datum */
  start: string | null;
  titel: string;
  hinweise: string[];
};

const ARTEN: { woerter: string[]; art: EingabeArt; dauer: number | null }[] = [
  { woerter: ["klausur", "prüfung", "pruefung", "examen", "testat", "nachklausur"], art: "PRUEFUNG", dauer: 90 },
  { woerter: ["abgabe", "abgeben", "hausarbeit", "protokoll", "bericht", "essay", "einreichen"], art: "ABGABE", dauer: null },
  { woerter: ["frist", "rückmeldung", "anmeldung"], art: "FRIST", dauer: null },
  { woerter: ["sprechstunde"], art: "TERMIN", dauer: 30 },
  { woerter: ["vorlesung", "tutorium", "übung", "seminar", "treffen", "termin", "referat", "vl"], art: "TERMIN", dauer: 90 },
];

const MONATE = ["januar", "februar", "märz", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "dezember"];
const MONAT_KURZ: Record<string, number> = { jan: 0, feb: 1, mär: 2, mrz: 2, apr: 3, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, okt: 9, nov: 10, dez: 11 };
const TAGE = [
  ["montag", "Mo"],
  ["dienstag", "Di"],
  ["mittwoch", "Mi"],
  ["donnerstag", "Do"],
  ["freitag", "Fr"],
  ["samstag", "Sa"],
  ["sonntag", "So"],
] as const;

const z2 = (n: number) => String(n).padStart(2, "0");
const isoTag = (j: number, m: number, t: number) => {
  const d = new Date(Date.UTC(j, m, t));
  return `${d.getUTCFullYear()}-${z2(d.getUTCMonth() + 1)}-${z2(d.getUTCDate())}`;
};
const plusTage = (iso: string, n: number) => {
  const [j, m, t] = iso.split("-").map(Number);
  return isoTag(j, m - 1, t + n);
};
const wochentag = (iso: string) => (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7;

const MONAT_ANZEIGE = ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez."];

/** „Do 4. Feb.“, unabhängig von der Intl-Ausgabe des Browsers */
export function datumText(iso: string): string {
  const [, m, t] = iso.split("-").map(Number);
  return `${TAGE[wochentag(iso)][1]} ${t}. ${MONAT_ANZEIGE[m - 1]}`;
}

export const uhr = (min: number) => `${Math.floor(min / 60)}:${z2(min % 60)}`;

/** Ohne Jahr gilt der nächste solche Tag ab heute */
function tagOhneJahr(heute: string, m: number, t: number): string {
  const j = Number(heute.slice(0, 4));
  const kandidat = isoTag(j, m, t);
  return kandidat < heute ? isoTag(j + 1, m, t) : kandidat;
}

export function eingabeLesen(text: string, k: { faecher: { id: string; name: string }[]; jetzt: Date }): Erkannt {
  const heute = berlinDatum(k.jetzt);
  let rest = ` ${text.replace(/\s+/g, " ").trim()} `;
  const weg = (re: RegExp) => {
    const m = rest.match(re);
    if (m && m.index !== undefined) rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`;
    return m;
  };
  const hinweise: string[] = [];

  // Raum zuerst, damit „Raum 1.23“ kein Datum wird
  let raum: string | null = null;
  const r = weg(/\s(HS|Hörsaal|Hoersaal|Raum|SR|Seminarraum|R|S)\s?(\d[\w./-]*)(?=\s)/i);
  if (r) raum = `${r[1]} ${r[2]}`;
  else if (weg(/\s(online|zoom)(?=\s)/i)) raum = "online";

  // Dauer: „90 Min.“, „2 Std.“, „1,5 h“
  let dauer: Erkannt["dauer"] = null;
  const dm = weg(/\s(\d+(?:[.,]\d+)?)\s?(min\.?|minuten|std\.?|stunden?|h)(?=\s)/i);
  if (dm) {
    const n = Number(dm[1].replace(",", "."));
    dauer = { minuten: Math.round(/^m/i.test(dm[2]) ? n : n * 60), angenommen: false };
  }

  // Datum: „4.2.“, „4.2.27“, „04.02.2027“, „4. Februar“, heute, morgen, übermorgen, Wochentag
  let datum: string | null = null;
  let datumRoh = "";
  const merke = (m: RegExpMatchArray, iso: string) => {
    datum = iso;
    datumRoh = m[0].trim();
  };
  const numerisch = rest.match(/\s(\d{1,2})\.(\d{1,2})\.(\d{2,4})?(?=\s)/);
  const benannt = rest.match(new RegExp(`\\s(\\d{1,2})\\.\\s?(${MONATE.join("|")}|${Object.keys(MONAT_KURZ).join("|")})\\.?(\\s\\d{4})?(?=\\s)`, "i"));
  const relativ = rest.match(/\s(heute|morgen|übermorgen|uebermorgen)(?=\s)/i);
  // Lange Namen in beiden Schreibweisen („Freitag“, „freitag“), Kurzformen nur groß
  const gross = (w: string) => `[${w[0].toUpperCase()}${w[0]}]${w.slice(1)}`;
  const tagWort = rest.match(new RegExp(`\\s(?:([Nn]ächsten|[Nn]aechsten|[Kk]ommenden)\\s)?(${TAGE.map((t) => gross(t[0])).join("|")}|${TAGE.map((t) => t[1]).join("|")})\\.?(?=\\s)`));
  if (numerisch) {
    const [, t, m, j] = numerisch;
    const jahr = j ? (j.length === 2 ? 2000 + Number(j) : Number(j)) : null;
    merke(numerisch, jahr ? isoTag(jahr, Number(m) - 1, Number(t)) : tagOhneJahr(heute, Number(m) - 1, Number(t)));
    weg(/\s(\d{1,2})\.(\d{1,2})\.(\d{2,4})?(?=\s)/);
  } else if (benannt) {
    const w = benannt[2].toLowerCase();
    const m = MONATE.indexOf(w) >= 0 ? MONATE.indexOf(w) : MONAT_KURZ[w];
    merke(benannt, benannt[3] ? isoTag(Number(benannt[3]), m, Number(benannt[1])) : tagOhneJahr(heute, m, Number(benannt[1])));
    rest = rest.replace(benannt[0], " ");
  } else if (relativ) {
    const w = relativ[1].toLowerCase();
    merke(relativ, plusTage(heute, w === "heute" ? 0 : w === "morgen" ? 1 : 2));
    rest = rest.replace(relativ[0], " ");
  } else if (tagWort) {
    // Kurzformen nur großgeschrieben („Do“), damit „so“ und „da“ im Satz kein Datum werden
    const i = TAGE.findIndex((t) => t[0] === tagWort[2].toLowerCase() || t[1] === tagWort[2]);
    if (i >= 0) {
      const abstand = (i - wochentag(heute) + 7) % 7 || (tagWort[1] ? 7 : 0);
      merke(tagWort, plusTage(heute, abstand));
      rest = rest.replace(tagWort[0], " ");
    }
  }

  // Uhrzeit: mit Kennzeichen (Uhr, c.t., s.t., „um“, hh:mm, Spanne) oder als nackte Stunde direkt hinter dem Datum
  let von: number | null = null;
  let bis: number | null = null;
  let ct = false;
  const ZEIT = String.raw`(\d{1,2})(?:[:.](\d{2}))?`;
  const KENN = String.raw`(\s?uhr)?(\s?(?:c\.\s?t\.|ct|s\.\s?t\.))?`;
  const spanne = weg(new RegExp(String.raw`\s(?:um\s|von\s)?${ZEIT}\s?(?:uhr\s?)?(?:-|–|bis)\s?${ZEIT}${KENN}(?=\s)`, "i"));
  const einzeln = spanne ? null : rest.match(new RegExp(String.raw`\s(um\s)?${ZEIT}${KENN}(?=\s)`, "gi"));
  const minuten = (h: string, m?: string) => Number(h) * 60 + (m ? Number(m) : 0);
  if (spanne) {
    von = minuten(spanne[1], spanne[2]);
    bis = minuten(spanne[3], spanne[4]);
    ct = /c/i.test(spanne[6] ?? "");
  } else if (einzeln) {
    for (const roh of einzeln) {
      const m = roh.match(new RegExp(String.raw`\s(um\s)?${ZEIT}${KENN}`, "i"));
      if (!m) continue;
      const markiert = Boolean(m[1] || m[4] || m[5] || (m[3] && roh.includes(":")));
      const amDatum = Boolean(datumRoh) && text.includes(`${datumRoh} ${roh.trim()}`);
      if (!markiert && !(amDatum && Number(m[2]) >= 7 && Number(m[2]) <= 22 && !m[3])) continue;
      if (Number(m[2]) > 23) continue;
      von = minuten(m[2], m[3]);
      ct = /c/i.test(m[5] ?? "");
      rest = rest.replace(roh, " ");
      break;
    }
  }
  // Akademisches Viertel: c.t. beginnt eine Viertelstunde später und endet eine früher
  if (von !== null && ct) {
    hinweise.push(`c.t.: Beginn ${uhr(von + 15)}, eine Viertelstunde nach ${uhr(von)}.`);
    von += 15;
    if (bis !== null) bis -= 15;
  }

  // Art, auch in Komposita („Statistikklausur“)
  const klein = rest.toLocaleLowerCase("de-DE");
  let art: EingabeArt = "AUFGABE";
  let artWort: string | null = null;
  let artDauer: number | null = null;
  for (const a of ARTEN) {
    const w = a.woerter.find((x) => (x === "vl" ? / vl /.test(klein) : klein.includes(x)));
    if (w) {
      art = a.art;
      artWort = w;
      artDauer = a.dauer;
      break;
    }
  }

  // Fach: ganzer Name, Wortanfang ab vier Buchstaben, im Kompositum, oder Kürzel in Großbuchstaben
  let fach: Erkannt["fach"] = null;
  const woerter = rest.trim().split(" ").filter(Boolean);
  for (const f of k.faecher) {
    const name = f.name.toLocaleLowerCase("de-DE");
    const teile = name.split(/[\s-]+/).filter((w) => w.length >= 4);
    const kuerzel = fachKuerzel(f.name);
    const treffer = woerter.find((w) => {
      const l = w.toLocaleLowerCase("de-DE");
      return (
        (w === kuerzel && w.length === 2) ||
        teile.some((t) => (l.length >= 4 && t.startsWith(l)) || (t.length >= 5 && l.includes(t)))
      );
    });
    if (klein.includes(name) || treffer) {
      fach = { id: f.id, name: f.name };
      if (treffer === kuerzel) rest = rest.replace(` ${kuerzel} `, ` ${f.name} `);
      break;
    }
  }

  if (!dauer && artDauer) {
    dauer = { minuten: artDauer, angenommen: true };
    if (von !== null && bis === null) hinweise.push(`Dauer ${artDauer} Min. angenommen.`);
  }
  if (von !== null && bis !== null) dauer = { minuten: Math.max(0, bis - von), angenommen: false };
  if (von !== null && bis === null && dauer && art !== "ABGABE" && art !== "FRIST") bis = von + dauer.minuten;

  const titel =
    rest
      .replace(/\s(am|um|im|in|bis|von)(?=\s*$)/gi, " ")
      .replace(/^\s*(am|um)\s/i, " ")
      .replace(/\s+/g, " ")
      .trim() || [artWort ? artWort[0].toUpperCase() + artWort.slice(1) : "", fach?.name ?? ""].join(" ").trim();

  const d: string | null = datum;
  const start = d ? new Date(berlinMitternacht(d).getTime() + (von ?? (art === "ABGABE" || art === "FRIST" || art === "AUFGABE" ? 23 * 60 + 59 : 0)) * 60_000).toISOString() : null;

  return { art, artWort, fach, datum: d, datumText: d ? datumText(d) : null, von, bis, ct, raum, dauer, start, titel, hinweise };
}

/** Text auf dem Knopf in der Palette: „Klausur Statistik anlegen“ */
export const anlegenText = (e: Erkannt) => `${e.titel} anlegen`;

/** Die Palette zeigt „Erkannt“ erst bei erkannter Art oder erkanntem Datum, sonst bleibt sie Suche */
export const erkanntZeigen = (e: Erkannt) => Boolean(e.artWort || e.datum);

const ART_NAME: Record<EingabeArt, string> = { PRUEFUNG: "Prüfung", ABGABE: "Abgabe", FRIST: "Frist", TERMIN: "Termin", AUFGABE: "Aufgabe" };

/** Name im Chip „Art“: das getippte Wort bei Prüfung und Termin („Klausur“, „Tutorium“), sonst die Art */
export const artName = (e: Erkannt) =>
  (e.art === "PRUEFUNG" || e.art === "TERMIN") && e.artWort ? e.artWort[0].toUpperCase() + e.artWort.slice(1) : ART_NAME[e.art];

/** Was noch fehlt, damit sich der Eintrag anlegen lässt (null: alles da) */
export function fehlt(e: Erkannt): string | null {
  if ((e.art === "PRUEFUNG" || e.art === "ABGABE") && !e.fach) return "Fach fehlt. Schreib den Namen des Fachs dazu.";
  if (e.art !== "AUFGABE" && !e.start) return "Datum fehlt, zum Beispiel 4.2. oder morgen.";
  return null;
}
