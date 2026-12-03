import Link from "next/link";

export const metadata = { title: "Impressum · UniVerse" };

const KONTAKT = "MaxDanigel@UniVerseBusiness.onmicrosoft.com";

// ENTWURF: vor dem Go-live juristisch prüfen. Es fehlen noch die ladungsfähige Anschrift
// (Pflichtangabe nach § 5 DDG) und ein zweiter schneller Kontaktweg (z. B. Telefon).
export default function ImpressumSeite() {
  return (
    <main className="rechtstext">
      <p>
        <Link href="/">← Zurück zu UniVerse</Link>
      </p>
      <h1>Impressum</h1>
      <p className="muted">Angaben nach § 5 Digitale-Dienste-Gesetz (DDG)</p>

      <h2>Anbieter</h2>
      <p>
        Max Danigel und Dietrich Romrod
        <br />
        (Gründerteam UniVerse, derzeit ohne eingetragene Rechtsform)
      </p>
      <p>
        <strong>Anschrift:</strong> wird in Kürze ergänzt
      </p>

      <h2>Kontakt</h2>
      <p>
        E-Mail: <a href={`mailto:${KONTAKT}`}>{KONTAKT}</a>
      </p>

      <h2>Verantwortlich für den Inhalt</h2>
      <p>Max Danigel und Dietrich Romrod, Anschrift wie oben.</p>

      <h2>Datenschutz</h2>
      <p>
        Wie wir mit deinen Daten umgehen, steht in der <Link href="/datenschutz">Datenschutzerklärung</Link>.
      </p>
    </main>
  );
}
