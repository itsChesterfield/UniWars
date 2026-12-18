import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { speiseplan } from "@/lib/mensa-server";
import { semesterLage } from "@/lib/semester-server";
import { semesterName, semesterStand, datumKurz, semesterZu, standardTermine } from "@/lib/semester";
import { berlinDatum, berlinMitternacht } from "@/lib/zeit";
import { anwesenheitAb } from "@/lib/anwesenheit";
import { googleEinrichtungsProbleme } from "@/lib/kalender/google";
import { abgleichNachLadenPlanen } from "@/lib/kalender/anstossen";
import { pruefeUndAktualisiereStreak } from "@/lib/streak";
import { DashboardContent } from "@/components/dashboard-content";
import type { Bereich } from "@/lib/dashboard-bereiche";
import { anzeigeName } from "@/lib/anzeige-name";
import { EINRICHTUNG_COOKIE, einrichtungZeigen, standLesen } from "@/lib/einrichtung";
import { nochmalBei401 } from "@/lib/nochmal-laden";


/**
 * Zentraler Hub: lädt alles und zeigt je nach Bereich die ganze Übersicht oder
 * nur einen Teil als eigene Seite (Termine, Aufgaben, Noten, Fortschritt, Fächer –
 * erreichbar über die Kontextspalte).
 */
