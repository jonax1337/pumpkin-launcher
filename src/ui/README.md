# Kit

Die Bauteile der Oberfläche. Aussehen: `ui.css` (nur Klassen und Farben), Layout im Einzelfall: Tailwind-Utilities. Import immer aus `@/ui`.
Warum es so aussieht: `docs/design/DIORAMA.md`.

## Regeln
- Ein Bildschirm hat **einen Raum und höchstens einen Bogen**. Im Bogen stehen Zeilen mit Haarlinie, keine Karten, keine Fläche in einer Fläche.
- **Farben** nur über `--ink`, `--quiet`, `--room`, `--sheet`, `--line`, `--tint`, `--tint2`, `--warn`, `--bad`. Das Orange (`--play`) gehört allein dem Spielen-Block.
- **Schriftstufen** nur über `--t-s` (13), `--t-m` (15), `--t-l` (18), `--t-xl` (24); sie wachsen mit der Textgröße der Einstellungen.
- Ecken 3 px (`--r`), nie rund. Kein Verlauf, kein Glas, kein Leuchten, keine Versalien.
- **Höchstens ein** `look="strong"` je Bildschirm, wiederholte Zeilenaktionen sind `IconButton` oder `.up`.
- Ein Zustand steht als Wort mit Symbol da (`Flag`), nie nur als Farbe.
- Jede Angabe steht einmal. Keine Punkte-Ketten, keine Überzeilen, keine Erklärsätze zu Dingen, die man sieht.
- Symbolknöpfe heißen `IconButton` und haben ein `label` (Name und Tooltip).

## Bauteile
| Bauteil | Wofür |
|---|---|
| `LeavingSheet` | Bogen der vorigen Seite, der hinausgleitet; `Screen` setzt ihn auf Seiten ohne Bogen |
| `Sheet`, `SheetTabs`, `TabPanel`, `SheetHead`, `SheetScroll`, `SheetFoot` | der Bogen von oben nach unten; `onPoint` eines Reiters lädt seinen Inhalt schon beim Zeigen |
| `Note` | Hinweiszeile über dem Inhalt, mit Aktionen |
| `Part`, `Row`, `RowText`, `Option` | Zwischenüberschrift, Listenzeile, Einstellungszeile |
| `Empty`, `Flag`, `Progress`, `Skel` | leerer Zustand, Zustandswort, Fortschritt, Platzhalter |
| `Column` | schmale Spalte im Raum (`layout="wide"`); ein `<nav>` darin ist fertig gestaltet |
| `Button`, `ButtonLink`, `IconButton`, `TextButton`, `SlimButton` | Knöpfe; `disabled` nimmt ihnen nicht den Fokus, solange sie ihn haben; `TextButton` steht im Satz, `SlimButton` am Ende einer Abschnittszeile |
| `Switch`, `CheckMark`, `Segments`, `ChoiceGroup`, `ChoiceRow`, `Slider` | Auswahl; ein Schalter wirkt sofort |
| `TextField`, `SearchField`, `TextArea`, `LabeledField` | Eingaben, mit sichtbarer Beschriftung oder `aria-label` |
| `Select`, `PickButton` | Auswahl aus einer Liste; `PickButton` als Auslöser eines `Menu` |
| `Menu`, `ContextMenu` | Einträge als Liste (`MenuEntry[]`), `"-"` ist ein Trenner, `{ label }` eine leise Zeile, etwa der Grund für gesperrte Einträge; `onPoint` eines Eintrags liest beim Zeigen schon, was er gleich braucht |
| `Dialog`, `DialogActions`, `DialogClose`, `ConfirmDialog` | Dialoge; Rückfragen nennen Folge und Verb |
| `Tip`, `Trunc` | Tooltip, einzeiliger Text mit Volltext im Tooltip |
| `toastUndo` | Meldung mit „Rückgängig“ (auch Strg+Z); andere Meldungen über `toast` aus `sonner` |

Fließtext (Beschreibungen, Neuigkeiten) bekommt die Klasse `prose`, Pfade und Befehle die Klasse `code`.
Eigenes CSS einer Seite liegt neben ihr, steht in `@layer components { … }` und beginnt mit dem Namen der Seite.
