# Railway

UniVerse läuft zusätzlich zu Vercel auf Railway. Die Domain `universe-app.org` zeigt noch auf Vercel.

- Adresse: https://uniwars-production.up.railway.app
- Projekt **UniVerse**, Dienst **uniwars**, Umgebung **production**
- Region: EU West (Amsterdam)
- Baut automatisch bei jedem Merge in `main` (GitHub-App von Railway ist installiert)
- Start mit `next start` als dauerhaft laufender Server: keine Zeitgrenze für KI-Anfragen, `after()` läuft normal

## Umgebungsvariablen

In Railway unter Dienst **uniwars** › **Variables** (Raw Editor).

- Aus Vercel übernommen: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`, `KI_AUDIO_STT_MODELL`, `KI_AUDIO_TTS_MODELL`
- Von Hand eingetragen: `SUPABASE_SECRET_KEY`, `MISTRAL_API_KEY`, `RESEND_API_KEY`, `MAIL_ABSENDER`
- Nur für Railway: `RAILPACK_NODE_VERSION=24` (wie auf Vercel), `WARTELISTE_AKTIV=true`, `WARTELISTE_IP_SALZ`
- Noch offen (Google-Kalender): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `KALENDER_TOKEN_SCHLUESSEL` (alter Wert, sonst müssen alle den Kalender neu verbinden)

## Vor dem Umzug der Domain

1. Railway-Tarif von Test auf Hobby wechseln, sonst hält Railway die App an, wenn das Testguthaben aufgebraucht ist.
2. Google-Werte eintragen und in der Google Cloud Console die Rücksprung-Adresse `/kalender/google/callback` der neuen Domain ergänzen.
3. Domain in Railway hinzufügen und die DNS-Einträge umstellen.
4. In Supabase unter Authentication › URL Configuration die Site URL prüfen.
