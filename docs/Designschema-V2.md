# Quiz no Yaiba · Designschema V2

**Projekt:** Inoffizielles Demon-Slayer-Fanquiz  
**Sprache:** Deutsch  
**Stand:** Version 2 – 19. Dezember 2026  
**Ziel:** Spielerische, altersgerechte Wissensfragen für Fans; Mobile-first-Oberfläche mit Desktop-Unterstützung.

Dieses Designdokument beschreibt die tatsächlich realisierte V2. Das vollständige, übertragbare Projekt befindet sich im ZIP-Paket. Bei visuellen Detailfragen ist `dist/style.css` die exakte Referenz. Die exportierte Version enthält keinen persönlichen Spielernamen, keine Kontodaten und keinen Spielstand aus dem privaten Originalprojekt.

## 1. Designidee

- Stil: düstere, aber freundliche japanische Anime-Fantasy bei Mondlicht; edel, motivierend, übersichtlich.
- Leitbild: ein Dojo bzw. Trainingsplatz mit einem leuchtenden Mond, violetten Glyzinien, japanischem Tempel, türkisfarbener Energie und warmen Laternen.
- Kontrast: tiefes Nachtblau, Goldrahmen, helle Texte; farbige Kategorie-Akzente.
- Primärer Button: goldener Verlauf mit dunkler Schrift, dezentem Glow und abgerundeten Ecken.
- Eigenständige grafische Gestaltung: keine Kopie der Quizduell-Oberfläche, keine offiziellen Demon-Slayer-Illustrationen, keine blutigen Darstellungen.

## 2. Farbpalette

| Design-Token | Hex | Einsatz |
|---|---|---|
| bg | #0B1120 | Haupt-Hintergrund |
| surface | #141D31 | Grundfläche |
| surface2 | #1A2539 | Erhöhte Fläche |
| gold | #E8C67D | Gold-Akzente, Highlights, Rang |
| gold2 | #977747 | Goldener dunkler Rahmen |
| text | #F7F3ED | Haupttext |
| muted | #A9B5C8 | Nebentext |
| teal | #5DE6C7 | Positive Rückmeldungen, Fokus |
| lav | #C8A9FF | Violette Akzente |
| line | #26344C | Trennlinien |
| CTA oben | #F8E0A1 | Goldener Button, Verlauf |
| CTA unten | #D9A958 | Goldener Button, Verlauf |
| CTA Text | #182035 | Dunkler Buttontext |
| Korrekt Hintergrund | #194B3F | Antwort richtig |
| Korrekt Rahmen | #65DBAC | Antwort richtig |
| Falsch Hintergrund | #562C3D | Antwort falsch |
| Falsch Rahmen | #E9859B | Antwort falsch |
| Timer normal | #A6F4D6 | Zeitangabe |
| Timer Warnung | #FFB4BC | Letzte fünf Sekunden |
| Timer Warnfläche | #552735 | Letzte fünf Sekunden |

### Kategorie-Farbcode

| Kategorie | Symbol | Akzent | Rahmen | Leuchteffekt (RGBA-Hex) |
|---|---|---|---|---|
| Charakterwissen | 人 | #78E6C6 | #3D8D85 | #24756B66 |
| Atemtechniken | 水 | #93D4FF | #4B81AE | #335FB466 |
| Die Säulen | 炎 | #FFD195 | #A97941 | #94612F66 |
| Die Dämonen | 月 | #F2A0BF | #9B526D | #9E405766 |
| Die Geschichte | 花 | #D7B3FF | #8063AD | #68469A66 |
| Die Welt | 鳥 | #C9DF8B | #697E4F | #566A3266 |

## 3. Typografie und Formen

