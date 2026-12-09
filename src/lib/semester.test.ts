import { test } from "node:test";
import assert from "node:assert/strict";
import {
  archivGruppen,
  archivVorschlag,
  fachSemester,
  istKennung,
  kennungWert,
  naechstesSemester,
  semesterFuerNeuesFach,
  semesterName,
  semesterStand,
  semesterZu,
  standardTermine,
  type SemesterTermine,
} from "./semester.ts";

test("Semester: welches Semester läuft (Uni, FH, Schweiz)", () => {
  assert.equal(semesterZu("2026-11-17", "uni", "DE"), "2026W");
  assert.equal(semesterZu("2027-02-10", "uni", "DE"), "2026W");
  assert.equal(semesterZu("2027-05-01", "uni", "DE"), "2027S");
  assert.equal(semesterZu("2026-09-15", "fh", "DE"), "2026W");
  assert.equal(semesterZu("2026-09-15", "uni", "DE"), "2026S");
  assert.equal(semesterZu("2027-03-10", "fh", "DE"), "2027S");
  assert.equal(semesterZu("2026-09-01", "uni", "CH"), "2026W");
  assert.equal(naechstesSemester("2026W"), "2027S");
  assert.equal(semesterName("2026W", "DE", true), "WiSe 2026/27");
  assert.equal(semesterName("2027S", "CH"), "Frühjahrssemester 2027");
});

test("Semester: Standardtermine liegen auf Montag/Freitag und passen zur Hochschulart", () => {
  const uni = standardTermine("2026W", "uni", "DE");
  const fh = standardTermine("2026W", "fh", "DE");
  assert.equal(new Date(`${uni.vorlesung_beginn}T00:00:00Z`).getUTCDay(), 1);
  assert.equal(new Date(`${uni.vorlesung_ende}T00:00:00Z`).getUTCDay(), 5);
  assert.ok(uni.vorlesung_beginn.startsWith("2026-10"));
  assert.ok(uni.vorlesung_ende.startsWith("2027-02"));
  assert.ok(fh.vorlesung_beginn.startsWith("2026-09"));
  assert.ok(fh.vorlesung_ende.startsWith("2027-01"));
  assert.ok(uni.pruefung_beginn! > uni.vorlesung_ende);
});

test("Semester: Vorlesungswoche und Phase", () => {
  const t = { semester: "2026W", vorlesung_beginn: "2026-10-12", vorlesung_ende: "2027-02-05", pruefung_beginn: "2027-02-08", pruefung_ende: "2027-02-26", rueckmeldung_bis: null };
  assert.deepEqual(semesterStand(t, "2026-10-12").woche, 1);
  assert.deepEqual(semesterStand(t, "2026-11-17").woche, 6);
  assert.equal(semesterStand(t, "2026-10-01").phase, "vor_beginn");
  assert.equal(semesterStand(t, "2027-02-10").phase, "pruefungen");
  assert.equal(semesterStand(t, "2027-03-10").phase, "vorlesungsfrei");
  assert.equal(semesterStand(t, "2027-01-01").tageBisPruefungen, 38);
});

// --- Paket 7: Semester archivieren ---

const winter: SemesterTermine = {
  semester: "2026W",
  vorlesung_beginn: "2026-10-12",
  vorlesung_ende: "2027-02-05",
  pruefung_beginn: "2027-02-08",
  pruefung_ende: "2027-02-26",
  rueckmeldung_bis: null,
};
const fach = (id: string, erstellt_am: string, semester_kennung: string | null = null) => ({ id, erstellt_am, semester_kennung });

test("Archiv: Kennung prüfen und ordnen", () => {
  assert.ok(istKennung("2026W"));
  assert.ok(!istKennung("2026"));
  assert.ok(!istKennung("2026w"));
  assert.ok(!istKennung(null));
  assert.ok(kennungWert("2026S") < kennungWert("2026W"));
  assert.ok(kennungWert("2026W") < kennungWert("2027S"));
});

