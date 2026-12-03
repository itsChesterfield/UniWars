import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Database } from "@/lib/supabase/types";
import { hatZugang, wartelisteAktiv, WARTELISTE_PFAD } from "@/lib/warteliste";

/**
 * Supabase für Server Components, Server Actions und Route Handler.
 *
 * Bei aktiver Warteliste prüft jeder Aufruf zusätzlich zum Proxy den Claim „zugang“: Wer angemeldet ist,
 * aber nicht freigeschaltet, landet auf /warteliste und bekommt keinen Client. So bleibt die Sperre
 * auch dann bestehen, wenn ein Proxy-Matcher einen Pfad oder eine Server Action auslässt.
 * Nur Anmelden, Abmelden, Passwort und die Warteliste selbst rufen ohne diese Prüfung auf.
 */
export async function createClient({ zugangPruefen = true }: { zugangPruefen?: boolean } = {}) {
  const cookieStore = await cookies();

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // setAll wird auch aus einer Server Component aufgerufen, die keine
            // Cookies schreiben darf - die Middleware erneuert die Session dann.
          }
        },
      },
    },
  );

  if (zugangPruefen && wartelisteAktiv()) {
    // getClaims prüft die Signatur des Tokens; ein im Cookie veränderter Claim fällt dabei durch.
    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims;
    if (claims?.sub && !hatZugang(claims)) redirect(WARTELISTE_PFAD);
  }

  return supabase;
}
