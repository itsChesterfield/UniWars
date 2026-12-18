// Supabase Edge Function "vorlesung-push" (Deno), FEA-163 Paket 4.
//
// Wird jede Minute von pg_cron über pg_net aufgerufen (Migration 20261218102405_vorlesung_push.sql) und schickt
// fünf Minuten vor einer Vorlesung eine Push-Nachricht an alle Geräte des Nutzers.
// Die Rechnung (welche Termine, welcher Text) steckt in src/lib/vorlesung-push.ts und ist dort getestet;
// sie wird hier direkt importiert, damit Banner und Push dieselbe Regel nutzen.
//
// Aufruf nur mit dem Header x-push-geheimnis (Secret PUSH_CRON_GEHEIMNIS), ohne Nutzer-JWT:
// bereitstellen mit `supabase functions deploy vorlesung-push --no-verify-jwt`.
// Secrets: PUSH_CRON_GEHEIMNIS, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:…).
// SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY stellt Supabase selbst bereit.

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { aboAbgelaufen, faelligePushes, type PushFach } from "../../../src/lib/vorlesung-push.ts";
import type { BaldReihe } from "../../../src/lib/vorlesung-bald.ts";
import { semesterZu, standardTermine, type Art, type SemesterTermine } from "../../../src/lib/semester.ts";
import type { StatusAusnahme } from "../../../src/lib/termin-status.ts";
import { berlinDatum } from "../../../src/lib/zeit.ts";

type Abo = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string };
type Eintrag = BaldReihe & { user_id: string };
type Fach = PushFach & { user_id: string };
type Hochschule = { id: string; land: string; art: string };

