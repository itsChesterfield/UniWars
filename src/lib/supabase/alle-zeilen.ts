/**
 * Supabase gibt pro Abfrage höchstens 1.000 Zeilen zurück. Für Listen, die größer werden können
 * (Karteikarten aller Stapel), seitenweise laden, bis eine Seite nicht mehr voll ist.
 * Die Abfrage muss eine feste Reihenfolge haben (order), sonst können Zeilen doppelt sein oder fehlen.
 */
export const SEITE = 1000;

export async function alleZeilen<T>(
  seite: (von: number, bis: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  hoechstens = 20_000,
): Promise<{ data: T[]; error: { message: string } | null }> {
  const alle: T[] = [];
  for (let von = 0; von < hoechstens; von += SEITE) {
    const { data, error } = await seite(von, von + SEITE - 1);
    if (error) return { data: alle, error };
    alle.push(...(data ?? []));
    if (!data || data.length < SEITE) break;
  }
  return { data: alle, error: null };
}
