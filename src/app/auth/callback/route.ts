import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { eigenerPfad } from "@/lib/warteliste";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // Nur eigene Pfade: „next=@boese.de“ würde sonst zu https://unsere-domain@boese.de
  const next = eigenerPfad(searchParams.get("next"), "/");

  if (code) {
    const supabase = await createClient({ zugangPruefen: false });
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(
    `${origin}/login?error=${encodeURIComponent("Der Link ist ungültig oder abgelaufen.")}`,
  );
}
