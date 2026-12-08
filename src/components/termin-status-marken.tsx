import { statusMarken, type TerminStatus } from "@/lib/termin-status";

/** FEA-130: Fällt der Termin an diesem Tag aus? */
export function istAusfall(status: TerminStatus | undefined): boolean {
  return status?.besonderheit === "AUSFALL";
}

/**
 * Marken „Online“ und „Gastvortrag“ hinter dem Titel eines Unterrichtsblocks.
 * Bei Ausfall zusätzlich „fällt aus“ für Screenreader, weil Durchstreichen nicht vorgelesen wird.
 */
export function TerminStatusMarken({ status, eigeneZeile = false }: { status: TerminStatus | undefined; eigeneZeile?: boolean }) {
  const marken = statusMarken(status);
  return (
    <>
      {istAusfall(status) && <span className="sr-only">, fällt aus</span>}
      {marken.length > 0 && (
        <span className={`termin-marken${eigeneZeile ? " eigene-zeile" : ""}`}>
          {marken.map((m) => (
            <span key={m} className="termin-marke">
              {m}
            </span>
          ))}
        </span>
      )}
    </>
  );
}
