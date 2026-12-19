# Railway

UniVerse läuft auf Railway. `www.universe-app.org` zeigt per CNAME auf Railway (DNS bei IONOS).

- Projekt **UniVerse**, Dienst **uniwars**, Umgebung **production**
- Adressen: https://www.universe-app.org und https://uniwars-production.up.railway.app
- Region: EU West (Amsterdam)
- Baut automatisch bei jedem Merge in `main` (GitHub-App von Railway ist installiert)
- Für jeden Pull Request baut Railway eine eigene Vorschau-Umgebung. Sie übernimmt die Variablen der Produktion, die Sperre der Warteliste ist dort also an.
- Start mit `node_modules/.bin/next start` als dauerhaft laufender Server: keine Zeitgrenze für KI-Anfragen, `after()` läuft normal

## Neubau ohne Abbrüche

- Healthcheck auf `/login`: Railway schaltet erst um, wenn die neue Version antwortet.
- `RAILWAY_DEPLOYMENT_DRAINING_SECONDS=300`: Die alte Version beendet laufende Anfragen noch bis zu 5 Minuten (so lang wie die längste KI-Anfrage). Next.js nimmt dabei keine neuen Anfragen mehr an.
- `RAILWAY_DEPLOYMENT_OVERLAP_SECONDS=15`: Alte und neue Version laufen kurz parallel.
- Getestet am 15.12.2026: Ein 6 Minuten langer Download kam trotz Neubau vollständig an.

## Umgebungsvariablen

In Railway unter Dienst **uniwars** › **Variables** (Raw Editor).

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`, `KI_AUDIO_STT_MODELL`, `KI_AUDIO_TTS_MODELL`
- `SUPABASE_SECRET_KEY`, `MISTRAL_API_KEY`, `RESEND_API_KEY`, `MAIL_ABSENDER`
- `RAILPACK_NODE_VERSION=24`, `WARTELISTE_AKTIV=true`, `WARTELISTE_IP_SALZ`
- Noch offen (Google-Kalender): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `KALENDER_TOKEN_SCHLUESSEL`

## Offen

- **`universe-app.org` ohne www** zeigt noch auf Vercel, das auf `www` weiterleitet. Ersatz: Weiterleitung bei IONOS. Erst danach Vercel löschen.
- **IP der Spam-Bremse** (`src/app/warteliste/actions.ts`): Ungeprüft, ob Railway ein mitgeschicktes `x-real-ip` überschreibt. Wenn nicht, kann jemand die Bremse umgehen.
- **Datenschutzerklärung** nennt noch Vercel als Hoster. Muss auf Railway umgestellt werden, mit Auftragsverarbeitungsvertrag.
