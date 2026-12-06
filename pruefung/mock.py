"""Ersatz-Server für Supabase (Auth + PostgREST) zur lokalen Prüfung. Liegt nur in der Sandbox.
Schalter: /__modus?w=voll|leer|kaputt, /__theme?w=HELL|DUNKEL|SYSTEM, /__langsam?ms=1500, /__einmal401?t=<tabelle>, /__leiste?w=offen|hover|zu|aus"""
import json, time, re
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

UID = "00000000-0000-4000-8000-000000000001"
USER = {"id": UID, "aud": "authenticated", "role": "authenticated", "email": "didi@example.org",
        "app_metadata": {"provider": "email"}, "user_metadata": {"name": "Didi"},
        "created_at": "2026-10-01T10:00:00Z", "email_confirmed_at": "2026-10-01T10:00:00Z"}
Z = {"modus": "voll", "theme": "DUNKEL", "ms": 0, "e401": set()}
WS = {}
# Eigene Bilder: Dateien im Speicher, Spalte settings.hintergrund (Schalter /__bilder?w=an|aus|leer, /__bildspalte?w=an|aus)
DATEIEN = {}

def probe_pdf():
    """Kleines Skript mit echter Textebene für den PDF-Reader (Aufgabe 14)."""
    import io
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas
    b = io.BytesIO(); c = canvas.Canvas(b, pagesize=A4)
    absaetze = ["3.2 Gütekriterien psychologischer Tests",
                "Objektivität bezeichnet das Ausmaß, in dem ein Testergebnis unabhängig von der Person ist.",
                "Reliabilität ist die Messgenauigkeit eines Tests.",
                "Validität gibt an, ob ein Test misst, was er messen soll."]
    for s in range(1, 5):
        y = 760
        for z in absaetze:
            c.setFont("Helvetica", 13); c.drawString(72, y, z); y -= 40
        c.drawString(72, 60, f"Seite {s}"); c.showPage()
    c.save(); return b.getvalue()
DATEIEN["dateiablage/x/da5.pdf"] = probe_pdf()
DATEIEN["dateiablage/x/da1.pdf"] = DATEIEN["dateiablage/x/da5.pdf"]
PDF_ID = "00000000-0000-4000-8000-0000000000d5"
Z.setdefault("neu", {})["datei"] = [{"id": PDF_ID, "user_id": "00000000-0000-4000-8000-000000000001", "name": "Skript Diagnostik, Gütekriterien.pdf", "fach_id": "f1", "groesse": 3658,
    "mime_typ": "application/pdf", "speicher_pfad": "x/da5.pdf", "pdf_ordner_id": None, "erstellt_am": "2026-11-20T10:00:00Z", "geaendert_am": "2026-11-20T10:00:00Z"}]
Z["hintergrund"] = {}
Z["bildspalte"] = True

def probe_bilder():
    import subprocess, os
    bilder = []
    for i, (name, tief, hoch) in enumerate((("dunkel", 0.04, 0.85), ("hell", 0.62, 0.97))):
        bid = f"0000000{i+1}-0000-4000-8000-00000000000{i+1}"
        for suffix, opts in (("", []), ("-m", ["-resize", "1280x"]), ("-w", ["-resize", "48x", "-resize", "640x"])):
            pfad = f"{UID}/{bid}{suffix}.webp"
            DATEIEN["hintergrund/" + pfad] = subprocess.run(["convert", f"/home/claude/proben/{name}.jpg", *opts, "webp:-"], capture_output=True).stdout
        bilder.append({"id": bid, "pfad": f"{UID}/{bid}.webp", "mittel": f"{UID}/{bid}-m.webp", "weich": f"{UID}/{bid}-w.webp",
                       "tief": tief, "hoch": hoch, "mitte": "mitte", "abdunkeln": 0, "unschaerfe": False})
    return bilder

def settings():
    return {"user_id": UID, "theme": Z["theme"], "username": "didi", "avatar_pfad": None, "darstellung": {**({"leiste": Z["leiste"]} if Z.get("leiste") else {}), **({"klausurphase": Z["klausur"]} if Z.get("klausur") else {})},
            "symbolleiste": None, "hub_layout": None, "hochschule_frei": None, "hochschule_id": None,
            "mensa_id": None, "mensa_name": None, "ki_audio_einwilligung": None, "ki_einwilligung": None,
            "ki_gedaechtnis_an": False, "ki_kennenlernen": {}, "ki_profil": {}, "streak_count": 3,
            "streak_freezes": 0, "streak_last_active": time.strftime("%Y-%m-%d"), "work_station": WS,
            **({"hintergrund": Z["hintergrund"]} if Z["bildspalte"] else {})}

def karte(i, stapel, v, r, faellig, intervall=1, wdh=0, fehler=0):
    return {"id": f"kk{i}", "user_id": UID, "stapel_id": stapel, "vorderseite": v, "rueckseite": r, "box": 1, "fehler": fehler,
            "intervall_tage": intervall, "leichtigkeit": 2.5, "wiederholungen": wdh, "ki_erzeugt": i == 2, "quelle_notiz_id": "no1" if i == 1 else None, "quelle": {"titel": "Gütekriterien, Sitzung 3"} if i == 1 else None,
            "naechste_abfrage": "2026-11-10T08:00:00Z" if faellig else "2026-12-30T08:00:00Z",
            "zuletzt_gelernt": None if wdh == 0 else "2026-11-09T08:00:00Z", "erstellt_am": f"2026-11-0{i % 9 + 1}T10:00:00Z", "geaendert_am": "2026-11-10T10:00:00Z"}

