import type { ReactNode } from "react";
import { kiKonfiguriert } from "@/lib/ki/anbieter";
import { EinstellungenKontext } from "@/components/einstellungen/einstellungen-kontext";
import { istAdmin } from "@/lib/admin-server";

/** Am Handy und in schmalen Fenstern steht die Kontextspalte der Einstellungen über dem Inhalt. */
export default async function EinstellungenLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <EinstellungenKontext mobil kiVerfuegbar={kiKonfiguriert()} istAdmin={await istAdmin()} />
      {children}
    </>
  );
}
