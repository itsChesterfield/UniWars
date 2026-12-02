"use server";

import { materialPapierkorb } from "@/app/(hubs)/dateiablage/workflow-actions";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { persoenlichKontext, themenAktualisieren } from "@/lib/ki/gedaechtnis-server";
import { KiEingabe, KiFehler, KiLimitErreicht } from "@/lib/ki/fehler";
import { alsFehler, kiNutzer, textHeuteGenutzt, textVoraussetzungen, type KiErgebnis } from "@/lib/ki/server";
import { kiLimits } from "@/lib/ki/limits";
import { materialLaden, mitBuchung, quizErzeugen, type QuellAuswahl, type QuellInfo } from "@/lib/ki/quiz-server";
import { createClientMitToken, type TokenClient } from "@/lib/supabase/token-client";
import {
  alsKarte,
  bewertungLesen,
  bewertungPrompt,
  einstellungenLesen,
  fragenLesen,
  schwaechen,
  versuchAntwortenLesen,
  type Bewertung,
  type QuizEinstellungen,
  type QuizFrage,
} from "@/lib/ki/quiz";
import type { Json } from "@/lib/supabase/types";

function auswahlPruefen(roh: unknown): QuellAuswahl[] {
  return (Array.isArray(roh) ? roh : [])
    .filter((q): q is QuellAuswahl => !!q && typeof q === "object" && ((q as QuellAuswahl).art === "pdf" || (q as QuellAuswahl).art === "notiz") && typeof (q as QuellAuswahl).id === "string")
    .slice(0, 30);
}

type Material = Awaited<ReturnType<typeof materialLaden>>;

/**
 * Schreibt die Fragen nach der Antwort (after(), ohne Cookies → Token-Client) und aktualisiert
 * das Quiz. Bei Fehler bleibt eine Nutzermeldung in der Zeile stehen.
 */
async function quizImHintergrund(opts: {
  token: string;
  userId: string;
  quizId: string;
  material: Material;
  einstellungen: QuizEinstellungen;
  fachId: string | null;
  titelWunsch: string;
  titelVorab: string;
}) {
  const db: TokenClient = createClientMitToken(opts.token);
  try {
    const { fragen, titel } = await mitBuchung(db, opts.userId, "quiz", "stark", async (anfrage) => {
      const persoenlich = await persoenlichKontext(db, opts.material.fachName ?? "", opts.fachId).catch(() => "");
      return quizErzeugen(anfrage, { info: opts.material.info, text: opts.material.text }, opts.einstellungen, [], persoenlich);
    });
    const titel2 = (opts.titelWunsch || titel || opts.titelVorab).slice(0, 200);
    const { error } = await db.from("quiz").update({ fragen: fragen as unknown as Json, titel: titel2, status: "fertig", fehler: null }).eq("id", opts.quizId);
    if (error) throw new Error(error.message);
  } catch (err) {
    const meldung = err instanceof KiFehler ? err.nutzerMeldung : "Das Quiz ließ sich nicht erstellen. Bitte versuch es noch einmal.";
    if (!(err instanceof KiFehler)) console.error("[ki] quiz", err instanceof Error ? err.message : err);
    await db.from("quiz").update({ status: "fehler", fehler: meldung.slice(0, 500) }).eq("id", opts.quizId);
  }
  // Kein revalidatePath hier: läuft nach der Antwort; die Liste lädt per router.refresh() alle 4 s nach.
}

/**
 * Neues Quiz aus PDFs/Notizen oder einem ganzen Fach (stärkstes Modell). Material wird synchron
 * geladen (Eingabefehler sofort, ohne Buchung); die Fragen entstehen danach im Hintergrund.
 */