FRAGEN = [
    {"id": "qf1", "typ": "mc", "frage": "Welches Gütekriterium beschreibt die Messgenauigkeit eines Tests?", "optionen": ["Objektivität", "Reliabilität", "Validität", "Normierung"], "richtig": 1, "erklaerung": "Reliabilität ist die Zuverlässigkeit der Messung.", "beleg": "Q1 S. 4", "thema": "Reliabilität"},
    {"id": "qf2", "typ": "wf", "frage": "Ein valider Test ist immer auch reliabel.", "richtig": True, "erklaerung": "Ohne Reliabilität keine Validität.", "beleg": "Q1", "thema": "Validität"},
]

def notiz(i, titel, fach, inhalt, pin=False, datum="2026-11-04"):
    return {"id": f"no{i}", "user_id": UID, "titel": titel, "fach_id": fach, "inhalt": inhalt, "angepinnt": pin, "datei_id": None, "ki_erzeugt": False,
            "quelle_transkript_id": None, "stundenplan_eintrag_id": None, "vorlesung_datum": None, "erstellt_am": f"{datum}T10:00:00Z", "geaendert_am": f"{datum}T10:00:00Z"}

DOK = {"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "Angststörungen gehören zu den häufigsten Störungen."}]}]}

def folie(i, layout, titel, text="", text2=""):
    return {"id": f"fo{i}", "layout": layout, "titel": titel, "text": text, "text2": text2, "bild": None}

P2 = "00000000-0000-4000-8000-000000000002"
P3 = "00000000-0000-4000-8000-000000000003"

def daten(tabelle):
    if Z["modus"] == "leer":
        return [settings()] if tabelle == "settings" else []
    heute = time.strftime("%Y-%m-%d")
    morgen = time.strftime("%Y-%m-%d", time.localtime(time.time() + 86400))
    D = {
        "settings": [settings()],
        "fach": [{"id": "f1", "user_id": UID, "name": "Klinische Psychologie", "farbe": "#7FBFB6", "aktiv": True, "ects": 6, "semester": "1", "erstellt_am": "2026-10-01T10:00:00Z", "anwesenheitspflicht": True, "max_fehltage": 3, "fehltage_genutzt": 2},
                 {"id": "f2", "user_id": UID, "name": "Methodenlehre", "farbe": "#CFAE7A", "aktiv": True, "ects": 5, "semester": "1", "erstellt_am": "2026-10-02T10:00:00Z", "anwesenheitspflicht": False, "max_fehltage": None, "fehltage_genutzt": 0},
                 {"id": "f3", "user_id": UID, "name": "Entwicklungspsychologie des Kindes- und Jugendalters", "farbe": "#8EA3C9", "aktiv": True, "ects": None, "semester": None, "erstellt_am": "2026-10-03T10:00:00Z", "anwesenheitspflicht": True, "max_fehltage": None, "fehltage_genutzt": 1}],
        "todo": [{"id": "t1", "user_id": UID, "titel": "Kapitel 3 lesen", "erledigt": False, "parent_id": None, "fach_id": "f1", "faellig_am": None, "erstellt_am": "2026-11-10T10:00:00Z", "zugewiesen_an": None, "prioritaet": "HOCH"},
                 {"id": "t2", "user_id": UID, "titel": "Zusammenfassung Diagnostik", "erledigt": False, "parent_id": "t1", "fach_id": "f1", "faellig_am": None, "erstellt_am": "2026-11-11T10:00:00Z", "zugewiesen_an": None, "prioritaet": "MITTEL"},
                 {"id": "t3", "user_id": UID, "titel": "Literaturliste ordnen mit einem sehr langen Titel, der am Handy umbrechen muss", "erledigt": True, "parent_id": None, "fach_id": None, "faellig_am": None, "erstellt_am": "2026-11-09T10:00:00Z", "zugewiesen_an": None, "prioritaet": "NIEDRIG"},
                 {"id": "t4", "user_id": UID, "titel": "Folien fürs Referat sortieren", "erledigt": False, "parent_id": None, "fach_id": "f3", "faellig_am": f"{heute}T22:59:00Z", "erstellt_am": "2026-11-12T10:00:00Z", "zugewiesen_an": None, "prioritaet": "MITTEL"}],
        "deadline": [{"id": "d1", "user_id": UID, "titel": "Hausarbeit abgeben", "faellig_am": f"{heute}T22:59:00Z", "erledigt": False, "fach_id": "f2", "erstellt_am": "2026-11-01T10:00:00Z", "zugewiesen_an": None, "beschreibung": None, "typ": "ABGABE", "kategorie": "NORMAL", "todo_id": None, "pruefung_id": None, "parent_deadline_id": None},
                     {"id": "d2", "user_id": UID, "titel": "Rückmeldung Semesterbeitrag", "faellig_am": "2026-12-20T22:59:00Z", "erledigt": False, "fach_id": None, "erstellt_am": "2026-11-01T10:00:00Z", "zugewiesen_an": None, "beschreibung": None, "typ": "FRIST", "kategorie": "SEMESTERBEITRAG", "todo_id": None, "pruefung_id": None, "parent_deadline_id": None},
                     {"id": "d3", "user_id": UID, "titel": "Gliederung schicken", "faellig_am": "2026-11-25T10:00:00Z", "erledigt": False, "fach_id": None, "erstellt_am": "2026-11-01T10:00:00Z", "zugewiesen_an": None, "beschreibung": None, "typ": "ABGABE", "kategorie": "NORMAL", "todo_id": "t1", "pruefung_id": None, "parent_deadline_id": None},
                     {"id": "d5", "user_id": UID, "titel": "Laborbericht hochladen", "faellig_am": "2026-11-18T10:00:00Z", "erledigt": False, "fach_id": "f2", "erstellt_am": "2026-11-01T10:00:00Z", "zugewiesen_an": None, "beschreibung": None, "typ": "ABGABE", "kategorie": "NORMAL", "todo_id": None, "pruefung_id": None, "parent_deadline_id": None},
                     {"id": "d4", "user_id": UID, "titel": "Exposé zur Bachelorarbeit mit Literaturliste und Zeitplan einreichen", "faellig_am": f"{morgen}T08:00:00Z", "erledigt": False, "fach_id": "f1", "erstellt_am": "2026-11-01T10:00:00Z", "zugewiesen_an": None, "beschreibung": None, "typ": "ABGABE", "kategorie": "NORMAL", "todo_id": None, "pruefung_id": None, "parent_deadline_id": None}],
        "note": [{"id": "n1", "user_id": UID, "titel": "Statistik I, Klausur", "fach_id": "f2", "wert": 1.7, "gewicht": 6, "datum": "2026-11-05", "bestanden": True},
                 {"id": "n2", "user_id": UID, "titel": "Psychopathologie, Hausarbeit mit einem langen Titel zum Umbrechen", "fach_id": "f1", "wert": 2.3, "gewicht": 4, "datum": "2026-10-28", "bestanden": True},
                 {"id": "n3", "user_id": UID, "titel": "Statistik I, Übung", "fach_id": "f2", "wert": 1.0, "gewicht": 2, "datum": "2026-10-20", "bestanden": True},
                 {"id": "n4", "user_id": UID, "titel": "Klausur Diagnostik", "fach_id": "f1", "wert": None, "gewicht": 6, "datum": "2026-12-15", "bestanden": None}],
        "lern_session": [{"id": "l1", "user_id": UID, "fach_id": "f1", "dauer_minuten": 95, "start": f"{heute}T08:00:00Z"},
                         {"id": "l2", "user_id": UID, "fach_id": "f2", "dauer_minuten": 50, "start": "2026-11-16T15:00:00Z"}],
        "stundenplan_eintrag": [{"id": "s1", "user_id": UID, "fach_id": "f1", "tag": "MO", "start_zeit": "08:15:00", "end_zeit": "09:45:00", "raum": "HS 1", "dozent": "Dr. Weber"},
                                {"id": "s2", "user_id": UID, "fach_id": "f2", "tag": "DI", "start_zeit": "10:00:00", "end_zeit": "11:30:00", "raum": "S 204", "dozent": None},
                                {"id": "s3", "user_id": UID, "fach_id": "f3", "tag": "DO", "start_zeit": "14:00:00", "end_zeit": "15:30:00", "raum": None, "dozent": "Prof. Lang"},
                                {"id": "s4", "user_id": UID, "fach_id": "f1", "tag": "FR", "start_zeit": "12:00:00", "end_zeit": "13:30:00", "raum": "HS 2", "dozent": None}],
        "datei": [{"id": "da1", "user_id": UID, "name": "Skript Diagnostik Kapitel 3.pdf", "fach_id": None, "groesse": 2400000, "mime_typ": "application/pdf", "speicher_pfad": "x/da1.pdf", "pdf_ordner_id": None, "erstellt_am": "2026-11-12T10:00:00Z", "geaendert_am": "2026-11-12T10:00:00Z"},
                  {"id": "da5", "user_id": UID, "name": "Vorlesung 4, Angststörungen.pdf", "fach_id": "f1", "groesse": 900000, "mime_typ": "application/pdf", "speicher_pfad": "x/da5.pdf", "pdf_ordner_id": None, "erstellt_am": "2026-11-04T10:00:00Z", "geaendert_am": "2026-11-04T10:00:00Z"}],
        "pruefung": [{"id": "p3", "user_id": UID, "titel": "Testat Methodenlehre", "datum": "2026-12-04T09:00:00Z", "fach_id": "f2", "status": "ANSTEHEND", "raum": "S 204", "erstellt_am": "2026-11-01T10:00:00Z"},
                     {"id": "p2", "user_id": UID, "titel": "Nachklausur Statistik", "datum": "2027-02-10T08:00:00Z", "fach_id": "f2", "status": "ANSTEHEND", "raum": None, "erstellt_am": "2026-11-01T10:00:00Z"},
                     {"id": "p1", "user_id": UID, "titel": "Klausur Diagnostik", "datum": "2026-12-15T09:00:00Z", "fach_id": "f1", "status": "ANSTEHEND", "raum": "Hörsaal 1", "erstellt_am": "2026-11-01T10:00:00Z"}],
        "kk_stapel": [{"id": "k1", "user_id": UID, "name": "Testgütekriterien", "fach_id": "f1", "erstellt_am": "2026-11-01T10:00:00Z", "geaendert_am": "2026-11-15T10:00:00Z"},
                      {"id": "k2", "user_id": UID, "name": "Methodenlehre Definitionen", "fach_id": "f2", "erstellt_am": "2026-11-02T10:00:00Z", "geaendert_am": "2026-11-14T10:00:00Z"},
                      {"id": "k3", "user_id": UID, "name": "Angststörungen nach ICD-11", "fach_id": "f1", "erstellt_am": "2026-11-03T10:00:00Z", "geaendert_am": "2026-11-13T10:00:00Z"},
                      {"id": "k4", "user_id": UID, "name": "Ohne Fach gemischt", "fach_id": None, "erstellt_am": "2026-11-03T10:00:00Z", "geaendert_am": "2026-11-12T10:00:00Z"}],
        "kk_karte": [dict(karte(1, "k1", "Was ist Reliabilität?", "Zuverlässigkeit.", True), stapel={"name": "Testgütekriterien", "fach_id": "f1"}),
                     dict(karte(2, "k1", "Was ist Validität?", "Gültigkeit.", True, 3, 2), stapel={"name": "Testgütekriterien", "fach_id": "f1"}),
                     dict(karte(4, "k2", "Was ist eine Stichprobe?", "Auswahl.", True, 1, 0, 2), stapel={"name": "Methodenlehre Definitionen", "fach_id": "f2"}),
                     dict(karte(5, "k3", "Was ist Agoraphobie?", "Angst vor Orten.", False), stapel={"name": "Angststörungen nach ICD-11", "fach_id": "f1"})],
        "ki_thema_stand": [{"fach_id": "f1", "thema": "Agoraphobie", "beherrschung": 0.38, "fehlerbild": "verwechselt mit Panikstörung"},
                           {"fach_id": "f1", "thema": "Panikstörung", "beherrschung": 0.6, "fehlerbild": None},
                           {"fach_id": "f1", "thema": "Exposition", "beherrschung": 0.85, "fehlerbild": None}],
        "quiz": [{"id": "q1", "user_id": UID, "titel": "Testgütekriterien", "fach_id": "f1", "fragen": FRAGEN, "einstellungen": {}, "erstellt_am": "2026-11-10T10:00:00Z", "geaendert_am": "2026-11-16T10:00:00Z", "quellen": []}],
        "quiz_versuch": [],
        "podcast": [{"id": "pc1", "user_id": UID, "titel": "Angststörungen in sechs Minuten", "fach_id": "f1", "erstellt_am": "2026-11-12T10:00:00Z", "quellen": [], "skript": [{"sprecher": 1, "text": "Heute geht es um Angststörungen."}]}],
        "notiz": [notiz(1, "Vorlesung 4: Angststörungen", "f1", "# Angststörungen\n\nPanikstörung und Agoraphobie. #angst", pin=True, datum="2026-11-14"),
                  notiz(2, "Exposition", "f1", "Konfrontation, in sensu oder in vivo.", datum="2026-11-12"),
                  notiz(3, "Regression: Annahmen und typische Fehler bei der Interpretation im Methodenkurs", "f2", "Linearität.", datum="2026-11-10")],
        "notiz_link": [],
        "dokument": [{"id": "dk1", "user_id": UID, "titel": "Hausarbeit Angststörungen", "fach_id": "f1", "inhalt": DOK, "klartext": "x", "woerter": 1240, "erstellt_am": "2026-11-01T10:00:00Z", "geaendert_am": "2026-11-15T10:00:00Z"}],
        "literatur_quelle": [{"id": "lq1", "user_id": UID, "autoren": "Margraf, J. & Schneider, S.", "titel": "Lehrbuch der Verhaltenstherapie", "jahr": 2018, "typ": "BUCH", "verlag": "Springer", "seiten": None, "url": None, "abgerufen_am": None, "datei_id": None, "fach_id": "f1", "notiz": None, "ki_erzeugt": False, "erstellt_am": "2026-11-01T10:00:00Z", "geaendert_am": "2026-11-01T10:00:00Z"}],
        "praesentation": [{"id": "pr1", "user_id": UID, "titel": "Referat Exposition", "fach_id": "f1", "design": "DUNKEL", "ki_erzeugt": False, "erstellt_am": "2026-11-05T10:00:00Z", "geaendert_am": "2026-11-15T10:00:00Z", "folien": [folie(1, "TITEL", "Exposition", "Referat")]}, {"id": "pr2", "user_id": UID, "titel": "Statistik Sprechstunde Regression", "fach_id": "f2", "design": "HELL", "ki_erzeugt": False, "erstellt_am": "2026-11-06T10:00:00Z", "geaendert_am": "2026-11-14T10:00:00Z", "folien": [folie(2, "TITEL", "Regression", "Annahmen prüfen"), folie(3, "TEXT", "Linearität", "Streudiagramm\nResiduen")]}, {"id": "pr3", "user_id": UID, "titel": "Fallvorstellung", "fach_id": "f1", "design": "GOLD", "ki_erzeugt": False, "erstellt_am": "2026-11-07T10:00:00Z", "geaendert_am": "2026-11-10T10:00:00Z", "folien": []}],
        "tabelle": [{"id": "tb1", "user_id": UID, "titel": "Notenrechnung", "fach_id": "f2", "daten": {"spalten": 5, "zeilen": 8, "zellen": {}}, "erstellt_am": "2026-11-05T10:00:00Z", "geaendert_am": "2026-11-14T10:00:00Z"}],
        "mindmap": [{"id": "mm1", "user_id": UID, "name": "Angststörungen", "fach_id": "f1", "ki_erzeugt": False, "daten": {"knoten": [], "kanten": []}, "erstellt_am": "2026-11-05T10:00:00Z", "geaendert_am": "2026-11-13T10:00:00Z"}],
        "whiteboard": [{"id": "wb1", "user_id": UID, "name": "Skizze Lernplan", "fach_id": None, "daten": {}, "erstellt_am": "2026-11-05T10:00:00Z", "geaendert_am": "2026-11-11T10:00:00Z"}],
        "transkript": [{"id": "tr1", "user_id": UID, "titel": "Vorlesung 5: Angststörungen im Jugendalter", "fach_id": "f1", "quelle": "aufnahme", "sprache": "de", "erstellt_am": "2026-11-18T10:00:00Z", "geaendert_am": "2026-11-18T11:30:00Z",
                        "text": "Heute geht es um Angststörungen. Zuerst die Panikstörung.", "absaetze": [{"teil": 1, "start": 0, "ende": 64, "text": "Heute geht es um Angststörungen. Wir beginnen mit der Einordnung im ICD-11 und der Abgrenzung zur normalen Angst."}, {"teil": 1, "start": 65, "ende": 250, "text": "Zuerst die Panikstörung, dann Agoraphobie. Für die Klausur wichtig: Exposition ist die Methode der Wahl."}, {"teil": 1, "start": 251, "ende": 400, "text": "Zum Schluss die soziale Angststörung und das Sicherheitsverhalten."}],
                        "transkript_teil": [{"nr": 1, "status": "fertig", "sekunden": 2700, "gestartet_am": "2026-11-18T10:00:00Z"}]},
                       {"id": "tr2", "user_id": UID, "titel": "Sprechstunde Methodenlehre", "fach_id": None, "quelle": "datei", "sprache": "de", "erstellt_am": "2026-11-12T10:00:00Z", "geaendert_am": "2026-11-12T10:30:00Z",
                        "text": "", "absaetze": [], "transkript_teil": [{"nr": 1, "status": "laeuft", "sekunden": 600, "gestartet_am": "2026-11-12T10:00:00Z"}]}],
        "transkript_teil": [{"transkript_id": "tr1", "nr": 1, "status": "fertig", "sekunden": 2700, "gestartet_am": "2026-11-18T10:00:00Z", "text": "Heute geht es um Angststörungen."}],
        "chat_nachricht": [{"id": "m1", "chat_id": "c1", "user_id": P2, "text": "Hast du die Folien von heute?", "anhang": None, "geloescht": False, "erstellt_am": f"{heute}T08:50:00Z"},
                           {"id": "m2", "chat_id": "c1", "user_id": UID, "text": "Ja, Moment.", "anhang": None, "geloescht": False, "erstellt_am": f"{heute}T09:00:00Z"},
                           {"id": "m3", "chat_id": "c1", "user_id": UID, "text": "", "anhang": {"typ": "deadline", "id": "d1", "titel": "Hausarbeit abgeben", "faellig_am": f"{heute}T22:59:00Z"}, "geloescht": False, "erstellt_am": f"{heute}T09:05:00Z"},
                           {"id": "m4", "chat_id": "c1", "user_id": P2, "text": "Ich schick dir gleich die Folien.", "anhang": None, "geloescht": False, "erstellt_am": f"{heute}T09:12:00Z"},
                           {"id": "m5", "chat_id": "c1", "user_id": P2, "text": "", "anhang": None, "geloescht": True, "erstellt_am": f"{heute}T09:13:00Z"}],
        "nutzer_blockiert": [],
        "lernraum": [{"id": f"lr{i}", "user_id": UID, "fach_id": f"f{i}", "erstellt_am": "2026-11-01T10:00:00Z", "geaendert_am": "2026-11-12T10:00:00Z"} for i in (1, 2, 3)],
        "lernraum_quelle": [], "lernraum_nachricht": [],
        "benachrichtigung": [{"id": "b1", "user_id": UID, "text": "Hausarbeit abgeben ist heute fällig", "gelesen": False, "ref_id": "d1", "erstellt_am": f"{heute}T07:00:00Z"},
                             {"id": "b2", "user_id": UID, "text": "Gliederung schicken ist in fünf Tagen fällig", "gelesen": True, "ref_id": "d3", "erstellt_am": "2026-11-18T12:00:00Z"}],
    }
    if Z.get("kk"): D.update(kk_viel())
    return D.get(tabelle, []) + Z.setdefault("neu", {}).get(tabelle, [])

def kk_viel():
    """Karteikarten mit vielen Stapeln und Lernständen (Aufgabe 15, Himmel). Einschalten: /__kk?w=viel"""
    import random
    r = random.Random(7)
    STAPEL = [("k1", "Testgütekriterien", "f1", 9, 0.55, 0.25), ("k3", "Angststörungen nach ICD-11", "f1", 14, 0.15, 0.3),
              ("k5", "Depressive Störungen", "f1", 22, 0.35, 0.2), ("k2", "Methodenlehre Definitionen", "f2", 12, 0.8, 0.2),
              ("k6", "Inferenzstatistik", "f2", 18, 0.3, 0.15), ("k7", "Regression", "f2", 7, 0.0, 0.5),
              ("k8", "Bindungstheorie", "f3", 6, 1.0, 0.0), ("k9", "Piaget: Stufen der kognitiven Entwicklung", "f3", 8, 0.7, 0.25),
              ("k4", "Ohne Fach gemischt", None, 4, 0.25, 0.5)]
    FR = [("Was kennzeichnet eine Panikattacke?", "Plötzliche intensive Angst mit körperlichen Symptomen, die innerhalb von Minuten ihren Höhepunkt erreicht."),
          ("Agoraphobie", "Angst vor Situationen, aus denen eine Flucht schwierig wäre oder in denen keine Hilfe verfügbar ist."),
          ("Was hält eine Angststörung aufrecht?", "Vermeidung: Sie senkt die Angst kurzfristig und verhindert korrigierende Erfahrungen."),
          ("Was ist Reliabilität?", "Zuverlässigkeit."),
          ("Generalisierte Angststörung", "Anhaltende, schwer kontrollierbare Sorgen über viele Lebensbereiche, über mindestens mehrere Monate.")]
    stapel, karten = [], []
    n = 0
    for sid, name, fach, anzahl, sitzt, faellig in STAPEL:
        FN = {"f1": {"name": "Klinische Psychologie", "farbe": "#7FBFB6"}, "f2": {"name": "Methodenlehre", "farbe": "#CFAE7A"}, "f3": {"name": "Entwicklungspsychologie des Kindes- und Jugendalters", "farbe": "#8EA3C9"}}
        stapel.append({"id": sid, "user_id": UID, "name": name, "fach_id": fach, "fach": FN.get(fach), "erstellt_am": f"2026-11-{10 + len(stapel):02d}T10:00:00Z", "geaendert_am": f"2026-11-{28 - len(stapel):02d}T10:00:00Z"})
        for i in range(anzahl):
            n += 1
            z = r.random()
            if z < sitzt: iv, wdh = r.choice([8, 12, 30]), 4
            elif z < sitzt + (1 - sitzt) * 0.4: iv, wdh = r.choice([2, 4, 6]), 2
            elif z < sitzt + (1 - sitzt) * 0.75: iv, wdh = 0, 1
            else: iv, wdh = 0, 0
            f = r.random() < faellig or (iv == 0 and wdh == 1)
            v, rr = FR[n % len(FR)]
            k = {"id": f"kv{n:03d}", "user_id": UID, "stapel_id": sid, "vorderseite": v, "rueckseite": rr, "box": 1, "fehler": 3 if n in (3, 17) else 0,
                 "intervall_tage": iv, "leichtigkeit": 2.5, "wiederholungen": wdh, "ki_erzeugt": False, "quelle_notiz_id": None,
                 "naechste_abfrage": "2026-11-10T08:00:00Z" if f else "2026-12-30T08:00:00Z",
                 "zuletzt_gelernt": None if wdh == 0 else "2026-11-25T08:00:00Z", "erstellt_am": f"2026-11-01T{n % 24:02d}:{n % 60:02d}:00Z", "geaendert_am": "2026-11-10T10:00:00Z",
                 "stapel": {"name": name, "fach_id": fach}}
            karten.append(k)
    quiz = [{"id": "q1", "user_id": UID, "titel": "Testgütekriterien", "fach_id": "f1", "fragen": FRAGEN * 5, "einstellungen": {}, "erstellt_am": "2026-11-10T10:00:00Z", "geaendert_am": "2026-11-16T10:00:00Z", "quellen": [], "status": "fertig", "fehler": None, "gestartet_am": None},
            {"id": "q2", "user_id": UID, "titel": "Signifikanz und Effektstärke", "fach_id": "f2", "fragen": FRAGEN * 6, "einstellungen": {}, "erstellt_am": "2026-11-12T10:00:00Z", "geaendert_am": "2026-11-20T10:00:00Z", "quellen": [], "status": "fertig", "fehler": None, "gestartet_am": None}]
    versuche = [{"id": "v1", "quiz_id": "q1", "user_id": UID, "punkte": 7, "max_punkte": 10, "antworten": [], "erstellt_am": "2026-11-20T10:00:00Z"},
                {"id": "v2", "quiz_id": "q2", "user_id": UID, "punkte": 5, "max_punkte": 12, "antworten": [], "erstellt_am": "2026-11-21T10:00:00Z"}]
    return {"kk_stapel": stapel, "kk_karte": karten, "quiz": quiz, "quiz_versuch": versuche}

def chats():
    heute = time.strftime("%Y-%m-%d")
    return [{"chat_id": "c1", "deadline_id": None, "letzte_nachricht": "Ich schick dir gleich die Folien.", "letzte_nachricht_am": f"{heute}T09:12:00Z", "mitglieder": 2, "name": "lena", "partner_id": P2, "typ": "DIREKT", "ungelesen": 2},
            {"chat_id": "c2", "deadline_id": "d1", "letzte_nachricht": "Wer übernimmt die Einleitung? Ich hätte morgen Zeit, den Methodenteil zu schreiben.", "letzte_nachricht_am": "2026-11-18T17:40:00Z", "mitglieder": 3, "name": "Gruppenarbeit Methodenlehre mit einem langen Namen", "partner_id": None, "typ": "GRUPPE", "ungelesen": 0}]
RPC = {
    "chat_uebersicht": chats,
    "chat_mitglieder": lambda: [{"user_id": UID, "username": "didi"}, {"user_id": P2, "username": "lena"}, {"user_id": P3, "username": "jonas"}],
    "chat_ungelesen_gesamt": lambda: 2,
    "chat_gelesen": lambda: None,
}

def passt(z, k, v):
    if k not in z: return True
    if not v.startswith("eq."): return True
    w = v[3:]; x = z[k]
    return (str(x).lower() if isinstance(x, bool) else str(x)) == w

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def antwort(self, code, body, headers=None):
        b = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Access-Control-Allow-Methods", "*")
        for k, v in (headers or {}).items(): self.send_header(k, v)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers(); self.wfile.write(b)
    def do_OPTIONS(self): self.antwort(200, {})
    def rest(self, methode):
        u = urlparse(self.path); q = parse_qs(u.query)
        if u.path == "/__modus": Z["modus"] = q["w"][0]; Z.pop("patch", None); return self.antwort(200, {"ok": 1})
        if u.path == "/__theme": Z["theme"] = q["w"][0]; return self.antwort(200, {"ok": 1})
        if u.path == "/__langsam": Z["ms"] = int(q["ms"][0]); return self.antwort(200, {"ok": 1})
        if u.path == "/__leiste": Z["leiste"] = q["w"][0] if q["w"][0] != "aus" else None; return self.antwort(200, {"ok": 1})
        if u.path == "/__klausur": w = q["w"][0]; Z["klausur"] = {"bis": "2026-12-15"} if w == "an" else ({"abgelehnt": "p3"} if w == "abgelehnt" else None); return self.antwort(200, {"ok": 1})
        if u.path == "/__einmal401": Z["e401"].add(q["t"][0]); return self.antwort(200, {"ok": 1})
        if u.path.startswith("/auth/v1/user"): return self.antwort(200, USER)
        if u.path.startswith("/auth/v1/"): return self.antwort(200, {})
        if u.path == "/__bilder":
            w = q["w"][0]
            if w == "an": b = probe_bilder(); Z["hintergrund"] = {"bilder": b, "standard": b[0]["id"], "groesse": q.get("g", ["kopf"])[0]}
            else: Z["hintergrund"] = {}
            return self.antwort(200, {"ok": 1})
        if u.path == "/__kk": Z["kk"] = q["w"][0] == "viel"; return self.antwort(200, {"ok": 1})
        if u.path == "/__bildspalte": Z["bildspalte"] = q["w"][0] == "an"; return self.antwort(200, {"ok": 1})
        if u.path.startswith("/crossref/works/"):
            # Ersatz für api.crossref.org (Aufgabe 14, Literatur): eine bekannte DOI, sonst 404
            if "61532" in u.path:
                return self.antwort(200, {"status": "ok", "message": {"type": "book", "title": ["Psychologische Diagnostik"], "DOI": "10.1007/978-3-662-61532-4",
                    "author": [{"given": "Lothar", "family": "Schmidt-Atzert"}, {"given": "Stefan", "family": "Krumm"}, {"given": "Manfred", "family": "Amelang"}],
                    "issued": {"date-parts": [[2021]]}, "publisher": "Springer", "edition-number": "6"}})
            return self.antwort(404, {"status": "error"})
        if u.path.startswith("/storage/v1/"): return self.speicher(methode, u)
        if u.path.startswith("/realtime"): return self.antwort(404, {})
        m = re.match(r"/rest/v1/(rpc/)?([\w]+)", u.path)
        if not m: return self.antwort(404, {"message": "unbekannt"})
        if Z["ms"]: time.sleep(Z["ms"] / 1000)
        if m.group(1):
            if Z["modus"] == "kaputt" and m.group(2) in RPC:
                return self.antwort(500, {"code": "XX000", "message": "kaputt (Prüfung)", "details": None, "hint": None})
            if m.group(2) in RPC:
                return self.antwort(200, [] if Z["modus"] == "leer" and isinstance(RPC[m.group(2)](), list) else RPC[m.group(2)]())
            return self.antwort(200, None if Z["modus"] == "leer" or m.group(2) != "notenschnitt" else 1.8)
        tabelle = m.group(2)
        if tabelle in Z["e401"]:
            Z["e401"].discard(tabelle)
            return self.antwort(401, {"code": "PGRST301", "message": "JWT expired", "details": None, "hint": None})
        if Z["modus"] == "kaputt" and tabelle != "settings":
            return self.antwort(500, {"code": "XX000", "message": "kaputt (Prüfung)", "details": None, "hint": None})
        if tabelle == "settings" and not Z["bildspalte"] and "hintergrund" in (q.get("select", [""])[0] + self.koerper.decode("utf-8", "ignore")):
            return self.antwort(400, {"code": "42703", "message": "column settings.hintergrund does not exist", "details": None, "hint": None})
        if methode == "PATCH" and tabelle == "settings":
            try:
                neu = json.loads(self.koerper or b"{}")
                if "hintergrund" in neu: Z["hintergrund"] = neu["hintergrund"]
            except ValueError: pass
        if methode != "GET" and tabelle == "settings":
            return self.antwort(200, settings() if "pgrst.object" in (self.headers.get("Accept") or "") else [settings()])
        if methode == "POST" and tabelle in ("pdf_markierung", "kk_stapel", "literatur_quelle", "datei", "pruefung", "deadline", "todo", "note", "kk_karte"):
            import uuid
            try: neu = json.loads(self.koerper or b"{}")
            except ValueError: neu = {}
            liste = [{"id": str(uuid.uuid4()), "notiz": None, "user_id": UID, "erstellt_am": "2026-12-01T12:00:00Z", **n} for n in (neu if isinstance(neu, list) else [neu])]
            Z.setdefault("neu", {}).setdefault(tabelle, []).extend(liste)
            return self.antwort(201, liste[0] if "pgrst.object" in (self.headers.get("Accept") or "") else liste)
        # Löschen neu angelegter Zeilen (Rückgängig nach der Eingabe für alles)
        if methode == "DELETE" and "id" in q:
            weg = q["id"][0].removeprefix("eq.")
            Z.setdefault("neu", {})[tabelle] = [z for z in Z["neu"].get(tabelle, []) if z.get("id") != weg]
        # Ändern merkt sich der Ersatz für todo, pruefung, deadline (Hub: Einplanen, Ergebnis, Abhaken); /__modus setzt zurück
        if methode == "PATCH" and tabelle in ("todo", "pruefung", "deadline") and "id" in q:
            try: neu = json.loads(self.koerper or b"{}")
            except ValueError: neu = {}
            Z.setdefault("patch", {}).setdefault(tabelle, {}).setdefault(q["id"][0].removeprefix("eq."), {}).update(neu if isinstance(neu, dict) else {})
        if methode != "GET":
            return self.antwort(201 if methode == "POST" else 200, [])
        geaendert = Z.get("patch", {}).get(tabelle, {})
        zeilen = [dict(z, **geaendert.get(z.get("id"), {})) for z in daten(tabelle)]
        zeilen = [z for z in zeilen if all(passt(z, k, v[0]) for k, v in q.items() if k not in ("select", "order", "limit", "offset"))]
        if "pgrst.object" in (self.headers.get("Accept") or ""):
            if len(zeilen) != 1:
                return self.antwort(406, {"code": "PGRST116", "message": "keine Zeile", "details": "0 rows", "hint": None})
            return self.antwort(200, zeilen[0])
        return self.antwort(200, zeilen, {"Content-Range": f"0-{max(len(zeilen)-1,0)}/{len(zeilen)}"})
    def speicher(self, methode, u):
        p = u.path[len("/storage/v1"):]
        k = json.loads(self.koerper or b"{}") if methode in ("POST", "DELETE") and not p.startswith("/object/hintergrund/") else {}
        m = re.match(r"/object/sign/([\w-]+)$", p)
        if m and methode == "POST":
            return self.antwort(200, [{"path": x, "signedURL": f"/object/sign/{m.group(1)}/{x}?token=t", "error": None if f"{m.group(1)}/{x}" in DATEIEN else "not found"} for x in k.get("paths", [])])
        m = re.match(r"/object/sign/(.+)$", p)
        if m and methode == "GET":
            d = DATEIEN.get(m.group(1))
            if d is None: return self.antwort(404, {"error": "not found"})
            self.send_response(200); self.send_header("Content-Type", "image/webp"); self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Content-Length", str(len(d))); self.end_headers(); self.wfile.write(d); return
        m = re.match(r"/object/list/([\w-]+)$", p)
        if m:
            pre = f"{m.group(1)}/{k.get('prefix', '')}/"
            such = k.get("search", "")
            return self.antwort(200, [{"name": n[len(pre):], "id": n} for n in DATEIEN if n.startswith(pre) and such in n])
        # Signierter Upload (Dateiablage): erst die URL, dann PUT mit der Datei, danach info
        m = re.match(r"/object/upload/sign/([\w-]+)/(.+)$", p)
        if m and methode == "POST":
            return self.antwort(200, {"url": f"/object/upload/sign/{m.group(1)}/{m.group(2)}?token=t"})
        if m and methode == "PUT":
            DATEIEN[f"{m.group(1)}/{m.group(2)}"] = self.koerper
            return self.antwort(200, {"Key": f"{m.group(1)}/{m.group(2)}"})
        m = re.match(r"/object/info/(?:authenticated/)?([\w-]+)/(.+)$", p)
        if m and methode == "GET":
            d = DATEIEN.get(f"{m.group(1)}/{m.group(2)}")
            return self.antwort(200, {"size": len(d), "name": m.group(2)}) if d is not None else self.antwort(404, {"error": "not found"})
        m = re.match(r"/object/(?:authenticated/)?([\w-]+)/(.+)$", p)
        if m and methode == "GET" and f"{m.group(1)}/{m.group(2)}" in DATEIEN:
            d = DATEIEN[f"{m.group(1)}/{m.group(2)}"]
            self.send_response(200); self.send_header("Content-Type", "application/pdf" if m.group(2).endswith(".pdf") else "application/octet-stream")
            self.send_header("Content-Length", str(len(d))); self.end_headers(); self.wfile.write(d); return
        m = re.match(r"/object/([\w-]+)/(.+)$", p)
        if m and methode in ("POST", "PUT"):
            DATEIEN[f"{m.group(1)}/{m.group(2)}"] = self.koerper
            return self.antwort(200, {"Key": f"{m.group(1)}/{m.group(2)}", "Id": "x"})
        m = re.match(r"/object/([\w-]+)$", p)
        if m and methode == "DELETE":
            for x in k.get("prefixes", []): DATEIEN.pop(f"{m.group(1)}/{x}", None)
            return self.antwort(200, [])
        return self.antwort(200, [] if methode == "GET" else {})
    def do_GET(self): self.koerper = b""; self.rest("GET")
    def do_HEAD(self): self.koerper = b""; self.rest("GET")
    def lesen(self):
        n = int(self.headers.get("Content-Length") or 0); self.koerper = self.rfile.read(n) if n else b""
    def do_POST(self): self.lesen(); self.rest("POST")
    def do_PUT(self): self.lesen(); self.rest("PUT")
    def do_PATCH(self): self.lesen(); self.rest("PATCH")
    def do_DELETE(self): self.lesen(); self.rest("DELETE")

ThreadingHTTPServer(("127.0.0.1", 54321), H).serve_forever()
