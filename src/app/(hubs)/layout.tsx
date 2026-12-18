import { kiKonfiguriert } from "@/lib/ki/anbieter";
import { Suspense, type ReactNode } from "react";
import { MaterialBesuch } from "@/components/dateiablage/material-besuch";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { pruefeUndAktualisiereStreak } from "@/lib/streak";
import { Sidebar } from "@/components/sidebar";
import { QuickAdd } from "@/components/quick-add";
import { TerminStatusDialog } from "@/components/termin-status-dialog";
import { AnwesenheitFrage } from "@/components/anwesenheit-frage";
import { NachDemTermin } from "@/components/aufgaben/nach-dem-termin";
import { ausDeadline, ausPruefung } from "@/lib/aufgabe";
import { nachTerminOffen, NACH_TERMIN_HOECHSTENS_TAGE } from "@/lib/erinnerungen";
import { VorlesungsmodusFrage } from "@/components/vorlesungsmodus-frage";
import { semesterLage } from "@/lib/semester-server";
import { berlinDatum, berlinMitternacht } from "@/lib/zeit";
import { SemesterArchivFrage } from "@/components/semester-archiv-frage";
import { anzeigeName } from "@/lib/anzeige-name";
import { profilbildUrl } from "@/lib/profilbild";
import { GeteilteAnsicht } from "@/components/geteilte-ansicht";
import { Kopfleiste } from "@/components/kopfleiste";
import { BereichUebergang } from "@/components/bereich-uebergang";
import { DesignRahmen } from "@/components/design-rahmen";
import { SegmentMarke } from "@/components/bewegung/segment-marke";
import { FokusraumPraesenz } from "@/components/work-station/fokusraum-praesenz";
import { EinstellungenKontext } from "@/components/einstellungen/einstellungen-kontext";
import { TeamUpdateDialog } from "@/components/einstellungen/team-update-dialog";
import { darstellungLesen, symbolleisteLesen } from "@/lib/personalisierung";
import { bilderAnsicht } from "@/lib/hintergrund-server";
import { istAdmin } from "@/lib/admin-server";