test("Archiv: Semester eines Fachs aus Kennung oder Anlegedatum (Berliner Zeit)", () => {
  assert.equal(fachSemester(fach("a", "2026-10-20T10:00:00Z", "2027S"), "uni", "DE"), "2027S");
  assert.equal(fachSemester(fach("a", "2026-10-20T10:00:00Z"), "uni", "DE"), "2026W");
  assert.equal(fachSemester(fach("a", "2027-01-15T10:00:00Z", "kaputt"), "uni", "DE"), "2026W");
  assert.equal(fachSemester(fach("a", "2026-09-15T10:00:00Z"), "fh", "DE"), "2026W");
});

test("Archiv: im September angelegt zählt schon zum Wintersemester", () => {
  // semesterZu sagt für den 15.09. noch Sommersemester, dessen Vorlesungen sind aber vorbei
  assert.equal(semesterFuerNeuesFach("2026-09-15", "uni", "DE"), "2026W");
  assert.equal(semesterFuerNeuesFach("2026-06-01", "uni", "DE"), "2026S");
  assert.equal(semesterFuerNeuesFach("2026-11-01", "uni", "DE"), "2026W");
  // nach dem letzten Vorlesungstag im Februar: schon das Sommersemester
  assert.equal(semesterFuerNeuesFach("2027-02-20", "uni", "DE"), "2027S");
  // Letzter Vorlesungstag im Sommer ist Fr 17.07.: 21:30 UTC ist in Berlin noch der 17., 22:30 UTC schon der 18.
  assert.equal(fachSemester(fach("a", "2026-07-17T21:30:00Z"), "uni", "DE"), "2026S");
  assert.equal(fachSemester(fach("a", "2026-07-17T22:30:00Z"), "uni", "DE"), "2026W");
});

test("Archiv: Vorschlag erst nach dem letzten Vorlesungstag (Entscheidung 3.3)", () => {
  const faecher = [fach("m1", "2026-10-01T10:00:00Z"), fach("st", "2026-10-02T10:00:00Z")];
  assert.equal(archivVorschlag(faecher, winter, "2027-02-05", "uni", "DE"), null);
  const v = archivVorschlag(faecher, winter, "2027-02-06", "uni", "DE");
  assert.equal(v?.kennung, "2026W");
  assert.deepEqual(v?.faecher.map((f) => f.id), ["m1", "st"]);
});

test("Archiv: älteres Semester zuerst, weitergeführte Fächer zählen zum neuen", () => {
  const sommer: SemesterTermine = { ...winter, semester: "2027S", vorlesung_beginn: "2027-04-12", vorlesung_ende: "2027-07-16" };
  const faecher = [
    fach("alt", "2026-05-01T10:00:00Z"),
    fach("m1", "2026-10-01T10:00:00Z"),
    fach("m2", "2026-10-01T10:00:00Z", "2027S"),
  ];
  assert.equal(archivVorschlag(faecher, sommer, "2027-05-01", "uni", "DE")?.kennung, "2026S");
  const ohneAlt = faecher.slice(1);
  const v = archivVorschlag(ohneAlt, sommer, "2027-05-01", "uni", "DE");
  assert.equal(v?.kennung, "2026W");
  assert.deepEqual(v?.faecher.map((f) => f.id), ["m1"]);
  // m2 läuft im Sommer weiter: kein Vorschlag, solange dort Vorlesungen sind
  assert.equal(archivVorschlag([faecher[2]], sommer, "2027-05-01", "uni", "DE"), null);
});

test("Archiv: Gruppen nach Semester, neuestes zuerst", () => {
  const g = archivGruppen([fach("a", "2026-05-01T10:00:00Z"), fach("b", "2026-11-01T10:00:00Z"), fach("c", "2026-06-01T10:00:00Z")], "uni", "DE");
  assert.deepEqual(g.map((x) => [x.kennung, x.faecher.map((f) => f.id)]), [["2026W", ["b"]], ["2026S", ["a", "c"]]]);
  assert.deepEqual(archivGruppen([], "uni", "DE"), []);
});
