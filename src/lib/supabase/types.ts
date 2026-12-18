export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

type AblageTabelle<Row, Insert> = { Row: Row; Insert: Insert; Update: Partial<Row>; Relationships: [] };
type AblageInfo = {
  user_id: string; art: string; material_id: string; anzeigetitel: string | null;
  papierkorb_am: string | null; papierkorb_titel: string | null;
};
type AblageThema = { id: string; user_id: string; fach_id: string; name: string; position: number };
type AblageVerknuepfung = {
  id: string; user_id: string; art: string; material_id: string; ziel_art: string;
  ziel_id: string; termin_datum: string | null; seite: number | null;
};

type MaterialFreigabe = { user_id: string; empfaenger_id: string; chat_id: string; art: string; material_id: string; bearbeiten: boolean };
type MaterialPaket = { id: string; user_id: string; chat_id: string; titel: string };
type MaterialPaketElement = { paket_id: string; user_id: string; art: string; material_id: string };
type MaterialPaketPflege = { paket_id: string; user_id: string; pfleger_id: string };

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      team_update: {
        Row: { pr: number; merge_sha: string; titel: string; punkte: string[]; aktualisiert_am: string; aktiv: boolean };
        Insert: { pr: number; merge_sha: string; titel: string; punkte: string[]; aktualisiert_am: string; aktiv?: boolean };
        Update: { pr?: number; titel?: string; punkte?: string[]; aktualisiert_am?: string; aktiv?: boolean };
        Relationships: [];
      };
      team_update_gelesen: {
        Row: { user_id: string; pr: number };
        Insert: { user_id?: string; pr: number };
        Update: { user_id?: string; pr?: number };
        Relationships: [{
          foreignKeyName: "team_update_gelesen_pr_fkey";
          columns: ["pr"];
          isOneToOne: false;
          referencedRelation: "team_update";
          referencedColumns: ["pr"];
        }];
      };
      anhang: {
        Row: {
          datei_id: string | null
          erstellt_am: string
          id: string
          titel: string
          url: string
          user_id: string
          ziel_id: string
          ziel_typ: string
        }
        Insert: {
          datei_id?: string | null
          erstellt_am?: string
          id?: string
          titel: string
          url: string
          user_id?: string
          ziel_id: string
          ziel_typ: string
        }
        Update: {
          datei_id?: string | null
          erstellt_am?: string
          id?: string
          titel?: string
          url?: string
          user_id?: string
          ziel_id?: string
          ziel_typ?: string
        }
        Relationships: [
          {
            foreignKeyName: "anhang_datei_id_fkey"
            columns: ["datei_id"]
            isOneToOne: false
            referencedRelation: "datei"
            referencedColumns: ["id"]
          },
        ]
      }
      anwesenheit: {
        Row: {
          da: boolean
          datum: string
          eintrag_id: string
          erstellt_am: string
          id: string
          user_id: string
        }
        Insert: {
          da: boolean
          datum: string
          eintrag_id: string
          erstellt_am?: string
          id?: string
          user_id: string
        }
        Update: {
          da?: boolean
          datum?: string
          eintrag_id?: string
          erstellt_am?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "anwesenheit_eintrag_id_fkey"
            columns: ["eintrag_id"]
            isOneToOne: false
            referencedRelation: "stundenplan_eintrag"
            referencedColumns: ["id"]
          },
        ]
      }
      aufgabe_vorlage: {
        Row: {
          art: string
          erstellt_am: string
          id: string
          name: string
          titel: string
          unteraufgaben: Json
          user_id: string
          zeitschaetzung_min: number | null
        }
        Insert: {
          art?: string
          erstellt_am?: string
          id?: string
          name: string
          titel: string
          unteraufgaben?: Json
          user_id: string
          zeitschaetzung_min?: number | null
        }
        Update: {
          art?: string
          erstellt_am?: string
          id?: string
          name?: string
          titel?: string
          unteraufgaben?: Json
          user_id?: string
          zeitschaetzung_min?: number | null
        }
        Relationships: []
      }
      benachrichtigung: {
        Row: {
          anlass: string | null
          erstellt_am: string
          gelesen: boolean
          id: string
          ref_id: string | null
          ref_typ: string | null
          text: string
          user_id: string
        }
        Insert: {
          anlass?: string | null
          erstellt_am?: string
          gelesen?: boolean
          id?: string
          ref_id?: string | null
          ref_typ?: string | null
          text: string
          user_id: string
        }
        Update: {
          anlass?: string | null
          erstellt_am?: string
          gelesen?: boolean
          id?: string
          ref_id?: string | null
          ref_typ?: string | null
          text?: string
          user_id?: string
        }
        Relationships: []
      }
      chat: {
        Row: {
          deadline_id: string | null
          erstellt_am: string
          erstellt_von: string | null
          id: string
          letzte_nachricht_am: string
          name: string | null
          typ: string
        }
        Insert: {
          deadline_id?: string | null
          erstellt_am?: string
          erstellt_von?: string | null
          id?: string
          letzte_nachricht_am?: string
          name?: string | null
          typ: string
        }
        Update: {
          deadline_id?: string | null
          erstellt_am?: string
          erstellt_von?: string | null
          id?: string
          letzte_nachricht_am?: string
          name?: string | null
          typ?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_deadline_id_fkey"
            columns: ["deadline_id"]
            isOneToOne: false
            referencedRelation: "deadline"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_meldung: {
        Row: {
          chat_id: string | null
          erstellt_am: string
          gemeldet_user_id: string
          grund: string
          id: string
          von_user_id: string
        }
        Insert: {
          chat_id?: string | null
          erstellt_am?: string
          gemeldet_user_id: string
          grund: string
          id?: string
          von_user_id?: string
        }
        Update: {
          chat_id?: string | null
          erstellt_am?: string
          gemeldet_user_id?: string
          grund?: string
          id?: string
          von_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_meldung_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chat"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_mitglied: {
        Row: {
          beigetreten_am: string
          chat_id: string
          user_id: string
          zuletzt_gelesen: string
        }
        Insert: {
          beigetreten_am?: string
          chat_id: string
          user_id: string
          zuletzt_gelesen?: string
        }
        Update: {
          beigetreten_am?: string
          chat_id?: string
          user_id?: string
          zuletzt_gelesen?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_mitglied_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chat"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_nachricht: {
        Row: {
          anhang: Json | null
          chat_id: string
          erstellt_am: string
          geloescht: boolean
          id: string
          text: string
          user_id: string | null
        }
        Insert: {
          anhang?: Json | null
          chat_id: string
          erstellt_am?: string
          geloescht?: boolean
          id?: string
          text?: string
          user_id?: string | null
        }
        Update: {
          anhang?: Json | null
          chat_id?: string
          erstellt_am?: string
          geloescht?: boolean
          id?: string
          text?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_nachricht_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chat"
            referencedColumns: ["id"]
          },
        ]
      }
      datei: {
        Row: {
          erstellt_am: string
          fach_id: string | null
          geaendert_am: string
          groesse: number
          id: string
          mime_typ: string
          name: string
          pdf_index_status: string | null
          pdf_ordner_id: string | null
          speicher_pfad: string
          user_id: string
        }
        Insert: {
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          groesse: number
          id?: string
          mime_typ: string
          name: string
          pdf_index_status?: string | null
          pdf_ordner_id?: string | null
          speicher_pfad: string
          user_id?: string
        }
        Update: {
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          groesse?: number
          id?: string
          mime_typ?: string
          name?: string
          pdf_index_status?: string | null
          pdf_ordner_id?: string | null
          speicher_pfad?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "datei_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "datei_pdf_ordner_id_fkey"
            columns: ["pdf_ordner_id"]
            isOneToOne: false
            referencedRelation: "pdf_ordner"
            referencedColumns: ["id"]
          },
        ]
      }
      deadline: {
        Row: {
          bearbeitung_bis: string | null
          bearbeitung_von: string | null
          dauer_minuten: number | null
          erledigt: boolean
          erledigt_am: string | null
          erstellt_am: string
          extern_uid: string | null
          fach_id: string | null
          faellig_am: string
          id: string
          kategorie: Database["public"]["Enums"]["deadline_kategorie"]
          nachgefragt_fuer: string | null
          parent_deadline_id: string | null
          prioritaet: Database["public"]["Enums"]["prioritaet"]
          pruefung_id: string | null
          quelle: Database["public"]["Enums"]["quelle"]
          selbst_bis: string | null
          titel: string
          todo_id: string | null
          typ: Database["public"]["Enums"]["deadline_typ"]
          user_id: string
          wiederhol_regel: string | null
          zeitschaetzung_min: number | null
          zugewiesen_an: string | null
        }
        Insert: {
          bearbeitung_bis?: string | null
          bearbeitung_von?: string | null
          dauer_minuten?: number | null
          erledigt?: boolean
          erledigt_am?: string | null
          erstellt_am?: string
          extern_uid?: string | null
          fach_id?: string | null
          faellig_am: string
          id?: string
          kategorie?: Database["public"]["Enums"]["deadline_kategorie"]
          nachgefragt_fuer?: string | null
          parent_deadline_id?: string | null
          prioritaet?: Database["public"]["Enums"]["prioritaet"]
          pruefung_id?: string | null
          quelle?: Database["public"]["Enums"]["quelle"]
          selbst_bis?: string | null
          titel: string
          todo_id?: string | null
          typ?: Database["public"]["Enums"]["deadline_typ"]
          user_id: string
          wiederhol_regel?: string | null
          zeitschaetzung_min?: number | null
          zugewiesen_an?: string | null
        }
        Update: {
          bearbeitung_bis?: string | null
          bearbeitung_von?: string | null
          dauer_minuten?: number | null
          erledigt?: boolean
          erledigt_am?: string | null
          erstellt_am?: string
          extern_uid?: string | null
          fach_id?: string | null
          faellig_am?: string
          id?: string
          kategorie?: Database["public"]["Enums"]["deadline_kategorie"]
          nachgefragt_fuer?: string | null
          parent_deadline_id?: string | null
          prioritaet?: Database["public"]["Enums"]["prioritaet"]
          pruefung_id?: string | null
          quelle?: Database["public"]["Enums"]["quelle"]
          selbst_bis?: string | null
          titel?: string
          todo_id?: string | null
          typ?: Database["public"]["Enums"]["deadline_typ"]
          user_id?: string
          wiederhol_regel?: string | null
          zeitschaetzung_min?: number | null
          zugewiesen_an?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deadline_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deadline_parent_deadline_id_fkey"
            columns: ["parent_deadline_id"]
            isOneToOne: false
            referencedRelation: "deadline"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deadline_pruefung_id_fkey"
            columns: ["pruefung_id"]
            isOneToOne: false
            referencedRelation: "pruefung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deadline_todo_id_fkey"
            columns: ["todo_id"]
            isOneToOne: false
            referencedRelation: "todo"
            referencedColumns: ["id"]
          },
        ]
      }
      dokument: {
        Row: {
          erstellt_am: string
          fach_id: string | null
          geaendert_am: string
          id: string
          inhalt: Json
          klartext: string
          titel: string
          user_id: string
          woerter: number
        }
        Insert: {
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          inhalt?: Json
          klartext?: string
          titel?: string
          user_id?: string
          woerter?: number
        }
        Update: {
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          inhalt?: Json
          klartext?: string
          titel?: string
          user_id?: string
          woerter?: number
        }
        Relationships: [
          {
            foreignKeyName: "dokument_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
        ]
      }
      einladung: {
        Row: {
          an_user_id: string
          beantwortet_am: string | null
          erstellt_am: string
          id: string
          status: Database["public"]["Enums"]["einladung_status"]
          von_user_id: string
          von_username: string | null
          ziel_faellig_am: string | null
          ziel_id: string
          ziel_titel: string
          ziel_typ: string
        }
        Insert: {
          an_user_id: string
          beantwortet_am?: string | null
          erstellt_am?: string
          id?: string
          status?: Database["public"]["Enums"]["einladung_status"]
          von_user_id: string
          von_username?: string | null
          ziel_faellig_am?: string | null
          ziel_id: string
          ziel_titel: string
          ziel_typ?: string
        }
        Update: {
          an_user_id?: string
          beantwortet_am?: string | null
          erstellt_am?: string
          id?: string
          status?: Database["public"]["Enums"]["einladung_status"]
          von_user_id?: string
          von_username?: string | null
          ziel_faellig_am?: string | null
          ziel_id?: string
          ziel_titel?: string
          ziel_typ?: string
        }
        Relationships: []
      }
      externer_feed: {
        Row: {
          aktiv: boolean
          id: string
          name: string
          url: string
          user_id: string
          zuletzt_synchronisiert: string | null
        }
        Insert: {
          aktiv?: boolean
          id?: string
          name: string
          url: string
          user_id: string
          zuletzt_synchronisiert?: string | null
        }
        Update: {
          aktiv?: boolean
          id?: string
          name?: string
          url?: string
          user_id?: string
          zuletzt_synchronisiert?: string | null
        }
        Relationships: []
      }
      fach: {
        Row: {
          aktiv: boolean
          anwesenheitspflicht: boolean
          ects: number | null
          erstellt_am: string
          farbe: string | null
          fehltage_genutzt: number
          fehltage_korrektur: number
          id: string
          max_fehltage: number | null
          name: string
          semester: string | null
          semester_kennung: string | null
          user_id: string
          vorlesungsmodus_fragen: boolean
        }
        Insert: {
          aktiv?: boolean
          anwesenheitspflicht?: boolean
          ects?: number | null
          erstellt_am?: string
          farbe?: string | null
          fehltage_genutzt?: number
          fehltage_korrektur?: number
          id?: string
          max_fehltage?: number | null
          name: string
          semester?: string | null
          semester_kennung?: string | null
          user_id: string
          vorlesungsmodus_fragen?: boolean
        }
        Update: {
          aktiv?: boolean
          anwesenheitspflicht?: boolean
          ects?: number | null
          erstellt_am?: string
          farbe?: string | null
          fehltage_genutzt?: number
          fehltage_korrektur?: number
          id?: string
          max_fehltage?: number | null
          name?: string
          semester?: string | null
          semester_kennung?: string | null
          user_id?: string
          vorlesungsmodus_fragen?: boolean
        }
        Relationships: []
      }
      hochschule: {
        Row: {
          art: string
          domains: string[]
          id: string
          kurzname: string | null
          land: string
          name: string
          ort: string | null
          website: string | null
        }
        Insert: {
          art?: string
          domains?: string[]
          id: string
          kurzname?: string | null
          land: string
          name: string
          ort?: string | null
          website?: string | null
        }
        Update: {
          art?: string
          domains?: string[]
          id?: string
          kurzname?: string | null
          land?: string
          name?: string
          ort?: string | null
          website?: string | null
        }
        Relationships: []
      }
      hochschule_semester: {
        Row: {
          geaendert_am: string
          geaendert_von: string | null
          hochschule_id: string
          pruefung_beginn: string | null
          pruefung_ende: string | null
          rueckmeldung_bis: string | null
          semester: string
          vorlesung_beginn: string
          vorlesung_ende: string
        }
        Insert: {
          geaendert_am?: string
          geaendert_von?: string | null
          hochschule_id: string
          pruefung_beginn?: string | null
          pruefung_ende?: string | null
          rueckmeldung_bis?: string | null
          semester: string
          vorlesung_beginn: string
          vorlesung_ende: string
        }
        Update: {
          geaendert_am?: string
          geaendert_von?: string | null
          hochschule_id?: string
          pruefung_beginn?: string | null
          pruefung_ende?: string | null
          rueckmeldung_bis?: string | null
          semester?: string
          vorlesung_beginn?: string
          vorlesung_ende?: string
        }
        Relationships: [
          {
            foreignKeyName: "hochschule_semester_hochschule_id_fkey"
            columns: ["hochschule_id"]
            isOneToOne: false
            referencedRelation: "hochschule"
            referencedColumns: ["id"]
          },
        ]
      }
      kalender_eintrag: {
        Row: {
          google_event_id: string
          inhalt_hash: string
          quelle_id: string
          quelle_typ: string
          user_id: string
        }
        Insert: {
          google_event_id: string
          inhalt_hash: string
          quelle_id: string
          quelle_typ: string
          user_id?: string
        }
        Update: {
          google_event_id?: string
          inhalt_hash?: string
          quelle_id?: string
          quelle_typ?: string
          user_id?: string
        }
        Relationships: []
      }
      kalender_verbindung: {
        Row: {
          access_token: string | null
          access_token_ablauf: string | null
          anbieter: string
          erstellt_am: string
          kalender_id: string | null
          refresh_token: string
          user_id: string
          zuletzt_abgeglichen: string | null
        }
        Insert: {
          access_token?: string | null
          access_token_ablauf?: string | null
          anbieter?: string
          erstellt_am?: string
          kalender_id?: string | null
          refresh_token: string
          user_id?: string
          zuletzt_abgeglichen?: string | null
        }
        Update: {
          access_token?: string | null
          access_token_ablauf?: string | null
          anbieter?: string
          erstellt_am?: string
          kalender_id?: string | null
          refresh_token?: string
          user_id?: string
          zuletzt_abgeglichen?: string | null
        }
        Relationships: []
      }
      ki_gedaechtnis: {
        Row: {
          bereich: string
          erstellt_am: string
          fest: boolean
          geaendert_am: string
          id: string
          inhalt: string
          nachricht_id: string | null
          quelle: string
          sicherheit: number
          status: string
          user_id: string
          zuletzt_genutzt: string | null
        }
        Insert: {
          bereich: string
          erstellt_am?: string
          fest?: boolean
          geaendert_am?: string
          id?: string
          inhalt: string
          nachricht_id?: string | null
          quelle?: string
          sicherheit?: number
          status?: string
          user_id?: string
          zuletzt_genutzt?: string | null
        }
        Update: {
          bereich?: string
          erstellt_am?: string
          fest?: boolean
          geaendert_am?: string
          id?: string
          inhalt?: string
          nachricht_id?: string | null
          quelle?: string
          sicherheit?: number
          status?: string
          user_id?: string
          zuletzt_genutzt?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ki_gedaechtnis_nachricht_id_fkey"
            columns: ["nachricht_id"]
            isOneToOne: false
            referencedRelation: "ki_nachricht"
            referencedColumns: ["id"]
          },
        ]
      }
      ki_nachricht: {
        Row: {
          eingabe_art: string
          erstellt_am: string
          id: string
          inhalt: string
          rolle: string
          unterhaltung_id: string
          user_id: string
          werkzeug_daten: Json | null
        }
        Insert: {
          eingabe_art?: string
          erstellt_am?: string
          id?: string
          inhalt?: string
          rolle: string
          unterhaltung_id: string
          user_id?: string
          werkzeug_daten?: Json | null
        }
        Update: {
          eingabe_art?: string
          erstellt_am?: string
          id?: string
          inhalt?: string
          rolle?: string
          unterhaltung_id?: string
          user_id?: string
          werkzeug_daten?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "ki_nachricht_unterhaltung_id_fkey"
            columns: ["unterhaltung_id"]
            isOneToOne: false
            referencedRelation: "ki_unterhaltung"
            referencedColumns: ["id"]
          },
        ]
      }
      ki_nutzung: {
        Row: {
          einheit: string
          erfolgreich: boolean
          erstellt_am: string
          funktion: string
          id: string
          kontingent: string
          menge: number
          tokens_aus: number | null
          tokens_ein: number | null
          user_id: string
        }
        Insert: {
          einheit?: string
          erfolgreich?: boolean
          erstellt_am?: string
          funktion: string
          id?: string
          kontingent?: string
          menge?: number
          tokens_aus?: number | null
          tokens_ein?: number | null
          user_id: string
        }
        Update: {
          einheit?: string
          erfolgreich?: boolean
          erstellt_am?: string
          funktion?: string
          id?: string
          kontingent?: string
          menge?: number
          tokens_aus?: number | null
          tokens_ein?: number | null
          user_id?: string
        }
        Relationships: []
      }
      ki_tagesvorschlag: {
        Row: {
          datum: string
          erstellt_am: string
          geaendert_am: string
          id: string
          neu_erstellt: boolean
          status: string
          user_id: string
          vorschlaege: Json
        }
        Insert: {
          datum: string
          erstellt_am?: string
          geaendert_am?: string
          id?: string
          neu_erstellt?: boolean
          status?: string
          user_id?: string
          vorschlaege?: Json
        }
        Update: {
          datum?: string
          erstellt_am?: string
          geaendert_am?: string
          id?: string
          neu_erstellt?: boolean
          status?: string
          user_id?: string
          vorschlaege?: Json
        }
        Relationships: []
      }
      ki_thema_stand: {
        Row: {
          aktualisiert_am: string
          beherrschung: number
          fach_id: string | null
          fehlerbild: string | null
          id: string
          thema: string
          user_id: string
          versuche: number
        }
        Insert: {
          aktualisiert_am?: string
          beherrschung?: number
          fach_id?: string | null
          fehlerbild?: string | null
          id?: string
          thema: string
          user_id?: string
          versuche?: number
        }
        Update: {
          aktualisiert_am?: string
          beherrschung?: number
          fach_id?: string | null
          fehlerbild?: string | null
          id?: string
          thema?: string
          user_id?: string
          versuche?: number
        }
        Relationships: [
          {
            foreignKeyName: "ki_thema_stand_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
        ]
      }
      ki_unterhaltung: {
        Row: {
          erstellt_am: string
          geaendert_am: string
          id: string
          titel: string
          user_id: string
          zusammenfassung: string | null
          zusammengefasst_bis: string | null
        }
        Insert: {
          erstellt_am?: string
          geaendert_am?: string
          id?: string
          titel?: string
          user_id?: string
          zusammenfassung?: string | null
          zusammengefasst_bis?: string | null
        }
        Update: {
          erstellt_am?: string
          geaendert_am?: string
          id?: string
          titel?: string
          user_id?: string
          zusammenfassung?: string | null
          zusammengefasst_bis?: string | null
        }
        Relationships: []
      }
      kk_karte: {
        Row: {
          box: number
          erstellt_am: string
          fehler: number
          geaendert_am: string
          id: string
          intervall_tage: number
          ki_erzeugt: boolean
          leichtigkeit: number
          naechste_abfrage: string
          quelle_notiz_id: string | null
          rueckseite: string
          stapel_id: string
          user_id: string
          vorderseite: string
          wiederholungen: number
          zuletzt_gelernt: string | null
        }
        Insert: {
          box?: number
          erstellt_am?: string
          fehler?: number
          geaendert_am?: string
          id?: string
          intervall_tage?: number
          ki_erzeugt?: boolean
          leichtigkeit?: number
          naechste_abfrage?: string
          quelle_notiz_id?: string | null
          rueckseite: string
          stapel_id: string
          user_id?: string
          vorderseite: string
          wiederholungen?: number
          zuletzt_gelernt?: string | null
        }
        Update: {
          box?: number
          erstellt_am?: string
          fehler?: number
          geaendert_am?: string
          id?: string
          intervall_tage?: number
          ki_erzeugt?: boolean
          leichtigkeit?: number
          naechste_abfrage?: string
          quelle_notiz_id?: string | null
          rueckseite?: string
          stapel_id?: string
          user_id?: string
          vorderseite?: string
          wiederholungen?: number
          zuletzt_gelernt?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kk_karte_quelle_notiz_id_fkey"
            columns: ["quelle_notiz_id"]
            isOneToOne: false
            referencedRelation: "notiz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kk_karte_stapel_id_fkey"
            columns: ["stapel_id"]
            isOneToOne: false
            referencedRelation: "kk_stapel"
            referencedColumns: ["id"]
          },
        ]
      }
      kk_stapel: {
        Row: {
          erstellt_am: string
          fach_id: string | null
          geaendert_am: string
          id: string
          name: string
          user_id: string
        }
        Insert: {
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          name: string
          user_id?: string
        }
        Update: {
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kk_stapel_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
        ]
      }
      lern_session: {
        Row: {
          aufgabe_id: string | null
          aufgabe_typ: string | null
          dauer_minuten: number
          fach_id: string | null
          id: string
          start: string
          user_id: string
        }
        Insert: {
          aufgabe_id?: string | null
          aufgabe_typ?: string | null
          dauer_minuten: number
          fach_id?: string | null
          id?: string
          start: string
          user_id: string
        }
        Update: {
          aufgabe_id?: string | null
          aufgabe_typ?: string | null
          dauer_minuten?: number
          fach_id?: string | null
          id?: string
          start?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lern_session_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
        ]
      }
      lernraum: {
        Row: {
          erstellt_am: string
          fach_id: string
          geaendert_am: string
          id: string
          user_id: string
        }
        Insert: {
          erstellt_am?: string
          fach_id: string
          geaendert_am?: string
          id?: string
          user_id?: string
        }
        Update: {
          erstellt_am?: string
          fach_id?: string
          geaendert_am?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lernraum_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
        ]
      }
      lernraum_nachricht: {
        Row: {
          erstellt_am: string
          id: string
          inhalt: string
          lernraum_id: string
          meta: Json
          rolle: string
          user_id: string
        }
        Insert: {
          erstellt_am?: string
          id?: string
          inhalt: string
          lernraum_id: string
          meta?: Json
          rolle: string
          user_id?: string
        }
        Update: {
          erstellt_am?: string
          id?: string
          inhalt?: string
          lernraum_id?: string
          meta?: Json
          rolle?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lernraum_nachricht_lernraum_id_fkey"
            columns: ["lernraum_id"]
            isOneToOne: false
            referencedRelation: "lernraum"
            referencedColumns: ["id"]
          },
        ]
      }
      lernraum_quelle: {
        Row: {
          datei_id: string | null
          erstellt_am: string
          id: string
          lernraum_id: string
          notiz_id: string | null
          status: string
          user_id: string
        }
        Insert: {
          datei_id?: string | null
          erstellt_am?: string
          id?: string
          lernraum_id: string
          notiz_id?: string | null
          status: string
          user_id?: string
        }
        Update: {
          datei_id?: string | null
          erstellt_am?: string
          id?: string
          lernraum_id?: string
          notiz_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lernraum_quelle_datei_id_fkey"
            columns: ["datei_id"]
            isOneToOne: false
            referencedRelation: "datei"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lernraum_quelle_lernraum_id_fkey"
            columns: ["lernraum_id"]
            isOneToOne: false
            referencedRelation: "lernraum"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lernraum_quelle_notiz_id_fkey"
            columns: ["notiz_id"]
            isOneToOne: false
            referencedRelation: "notiz"
            referencedColumns: ["id"]
          },
        ]
      }
      literatur_quelle: {
        Row: {
          abgerufen_am: string | null
          autoren: string
          datei_id: string | null
          erstellt_am: string
          fach_id: string | null
          geaendert_am: string
          id: string
          jahr: number
          ki_erzeugt: boolean
          notiz: string | null
          seiten: string | null
          titel: string
          typ: string
          url: string | null
          user_id: string
          verlag: string | null
        }
        Insert: {
          abgerufen_am?: string | null
          autoren: string
          datei_id?: string | null
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          jahr: number
          ki_erzeugt?: boolean
          notiz?: string | null
          seiten?: string | null
          titel: string
          typ: string
          url?: string | null
          user_id?: string
          verlag?: string | null
        }
        Update: {
          abgerufen_am?: string | null
          autoren?: string
          datei_id?: string | null
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          jahr?: number
          ki_erzeugt?: boolean
          notiz?: string | null
          seiten?: string | null
          titel?: string
          typ?: string
          url?: string | null
          user_id?: string
          verlag?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "literatur_quelle_datei_id_fkey"
            columns: ["datei_id"]
            isOneToOne: false
            referencedRelation: "datei"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "literatur_quelle_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
        ]
      }
      material_freigabe: AblageTabelle<MaterialFreigabe, Omit<MaterialFreigabe, "user_id" | "bearbeiten"> & Partial<MaterialFreigabe>>;
      material_paket: AblageTabelle<MaterialPaket, Pick<MaterialPaket, "chat_id" | "titel"> & Partial<MaterialPaket>>;
      material_paket_element: AblageTabelle<MaterialPaketElement, Omit<MaterialPaketElement, "user_id"> & Partial<MaterialPaketElement>>;
      material_paket_pflege: AblageTabelle<MaterialPaketPflege, Omit<MaterialPaketPflege, "user_id"> & Partial<MaterialPaketPflege>>;
      material_ablage_info: AblageTabelle<AblageInfo, Pick<AblageInfo, "art" | "material_id"> & Partial<AblageInfo>>;
      material_thema: AblageTabelle<AblageThema, Pick<AblageThema, "name" | "fach_id"> & Partial<AblageThema>>;
      material_verknuepfung: AblageTabelle<AblageVerknuepfung,
        Pick<AblageVerknuepfung, "art" | "material_id" | "ziel_art" | "ziel_id"> & Partial<AblageVerknuepfung>>;
      material_ablage_fach: {
        Row: {
          art: string
          ausgeblendet: boolean
          fach_id: string
          material_id: string
          thema_id: string | null
          user_id: string
        }
        Insert: {
          art: string
          ausgeblendet?: boolean
          fach_id: string
          material_id: string
          thema_id?: string | null
          user_id?: string
        }
        Update: {
          art?: string
          ausgeblendet?: boolean
          fach_id?: string
          material_id?: string
          thema_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_ablage_fach_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
        ]
      }
      mindmap: {
        Row: {
          daten: Json
          erstellt_am: string
          fach_id: string | null
          geaendert_am: string
          id: string
          ki_erzeugt: boolean
          name: string
          user_id: string
        }
        Insert: {
          daten?: Json
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          ki_erzeugt?: boolean
          name: string
          user_id?: string
        }
        Update: {
          daten?: Json
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          ki_erzeugt?: boolean
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mindmap_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
        ]
      }
      note: {
        Row: {
          bestanden: boolean | null
          datum: string
          deadline_id: string | null
          fach_id: string
          gewicht: number
          id: string
          pruefung_id: string | null
          titel: string
          user_id: string
          wert: number | null
        }
        Insert: {
          bestanden?: boolean | null
          datum?: string
          deadline_id?: string | null
          fach_id: string
          gewicht?: number
          id?: string
          pruefung_id?: string | null
          titel: string
          user_id: string
          wert?: number | null
        }
        Update: {
          bestanden?: boolean | null
          datum?: string
          deadline_id?: string | null
          fach_id?: string
          gewicht?: number
          id?: string
          pruefung_id?: string | null
          titel?: string
          user_id?: string
          wert?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "note_deadline_id_fkey"
            columns: ["deadline_id"]
            isOneToOne: false
            referencedRelation: "deadline"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "note_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
        ]
      }
      notiz: {
        Row: {
          angepinnt: boolean
          datei_id: string | null
          erstellt_am: string
          fach_id: string | null
          geaendert_am: string
          id: string
          inhalt: string
          ki_erzeugt: boolean
          quelle_transkript_id: string | null
          stundenplan_eintrag_id: string | null
          titel: string
          user_id: string
          vorlesung_datum: string | null
        }
        Insert: {
          angepinnt?: boolean
          datei_id?: string | null
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          inhalt?: string
          ki_erzeugt?: boolean
          quelle_transkript_id?: string | null
          stundenplan_eintrag_id?: string | null
          titel?: string
          user_id?: string
          vorlesung_datum?: string | null
        }
        Update: {
          angepinnt?: boolean
          datei_id?: string | null
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          inhalt?: string
          ki_erzeugt?: boolean
          quelle_transkript_id?: string | null
          stundenplan_eintrag_id?: string | null
          titel?: string
          user_id?: string
          vorlesung_datum?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notiz_datei_id_fkey"
            columns: ["datei_id"]
            isOneToOne: false
            referencedRelation: "datei"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notiz_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notiz_quelle_transkript_id_fkey"
            columns: ["quelle_transkript_id"]
            isOneToOne: false
            referencedRelation: "transkript"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notiz_stundenplan_eintrag_id_fkey"
            columns: ["stundenplan_eintrag_id"]
            isOneToOne: false
            referencedRelation: "stundenplan_eintrag"
            referencedColumns: ["id"]
          },
        ]
      }
      notiz_link: {
        Row: {
          erstellt_am: string
          id: string
          seite: number | null
          user_id: string
          von_notiz_id: string
          ziel_datei_id: string | null
          ziel_notiz_id: string | null
        }
        Insert: {
          erstellt_am?: string
          id?: string
          seite?: number | null
          user_id?: string
          von_notiz_id: string
          ziel_datei_id?: string | null
          ziel_notiz_id?: string | null
        }
        Update: {
          erstellt_am?: string
          id?: string
          seite?: number | null
          user_id?: string
          von_notiz_id?: string
          ziel_datei_id?: string | null
          ziel_notiz_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notiz_link_von_notiz_id_fkey"
            columns: ["von_notiz_id"]
            isOneToOne: false
            referencedRelation: "notiz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notiz_link_ziel_datei_id_fkey"
            columns: ["ziel_datei_id"]
            isOneToOne: false
            referencedRelation: "datei"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notiz_link_ziel_notiz_id_fkey"
            columns: ["ziel_notiz_id"]
            isOneToOne: false
            referencedRelation: "notiz"
            referencedColumns: ["id"]
          },
        ]
      }
      nutzer_blockiert: {
        Row: {
          blockiert_id: string
          erstellt_am: string
          user_id: string
        }
        Insert: {
          blockiert_id: string
          erstellt_am?: string
          user_id?: string
        }
        Update: {
          blockiert_id?: string
          erstellt_am?: string
          user_id?: string
        }
        Relationships: []
      }
      pdf_markierung: {
        Row: {
          datei_id: string
          erstellt_am: string
          farbe: string
          geaendert_am: string
          id: string
          notiz: string | null
          rechtecke: Json
          seite: number
          text: string
          user_id: string
        }
        Insert: {
          datei_id: string
          erstellt_am?: string
          farbe?: string
          geaendert_am?: string
          id?: string
          notiz?: string | null
          rechtecke: Json
          seite: number
          text?: string
          user_id?: string
        }
        Update: {
          datei_id?: string
          erstellt_am?: string
          farbe?: string
          geaendert_am?: string
          id?: string
          notiz?: string | null
          rechtecke?: Json
          seite?: number
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdf_markierung_datei_id_fkey"
            columns: ["datei_id"]
            isOneToOne: false
            referencedRelation: "datei"
            referencedColumns: ["id"]
          },
        ]
      }
      pdf_ordner: {
        Row: {
          erstellt_am: string
          geaendert_am: string
          id: string
          name: string
          user_id: string
        }
        Insert: {
          erstellt_am?: string
          geaendert_am?: string
          id?: string
          name: string
          user_id?: string
        }
        Update: {
          erstellt_am?: string
          geaendert_am?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      pdf_stand: {
        Row: {
          datei_id: string
          geaendert_am: string
          lesezeichen: number[]
          letzte_seite: number
          user_id: string
        }
        Insert: {
          datei_id: string
          geaendert_am?: string
          lesezeichen?: number[]
          letzte_seite?: number
          user_id?: string
        }
        Update: {
          datei_id?: string
          geaendert_am?: string
          lesezeichen?: number[]
          letzte_seite?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdf_stand_datei_id_fkey"
            columns: ["datei_id"]
            isOneToOne: false
            referencedRelation: "datei"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_block: {
        Row: {
          aufgabe_id: string | null
          aufgabe_typ: string | null
          bis: string
          datum: string
          erledigt: boolean
          erstellt_am: string
          fach_id: string | null
          geaendert_am: string
          id: string
          titel: string
          user_id: string
          von: string
        }
        Insert: {
          aufgabe_id?: string | null
          aufgabe_typ?: string | null
          bis: string
          datum: string
          erledigt?: boolean
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          titel: string
          user_id: string
          von: string
        }
        Update: {
          aufgabe_id?: string | null
          aufgabe_typ?: string | null
          bis?: string
          datum?: string
          erledigt?: boolean
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          titel?: string
          user_id?: string
          von?: string
        }
        Relationships: []
      }
      podcast: {
        Row: {
          erstellt_am: string
          geaendert_am: string
          fach_id: string | null
          id: string
          quellen: Json
          skript: Json
          titel: string
          user_id: string
        }
        Insert: {
          erstellt_am?: string
          geaendert_am?: string
          fach_id?: string | null
          id?: string
          quellen?: Json
          skript?: Json
          titel: string
          user_id?: string
        }
        Update: {
          erstellt_am?: string
          geaendert_am?: string
          fach_id?: string | null
          id?: string
          quellen?: Json
          skript?: Json
          titel?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "podcast_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
        ]
      }
      praesentation: {
        Row: {
          design: string
          erstellt_am: string
          fach_id: string | null
          folien: Json
          geaendert_am: string
          id: string
          ki_erzeugt: boolean
          titel: string
          user_id: string
        }
        Insert: {
          design?: string
          erstellt_am?: string
          fach_id?: string | null
          folien?: Json
          geaendert_am?: string
          id?: string
          ki_erzeugt?: boolean
          titel: string
          user_id?: string
        }
        Update: {
          design?: string
          erstellt_am?: string
          fach_id?: string | null
          folien?: Json
          geaendert_am?: string
          id?: string
          ki_erzeugt?: boolean
          titel?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "praesentation_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
        ]
      }
      pruefung: {
        Row: {
          bearbeitung_bis: string | null
          bearbeitung_von: string | null
          datum: string
          dauer_minuten: number | null
          erstellt_am: string
          fach_id: string
          id: string
          nachgefragt_fuer: string | null
          prioritaet: Database["public"]["Enums"]["prioritaet"]
          raum: string | null
          selbst_bis: string | null
          status: Database["public"]["Enums"]["pruefung_status"]
          titel: string
          user_id: string
          zeitschaetzung_min: number | null
        }
        Insert: {
          bearbeitung_bis?: string | null
          bearbeitung_von?: string | null
          datum: string
          dauer_minuten?: number | null
          erstellt_am?: string
          fach_id: string
          id?: string
          nachgefragt_fuer?: string | null
          prioritaet?: Database["public"]["Enums"]["prioritaet"]
          raum?: string | null
          selbst_bis?: string | null
          status?: Database["public"]["Enums"]["pruefung_status"]
          titel: string
          user_id: string
          zeitschaetzung_min?: number | null
        }
        Update: {
          bearbeitung_bis?: string | null
          bearbeitung_von?: string | null
          datum?: string
          dauer_minuten?: number | null
          erstellt_am?: string
          fach_id?: string
          id?: string
          nachgefragt_fuer?: string | null
          prioritaet?: Database["public"]["Enums"]["prioritaet"]
          raum?: string | null
          selbst_bis?: string | null
          status?: Database["public"]["Enums"]["pruefung_status"]
          titel?: string
          user_id?: string
          zeitschaetzung_min?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pruefung_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
        ]
      }
      quelle_seite: {
        Row: {
          datei_id: string
          seite: number
          text: string
          user_id: string
        }
        Insert: {
          datei_id: string
          seite: number
          text: string
          user_id?: string
        }
        Update: {
          datei_id?: string
          seite?: number
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quelle_seite_datei_id_fkey"
            columns: ["datei_id"]
            isOneToOne: false
            referencedRelation: "datei"
            referencedColumns: ["id"]
          },
        ]
      }
      quelle_ueberblick: {
        Row: {
          datei_id: string | null
          erstellt_am: string
          id: string
          inhalt: Json
          notiz_id: string | null
          stand: string
          user_id: string
        }
        Insert: {
          datei_id?: string | null
          erstellt_am?: string
          id?: string
          inhalt: Json
          notiz_id?: string | null
          stand: string
          user_id?: string
        }
        Update: {
          datei_id?: string | null
          erstellt_am?: string
          id?: string
          inhalt?: Json
          notiz_id?: string | null
          stand?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quelle_ueberblick_datei_id_fkey"
            columns: ["datei_id"]
            isOneToOne: false
            referencedRelation: "datei"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quelle_ueberblick_notiz_id_fkey"
            columns: ["notiz_id"]
            isOneToOne: false
            referencedRelation: "notiz"
            referencedColumns: ["id"]
          },
        ]
      }
      push_abo: {
        Row: {
          auth: string
          endpoint: string
          erstellt_am: string
          geraet: string | null
          id: string
          p256dh: string
          user_id: string
        }
        Insert: {
          auth: string
          endpoint: string
          erstellt_am?: string
          geraet?: string | null
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          endpoint?: string
          erstellt_am?: string
          geraet?: string | null
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      quiz: {
        Row: {
          einstellungen: Json
          erstellt_am: string
          fach_id: string | null
          fehler: string | null
          fragen: Json
          geaendert_am: string
          gestartet_am: string | null
          id: string
          quellen: Json
          status: string
          titel: string
          user_id: string
        }
        Insert: {
          einstellungen?: Json
          erstellt_am?: string
          fach_id?: string | null
          fehler?: string | null
          fragen?: Json
          geaendert_am?: string
          gestartet_am?: string | null
          id?: string
          quellen?: Json
          status?: string
          titel: string
          user_id?: string
        }
        Update: {
          einstellungen?: Json
          erstellt_am?: string
          fach_id?: string | null
          fehler?: string | null
          fragen?: Json
          geaendert_am?: string
          gestartet_am?: string | null
          id?: string
          quellen?: Json
          status?: string
          titel?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_versuch: {
        Row: {
          antworten: Json
          erstellt_am: string
          id: string
          max_punkte: number
          modus: string
          punkte: number
          quiz_id: string
          user_id: string
        }
        Insert: {
          antworten?: Json
          erstellt_am?: string
          id?: string
          max_punkte?: number
          modus?: string
          punkte?: number
          quiz_id: string
          user_id?: string
        }
        Update: {
          antworten?: Json
          erstellt_am?: string
          id?: string
          max_punkte?: number
          modus?: string
          punkte?: number
          quiz_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_versuch_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quiz"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          avatar_pfad: string | null
          darstellung: Json
          hintergrund: Json
          hochschule_frei: string | null
          hochschule_id: string | null
          mensa_id: number | null
          mensa_name: string | null
          hub_layout: Json | null
          ki_audio_einwilligung: string | null
          ki_einwilligung: string | null
          ki_gedaechtnis_an: boolean
          ki_kennenlernen: Json
          ki_profil: Json
          standard_ort: Database["public"]["Enums"]["veranstaltung_ort"]
          vorlese_stimme: string | null
          streak_count: number
          streak_freezes: number
          streak_last_active: string | null
          symbolleiste: Json | null
          theme: Database["public"]["Enums"]["theme"]
          user_id: string
          username: string | null
          work_station: Json
        }
        Insert: {
          avatar_pfad?: string | null
          darstellung?: Json
          hintergrund?: Json
          hochschule_frei?: string | null
          hochschule_id?: string | null
          mensa_id?: number | null
          mensa_name?: string | null
          hub_layout?: Json | null
          ki_audio_einwilligung?: string | null
          ki_einwilligung?: string | null
          ki_gedaechtnis_an?: boolean
          ki_kennenlernen?: Json
          ki_profil?: Json
          standard_ort?: Database["public"]["Enums"]["veranstaltung_ort"]
          vorlese_stimme?: string | null
          streak_count?: number
          streak_freezes?: number
          streak_last_active?: string | null
          symbolleiste?: Json | null
          theme?: Database["public"]["Enums"]["theme"]
          user_id: string
          username?: string | null
          work_station?: Json
        }
        Update: {
          avatar_pfad?: string | null
          darstellung?: Json
          hintergrund?: Json
          hochschule_frei?: string | null
          hochschule_id?: string | null
          mensa_id?: number | null
          mensa_name?: string | null
          hub_layout?: Json | null
          ki_audio_einwilligung?: string | null
          ki_einwilligung?: string | null
          ki_gedaechtnis_an?: boolean
          ki_kennenlernen?: Json
          ki_profil?: Json
          standard_ort?: Database["public"]["Enums"]["veranstaltung_ort"]
          vorlese_stimme?: string | null
          streak_count?: number
          streak_freezes?: number
          streak_last_active?: string | null
          symbolleiste?: Json | null
          theme?: Database["public"]["Enums"]["theme"]
          user_id?: string
          username?: string | null
          work_station?: Json
        }
        Relationships: [
          {
            foreignKeyName: "settings_hochschule_id_fkey"
            columns: ["hochschule_id"]
            isOneToOne: false
            referencedRelation: "hochschule"
            referencedColumns: ["id"]
          },
        ]
      }
      stundenplan_ausnahme: {
        Row: {
          besonderheit: Database["public"]["Enums"]["termin_besonderheit"] | null
          datum: string
          datum_neu: string | null
          eintrag_id: string
          end_zeit: string | null
          erstellt_am: string
          id: string
          ort: Database["public"]["Enums"]["veranstaltung_ort"] | null
          start_zeit: string | null
          user_id: string
        }
        Insert: {
          besonderheit?: Database["public"]["Enums"]["termin_besonderheit"] | null
          datum: string
          datum_neu?: string | null
          eintrag_id: string
          end_zeit?: string | null
          erstellt_am?: string
          id?: string
          ort?: Database["public"]["Enums"]["veranstaltung_ort"] | null
          start_zeit?: string | null
          user_id: string
        }
        Update: {
          besonderheit?: Database["public"]["Enums"]["termin_besonderheit"] | null
          datum?: string
          datum_neu?: string | null
          eintrag_id?: string
          end_zeit?: string | null
          erstellt_am?: string
          id?: string
          ort?: Database["public"]["Enums"]["veranstaltung_ort"] | null
          start_zeit?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stundenplan_ausnahme_eintrag_id_fkey"
            columns: ["eintrag_id"]
            isOneToOne: false
            referencedRelation: "stundenplan_eintrag"
            referencedColumns: ["id"]
          },
        ]
      }
      stundenplan_eintrag: {
        Row: {
          besonderheit: Database["public"]["Enums"]["termin_besonderheit"]
          dozent: string | null
          end_zeit: string
          fach_id: string
          id: string
          ort: Database["public"]["Enums"]["veranstaltung_ort"]
          raum: string | null
          start_zeit: string
          tag: Database["public"]["Enums"]["wochentag"]
          user_id: string
        }
        Insert: {
          besonderheit?: Database["public"]["Enums"]["termin_besonderheit"]
          dozent?: string | null
          end_zeit: string
          fach_id: string
          id?: string
          ort?: Database["public"]["Enums"]["veranstaltung_ort"]
          raum?: string | null
          start_zeit: string
          tag: Database["public"]["Enums"]["wochentag"]
          user_id: string
        }
        Update: {
          besonderheit?: Database["public"]["Enums"]["termin_besonderheit"]
          dozent?: string | null
          end_zeit?: string
          fach_id?: string
          id?: string
          ort?: Database["public"]["Enums"]["veranstaltung_ort"]
          raum?: string | null
          start_zeit?: string
          tag?: Database["public"]["Enums"]["wochentag"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stundenplan_eintrag_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
        ]
      }
      tabelle: {
        Row: {
          daten: Json
          erstellt_am: string
          fach_id: string | null
          geaendert_am: string
          id: string
          titel: string
          user_id: string
        }
        Insert: {
          daten?: Json
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          titel?: string
          user_id?: string
        }
        Update: {
          daten?: Json
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          titel?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tabelle_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
        ]
      }
      todo: {
        Row: {
          bearbeitung_bis: string | null
          bearbeitung_von: string | null
          erledigt: boolean
          erledigt_am: string | null
          erstellt_am: string
          fach_id: string | null
          faellig_am: string | null
          id: string
          parent_id: string | null
          prioritaet: Database["public"]["Enums"]["prioritaet"]
          selbst_bis: string | null
          titel: string
          user_id: string
          wiederhol_regel: string | null
          zeitschaetzung_min: number | null
          zugewiesen_an: string | null
        }
        Insert: {
          bearbeitung_bis?: string | null
          bearbeitung_von?: string | null
          erledigt?: boolean
          erledigt_am?: string | null
          erstellt_am?: string
          fach_id?: string | null
          faellig_am?: string | null
          id?: string
          parent_id?: string | null
          prioritaet?: Database["public"]["Enums"]["prioritaet"]
          selbst_bis?: string | null
          titel: string
          user_id: string
          wiederhol_regel?: string | null
          zeitschaetzung_min?: number | null
          zugewiesen_an?: string | null
        }
        Update: {
          bearbeitung_bis?: string | null
          bearbeitung_von?: string | null
          erledigt?: boolean
          erledigt_am?: string | null
          erstellt_am?: string
          fach_id?: string | null
          faellig_am?: string | null
          id?: string
          parent_id?: string | null
          prioritaet?: Database["public"]["Enums"]["prioritaet"]
          selbst_bis?: string | null
          titel?: string
          user_id?: string
          wiederhol_regel?: string | null
          zeitschaetzung_min?: number | null
          zugewiesen_an?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "todo_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "todo_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "todo"
            referencedColumns: ["id"]
          },
        ]
      }
      transkript: {
        Row: {
          absaetze: Json
          erstellt_am: string
          fach_id: string | null
          geaendert_am: string
          id: string
          quelle: string
          sprache: string
          text: string
          titel: string
          user_id: string
        }
        Insert: {
          absaetze?: Json
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          quelle?: string
          sprache?: string
          text?: string
          titel: string
          user_id?: string
        }
        Update: {
          absaetze?: Json
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          quelle?: string
          sprache?: string
          text?: string
          titel?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transkript_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
        ]
      }
      transkript_teil: {
        Row: {
          datei_id: string | null
          erstellt_am: string
          fehler: string | null
          geaendert_am: string
          gestartet_am: string | null
          id: string
          nr: number
          segmente: Json
          sekunden: number
          status: string
          text: string
          transkript_id: string
          user_id: string
        }
        Insert: {
          datei_id?: string | null
          erstellt_am?: string
          fehler?: string | null
          geaendert_am?: string
          gestartet_am?: string | null
          id?: string
          nr: number
          segmente?: Json
          sekunden: number
          status?: string
          text?: string
          transkript_id: string
          user_id?: string
        }
        Update: {
          datei_id?: string | null
          erstellt_am?: string
          fehler?: string | null
          geaendert_am?: string
          gestartet_am?: string | null
          id?: string
          nr?: number
          segmente?: Json
          sekunden?: number
          status?: string
          text?: string
          transkript_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transkript_teil_datei_id_fkey"
            columns: ["datei_id"]
            isOneToOne: false
            referencedRelation: "datei"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transkript_teil_transkript_id_fkey"
            columns: ["transkript_id"]
            isOneToOne: false
            referencedRelation: "transkript"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_verifizierung: {
        Row: {
          bestaetigt_am: string | null
          code_hash: string | null
          code_laeuft_ab: string | null
          email: string
          erstellt_am: string
          gesendet_am: string[]
          gueltig_bis: string | null
          hochschule_id: string | null
          user_id: string
          versuche: number
        }
        Insert: {
          bestaetigt_am?: string | null
          code_hash?: string | null
          code_laeuft_ab?: string | null
          email: string
          erstellt_am?: string
          gesendet_am?: string[]
          gueltig_bis?: string | null
          hochschule_id?: string | null
          user_id: string
          versuche?: number
        }
        Update: {
          bestaetigt_am?: string | null
          code_hash?: string | null
          code_laeuft_ab?: string | null
          email?: string
          erstellt_am?: string
          gesendet_am?: string[]
          gueltig_bis?: string | null
          hochschule_id?: string | null
          user_id?: string
          versuche?: number
        }
        Relationships: [
          {
            foreignKeyName: "uni_verifizierung_hochschule_id_fkey"
            columns: ["hochschule_id"]
            isOneToOne: false
            referencedRelation: "hochschule"
            referencedColumns: ["id"]
          },
        ]
      }
      whiteboard: {
        Row: {
          daten: Json
          erstellt_am: string
          fach_id: string | null
          geaendert_am: string
          id: string
          name: string
          user_id: string
        }
        Insert: {
          daten?: Json
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          name: string
          user_id?: string
        }
        Update: {
          daten?: Json
          erstellt_am?: string
          fach_id?: string | null
          geaendert_am?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whiteboard_fach_id_fkey"
            columns: ["fach_id"]
            isOneToOne: false
            referencedRelation: "fach"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      team_updates_abgleichen: { Args: { eintraege: Json; aktive_prs: number[] }; Returns: undefined };
      material_paket_erstellen: { Args: { p_chat_id: string; p_titel: string; p_material: Json }; Returns: string }
      material_thema_vorschlag: { Args: { p_fach: string; p_name: string; p_material: Json }; Returns: undefined }
      material_themen_sortieren: { Args: { p_fach: string; p_reihenfolge: string[] }; Returns: undefined };
      material_speicherbelegung: { Args: Record<never, never>; Returns: number };
      material_dateinamen: { Args: { p_fach: string | null; p_ohne: string | null }; Returns: string[] };

      aufgabe_arbeitszeit: {
        Args: { p_id: string; p_typ: string }
        Returns: { minuten: number; user_id: string; username: string | null }[]
      }
      hochschule_zur_domain: { Args: { p_domain: string }; Returns: string }
      push_abo_speichern: {
        Args: { p_auth: string; p_endpoint: string; p_geraet: string | null; p_p256dh: string }
        Returns: string
      }
      erinnerungen_erzeugen: {
        Args: { jetzt?: string }
        Returns: number
      }
      benachrichtigungen_fuer_faellige_deadlines: {
        Args: never
        Returns: undefined
      }
      benutzer_per_email: {
        Args: { p_email: string }
        Returns: {
          user_id: string
          username: string
        }[]
      }
      benutzer_suchen: {
        Args: { suchtext: string }
        Returns: {
          user_id: string
          username: string
        }[]
      }
      chat_direkt_starten: { Args: { p_user_id: string }; Returns: string }
      chat_fuer_deadline: { Args: { p_deadline_id: string }; Returns: string }
      chat_gelesen: { Args: { p_chat_id: string }; Returns: undefined }
      chat_gruppe_erstellen: {
        Args: { p_name: string; p_user_ids: string[] }
        Returns: string
      }
      chat_mitglieder: {
        Args: { p_chat_id: string }
        Returns: {
          user_id: string
          username: string
        }[]
      }
      chat_uebersicht: {
        Args: never
        Returns: {
          chat_id: string
          deadline_id: string
          letzte_nachricht: string
          letzte_nachricht_am: string
          mitglieder: number
          name: string
          partner_id: string
          typ: string
          ungelesen: number
        }[]
      }
      chat_ungelesen_gesamt: { Args: never; Returns: number }
      deadline_mitglieder: {
        Args: { p_deadline_id: string }
        Returns: {
          ist_ersteller: boolean
          status: Database["public"]["Enums"]["einladung_status"]
          user_id: string
          username: string
        }[]
      }
      ist_blockiert: { Args: { p_a: string; p_b: string }; Returns: boolean }
      ist_chat_mitglied: { Args: { p_chat_id: string }; Returns: boolean }
      ist_ersteller: {
        Args: { p_user_id: string; p_ziel_id: string; p_ziel_typ: string }
        Returns: boolean
      }
      ist_mitglied: {
        Args: { p_ziel_id: string; p_ziel_typ: string }
        Returns: boolean
      }
      ist_username_verfuegbar: {
        Args: { p_username: string }
        Returns: boolean
      }
      warteliste_eintragen: {
        Args: { p_email: string; p_quelle: string; p_ip_hash: string; p_einwilligung: boolean }
        Returns: undefined
      }
      ist_admin: { Args: never; Returns: boolean }
      warteliste_uebersicht: {
        Args: never
        Returns: {
          id: string
          email: string
          quelle: string
          erstellt_am: string
          freigeschaltet: boolean
        }[]
      }
      warteliste_freischalten: { Args: { p_id: string }; Returns: undefined }
      ki_kontingent_buchen: {
        Args: {
          p_einheit: string
          p_funktion: string
          p_kontingent: string
          p_limit: number
          p_menge: number
          p_zeitraum: string
        }
        Returns: string
      }
      ki_nutzung_abschliessen: {
        Args: {
          p_erfolgreich: boolean
          p_id: string
          p_tokens_aus: number
          p_tokens_ein: number
        }
        Returns: undefined
      }
      ki_nutzung_buchen: {
        Args: { p_funktion: string; p_limit: number }
        Returns: string
      }
      nachricht_loeschen: { Args: { p_id: string }; Returns: undefined }
      nachricht_senden: {
        Args: {
          p_anhang_id?: string
          p_anhang_typ?: string
          p_chat_id: string
          p_text: string
        }
        Returns: {
          anhang: Json | null
          chat_id: string
          erstellt_am: string
          geloescht: boolean
          id: string
          text: string
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "chat_nachricht"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      notenschnitt: { Args: never; Returns: number }
      pruefung_mitglieder: {
        Args: { p_pruefung_id: string }
        Returns: {
          ist_ersteller: boolean
          status: Database["public"]["Enums"]["einladung_status"]
          user_id: string
          username: string
        }[]
      }
      todo_mitglieder: {
        Args: { p_todo_id: string }
        Returns: {
          ist_ersteller: boolean
          status: Database["public"]["Enums"]["einladung_status"]
          user_id: string
          username: string
        }[]
      }
      user_id_von_username: { Args: { p_username: string }; Returns: string }
    }
    Enums: {
      deadline_kategorie: "NORMAL" | "BAFOEG" | "SEMESTERBEITRAG"
      deadline_typ: "ABGABE" | "FRIST" | "SONSTIGE" | "TERMIN" | "GRUPPENARBEIT"
      einladung_status: "OFFEN" | "ANGENOMMEN" | "ABGELEHNT"
      prioritaet: "HOCH" | "MITTEL" | "NIEDRIG"
      pruefung_status: "ANSTEHEND" | "BESTANDEN" | "NICHT_BESTANDEN"
      quelle: "MANUELL" | "EXTERN"
      termin_besonderheit: "KEINE" | "AUSFALL" | "GASTVORTRAG"
      theme: "HELL" | "DUNKEL" | "SYSTEM"
      veranstaltung_ort: "PRAESENZ" | "ONLINE"
      wochentag: "MO" | "DI" | "MI" | "DO" | "FR" | "SA" | "SO"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      deadline_kategorie: ["NORMAL", "BAFOEG", "SEMESTERBEITRAG"],
      deadline_typ: ["ABGABE", "FRIST", "SONSTIGE", "TERMIN", "GRUPPENARBEIT"],
      einladung_status: ["OFFEN", "ANGENOMMEN", "ABGELEHNT"],
      prioritaet: ["HOCH", "MITTEL", "NIEDRIG"],
      pruefung_status: ["ANSTEHEND", "BESTANDEN", "NICHT_BESTANDEN"],
      quelle: ["MANUELL", "EXTERN"],
      termin_besonderheit: ["KEINE", "AUSFALL", "GASTVORTRAG"],
      theme: ["HELL", "DUNKEL", "SYSTEM"],
      veranstaltung_ort: ["PRAESENZ", "ONLINE"],
      wochentag: ["MO", "DI", "MI", "DO", "FR", "SA", "SO"],
    },
  },
} as const
