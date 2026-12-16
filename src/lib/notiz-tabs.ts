/**
 * FEA-188: Offene Notiz-Tabs räumen sich selbst auf. Höchstens acht; wer länger als sieben Tage
 * nicht angefasst wurde, ist beim nächsten Öffnen des Bereichs zu. Die gerade offene Notiz bleibt immer.
 * Gespeichert als [{ id, t }] mit t = zuletzt geöffnet (ms). Alte Einträge (nur Ids) gelten als eben geöffnet.
 */
export type NotizTab = { id: string; t: number };

export const MAX_TABS = 8;
export const TAB_HALTEZEIT_MS = 7 * 24 * 60 * 60 * 1000;

export function tabsLesen(roh: string, jetzt: number): NotizTab[] {
  try {
    const wert = JSON.parse(roh) as unknown;
    if (!Array.isArray(wert)) return [];
    const tabs: NotizTab[] = [];
    for (const x of wert) {
      if (typeof x === "string") tabs.push({ id: x, t: jetzt });
      else if (x && typeof x === "object" && typeof (x as NotizTab).id === "string") {
        const t = Number((x as NotizTab).t);
        tabs.push({ id: (x as NotizTab).id, t: Number.isFinite(t) ? t : jetzt });
      }
    }
    return tabs.filter((tab, i) => tabs.findIndex((y) => y.id === tab.id) === i).slice(0, MAX_TABS);
  } catch {
    return [];
  }
}

/** Notiz geöffnet: Zeit auffrischen oder hinten anhängen; bei mehr als acht fällt der am längsten unberührte. */
export function tabBeruehren(tabs: NotizTab[], id: string, jetzt: number): NotizTab[] {
  if (tabs.some((tab) => tab.id === id)) return tabs.map((tab) => (tab.id === id ? { id, t: jetzt } : tab));
  const neu = [...tabs, { id, t: jetzt }];
  while (neu.length > MAX_TABS) {
    let aeltester = -1;
    neu.forEach((tab, i) => {
      if (tab.id !== id && (aeltester < 0 || tab.t < neu[aeltester].t)) aeltester = i;
    });
    neu.splice(aeltester, 1);
  }
  return neu;
}

/** Beim Öffnen des Bereichs: Tabs schließen, die seit sieben Tagen niemand angefasst hat. */
export function tabsAufraeumen(tabs: NotizTab[], jetzt: number, behalten: string | null): NotizTab[] {
  return tabs.filter((tab) => tab.id === behalten || jetzt - tab.t <= TAB_HALTEZEIT_MS);
}

/** Tab schließen: gespeicherte Liste ohne diese Notiz (Zeiten der übrigen bleiben). */
export function tabEntfernen(roh: string, id: string, jetzt = Date.now()): NotizTab[] {
  return tabsLesen(roh, jetzt).filter((tab) => tab.id !== id);
}
