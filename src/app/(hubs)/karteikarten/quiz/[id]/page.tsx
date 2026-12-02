import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { QuizSpielen } from "@/components/quiz/quiz-spielen";
import { QuizWarten } from "@/components/quiz/quiz-warten";
import { fragenLesen, quizStatus, versuchAntwortenLesen } from "@/lib/ki/quiz";
import type { QuellInfo } from "@/lib/ki/quiz-server";

export const metadata = { title: "Quiz · UniVerse" };
export const maxDuration = 300;

export default async function QuizSeite({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ modus?: string }> }) {
  const [{ id }, { modus }] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const [{ data: quiz, error }, { data: versuche }] = await Promise.all([
    supabase.from("quiz").select("id, titel, fragen, quellen, status, fehler, gestartet_am").eq("id", id).maybeSingle(),
    supabase.from("quiz_versuch").select("antworten").eq("quiz_id", id).order("erstellt_am", { ascending: false }).limit(10),
  ]);
  if (error?.code === "22P02") notFound(); // keine gültige ID
  if (error) throw new Error(error.message);
  if (!quiz) notFound();
  // Wird noch im Hintergrund erstellt (oder dabei gescheitert): Wartezustand statt leerem Quiz
  const status = quizStatus(quiz);
  if (status !== "fertig") {
    return <QuizWarten titel={quiz.titel} fehler={status === "fehler" ? quiz.fehler || "Das Quiz ließ sich nicht erstellen." : null} />;
  }
  return (
    <QuizSpielen
      quiz={{ id: quiz.id, titel: quiz.titel, fragen: fragenLesen(quiz.fragen), quellen: (Array.isArray(quiz.quellen) ? quiz.quellen : []) as unknown as QuellInfo[] }}
      versuche={(versuche ?? []).map((v) => ({ antworten: versuchAntwortenLesen(v.antworten) }))}
      startModus={modus === "schwaechen" ? "schwaechen" : null}
    />
  );
}
