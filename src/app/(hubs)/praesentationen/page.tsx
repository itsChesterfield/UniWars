import { Suspense } from "react";
import { hubFachzuordnungen } from "@/lib/dateiablage/material";
import { createClient } from "@/lib/supabase/server";
import { tabelleFehlt } from "@/lib/hubs/datenbank";
import { Einrichtung } from "@/components/zustand";
import { PraesentationsListe } from "@/components/praesentationen/praesentations-liste";
import { kiKonfiguriert } from "@/lib/ki/anbieter";
import { designLesen, folienLesen } from "@/lib/praesentationen/folien";

export const metadata = { title: "Präsentationen · UniVerse" };

export default async function PraesentationenSeite() {
  const supabase = await createClient();
  const [{ data: liste, error }, { data: faecher }, { data: zuordnungen }] = await Promise.all([
    supabase.from("praesentation").select("id, titel, fach_id, geaendert_am, folien, design").order("geaendert_am", { ascending: false }),
    supabase.from("fach").select("id, name, farbe").eq("aktiv", true).order("erstellt_am", { ascending: true }),
    supabase.from("material_ablage_fach").select("art, material_id, fach_id, ausgeblendet").eq("art", "praesentation"),
  ]);

  if (tabelleFehlt(error)) {
    return <Einrichtung bereich="Präsentationen" />;
  }
  if (error) throw new Error(error.message);

  // Für die Galerie nur die erste Folie und das Design mitgeben, nicht alle Folien
  const eintraege = hubFachzuordnungen(liste ?? [], zuordnungen ?? []).map(({ folien, design, ...p }) => {
    const alle = folienLesen(folien);
    return { ...p, info: `${alle.length} ${alle.length === 1 ? "Folie" : "Folien"}`, ersteFolie: alle[0] ?? null, design: designLesen(design) };
  });

  return (
    <Suspense fallback={null}>
      <PraesentationsListe eintraege={eintraege} faecher={faecher ?? []} kiVerfuegbar={kiKonfiguriert()} />
    </Suspense>
  );
}