// Gemeinsamer Rahmen aller Hubs (Design B3): Symbolleiste, Kopfleiste, eingelassene Arbeitsfläche (ALL-01: nur eingeloggt).
export default async function HubLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const jetzt = new Date();
  const heute = berlinDatum(jetzt);
  const vorbeiAb = berlinMitternacht(heute, -(NACH_TERMIN_HOECHSTENS_TAGE + 1)).toISOString();
  // Schnell erfassen (Knopf, Strg+O) gibt es in der ganzen App – dafür die Auswahllisten laden
  const [
    { data: settingsRoh },
    { data: faecher },
    { data: todos },
    { data: pruefungen },
    { data: benachrichtigungen },
    { data: einladungen },
    { data: vorlesungen },
    { data: ausnahmen },
    { data: anwesenheitHeute },
    { data: abgabenVorbei },
    { data: pruefungenVorbei },
    { data: offeneNoten },
  ] = await Promise.all([
    supabase.from("settings").select("*").eq("user_id", user.id).maybeSingle(),
    supabase.from("fach").select("id, name, farbe, vorlesungsmodus_fragen, erstellt_am, semester_kennung").eq("aktiv", true).order("erstellt_am", { ascending: true }),
    supabase.from("todo").select("id, titel, erledigt, parent_id").eq("erledigt", false).order("erstellt_am", { ascending: true }).limit(200),
    supabase.from("pruefung").select("id, titel").order("datum", { ascending: true }).limit(100),
    // Glocke in der Kopfleiste (Design B3): in allen Bereichen, nicht nur im Zentralen Hub
    supabase.from("benachrichtigung").select("*").order("erstellt_am", { ascending: false }).limit(20),
    supabase.from("einladung").select("*").eq("an_user_id", user.id).eq("status", "OFFEN").order("erstellt_am", { ascending: false }),
    // Befehlspalette: „<Fach>: Vorlesung verwalten“ nur für Fächer mit Stundenplan-Einträgen (FEA-130)
    // Zusätzlich für die Fragen nach der Vorlesung und zum Vorlesungsmodus (FEA-163)
    supabase.from("stundenplan_eintrag").select("id, fach_id, tag, start_zeit, end_zeit, raum, ort, besonderheit").eq("user_id", user.id),
    supabase
      .from("stundenplan_ausnahme")
      // Mit Verschiebungen (neue Uhrzeit, neuer Tag), damit „Vorlesung beginnt bald“ den wirklichen Beginn nimmt
      .select("eintrag_id, datum, ort, besonderheit, start_zeit, end_zeit, datum_neu")
      .or(`datum.in.(${heute},${berlinDatum(berlinMitternacht(heute, 1))}),datum_neu.in.(${heute},${berlinDatum(berlinMitternacht(heute, 1))})`),
    supabase.from("anwesenheit").select("eintrag_id, datum, da").eq("datum", heute),
    // „Nach dem Termin“ (Paket 6): vergangene Hauptabgaben und Prüfungen. Fehlt die Spalte noch (Migration nicht
    // eingespielt), kommt ein Fehler zurück und die Liste bleibt leer.
    supabase
      .from("deadline")
      .select("id, titel, fach_id, faellig_am, typ, erledigt, wiederhol_regel, todo_id, pruefung_id, parent_deadline_id, nachgefragt_fuer")
      .eq("typ", "ABGABE")
      .eq("erledigt", false)
      .is("todo_id", null)
      .is("pruefung_id", null)
      .is("parent_deadline_id", null)
      .gte("faellig_am", vorbeiAb)
      .lte("faellig_am", jetzt.toISOString())
      .limit(20),
    supabase
      .from("pruefung")
      .select("id, titel, fach_id, datum, raum, status, dauer_minuten, nachgefragt_fuer")
      .eq("status", "ANSTEHEND")
      .gte("datum", vorbeiAb)
      .lte("datum", jetzt.toISOString())
      .limit(20),
    supabase.from("note").select("id, deadline_id, pruefung_id").is("wert", null).limit(200),
  ]);
  // Streak und Profilbild-Link gleichzeitig statt nacheinander
  const [settings, avatarUrl, bilder, admin, semester] = await Promise.all([
    settingsRoh ? pruefeUndAktualisiereStreak(supabase, user.id, settingsRoh) : null,
    profilbildUrl(supabase, settingsRoh?.avatar_pfad),
    bilderAnsicht(supabase, settingsRoh, user.id),
    istAdmin(),
    // Banner „Semester vorbei. Fächer archivieren?“ (FEA-163, Paket 7)
    semesterLage(supabase).catch(() => null),
  ]);

  const name = anzeigeName(settings, user);
  const fachName = (id: string | null) => (faecher ?? []).find((f) => f.id === id)?.name ?? null;
  const nachTermin = nachTerminOffen(
    [
      ...(abgabenVorbei ?? []).map((d) => ({ ...ausDeadline(d), nachgefragtFuer: d.nachgefragt_fuer })),
      ...(pruefungenVorbei ?? []).map((p) => ({ ...ausPruefung(p), nachgefragtFuer: p.nachgefragt_fuer })),
    ],
    jetzt,
  ).map((a) => ({
    quelle: a.quelle === "pruefung" ? ("pruefung" as const) : ("deadline" as const),
    id: a.id,
    titel: a.titel,
    fachName: fachName(a.fachId),
    termin: a.fertigBis ?? "",
    offeneNote: (offeneNoten ?? []).some((n) => (a.quelle === "pruefung" ? n.pruefung_id : n.deadline_id) === a.id),
  }));
  const kiVerfuegbar = kiKonfiguriert();
  const theme = settings?.theme ?? "HELL";
  const darstellung = darstellungLesen(settings?.darstellung);
  const symbolleiste = symbolleisteLesen(settings?.symbolleiste);

  return (
    <DesignRahmen theme={theme} darstellung={darstellung} bilder={bilder}>
      <Sidebar userId={user.id} name={name} email={user.email ?? ""} avatarUrl={avatarUrl} theme={theme} symbolleiste={symbolleiste} kiVerfuegbar={kiVerfuegbar} faecher={faecher ?? []} faecherMitVorlesung={[...new Set((vorlesungen ?? []).map((v) => v.fach_id))]} />
      <EinstellungenKontext kiVerfuegbar={kiVerfuegbar} istAdmin={admin} />
      <TeamUpdateDialog />
      <SegmentMarke />
      <Suspense fallback={null}><MaterialBesuch userId={user.id} /></Suspense>
      <div className="arbeitsflaeche">
        <Kopfleiste
          name={name}
          avatarUrl={avatarUrl}
          kiVerfuegbar={kiVerfuegbar}
          theme={theme}
          darstellung={darstellung}
          benachrichtigungen={benachrichtigungen ?? []}
          einladungen={einladungen ?? []}
        />
        <GeteilteAnsicht mainKlasse="dashboard-main hub-main">
          <BereichUebergang>{children}</BereichUebergang>
        </GeteilteAnsicht>
      </div>
      <FokusraumPraesenz name={name} faecher={faecher ?? []} />
      <QuickAdd faecher={faecher ?? []} todos={todos ?? []} pruefungen={pruefungen ?? []} ohneKnopf />
      <TerminStatusDialog />
      <AnwesenheitFrage
        eintraege={(vorlesungen ?? []).filter((v) => (faecher ?? []).some((f) => f.id === v.fach_id))}
        ausnahmen={(ausnahmen ?? []).filter((a) => a.datum === heute)}
        erfasst={anwesenheitHeute ?? []}
        faecher={faecher ?? []}
        serverJetzt={jetzt.toISOString()}
      />
      <NachDemTermin fragen={nachTermin} />
      <VorlesungsmodusFrage
        eintraege={vorlesungen ?? []}
        ausnahmen={ausnahmen ?? []}
        faecher={faecher ?? []}
        semester={semester?.termine ?? null}
        serverJetzt={jetzt.toISOString()}
      />
      <SemesterArchivFrage
        faecher={faecher ?? []}
        termine={semester?.termine ?? null}
        art={semester?.art ?? "sonstige"}
        land={semester?.land ?? "DE"}
        heute={heute}
      />
    </DesignRahmen>
  );
}
