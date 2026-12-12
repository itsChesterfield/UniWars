import Link from "next/link";

export const metadata = { title: "Datenschutz · UniVerse" };

const KONTAKT = "MaxDanigel@UniVerseBusiness.onmicrosoft.com";

// Öffentlich erreichbar (auch ohne Anmeldung).
// ENTWURF (3.12.): vollständige Fassung zur juristischen Prüfung. Offen: Anschrift des Verantwortlichen,
// Auftragsverarbeitungsverträge (Vercel, Supabase, Microsoft, JetBrains) abschließen bzw. ablegen,
// Übermittlungsgrundlagen USA (Data Privacy Framework oder Standardvertragsklauseln) je Anbieter bestätigen.
export default function DatenschutzSeite() {
  return (
    <main className="rechtstext">
      <p>
        <Link href="/">← Zurück zu UniVerse</Link>
      </p>
      <h1>Datenschutzerklärung</h1>
      <p className="muted">Stand: 11. Dezember 2026</p>

      <h2 id="verantwortlich">Verantwortlicher</h2>
      <p>
        Max Danigel (UniVerse, derzeit ohne eingetragene Rechtsform)
        <br />
        Anschrift: wird in Kürze ergänzt
        <br />
        E-Mail: <a href={`mailto:${KONTAKT}`}>{KONTAKT}</a>
      </p>
      <p>
        Für alle Fragen zum Datenschutz und um deine Rechte auszuüben, schreib uns an diese Adresse. Einen
        Datenschutzbeauftragten haben wir nicht benannt, weil wir dazu nicht verpflichtet sind.
      </p>

      <h2 id="ueberblick">Kurz zusammengefasst</h2>
      <p>
        Wir verkaufen keine Daten und zeigen keine Werbung. Du entscheidest, ob du die{" "}
        <a className="link" href="#nutzungsanalyse">Nutzungsanalyse mit PostHog</a> erlaubst.
        Schriften liefern wir selbst aus, dein Browser lädt dafür nichts von Google.
      </p>

      <h2 id="hosting">Aufruf der Webseite und Hosting (Vercel)</h2>
      <p>
        UniVerse wird bei Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, USA, betrieben. Die Anwendung läuft im
        Rechenzentrum Frankfurt am Main. Wenn du die Seite aufrufst, verarbeitet Vercel technisch notwendige Daten: IP-Adresse,
        Zeitpunkt, aufgerufene Adresse, Browser und Betriebssystem. Diese Protokolle dienen dem sicheren Betrieb und werden von
        Vercel nach kurzer Zeit gelöscht.
      </p>
      <p>
        <strong>Rechtsgrundlage:</strong> unser berechtigtes Interesse an einem sicheren und funktionierenden Angebot (Art. 6 Abs. 1
        lit. f DSGVO). Vercel ist unser Auftragsverarbeiter (Art. 28 DSGVO). Eine Übermittlung in die USA stützt sich auf das
        EU-US Data Privacy Framework bzw. auf Standardvertragsklauseln der EU-Kommission.
      </p>

      <h2 id="konto">Konto und deine Inhalte (Supabase)</h2>
      <p>
        Für dein Konto speichern wir E-Mail-Adresse, ein verschlüsseltes Passwort (nur als Prüfwert), Anmeldezeitpunkte und deine
        Einstellungen. Dazu kommen alle Inhalte, die du in UniVerse anlegst, zum Beispiel Fächer, Termine, Aufgaben, Notizen,
        Karteikarten, Noten, Dateien und Lernzeiten. Nur du siehst deine Inhalte, außer du teilst sie selbst mit anderen.
      </p>
      <p>
        Datenbank, Dateiablage und Anmeldung betreibt für uns Supabase Inc. (USA) als Auftragsverarbeiter. Die Daten liegen in
        einem Rechenzentrum in Irland (EU). Soweit Supabase für Wartung oder Support aus den USA zugreift, gelten
        Standardvertragsklauseln der EU-Kommission.
      </p>
      <p>
        <strong>Rechtsgrundlage:</strong> die Bereitstellung von UniVerse, die du mit deinem Konto nutzt (Art. 6 Abs. 1 lit. b
        DSGVO). <strong>Speicherdauer:</strong> solange dein Konto besteht. Wenn du dein Konto löschen möchtest, schreib uns
        eine E-Mail. Dann löschen wir dein Konto und alle deine Inhalte.
      </p>

      <h2 id="cookies">Cookies und Speicher im Browser</h2>
      <p>
        Wir verwenden Cookies für deine Anmeldung und vorübergehend für die Verbindung mit Google Kalender.
        Im Browser speichern wir außerdem Einstellungen wie Design, Ansicht und deine Entscheidung zur Nutzungsanalyse.
        Damit du bei einem Speicherfehler weiterarbeiten kannst, legt der Texteditor eine lokale Kopie deines Entwurfs an.
        Beim Speichern wird das Dokument an UniVerse übertragen.
      </p>

      <h2 id="nutzungsanalyse">Freiwillige Nutzungsanalyse mit PostHog</h2>
      <p>
        Nur wenn du zustimmst, laden wir PostHog. Damit sehen wir, welche Funktionen genutzt werden und wo Fehler
        auftreten. PostHog kann dafür Cookies und den Browserspeicher verwenden. Wir übermitteln Seitenaufrufe,
        Interaktionen und technische Fehlerdaten. Wenn du angemeldet bist, können wir auch deine Konto-ID und deinen
        Anzeigenamen übermitteln. So lassen sich Ereignisse deinem Konto zuordnen.
      </p>
      <p>
        Du kannst die Analyse ablehnen und UniVerse weiter nutzen. Unter „Nutzungsanalyse“ in den Einstellungen kannst du
        deine Auswahl für diesen Browser ändern. Wenn du widerrufst, stoppen wir die weitere Erfassung.
      </p>

      {/* ENTWURF: vor dem Go-live juristisch prüfen, Kontakt für den Widerruf ergänzen. */}
      <h2 id="warteliste">Warteliste</h2>
      <p>
        <strong>Was wir speichern:</strong> deine E-Mail-Adresse, wo du dich eingetragen hast (Startseite oder Warteliste-Seite),
        wann du eingewilligt hast und ob du schon eingeladen wurdest. Die Daten liegen bei Supabase in Irland (EU).
      </p>
      <p>
        <strong>Zweck:</strong> Wir schreiben dir nur, um dich einzuladen, sobald du UniVerse nutzen kannst. Wir geben die Adresse
        nicht weiter und schicken keine Werbung.
      </p>
      <p>
        <strong>Schutz vor Missbrauch:</strong> Damit niemand die Liste mit Einträgen flutet, speichern wir eine Stunde lang einen
        nicht umkehrbaren Prüfwert deiner IP-Adresse, nie die IP-Adresse selbst. Danach wird er gelöscht.
      </p>
      <p>
        <strong>Rechtsgrundlage:</strong> für den Eintrag deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO), für den Prüfwert unser
        berechtigtes Interesse, die Warteliste vor Missbrauch zu schützen (Art. 6 Abs. 1 lit. f DSGVO). Du kannst die Einwilligung
        jederzeit widerrufen, eine kurze E-Mail an uns genügt. Dann löschen wir deinen Eintrag.
      </p>
      <p>
        <strong>Speicherdauer:</strong> bis du widerrufst oder bis du eingeladen wurdest und ein Konto angelegt hast. Legst du nach
        der Einladung kein Konto an, löschen wir den Eintrag spätestens sechs Monate danach.
      </p>

      {/*
        ENTWURF (Phase 16) – vor dem Go-live juristisch prüfen und mit dem AVV abgleichen:
        - bezahlter Mistral-Plan, Training mit API-Daten ausgeschlossen
        - AVV/DPA mit Mistral AI SAS abgeschlossen
        - KI_BASIS_URL zeigt auf den EU-Endpunkt (https://api.eu.mistral.ai/v1)
        - Speicherfristen bei Mistral (Missbrauchskontrolle) laut AVV ergänzen
      */}
      <h2 id="ki">KI-Funktionen (Mistral AI)</h2>
      <p>
        <strong>Anbieter:</strong> Für alle KI-Funktionen nutzen wir Mistral AI SAS, Paris, Frankreich, als Auftragsverarbeiter
        (Vertrag nach Art. 28 DSGVO). Die Verarbeitung findet in der EU statt. Mistral AI nutzt die übermittelten Daten nicht, um
        seine Modelle zu trainieren.
      </p>
      <p>
        <strong>Rechtsgrundlage:</strong> deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Du erteilst sie vor der ersten Nutzung
        und kannst sie jederzeit in den Einstellungen (Profilbild anklicken) unter „KI-Funktionen“ widerrufen. Der Widerruf gilt sofort und für die Zukunft:
        Danach werden keine Inhalte mehr an Mistral AI übertragen. Alle anderen Funktionen von UniVerse kannst du ohne Einwilligung
        uneingeschränkt nutzen.
      </p>
      <p>
        <strong>Grundsatz:</strong> Die KI macht nur Vorschläge. Gespeichert wird erst, wenn du einen Vorschlag bestätigst.
        Von der KI erstellte Inhalte sind mit dem Studio-Symbol gekennzeichnet.
      </p>

      <h3>Funktionen in den Bereichen (z. B. Notizen, PDF Reader, Textverarbeitung)</h3>
      <p>
        Wenn du eine KI-Funktion startest (zum Beispiel „Karteikarten aus einer Notiz erstellen“ oder „Frage zum Skript“), wird
        nur der dafür nötige Inhalt übertragen (z. B. Titel und Text der Notiz, die ausgewählten PDF-Seiten oder deine Frage).
      </p>

      <h3>Assistent</h3>
      <p>
        Deine Fragen an den Assistenten werden an Mistral AI übertragen. Um sie zu beantworten, liest der Assistent bei Bedarf
        Daten aus deinem Konto und überträgt nur die passenden Ausschnitte: Fächer, Stundenplan, Prüfungen, Deadlines, To-dos,
        Stand deiner Karteikarten, Notizen (Suche und Inhalt einzelner Notizen), Lernzeit und Noten. Er sieht ausschließlich
        deine eigenen Daten.
      </p>
      <p>
        <strong>Speicherung:</strong> Deine Unterhaltungen mit dem Assistenten speichern wir in deinem Konto, damit du sie später
        wieder aufrufen kannst. Du kannst einzelne Unterhaltungen oder alle auf einmal löschen (auf der Seite „Assistent“
        oder in den Einstellungen (Profilbild anklicken) unter „KI-Verlauf“), auch nachdem du deine Einwilligung widerrufen hast. Beim Löschen deines Kontos werden sie vollständig mitgelöscht.
      </p>

      <h3>Vorschläge für heute (Dashboard)</h3>
      <p>
        Einmal am Tag, wenn du das Dashboard öffnest, erstellt die KI bis zu drei Vorschläge für den Tag. Dafür wird eine
        Zusammenfassung übertragen: Fächer, Prüfungen der nächsten 21 Tage, offene Deadlines der nächsten 7 Tage, offene To-dos,
        Stand deiner Karteikarten, dein heutiger Stundenplan und deine Lernzeit der letzten 7 Tage. Ohne solche Daten findet keine
        Übertragung statt. Die Vorschläge speichern wir nur für den jeweiligen Tag; ältere werden beim nächsten Mal gelöscht.
        Du kannst das Widget unter „Dashboard anpassen“ ausblenden.
      </p>

      <p>
        <strong>Protokoll für die Kontingente:</strong> Pro Anfrage speichern wir die Art der Funktion, den Zeitpunkt, die Anzahl
        der verarbeiteten Tokens und ob die Anfrage erfolgreich war, <em>nicht</em> deine Inhalte oder die Antwort der KI.
        Diese Einträge werden mit deinem Konto gelöscht.
      </p>

      <h2 id="audio">Transkription und Sprachfunktionen</h2>
      <p>
        <strong>Rechtsgrundlage:</strong> eine eigene Einwilligung für Sprachfunktionen (zusätzlich zu der für KI-Funktionen),
        die du in den Einstellungen (Profilbild anklicken) unter „Sprachfunktionen“ jederzeit widerrufen kannst. Ohne sie werden keine Aufnahmen und
        keine Texte zum Vorlesen übertragen.
      </p>
      <p>
        <strong>Transkription:</strong> Wenn du eine Aufnahme transkribierst, wird die Audiodatei an Mistral AI (EU) gesendet und
        dort in Text umgewandelt. Aufnahmen aus dem Transkriptions-Hub speichern wir in deiner Dateiablage, den erkannten Text als
        Transkript. Beides kannst du jederzeit löschen.
      </p>
      <p>
        <strong>Diktieren:</strong> Die Aufnahme wird nur im Arbeitsspeicher deines Browsers gehalten, an Mistral AI gesendet und
        danach verworfen. Wir speichern sie nicht, nur der erkannte Text landet im Eingabefeld.
      </p>
      <p>
        <strong>Vorlesen:</strong> Der vorzulesende Text wird an Mistral AI gesendet, das daraus Sprache erzeugt. Die Audiodaten
        werden nicht gespeichert, sondern nur während der Sitzung in deinem Browser zwischengespeichert, damit erneutes Abspielen
        nichts kostet.
      </p>
      <p>
        <strong>Was wir protokollieren:</strong> für die Monatskontingente die Dauer der umgewandelten Aufnahmen in Sekunden bzw.
        die Anzahl der vorgelesenen Zeichen und den Zeitpunkt, nicht den Inhalt.
      </p>

      <h2 id="kalender">Google Kalender (freiwillig)</h2>
      <p>
        Du kannst in den Einstellungen deinen Google Kalender verbinden. Dann legt UniVerse in deinem Google-Konto einen eigenen
        Kalender an und trägt dort deine Termine ein. Lesen darf UniVerse nur, wann du belegt bist, nicht die Inhalte deiner
        anderen Termine. Anbieter ist Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland. Dabei können Daten
        auch in die USA übermittelt werden; Google ist nach dem EU-US Data Privacy Framework zertifiziert.
      </p>
      <p>
        <strong>Rechtsgrundlage:</strong> deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Du kannst die Verbindung jederzeit in
        den Einstellungen trennen. Dann löschen wir den Zugangsschlüssel und widerrufen ihn bei Google.
      </p>

      <h2 id="literatur">Literaturverwaltung (Crossref)</h2>
      <p>
        Wenn du in der Literaturverwaltung eine DOI eingibst, fragt unser Server die Angaben zur Quelle bei Crossref ab
        (Publishers International Linking Association, Inc., USA). Übertragen wird nur die DOI, keine Angaben zu deiner Person
        und nicht deine IP-Adresse.
      </p>

      <h2 id="ideen">Ideen und Rückmeldungen (YouTrack)</h2>
      <p>
        Wenn du uns in der App eine Idee oder einen Fehler meldest, legen wir dazu ein Ticket in YouTrack an, unserem Werkzeug
        für die Planung. Übertragen werden Titel und Text deiner Meldung und der Bereich, aus dem du sie schickst. Anbieter ist JetBrains s.r.o.,
        Na Hřebenech II 1718/10, 140 00 Prag, Tschechien, als Auftragsverarbeiter. Rechtsgrundlage ist unser berechtigtes
        Interesse, UniVerse zu verbessern (Art. 6 Abs. 1 lit. f DSGVO).
      </p>

      <h2 id="mail">E-Mails von uns</h2>
      <p>
        E-Mails, die wir dir schicken (zum Beispiel die Einladung von der Warteliste oder die Bestätigung deiner
        Hochschuladresse), versenden wir über Microsoft 365. Anbieter ist Microsoft Ireland Operations Limited, One Microsoft
        Place, South County Business Park, Leopardstown, Dublin 18, Irland. Dabei können Daten auch in die USA übermittelt werden;
        Microsoft ist nach dem EU-US Data Privacy Framework zertifiziert. Wenn du uns schreibst, verarbeiten wir deine Nachricht,
        um sie zu beantworten (Art. 6 Abs. 1 lit. b oder f DSGVO).
      </p>

      <h2 id="rechte">Deine Rechte</h2>
      <p>Du hast gegenüber uns das Recht auf</p>
      <ul>
        <li>Auskunft über deine Daten (Art. 15 DSGVO),</li>
        <li>Berichtigung falscher Daten (Art. 16 DSGVO),</li>
        <li>Löschung (Art. 17 DSGVO),</li>
        <li>Einschränkung der Verarbeitung (Art. 18 DSGVO),</li>
        <li>Datenübertragbarkeit (Art. 20 DSGVO),</li>
        <li>Widerspruch gegen Verarbeitungen, die auf unserem berechtigten Interesse beruhen (Art. 21 DSGVO),</li>
        <li>Widerruf einer Einwilligung mit Wirkung für die Zukunft (Art. 7 Abs. 3 DSGVO).</li>
      </ul>
      <p>
        Schreib uns dafür an <a href={`mailto:${KONTAKT}`}>{KONTAKT}</a>. Du kannst dich außerdem bei einer
        Datenschutz-Aufsichtsbehörde beschweren (Art. 77 DSGVO), zum Beispiel bei der Berliner Beauftragten für Datenschutz und
        Informationsfreiheit.
      </p>

      <h2 id="pflicht">Musst du uns Daten geben?</h2>
      <p>
        Nein. Ohne E-Mail-Adresse kannst du dich aber nicht auf die Warteliste setzen und kein Konto anlegen. Wir treffen keine
        automatisierten Entscheidungen, die dich rechtlich betreffen (Art. 22 DSGVO).
      </p>

      <h2 id="aenderungen">Änderungen</h2>
      <p>
        Wenn sich UniVerse oder die Rechtslage ändert, passen wir diese Erklärung an. Es gilt die Fassung, die hier steht. Zum
        <Link href="/impressum"> Impressum</Link>.
      </p>
    </main>
  );
}
