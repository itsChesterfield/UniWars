import { redirect } from "next/navigation";

/** FEA-163: Fächer gibt es nicht mehr als eigene Seite. Bearbeiten über einen Klick aufs Fach im Kalender. */
export default function FaecherSeite() {
  redirect("/termine");
}