function antwort(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** Vergleich in konstanter Zeit, damit die Antwortzeit nichts über das Geheimnis verrät */
function gleich(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let unterschied = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) unterschied |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return unterschied === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return antwort({ fehler: "Nur POST." }, 405);
  const geheimnis = Deno.env.get("PUSH_CRON_GEHEIMNIS") ?? "";
  if (geheimnis.length < 16 || !gleich(req.headers.get("x-push-geheimnis") ?? "", geheimnis)) {
    return antwort({ fehler: "Nicht erlaubt." }, 401);
  }
  const vapidOeffentlich = Deno.env.get("VAPID_PUBLIC_KEY");
  const vapidPrivat = Deno.env.get("VAPID_PRIVATE_KEY");
  const vapidBetreff = Deno.env.get("VAPID_SUBJECT");
  if (!vapidOeffentlich || !vapidPrivat || !vapidBetreff) return antwort({ fehler: "VAPID fehlt." }, 500);
  webpush.setVapidDetails(vapidBetreff, vapidOeffentlich, vapidPrivat);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const jetzt = new Date();
  const heute = berlinDatum(jetzt);
  const morgen = berlinDatum(new Date(jetzt.getTime() + 86_400_000));

  // 1. Nur Nutzer mit mindestens einem Abo
  const { data: abos, error: aboFehler } = await db.from("push_abo").select("id, user_id, endpoint, p256dh, auth");
  if (aboFehler) return antwort({ fehler: "Abos nicht lesbar." }, 500);
  if (!abos?.length) return antwort({ gesendet: 0 });
  const nutzer = [...new Set((abos as Abo[]).map((a) => a.user_id))];

  // 2. Stundenplan, Fächer, Einzeltage und Hochschule dieser Nutzer
  const [eintraege, faecher, einstellungen] = await Promise.all([
    db.from("stundenplan_eintrag").select("id, user_id, fach_id, tag, start_zeit, raum, ort, besonderheit").in("user_id", nutzer),
    db.from("fach").select("id, user_id, name, aktiv, vorlesungsmodus_fragen").in("user_id", nutzer),
    db.from("settings").select("user_id, hochschule(id, land, art)").in("user_id", nutzer),
  ]);
  if (eintraege.error || faecher.error || einstellungen.error) return antwort({ fehler: "Daten nicht lesbar." }, 500);
  const alleEintraege = (eintraege.data ?? []) as Eintrag[];
  if (!alleEintraege.length) return antwort({ gesendet: 0 });
  const ausnahmen = await db
    .from("stundenplan_ausnahme")
    .select("eintrag_id, datum, ort, besonderheit, start_zeit, end_zeit, datum_neu")
    .in("eintrag_id", alleEintraege.map((e) => e.id))
    // Auch Termine, die von einem anderen Tag auf heute oder morgen verschoben wurden
    .or(`datum.in.(${heute},${morgen}),datum_neu.in.(${heute},${morgen})`);
  if (ausnahmen.error) return antwort({ fehler: "Einzeltage nicht lesbar." }, 500);

  // 3. Semesterzeiten je Hochschule: gepflegte Termine, sonst Richtwerte (wie semesterLage in der App)
  const hochschuleVon = new Map<string, Hochschule>();
  for (const s of (einstellungen.data ?? []) as unknown as { user_id: string; hochschule: Hochschule | null }[]) {
    if (s.hochschule) hochschuleVon.set(s.user_id, s.hochschule);
  }
  const semesterVon = new Map<string, SemesterTermine>();
  for (const hs of new Map([...hochschuleVon.values()].map((h) => [h.id, h])).values()) {
    const art = (hs.art as Art) ?? "sonstige";
    const key = semesterZu(heute, art, hs.land);
    const { data: g } = await db.from("hochschule_semester").select("*").eq("hochschule_id", hs.id).eq("semester", key).maybeSingle();
    semesterVon.set(
      hs.id,
      g
        ? { semester: key, vorlesung_beginn: g.vorlesung_beginn, vorlesung_ende: g.vorlesung_ende, pruefung_beginn: g.pruefung_beginn, pruefung_ende: g.pruefung_ende, rueckmeldung_bis: g.rueckmeldung_bis }
        : standardTermine(key, art, hs.land),
    );
  }

  // 4. Je Nutzer rechnen, Termin vormerken (doppelt sicher über den Primärschlüssel), dann senden
  let gesendet = 0;
  let entfernt = 0;
  for (const id of nutzer) {
    const hs = hochschuleVon.get(id);
    const meine = alleEintraege.filter((e) => e.user_id === id);
    const faellig = faelligePushes(
      {
        eintraege: meine,
        ausnahmen: ((ausnahmen.data ?? []) as StatusAusnahme[]).filter((a) => meine.some((e) => e.id === a.eintrag_id)),
        faecher: ((faecher.data ?? []) as Fach[]).filter((f) => f.user_id === id),
        semester: hs ? semesterVon.get(hs.id) ?? null : null,
      },
      jetzt,
    );
    for (const p of faellig) {
      const { data: neu } = await db
        .from("push_gesendet")
        .upsert({ eintrag_id: p.eintragId, datum: p.datum }, { onConflict: "eintrag_id,datum", ignoreDuplicates: true })
        .select("eintrag_id");
      if (!neu?.length) continue; // schon erinnert, auch von einem gleichzeitigen Lauf
      const nachricht = JSON.stringify(p.nachricht);
      let angekommen = 0;
      let voruebergehend = 0;
      for (const abo of (abos as Abo[]).filter((a) => a.user_id === id)) {
        try {
          await webpush.sendNotification({ endpoint: abo.endpoint, keys: { p256dh: abo.p256dh, auth: abo.auth } }, nachricht, { TTL: 300, urgency: "high" });
          gesendet++;
          angekommen++;
        } catch (err) {
          const status = (err as { statusCode?: number }).statusCode ?? 0;
          if (aboAbgelaufen(status)) {
            await db.from("push_abo").delete().eq("id", abo.id);
            entfernt++;
          } else {
            voruebergehend++;
            console.error("[vorlesung-push] Versand fehlgeschlagen", status);
          }
        }
      }
      // Kam auf keinem Gerät etwas an, nur wegen vorübergehender Fehler (429, 5xx, Netz): Vormerkung freigeben,
      // damit der nächste Lauf es noch einmal versucht, solange der Termin im Fenster liegt
      if (!angekommen && voruebergehend) await db.from("push_gesendet").delete().eq("eintrag_id", p.eintragId).eq("datum", p.datum);
    }
  }

  // Alte Vormerkungen aufräumen: nach dem Versandzeitpunkt, nicht nach dem Datum in der Serie,
  // sonst fiele die Vormerkung eines weit verschobenen Termins sofort weg und er käme mehrmals
  await db.from("push_gesendet").delete().lt("gesendet_am", new Date(jetzt.getTime() - 7 * 86_400_000).toISOString());
  return antwort({ gesendet, entfernt });
});
