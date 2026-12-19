# Warteliste und Freischaltung

Stand 08.12.2026. Kein eigenes Admin-UI: Alles läuft über das Supabase-Dashboard (Projekt „UniVerse“).

## So funktioniert es

- Besucher tragen sich auf der Landingpage oder unter `/warteliste` ein. Die Adresse landet in der Tabelle `warteliste`.
- In die App kommt nur, wessen E-Mail-Adresse in der Tabelle `zugang` steht. Das prüft der Claim `zugang` im Anmelde-Token.
- Die Sperre ist an, wenn `WARTELISTE_AKTIV=true` gesetzt ist. In der Railway-Produktion gilt sie auch, wenn die Variable fehlt oder falsch geschrieben ist.
- `/login` ist nirgends verlinkt. Freigeschaltete Konten rufen die Seite direkt auf.

## In der App (empfohlen)

Admins finden die Warteliste unter **Einstellungen** › **Warteliste**: neueste Einträge zuerst, mit Datum, Herkunft und einem Knopf **Freischalten** pro Eintrag.
Freischalten trägt die Adresse in `zugang` ein. Die Einladung verschickst du danach in Supabase (siehe „Jemanden freischalten“, Schritt 3).

Andere Konten sehen den Menüpunkt nicht, und die Seite antwortet ihnen mit „nicht gefunden“.

### Admin hinzufügen oder entfernen

Admins stehen in der Tabelle `admins` (nur die Konto-ID). Im **SQL Editor** (Adresse ersetzen):

```sql
insert into public.admins (user_id)
select id from auth.users where lower(email) = 'name@hochschule.de'
on conflict do nothing;
```

Entfernen:

```sql
delete from public.admins
where user_id = (select id from auth.users where lower(email) = 'name@hochschule.de');
```

Wirkt sofort beim nächsten Seitenaufruf.

## Liste in Supabase ansehen

1. Supabase-Dashboard öffnen, links **Table Editor**.
2. Tabelle **warteliste** wählen. Spalten: `email`, `quelle` (landing oder warteliste-seite), `status` (wartend, bestaetigt, eingeladen), `einwilligung_am`, `erstellt_am`.
3. Sortieren über den Spaltenkopf, zum Beispiel nach `erstellt_am`.

## Als CSV exportieren

1. **Table Editor** › **warteliste**.
2. Oben rechts **Export** › **Export to CSV**.

Alternativ im **SQL Editor**:

```sql
select email, quelle, status, einwilligung_am, erstellt_am
from public.warteliste
order by erstellt_am;
```

Danach im Ergebnis **Export** › **CSV**.

## Jemanden freischalten

Reihenfolge einhalten: erst `zugang`, dann einladen. Sonst fehlt der Zugang im ersten Token.

1. **Table Editor** › **zugang** › **Insert row**: nur `email` eintragen (Groß- und Kleinschreibung egal), speichern.
2. **Table Editor** › **warteliste**: beim selben Eintrag `status` auf `eingeladen` setzen.
3. **Authentication** › **Users** › **Add user** › **Send invitation**: dieselbe E-Mail-Adresse eintragen.
   Einladungen funktionieren auch, wenn „Allow new users to sign up“ aus ist.

Alles auf einmal im **SQL Editor** (Adresse ersetzen):

```sql
insert into public.zugang (email) values ('name@hochschule.de') on conflict do nothing;
update public.warteliste set status = 'eingeladen' where email = 'name@hochschule.de';
```

Die Einladung selbst verschickt nur das Dashboard (Schritt 3).

## Zugang wieder entziehen

```sql
delete from public.zugang where email = 'name@hochschule.de';
```

Wirkt spätestens, wenn das Anmelde-Token erneuert wird. Wie lange ein Token gilt, steht unter **Project Settings** › **JWT Keys** (Standard 1 Stunde).
Sofort raus: **Authentication** › **Users** › Konto › **Sign out user** oder Konto löschen.

## Jemanden von der Warteliste löschen (Widerruf)

```sql
delete from public.warteliste where email = 'name@hochschule.de';
```

## Einmalig einstellen (vor dem Einschalten der Sperre)

In dieser Reihenfolge:

1. **Hook einschalten:** **Authentication** › **Hooks** › **Add hook** › **Customize Access Token (JWT) Claims hook**.
   Typ **Postgres**, Schema **public**, Funktion **zugang_access_token_hook**, speichern und aktivieren.
2. **Eine Stunde warten** (oder alle einmal ab- und wieder anmelden). Erst dann tragen alle Tokens den Claim `zugang`.
   Wer vorher bei aktiver Sperre ein altes Token hat, landet bis zur nächsten Erneuerung auf der Warteliste.
3. **Railway** › Projekt **UniVerse** › Dienst **uniwars** › **Variables**, Umgebung **production**:
   - `WARTELISTE_AKTIV` = `true`
   - `WARTELISTE_IP_SALZ` = 64 zufällige Zeichen (`openssl rand -hex 32`)
   - `SUPABASE_SECRET_KEY` prüfen: muss gesetzt sein, sonst landet kein Eintrag in der Warteliste.
   Danach neu deployen (die Landingpage liest die Variable beim Build).
4. **Registrieren abschalten:** **Authentication** › **Sign In / Providers** › **User Signups** › **Allow new users to sign up** aus.
   Erst damit kann auch niemand mehr über den öffentlichen Schlüssel direkt ein Konto anlegen.
5. Empfohlen: **Authentication** › **Attack Protection** › **Leaked password protection** an.

Lokal `WARTELISTE_AKTIV` leer lassen oder `false` setzen. Railway-Vorschauen übernehmen die Variablen der Produktion, also ist die Sperre dort an: Zum Testen ein freigeschaltetes Konto nehmen.

## Notfall: Sperre aus

`WARTELISTE_AKTIV` = `false` setzen und neu deployen. Den Hook kann man anlassen.
Vor einem Rollback der Datenbank (`supabase/rollbacks/20261203055621_warteliste.sql`) zuerst den Hook ausschalten, sonst scheitert jede Anmeldung.