export async function DashboardSeite({ bereich }: { bereich: Bereich }) {
  const supabase = await createClient();

  // proxy.ts (Middleware) already ran auth.getUser() for this exact request
  // and refreshed the session cookie, so reading it back here needs no
  // second network round-trip to Supabase.
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user ?? null;

  if (!user) {
    redirect("/login");
  }

  const laden = (signal: AbortSignal) =>
    Promise.all([
      supabase.from("fach").select("*").eq("aktiv", true).order("erstellt_am", { ascending: true }).abortSignal(signal),
      supabase.from("deadline").select("*").order("faellig_am", { ascending: true }).abortSignal(signal),
      supabase.from("todo").select("*").order("erstellt_am", { ascending: true }).abortSignal(signal),
      supabase.from("note").select("*").order("datum", { ascending: false }).abortSignal(signal),
      supabase.from("pruefung").select("*").order("datum", { ascending: true }).abortSignal(signal),
      supabase.from("stundenplan_eintrag").select("*").abortSignal(signal),
      // ECTS aller Fächer, auch archivierter: Die Gesamtnote rechnet mit den ECTS jedes Moduls (lib/noten.ts)
      supabase.from("fach").select("id, ects").abortSignal(signal),
      supabase.from("lern_session").select("*").abortSignal(signal),
      supabase.from("settings").select("*").eq("user_id", user.id).abortSignal(signal).single(),
      supabase
        .from("kalender_verbindung")
        .select("zuletzt_abgeglichen")
        .eq("user_id", user.id)
        .abortSignal(signal)
        .maybeSingle(),
      // Fällige Karteikarten für „Überblick“ und „Wiederholen“. Immer laden: Die Notch wechselt ohne neuen Server-Aufruf.
      supabase.from("kk_karte").select("stapel_id, stapel:stapel_id(name, fach_id)").lte("naechste_abfrage", new Date().toISOString()).limit(1000).abortSignal(signal),
      // Szene „Zuletzt geöffnet“ der Hub-Bühne
      supabase.from("datei").select("id, name, mime_typ, geaendert_am, fach_id").order("geaendert_am", { ascending: false }).limit(6).abortSignal(signal),
      // Klausurphase im Hub: Wissensstand pro Thema (von Studio), für „Stand“ und Tagesplan. Fehlt er, bleibt die Phase ohne Themen.
      supabase.from("ki_thema_stand").select("fach_id, thema, beherrschung, fehlerbild").limit(500).abortSignal(signal),
      // Hub als Schreibtisch (Aufgabe 16c): Lernstand aller Karten je Fach für „x % der Karten sitzen“ (höchstens 1.000)
      supabase.from("kk_karte").select("intervall_tage, stapel:stapel_id(fach_id)").limit(1000).abortSignal(signal),
      // FEA-130: Einzeltage der Unterrichtsblöcke (Ausfall, Online, Gastvortrag). Fehlt die Tabelle noch, gilt die Reihe.
      supabase.from("stundenplan_ausnahme").select("*").abortSignal(signal),
      // FEA-163: erfasste Anwesenheit pro Termin. Fehlt die Tabelle noch, bleibt alles offen.
      supabase.from("anwesenheit").select("eintrag_id, datum, da").abortSignal(signal),
      // FEA-148 Paket 6: ungelesene Inbox-Erinnerung (alle 2 Tage) zeigt einen Punkt an „Aufgaben“. Fehlt die Spalte noch, kein Punkt.
      supabase.from("benachrichtigung").select("id").like("anlass", "inbox-%").eq("gelesen", false).limit(5).abortSignal(signal),
      // FEA-139: Plan-Blöcke für „Dein Tag“ und die Kalenderwoche, ab sieben Tagen zurück. Fehlt die Tabelle noch, bleibt der Plan leer.
      supabase.from("plan_block").select("*").gte("datum", berlinDatum(berlinMitternacht(berlinDatum(), -7))).order("datum").order("von").limit(500).abortSignal(signal),
    ]);
  // Direkt nach dem Erneuern der Anmeldung lehnt Supabase einzelne Abfragen mit 401 ab.
  // Ein zweiter Versuch klappt; ohne ihn fiel der ganze Hub mit einer Fehlerseite aus.
  const [
    { data: faecher, error: faecherError },
    { data: deadlines, error: deadlinesError },
    { data: todos, error: todosError },
    { data: notes, error: notesError },
    { data: pruefungen, error: pruefungenError },
    { data: stundenplanEintraege, error: stundenplanError },
    { data: alleFaecherEcts, error: ectsError },
    { data: lernSessions, error: lernSessionError },
    { data: settingsRoh, error: settingsError },
    { data: kalenderVerbindung },
    { data: faelligeKarten },
    { data: zuletztDateien },
    { data: themen },
    { data: kartenStandRoh },
    { data: ausnahmen },
    { data: anwesenheit },
    { data: inboxErinnerungen },
    { data: planBloecke },
  ] = await nochmalBei401(laden);

  const error =
    faecherError ||
    deadlinesError ||
    todosError ||
    notesError ||
    pruefungenError ||
    stundenplanError ||
    ectsError ||
    lernSessionError ||
    settingsError;
  if (error) throw new Error(error.message);

  const settings = await pruefeUndAktualisiereStreak(supabase, user.id, settingsRoh);

  // Einrichtung beim ersten Login: nur neue, leere Konten oder eine laufende Einrichtung
  if (bereich === "uebersicht") {
    const stand = standLesen((await cookies()).get(EINRICHTUNG_COOKIE)?.value);
    const konto = {
      seit: user.created_at,
      faecher: faecher?.length ?? 0,
      aufgaben: (deadlines?.length ?? 0) + (todos?.length ?? 0),
      stundenplan: stundenplanEintraege?.length ?? 0,
      hochschule: Boolean(settings.hochschule_id || settings.hochschule_frei),
      mensa: Boolean(settings.mensa_id),
    };
    if (einrichtungZeigen(stand, konto, new Date())) redirect("/einrichtung");
  }

  const kalenderProbleme = googleEinrichtungsProbleme();
  const kalenderKonfiguriert = kalenderProbleme.length === 0;
  if (kalenderKonfiguriert && kalenderVerbindung && session) {
    abgleichNachLadenPlanen(session.access_token, user.id, kalenderVerbindung.zuletzt_abgeglichen);
  }

  const proStapel = new Map<string, { id: string; name: string; anzahl: number; fachId: string | null }>();
  for (const k of faelligeKarten ?? []) {
    const st = k.stapel as { name?: string; fach_id?: string | null } | null;
    const s = proStapel.get(k.stapel_id) ?? { id: k.stapel_id, name: st?.name ?? "Karteikarten", anzahl: 0, fachId: st?.fach_id ?? null };
    s.anzahl++;
    proStapel.set(k.stapel_id, s);
  }
  const karten = { anzahl: faelligeKarten?.length ?? 0, stapel: [...proStapel.values()].sort((a, b) => b.anzahl - a.anzahl) };

  const username = anzeigeName(settings, user);
  // Alle Bereiche bekommen dieselben Daten: Die Notch blendet nur um (OpenMensa 30 min zwischengespeichert)
  const [mensa, sem, hochschule] = await Promise.all([
    settings.mensa_id ? speiseplan(settings.mensa_id, settings.mensa_name ?? "Mensa") : null,
    settings.hochschule_id ? semesterLage(supabase).catch(() => null) : null,
    // FEA-163 Paket 9: Hochschule und Ort ergänzen die Kartensuche nach dem Raum
    settings.hochschule_id
      ? supabase
          .from("hochschule")
          .select("name, ort")
          .eq("id", settings.hochschule_id)
          .maybeSingle()
          .then(({ data }) => data)
      : null,
  ]);
  const semesterText = sem ? semesterKurz(sem.termine, sem.land) : null;
  const zaehlbeginn = anwesenheitAb(sem?.termine.vorlesung_beginn ?? null, (anwesenheit ?? []).map((a) => a.datum), berlinDatum(new Date()));
  // Rahmen (Symbolleiste, Kopfleiste, Glocke) kommt aus app/(hubs)/layout.tsx und bleibt beim Wechsel stehen
  return (
    <Suspense fallback={null}>
      <DashboardContent
        faecher={faecher ?? []}
        deadlines={deadlines ?? []}
        todos={todos ?? []}
        notes={notes ?? []}
        pruefungen={pruefungen ?? []}
        // Paket 7: Termine archivierter Fächer erscheinen nicht mehr in Kalender und Hub
        stundenplanEintraege={(stundenplanEintraege ?? []).filter((e) => (faecher ?? []).some((f) => f.id === e.fach_id))}
        ausnahmen={ausnahmen ?? []}
        planBloecke={planBloecke ?? []}
        anwesenheit={anwesenheit ?? []}
        anwesenheitAb={zaehlbeginn}
        vorlesungEnde={sem?.termine.vorlesung_ende ?? null}
        pruefungEnde={sem?.termine.pruefung_ende ?? null}
        // Paket 7: Semester-Linie; ohne Hochschule mit den üblichen Zeiten einer Uni in Deutschland
        semesterTermine={sem?.termine ?? standardTermine(semesterZu(berlinDatum(new Date()), "sonstige", "DE"), "sonstige", "DE")}
        ortZusatz={hochschule ? [hochschule.name, hochschule.ort].filter(Boolean).join(", ") : (settings.hochschule_frei ?? null)}
        ectsJeFach={Object.fromEntries((alleFaecherEcts ?? []).map((f) => [f.id, f.ects]))}
        lernSessions={lernSessions ?? []}
        settings={settings}
        username={username}
        userId={user.id}
        kalender={{
          konfiguriert: kalenderKonfiguriert,
          verbunden: Boolean(kalenderVerbindung),
          probleme: kalenderProbleme,
        }}
        karten={karten}
        serverJetzt={new Date().toISOString()}
        bereich={bereich}
        mensa={mensa}
        semester={semesterText}
        dateien={zuletztDateien ?? []}
        themen={themen ?? []}
        inboxErinnerungen={(inboxErinnerungen ?? []).map((b) => b.id)}
        kartenStand={(kartenStandRoh ?? []).map((k) => ({ fachId: (k.stapel as { fach_id?: string | null } | null)?.fach_id ?? null, intervall_tage: k.intervall_tage }))}
      />
    </Suspense>
  );
}

/** Kurzinfo für „Diese Woche“, z. B. „WiSe 2026/27 · Vorlesungswoche 6 von 17“ */
function semesterKurz(t: Parameters<typeof semesterStand>[0], land: string): string {
  const s = semesterStand(t, berlinDatum(new Date()));
  const wann =
    s.phase === "vorlesungen"
      ? `Vorlesungswoche ${s.woche} von ${s.wochen}`
      : s.phase === "vor_beginn"
        ? `Vorlesungen ab ${datumKurz(t.vorlesung_beginn)}`
        : s.phase === "pruefungen"
          ? "Prüfungszeit"
          : "vorlesungsfrei";
  return `${semesterName(t.semester, land, true)}, ${wann}`;
}
