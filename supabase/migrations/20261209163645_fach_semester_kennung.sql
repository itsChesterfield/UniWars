-- FEA-163 Paket 7: Semester eines Fachs (z. B. 2026W), damit sich ein ganzes Semester archivieren und zurückholen lässt.
-- Nicht aufgefüllt: Ist der Wert null, rechnet die App ihn aus erstellt_am (lib/semester.ts, fachSemester),
-- so gilt eine Regel an einer Stelle. Gesetzt wird er beim Anlegen eines Fachs und wenn ein Fach ins nächste
-- Semester weiterläuft. Die Live-Version kennt die Spalte nicht und bleibt unberührt (null ist erlaubt).
alter table public.fach
  add column semester_kennung text null
    constraint fach_semester_kennung_format check (semester_kennung ~ '^\d{4}[WS]$');

comment on column public.fach.semester_kennung is
  'Semester des Fachs, z. B. 2026W oder 2027S. null: aus erstellt_am berechnet (lib/semester.ts).';