export async function quizErstellen(eingabe: {
  quellen: QuellAuswahl[];
  fachId: string | null;
  einstellungen: unknown;
  titel?: string;
}): Promise<KiErgebnis<{ id: string }>> {
  try {
    const { supabase, userId } = await kiNutzer();
    const einstellungen = einstellungenLesen(eingabe.einstellungen);
    const fachId = typeof eingabe.fachId === "string" && eingabe.fachId ? eingabe.fachId : null;
    await textVoraussetzungen(supabase, userId);
    await limitPruefen(supabase);
    const material = await materialLaden(supabase, userId, auswahlPruefen(eingabe.quellen), fachId);
    const token = await zugriffsToken(supabase);
    const titelVorab = (eingabe.titel?.trim() || (material.fachName ? `Quiz ${material.fachName}` : "Quiz")).slice(0, 200);
    const { data, error } = await supabase
      .from("quiz")
      .insert({
        user_id: userId,
        titel: titelVorab,
        fach_id: fachId,
        quellen: material.info as unknown as Json,
        fragen: [] as unknown as Json,
        einstellungen: einstellungen as unknown as Json,
        status: "in_bearbeitung",
        gestartet_am: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    after(() => quizImHintergrund({ token, userId, quizId: data.id, material, einstellungen, fachId, titelWunsch: eingabe.titel?.trim() || "", titelVorab }));
    revalidatePath("/karteikarten");
    return { ok: true, daten: { id: data.id } };
  } catch (err) {
    return alsFehler(err);
  }
}

/** Fehlgeschlagenes Quiz noch einmal erstellen (gleiche Quellen und Einstellungen). */
export async function quizNochmal(quizId: string): Promise<KiErgebnis<{ id: string }>> {
  try {
    const { supabase, userId } = await kiNutzer();
    const { data: quiz } = await supabase.from("quiz").select("fach_id, quellen, einstellungen, titel").eq("id", quizId).maybeSingle();
    if (!quiz) throw new KiEingabe("Quiz nicht gefunden.");
    await textVoraussetzungen(supabase, userId);
    await limitPruefen(supabase);
    const fachId = quiz.fach_id;
    const einstellungen = einstellungenLesen(quiz.einstellungen);
    const auswahl = ((quiz.quellen ?? []) as unknown as QuellInfo[]).map((q) => ({ art: q.art, id: q.id }));
    const material = await materialLaden(supabase, userId, auswahlPruefen(auswahl), fachId);
    const token = await zugriffsToken(supabase);
    const { error } = await supabase.from("quiz").update({ status: "in_bearbeitung", gestartet_am: new Date().toISOString(), fehler: null }).eq("id", quizId);
    if (error) throw new Error(error.message);
    after(() => quizImHintergrund({ token, userId, quizId, material, einstellungen, fachId, titelWunsch: "", titelVorab: quiz.titel }));
    revalidatePath("/karteikarten");
    return { ok: true, daten: { id: quizId } };
  } catch (err) {
    return alsFehler(err);
  }
}

/** Access-Token für die Arbeit nach der Antwort (after(), wo keine Cookies mehr gelesen werden). */
async function zugriffsToken(supabase: Awaited<ReturnType<typeof kiNutzer>>["supabase"]): Promise<string> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new KiEingabe("Bitte melde dich erneut an.");
  return session.access_token;
}

/** Schon am Tageslimit? Dann sofort melden, statt im Hintergrund ein Fehler-Quiz anzulegen. */
async function limitPruefen(supabase: Awaited<ReturnType<typeof kiNutzer>>["supabase"]): Promise<void> {
  const limit = kiLimits().text.limit;
  if ((await textHeuteGenutzt(supabase)) >= limit) throw new KiLimitErreicht(limit);
}

/** Adaptiv: neue Fragen zu den Themen, bei denen zuletzt Fehler passiert sind */
export async function quizSchwaechenErweitern(quizId: string): Promise<KiErgebnis<{ neu: QuizFrage[] }>> {
  try {
    const { supabase, userId } = await kiNutzer();
    const [{ data: quiz }, { data: versuche }] = await Promise.all([
      supabase.from("quiz").select("id, fach_id, quellen, fragen, einstellungen").eq("id", quizId).maybeSingle(),
      supabase.from("quiz_versuch").select("antworten").eq("quiz_id", quizId).order("erstellt_am", { ascending: false }).limit(5),
    ]);
    if (!quiz) throw new KiEingabe("Quiz nicht gefunden.");
    const fragen = fragenLesen(quiz.fragen);
    const { themen } = schwaechen(fragen, (versuche ?? []).map((v) => ({ antworten: versuchAntwortenLesen(v.antworten) })));
    if (!themen.length) throw new KiEingabe("Du hast noch keine Schwächen, mach erst einen Durchgang.");
    const quellen = ((quiz.quellen ?? []) as unknown as QuellInfo[]).map((q) => ({ art: q.art, id: q.id }));
    const einstellungen = { ...einstellungenLesen(quiz.einstellungen), anzahl: 6 };
    const neu = await mitBuchung(supabase, userId, "quiz", "stark", async (anfrage) => {
      const material = await materialLaden(supabase, userId, quellen, quiz.fach_id);
      const persoenlich = await persoenlichKontext(supabase, themen.join(" "), quiz.fach_id).catch(() => "");
      return (await quizErzeugen(anfrage, material, einstellungen, themen, persoenlich)).fragen;
    });
    const { error } = await supabase
      .from("quiz")
      .update({ fragen: [...fragen, ...neu].slice(0, 120) as unknown as Json })
      .eq("id", quizId);
    if (error) throw new Error(error.message);
    return { ok: true, daten: { neu } };
  } catch (err) {
    return alsFehler(err);
  }
}

/** Freie Antwort von der KI bewerten lassen (schnelles Modell) */
export async function freiBewerten(quizId: string, frageId: string, antwort: string): Promise<KiErgebnis<Bewertung>> {
  try {
    const { supabase, userId } = await kiNutzer();
    const text = String(antwort ?? "").trim();
    if (!text) return { ok: true, daten: { punkte: 0, richtig: false, feedback: "Keine Antwort, schau dir die Musterlösung an." } };
    const { data: quiz } = await supabase.from("quiz").select("fragen").eq("id", quizId).maybeSingle();
    const frage = fragenLesen(quiz?.fragen).find((f) => f.id === frageId);
    if (!frage || frage.typ !== "frei") throw new KiEingabe("Frage nicht gefunden.");
    const bewertung = await mitBuchung(supabase, userId, "quiz_bewertung", "chat", async (anfrage) => {
      const p = bewertungPrompt(frage, text);
      const a = await anfrage({ system: p.system, nutzer: p.nutzer, json: true, temperatur: 0, maxTokens: 600, timeoutMs: 30_000 });
      return bewertungLesen(a.text);
    });
    return { ok: true, daten: bewertung };
  } catch (err) {
    return alsFehler(err);
  }
}

export async function versuchSpeichern(
  quizId: string,
  modus: "alle" | "schwaechen",
  antworten: { frageId: string; punkte: number; antwort?: unknown }[],
): Promise<{ ok: boolean }> {
  const { supabase, userId } = await kiNutzer();
  const sauber = versuchAntwortenLesen(antworten).slice(0, 150);
  const punkte = sauber.reduce((n, a) => n + a.punkte, 0);
  const { error } = await supabase
    .from("quiz_versuch")
    .insert({ user_id: userId, quiz_id: quizId, modus, antworten: sauber as unknown as Json, punkte, max_punkte: sauber.length });
  if (!error) await supabase.from("quiz").update({ geaendert_am: new Date().toISOString() }).eq("id", quizId);
  // Persönliches Modell: Ergebnisse je Thema in den Wissensstand übernehmen (nach der Antwort)
  if (!error && sauber.length) {
    after(async () => {
      const { data: quiz } = await supabase.from("quiz").select("fach_id, fragen").eq("id", quizId).maybeSingle();
      if (!quiz) return;
      const fragen = fragenLesen(quiz.fragen);
      const ergebnisse = sauber.flatMap((a) => {
        const f = fragen.find((x) => x.id === a.frageId);
        return f ? [{ thema: f.thema, punkte: a.punkte, fehler: a.punkte < 1 ? f.frage.slice(0, 160) : null }] : [];
      });
      await themenAktualisieren(supabase, userId, quiz.fach_id, ergebnisse).catch(() => undefined);
    });
  }
  revalidatePath("/karteikarten");
  return { ok: !error };
}

/** Falsch beantwortete Fragen als Karteikarten-Stapel speichern – so landen Schwächen im Wiederholungssystem */
export async function falscheAlsKarten(quizId: string, frageIds: string[]): Promise<KiErgebnis<{ stapelId: string }>> {
  try {
    const { supabase, userId } = await kiNutzer();
    const { data: quiz } = await supabase.from("quiz").select("titel, fach_id, fragen").eq("id", quizId).maybeSingle();
    if (!quiz) throw new KiEingabe("Quiz nicht gefunden.");
    const fragen = fragenLesen(quiz.fragen).filter((f) => frageIds.includes(f.id)).slice(0, 60);
    if (!fragen.length) throw new KiEingabe("Keine Fragen ausgewählt.");
    const { data: stapel, error } = await supabase
      .from("kk_stapel")
      .insert({ user_id: userId, name: `Schwächen: ${quiz.titel}`.slice(0, 120), fach_id: quiz.fach_id })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    const { error: kartenFehler } = await supabase.from("kk_karte").insert(
      fragen.map((f) => {
        const k = alsKarte(f);
        return { user_id: userId, stapel_id: stapel.id, vorderseite: k.vorderseite.slice(0, 2000), rueckseite: k.rueckseite.slice(0, 5000), ki_erzeugt: true };
      }),
    );
    if (kartenFehler) throw new Error(kartenFehler.message);
    revalidatePath("/karteikarten");
    return { ok: true, daten: { stapelId: stapel.id } };
  } catch (err) {
    return alsFehler(err);
  }
}

export async function quizUmbenennen(id: string, titel: string): Promise<{ ok: boolean }> {
  const { supabase } = await kiNutzer();
  const t = titel.trim().slice(0, 200);
  if (!t) return { ok: false };
  const { error } = await supabase.from("quiz").update({ titel: t }).eq("id", id);
  revalidatePath("/karteikarten");
  return { ok: !error };
}

export async function quizLoeschen(id: string): Promise<{ ok: boolean }> {
  try {
    await materialPapierkorb({ art: "quiz", id }, true);
    return { ok: true };
  } catch { return { ok: false }; }
}
