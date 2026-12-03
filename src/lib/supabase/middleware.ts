import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hatZugang, wartelisteAktiv, WARTELISTE_PFAD } from "@/lib/warteliste";

// Ohne Anmeldung erreichbar
const PUBLIC_PATHS = ["/login", "/signup", "/forgot-password", "/auth/", "/datenschutz", "/impressum", "/landing", WARTELISTE_PFAD];
// Bei aktiver Warteliste: angemeldet, aber nicht freigeschaltet, erreicht nur noch diese Pfade
const OHNE_ZUGANG = [WARTELISTE_PFAD, "/landing", "/datenschutz", "/impressum", "/auth/", "/reset-password"];
// Eingeloggte Nutzer werden von hier zum Dashboard geschickt
const NUR_GAESTE = ["/login", "/signup", "/forgot-password"];

export async function updateSession(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const pageRequest = request.method === "GET" || request.method === "HEAD";
  if (pathname === "/landing" && pageRequest) return NextResponse.next();

  const sperre = wartelisteAktiv();
  // Registrieren gibt es bei aktiver Warteliste nicht (die Server Action lehnt zusätzlich selbst ab)
  if (sperre && pathname.startsWith("/signup")) {
    if (!pageRequest) return new NextResponse(null, { status: 403 });
    const wartelisteUrl = request.nextUrl.clone();
    wartelisteUrl.pathname = WARTELISTE_PFAD;
    wartelisteUrl.search = "";
    return NextResponse.redirect(wartelisteUrl);
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getClaims prüft das Token lokal (asymmetrische Signatur, Schlüssel werden zwischengespeichert)
  // statt bei jeder Anfrage den Auth-Server zu fragen – spart pro Seitenwechsel einen Netzwerkweg.
  // Abgelaufene Sitzungen werden dabei wie bisher erneuert und als Cookie zurückgeschrieben.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims?.sub ? data.claims : null;

  // Bestehende Hub-Links sollen auch ohne Sitzung zur Anmeldung führen.
  const opensHub = ["detail", "anordnen", "kalender"].some((key) => searchParams.has(key));
  // Das Warteliste-Formular der Landingpage schickt seine Server Action ebenfalls an „/“.
  const landingAktion = !pageRequest && request.method === "POST" && request.headers.has("next-action");
  if (!user && pathname === "/" && (pageRequest || landingAktion) && !opensHub) {
    const landingUrl = request.nextUrl.clone();
    landingUrl.pathname = "/landing";
    const response = NextResponse.rewrite(landingUrl, {
      headers: { "Cache-Control": "private, no-store" },
    });
    supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
    return response;
  }

  const isPublicPath = PUBLIC_PATHS.some((path) =>
    request.nextUrl.pathname.startsWith(path),
  );

  if (!user && !isPublicPath) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    return NextResponse.redirect(loginUrl);
  }

  // Angemeldet, aber nicht freigeschaltet: Seiten leiten auf die Warteliste,
  // Server Actions (POST) und API-Routen bekommen 403 statt einer Weiterleitung.
  if (sperre && user && !hatZugang(user) && !OHNE_ZUGANG.some((path) => pathname.startsWith(path))) {
    const keineSeite = !pageRequest || pathname.startsWith("/api/");
    const response = keineSeite
      ? new NextResponse(null, { status: 403, headers: { "Cache-Control": "private, no-store" } })
      : (() => {
          const wartelisteUrl = request.nextUrl.clone();
          wartelisteUrl.pathname = WARTELISTE_PFAD;
          wartelisteUrl.search = "";
          return NextResponse.redirect(wartelisteUrl, { headers: { "Cache-Control": "private, no-store" } });
        })();
    supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
    return response;
  }

  // E-Mail-Links (/auth/…) und /datenschutz bleiben auch mit Sitzung erreichbar.
  const opensDashboard = pathname === "/dashboard" && pageRequest;
  if (user && (opensDashboard || NUR_GAESTE.some((path) => pathname.startsWith(path)))) {
    const dashboardUrl = request.nextUrl.clone();
    dashboardUrl.pathname = "/";
    const response = NextResponse.redirect(dashboardUrl, {
      headers: { "Cache-Control": "private, no-store" },
    });
    supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
    return response;
  }

  return supabaseResponse;
}