- Body: Inter (falls lokal vorhanden), System-UI, Segoe UI bzw. System-Sans-Serif; 16 px.
- Hero und Überschriften: Georgia / Times New Roman / Serif. Hero desktop 34–60 px, mobil 37–42 px. Hauptüberschriften 30–42 px, Quizfrage 23–32 px, Abschnittstitel 21–23 px.
- Überschriften hell, wichtige Worte gold und beim Hero kursiv. Kleine semantische Label mit Großbuchstaben und Letterspacing.
- Hauptkarten: 16–18 px Radius; Hero: 21 px; Kategorien: 15 px; Buttons: 10–11 px; runde Rang- und Profilsymbole.
- Gradienten, feine Rahmen und Glows statt harter Schatten. Fokus-Rahmen 3 px türkis (#5DE6C7).
- Symbolik: Unicode-Zeichen, japanische Schriftzeichen und CSS-gezeichnete Formen, keine externe Icon-Bibliothek.

## 4. Layout und Responsive-Verhalten

### Desktop (> 800 px)
- Links: feste Navigation, Breite standardmäßig 235 px, zwischen 801 und 1120 px 200 px.
- Main: Abstand entsprechend Sidebar, Innenabstand 24–48 px, sanfter dunkelblauer radialer Hintergrund.
- Kopfzeile: Begrüßung und XP, Ton-Schalter, Profil.
- Hero: mindestens 325 px hoch, breite Hintergrundillustration und dunkler Text-Overlay auf der linken Seite. Gold-CTA unter Headline, rundes Mond-Siegel rechts unten.
- Darunter: zweispaltiges Dashboard. Links Kategorien in 2 Spalten, rechts Duell, Tagesmission und Rangkarte.
- Quiz: zentrierter Container max. 750 px; Antwortbuttons in zwei Spalten. Goldener Fortschrittsbalken zeigt Frage 1–5, separater Zeitbalken zeigt verbleibende Zeit.
- Kategorie-Übersicht: 3 Spalten auf großen Desktop-Geräten; 2 bei kleineren Desktop-Geräten.

### Mobil (≤ 800 px)
- Keine Sidebar, feste untere Navigation (Start, Quiz, Duell, Erfolge, Profil).
- Kompakte Kopfzeile mit Mond-Logo, Audio-Schalter, XP und Profil.
- Hero kompakt, Text links über dunklem Bildverlauf.
- 2 Kategorie-Spalten, restliche Sektionen untereinander bzw. zweispaltig bei genügend Platz.
- ≤ 420 px: Antwortbuttons einspaltig; kleinere Abstände, gut erreichbare Touch-Flächen.
- ≤ 380 px: besonders kompakte Kopfzeile.
- Rücksicht auf `prefers-reduced-motion`; keine blinkenden Vollbildanimationen.

## 5. Ansichten und Komponenten

| Ansicht | Inhalt und Layout |
|---|---|
| Start / Dojo | Hero, Quiz starten, sechs Kategorien, Duell und Tagesmission, Rangfortschritt |
| Kategorien | Sechs farbcodierte Kategorien als Karten; gemischte Runde |
| Duell-Arena | Vergleich zweier originaler Mond-Symbole, Punktestand, Startbutton; Gegner ist ein Computer |
| Quiz | Frage x/5, Sekunden-Anzeige, zwei Fortschrittsbalken, Kategorie, Frage, vier Antworten A–D |
| Feedback | Grün bei richtig, Rot bei falsch oder Zeitüberschreitung; kurze Erklärung und nächste Frage |
| Ergebnis | Goldener Stern/Krone, Ergebnis, XP und Buttons „Nochmal spielen“, „Zum Dojo“ |
| Erfolge | Sechs runde Abzeichen, freigeschaltet gold, gesperrt gedämpft |
| Profil | Name editierbar, aktueller Rang, XP-Balken, Spielhistorie und Trefferquote |

## 6. Grafiken und Musik

**Tatsächlich enthaltene Grafik:** `dist/assets/moon-temple.png` – originale, KI-generierte Hintergrundillustration (1672 × 941 Pixel, PNG). Sie enthält Tempel, Glyzinien, Mond und eine eigenständige Fantasy-Figur. Kein offizieller Seriencharakter. Alle anderen UI-Grafiken sind in CSS und Unicode umgesetzt, also vollständig editierbar.

**Grafik-Briefing (für eine neue Variation):**

> Originale, handgemalte Anime-Fantasy-Landschaft, japanischer Tempel bei Nacht, großer leuchtender türkisfarbener Mond, violette Glyzinien im oberen Bildbereich, tiefblaue Pinien, Nebel, warme goldene Laternen, kleine eigene verhüllte Fantasy-Figur von hinten auf einer Tempeltreppe, dezente leuchtende Wasserschleifen. Hohe Detailqualität und ruhige, freundliche Atmosphäre. Breites 16:9-Format, linkes Drittel dunkel und frei für Text, reichhaltige Motive rechts. Keine Schrift, kein Interface, keine offiziellen Charaktere, keine Gewalt.

**Originalmusik:**
- `dist/assets/audio/dojo.mp3` – 48 Sekunden, 80 BPM, ruhiges japanisch inspiriertes Dojo-Thema.
- `dist/assets/audio/battle.mp3` – ca. 31 Sekunden, 124 BPM, rhythmisierte Quiz-/Duellmusik.
- Beide Stücke werden in Schleife abgespielt. `dist/sound.js` verwaltet Abspielen, Moduswechsel, Stummschaltung, Countdown- und Antworttöne. Die Musik wurde für das Projekt neu komponiert, nicht aus dem Anime übernommen.
- Optionaler Generator: `scripts/compose_music.py` (Python, NumPy, SciPy, ffmpeg).

## 7. App-Funktionalität und Datenmodell

- Vanilla HTML, CSS und JavaScript; keine Framework-Abhängigkeiten.
- 32 enthaltene Fragen; Kategorien, gemischte Runden und Tagesmission. Fünf Fragen je Runde; vier Antwortoptionen mit gemischter Reihenfolge.
- 15 Sekunden je Frage in allen Modi. Ab fünf Sekunden Warnfarbe und kurze Töne; bei null Sekunden keine Antwort mehr möglich. Feedback wird angezeigt, nächste Frage startet erst beim Tippen.
- Richtige Antwort = ein Quizpunkt, 20 XP; jede abgeschlossene Runde = 10 Bonus-XP. Erste Tagesmission eines Tages zusätzlich 25 XP.
- Duell: lokaler Computergegner; simulierte Trefferwahrscheinlichkeit 58 %. Kein Online-Mehrspielermodus.
- Ränge: Mond-Anwärter (0 XP), Glyzinien-Schüler (100 XP), Nebel-Wächter (250 XP), Sternen-Jäger (500 XP), Quiz-Hashira (900 XP).
- Persistenz: `localStorage`, Schlüssel `quiz-no-yaiba-v1` für Spielstand und `quiz-no-yaiba-sound` für Ton.
- Daten des Spielers: `name, xp, rounds, correct, total, wins, perfect, history, daily`.
- Frage: `id, cat, q, correct, choices, info`.
- Kategorie: `id, name, sub, icon, accent, border, glow`.
- Musik startet erst nach einer Interaktion, entsprechend Browser-Autoplay-Regeln.

## 8. Dateien

- `dist/index.html`: Grundstruktur, Navigation, Kopfzeile.
- `dist/style.css`: Vollständiges grafisches Design, Farben, Komponenten, responsive Layouts.
- `dist/app.js`: Quizfragen, Spielregeln, Ansichten, Fortschritte, Countdown.
- `dist/sound.js`: Audio- und Soundeffektlogik.
- `dist/assets/`: Originalgrafik und zwei Originalmusikstücke.
- `design-schema.json`: maschinenlesbare Design-Tokens und strukturierte Anwendungsparameter.
- `scripts/test-quiz.cjs`: automatisierte Logiktests.
- `README.md`: Start- und Weitergabeanleitung.

## 9. Kopierfertiger Prompt für eine andere KI

> Du erhältst das Projekt „Quiz no Yaiba V2“, ein eigenständig gestaltetes, mobiles Anime-Fanquiz. Analysiere zuerst die mitgelieferten Dateien: HTML, CSS, JS, Grafik, MP3s und design-schema.json. Verwende die vorhandenen Assets und die Design-Tokens als verbindliche Referenz. Bewahre die schlanke, edle japanische Mondlicht-Optik: #0B1120 als dunklen Hintergrund, #E8C67D als Gold-Akzent, #5DE6C7 als positives Türkis, #C8A9FF als Violett, Georgia für Überschriften, System-Sans für UI. Die Navigation muss auf Smartphones unten, auf Desktop links bleiben. Alle Quizansichten müssen 15 Sekunden pro Frage, eine rote Warnphase ab fünf Sekunden und Antwortfeedback in Grün/Rot besitzen. Musik soll als Originalmusik aus dem Paket wiederverwendet werden und erst nach User-Interaktion starten; Ton muss abschaltbar sein. Behalte die lokalen Spielstände bzw. die dokumentierte Speicherstruktur, die sechs Kategorien, Quiz und Computerduell, XP und Abzeichen bei, sofern ich keine Änderung verlange. Erstelle keine identische Kopie einer kommerziellen Quiz-App und verwende keine offiziellen Charakterbilder oder Musik aus bestehenden Serien. Frage bei grundlegenden Abweichungen nach, mache Annahmen transparent und teste die Funktionen.

## 10. Projektcharakter

Das Paket ist ein eigenständiges, inoffizielles Fanprojekt. Serien-, Figuren- und Markennamen beziehen sich auf das quizbezogene Thema; eine Erlaubnis zur Nutzung fremder offizieller Marken, Seriengrafiken oder Musik ist damit nicht verbunden. Die exportierte Grafik und Musik wurden für diese App neu erstellt.
