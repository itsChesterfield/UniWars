import { AnmeldeMeldung, AnmeldeRahmen } from "@/components/anmeldung/anmelde-rahmen";
import { WartelisteFormular } from "@/components/warteliste/warteliste-formular";
import { createClient } from "@/lib/supabase/server";
import { hatZugang } from "@/lib/warteliste";
import { logout } from "@/app/logout/actions";

export const metadata = { title: "Warteliste · UniVerse" };

/** Öffentliche Warteliste. Angemeldete Konten ohne Freischaltung landen ebenfalls hier. */
export default async function WartelisteSeite() {
  const supabase = await createClient({ zugangPruefen: false });
  const { data } = await supabase.auth.getClaims();
  const ohneFreischaltung = Boolean(data?.claims?.sub) && !hatZugang(data?.claims);

  return (
    <AnmeldeRahmen>
      <div className="anm-form">
        <h1>Für die Warteliste anmelden</h1>
        <p className="anm-unter">
          UniVerse öffnet gerade nach und nach. Trag deine E-Mail-Adresse ein, dann melden wir uns, sobald du dabei sein kannst.
        </p>

        {ohneFreischaltung && (
          <AnmeldeMeldung
            art="info"
            aktion={
              <form action={logout}>
                <button type="submit" className="link anm-link-knopf">Abmelden</button>
              </form>
            }
          >
            Dein Konto ist noch nicht freigeschaltet. Sobald es so weit ist, kommst du nach der nächsten Anmeldung in die App.
          </AnmeldeMeldung>
        )}

        <WartelisteFormular quelle="warteliste-seite" variante="seite" />
      </div>
    </AnmeldeRahmen>
  );
}
