# Quiz no Yaiba – V3 · Pfad des Mondes
## Vollständiger Design- und Funktionsbrief für eine weiterentwickelnde KI

**Stand:** 20. Dezember 2026 · Version 3 der veröffentlichten Web-App.
**Ziel:** Ein kinderfreundliches, nicht kommerzielles Anime-Fanquiz, das sich wie ein japanisches Fantasy-Abenteuer anfühlt. Eigenständiges UI und originale Landschaftsillustrationen; keine Kopie eines bestehenden Spieleinterfaces. Die vorhandenen Fragen, Kategorien, Duelle, XP, Erfolge und das Profil nicht entfernen.

### 1. Gestalterische DNA

- **Stimmung:** Mondschein, dunkelblauer Nachthimmel, magisches türkisfarbenes Wasser, violette Glyzinien, goldene Tempeldekorationen, warme Laternen. Japanisch inspirierte Fantasy statt eines generischen, flachen Dashboards.
- **Hochwertig statt hektisch:** weiche Übergänge, ruhige Kamerawirkung, dezente Leuchteffekte. Die Quizfrage stets gut lesbar, Hintergrundbilder unter den Bedienelementen gedimmt. Keine dauernden Blinkeffekte.
- **Primäre Illustration:** die originalen Bilder in `dist/assets/`. Nicht durch Emojis, generische Farbverläufe oder zufällige Motive ersetzen. Die hochaufgelösten Vorlagen im Ordner `originale/grafiken/` dienen der weiteren Grafikproduktion.
- **Logo:** rundes Mondsiegel mit goldener Fragezeichen-Form, türkisfarbener Energie und violetten Blüten. Es erscheint in der Navigation, auf der Hauptkachel, auf der Rückseite der Quizkarten, bei Erfolgen und in der Mitte des Mondrads.
- **Typografie:** Georgia / Times New Roman für atmosphärische Überschriften, System-Sans-Serif für Bedienoberfläche und Text. Große, gut lesbare Frage. Keine Schrift-Downloads oder externen Bibliotheken nötig.
- **Layout:** mobil zuerst, mit unterer Navigation, kompaktem Kopfbereich und großen Touchflächen. Auf breiten Bildschirmen feste linke Navigation und größere Karten. Hintergrundbilder im Anschnitt, aber wichtige Inhalte bleiben sichtbar.

### 2. Farben und Komponenten

| Token / Verwendung | Farbwert |
|---|---|
| Hintergrund, Nacht | `#081223` |
| Dunkle Oberfläche | `#121F34` |
| Helle Oberfläche | `#1A2C43` |
| Gold, Überschriften | `#FFDFA0` |
| Gold, Kontur | `#977747` |
| Haupttext | `#FCF1DE` |
| Sekundärtext | `#C1CDDE` |
| Türkis, Erfolg / Energie | `#7EDBD0` |
| Lavendel, Magie | `#C8A9FF` |
| Rahmen | `#42516A` |
| Gold-Button | `linear-gradient(180deg,#FFDFA4,#C39250)` |
| Kartenfläche | `linear-gradient(142deg,#1B344B,#0F1B30)` |
| Richtige Antwort | `#196659` → `#15443D`, Kontur `#8CE5B5` |
| Falsche Antwort | `#583545`, Kontur `#DE929B` |
| Zeitdruck ab 5 s | `#C97853` → `#E9AF66` |

**Komponenten:** Hauptkachel mit Goldrahmen (21 px Radius), Karten mit 15–19 px Radius, Goldbuttons (13 px), runde Siegel/Icons, chronologische Kapitelkarten, Segmente des Mondrads. Primäraktionen gold; Sekundäraktionen tiefblau mit goldener Kontur. Keine überladenen Beschriftungen.

Die verbindliche Umsetzung steht in `dist/style.css` (Grundlayout) und `dist/adventure.css` (V3-Theme und neue Komponenten). Beide Stylesheets werden geladen. Die zweite Datei überschreibt Teile der ersten; nicht eine davon eigenmächtig weglassen.

### 3. App-Struktur und Navigation

- **Übersicht:** Hauptkachel „Pfad des Mondes“, große märchenhafte Kulisse, Mondsiegel, Schaltfläche „Abenteuer beginnen/fortsetzen“, freies Quiz. Das Mondrad-Icon erscheint oben rechts in dieser Kachel und zeigt „Frei“, wenn der kostenlose Dreh noch verfügbar ist. Darunter: Kapitelübersicht, Kartensammlung, Quiz-Duell, Trainingsplatz, Tagesmission, Rang.
- **Mondpfad:** vertikale Abenteuerkarte in einer Torii-/Glyzinienlandschaft. Fünf Siegel sind von unten nach oben angeordnet. Aktives Siegel mit türkisem Glanz, gesperrte Siegel gedämpft. Auswahl eines Kapitels zeigt Illustration, kurze Beschreibung, Prüfungen und Karte. Auf kleinen Bildschirmen folgt das Detail unter der Karte.
- **Quiz:** Kategorie + Frage auf einer drehenden Karte, vier Antworten, 15-Sekunden-Anzeige, Fortschrittsmarkierungen. Historische Kategorien, freies Quiz, Duell und Tagesmission funktionieren weiterhin.
- **Karten:** Sammlungsansicht mit fünf illustrierten, freischaltbaren Karten. Durch Tippen auf eine freigespielte Karte dreht sie sich um und zeigt die Rückseite mit Mondsiegel und Beschreibung.
- **Profil:** Spielername, XP, Rang, Mondmünzen, Karten, Erfolge, Historie, Musiklautstärke, expliziter Reset mit Rückfrage.
- **Duell:** lokaler simulierter Computergegner namens Mond-Rivale; kein Online-Multiplayer oder synchronisierter Mehrspieler.
- **Erfolge:** bestehende Abzeichen plus Abenteuer-Abzeichen.

Mobil: Start, Mondpfad, Quiz, Karten, Profil. Duell und Erfolge über die Startseite/Profil erreichbar.
Desktop: zusätzliche direkte Navigation für Duell und Erfolge.

### 4. Adventure-Spielregeln

Die vorhandene Fragenbank enthält 32 Fanquiz-Fragen in sechs Kategorien. Das Abenteuer verwendet diese Bank, die Auswahl wird je Runde gemischt. Keine neuen Anime-Fakten ohne Prüfung erfinden.

| Kapitel | 1. Prüfung / Kategorie | 2. Prüfung / Kategorie | Sammelkarte |
|---|---|---|---|
| 1 Glyzinienwald | Die ersten Gefährten / Charakterwissen | Die Botschaft der Krähe / Die Welt | Segen der Glyzinien |
| 2 Tempel des Wassers | Die Kraft des Atems / Atemtechniken | Die nächste Mission / Geschichte | Siegel der Strömung |
| 3 Berg der Nebel | Die Säulen des Korps / Säulen | Prüfung im Nebel / gemischt | Wächter des Nebels |
| 4 Tal der Flammen | Die Elemente der Stärke / Atemtechniken | Geheimnisse der Nacht / Dämonen | Siegel der Flamme |
| 5 Festung des Mondes | Die letzte Reise / Geschichte | Die Mondprüfung / gemischt | Krone des Mondes |

- Fünf Fragen je Prüfung, mindestens drei richtige Antworten zum Bestehen.
- Die zweite Prüfung eines Kapitels öffnet sich erst nach der ersten. Das nächste Kapitel öffnet sich nach beiden bestandenen Prüfungen.
- Höchstes erreichtes Ergebnis pro Prüfung wird gespeichert. Prüfung darf wiederholt werden. Kapitelkarte einmalig nach beiden bestandenen Prüfungen.
- Jede richtige Antwort gibt am Rundenende 20 XP und 5 Mondmünzen. Abschluss einer Runde gibt zusätzlich 10 XP. Erstmalig bestandene Abenteuerprüfung: +10 Mondmünzen. Erstmalig erledigte Tagesmission des Tages: +25 XP.
- Duell: 5 Fragen, simulierte Computerantworten (58 % Trefferwahrscheinlichkeit je Frage), Sieg bei mehr richtigen Antworten als Gegner.
- Rangstufen: Mond-Anwärter (0 XP), Glyzinien-Schüler (100 XP), Nebel-Wächter (250 XP), Sternen-Jäger (500 XP), Quiz-Hashira (900 XP).
- Die Belohnungen sind virtuelle Spielwerte ohne Geldwert; keine Echtgeldkäufe.

### 5. Mondrad

**Einbauposition:** oben rechts auf der Hauptkachel; rundes App-Icon mit goldenem Ring, kleine Markierung „Frei“ vor der täglichen Gratisdrehung. Rad öffnet in einem Dialog mit gedimmtem Hintergrund. Das App-Icon sitzt zusätzlich in der Radmitte.

**Tagesregeln:** maximal 5 Drehungen, lokales Kalenderdatum. Kosten: `[0, 5, 10, 20, 50]` Mondmünzen. Erstdreh gratis, Startguthaben neuer Spieler: 400 virtuelle Mondmünzen. Bei zu wenig Münzen und nach fünf Drehungen ist der Dreh-Button nicht verfügbar.

**Neun gleich große 40°-Segmente, im Code in dieser Reihenfolge ab dem oberen Zeiger im Uhrzeigersinn:**

| Index | Gewinn | Farbe | Textfarbe |
|---:|---|---|---|
| 0 | Niete | #252C47 | #F4EDF1 |
| 1 | 2 Mondmünzen | #C69B52 | #1A2233 |
| 2 | Niete | #17253F | #F4EDF1 |
| 3 | 5 XP | #267D77 | #FFFDF3 |
| 4 | Niete | #252C47 | #F4EDF1 |
| 5 | 5 Mondmünzen | #E2B971 | #202239 |
| 6 | 10 XP | #3F9892 | #FFFDF3 |
| 7 | 10 Mondmünzen | #C99B52 | #202239 |
| 8 | 15 XP | #286E70 | #FFFDF3 |

Gleichverteilung: jedes Segment 1/9. CSS-Conic-Gradient mit Startwinkel −20°, Zeiger oben. Drei Umdrehungen plus Winkel bis zum zufällig bestimmten Segment, 4,2 Sekunden weiche Auslaufbewegung. Kosten, Gewinn, Tageszähler und Auswahl werden sofort gemeinsam gespeichert; kein erneuter Dreh durch Reload derselben Seite. Ergebnis nach Auslaufen anzeigen. Keine Echtgeldzahlung, keine Auszahlungen, keine käuflichen Münzen.

### 6. Bewegungsdesign

| Effekt | Dauer / Verhalten |
|---|---|
| Seitenwechsel | 720 ms ruhiges Einblenden + 7 px Bewegung, `cubic-bezier(.22,.72,.24,1)` |
| Mondrad-Icon | 850 ms einmaliges sanftes Erscheinen, Skalierung .88 → 1 |
| Dialog | 500 ms, sanftes Erscheinen, leichtes Skalieren |
| Fragenkarte | 820 ms, Y-Rotation 180° → 0°, 50 ms Verzögerung, Logo-Rückseite |
| Antworten | 450 ms, Beginn nach 680 ms, 8 px sanftes Einschweben |
| Zeitbalken | startet erst 1.250 ms nach Beginn des Kartenwechsels und damit nach fertiger Animation |
| Antwort | weiche Farbänderung (300–400 ms), kurzes Feedback; keine hektische automatische nächste Frage |
| Nächste Frage | erst nach bewusstem Tippen; wieder 15 volle Sekunden nach Kartenwechsel |
| Ergebnis | Mondsiegel mit 1.100 ms sanfter Skalierung .92 → 1 |
| Sammelkarte | 850 ms 3D-Y-Drehung |
| Mondrad | 4.200 ms, `cubic-bezier(.15,.55,.13,1)`, Ergebnis nach ca. 4.300 ms |
| Reduzierte Bewegung | `prefers-reduced-motion` respektieren; Animationen auf praktisch null reduzieren, Quiz sofort freigeben |

**Wichtig:** Zeitdruck ausschließlich während einer aktiven Frage; ab 5 Sekunden wechselt die Anzeige sanft zu warmem Kupfer, mit dezenten Tönen. Kein hektisches Dauerblinken, keine Verzögerung zwischen Frage und Zeitstart auf Kosten der 15 Sekunden.

### 7. Musik und Ton

Verwendete app-optimierte Dateien:
- `dist/assets/audio/moonlit-wisteria.mp3` – *Moonlit Wisteria 01*, Hauptmenü, Mondpfad, Kategorien, Sammlung und Ergebnis. Lautheit technisch ca. −24,4 LUFS, Spitzenwert −9,2 dBFS.
- `dist/assets/audio/trial-by-mind.mp3` – *Trial by Mind*, während der Quizrunde / im Kampf. Lautheit ca. −20,4 LUFS, Spitzenwert −5,8 dBFS.

Beide vom Benutzer bereitgestellten Stücke sind vollständig enthalten. Für die App wurden sie im Pegel abgesenkt (−9,5 dB bzw. −5,5 dB) und als Stereo-MP3 ohne Covergrafik gespeichert. Unveränderte Eingabedateien zusätzlich unter `originale/musik/` im Vollpaket.

- Überblendung zwischen Menü/Kampf über 1,5 s mit weicher S-Kurve. Der Kampftrack läuft während aufeinanderfolgender Fragen weiter.
- Nach Beantwortung einer Frage wird die Kampfmusik sanft auf 72 % des eigentlichen Wertes abgesenkt und zur nächsten Frage zurückgeführt.
- Regler im Profil: 0–100 %, Standard 80 %. Stummschaltung dauerhaft im lokalen Speicher. Beim ersten Benutzer-Tipp wird das Abspielen freigegeben; Autoplay-Beschränkung des Browsers respektieren.
- Dezente originale Feedback-Töne für richtige/falsche Antwort, Zeitdruck, Ablauf und Abschluss.
- Auf unsichtbarem Tab wird die Musik pausiert. Das Audio-System steht in `dist/sound.js`.
- `dojo.mp3` und `battle.mp3` sind ältere, derzeit nicht verwendete Tracks, nur als Bestandteile des bisherigen Quellprojekts enthalten.

### 8. Grafikzuordnung

| Verwendung | Datei unter `dist/assets/` | Hochauflösende Vorlage (nur Vollpaket) |
|---|---|---|
| Logo, Quizkarten, Radmitte, Belohnung | `icon.jpg` | `originale/grafiken/app-icon.png` |
| Glyzinienwald, Abenteuerkarte | `path.jpg` | `originale/grafiken/glyzinienwald-torii.png` |
| Tempel des Wassers, Quiz-Hintergrund | `night.jpg` | `originale/grafiken/tempel-mondlicht.png` |
| Berg der Nebel | `mist.jpg` | linkes Drittel des Triptychons |
| Tal der Flammen | `flame.jpg` | mittleres Drittel des Triptychons |
| Festung des Mondes, Hauptkachel | `moon.jpg` | rechtes Drittel des Triptychons |
| Ältere Dojo-Kulisse aus V2 | `moon-temple.png` | bereits als Original im App-Ordner |

Die drei neuen Weltillustrationen stammen aus `originale/grafiken/berg-flamme-mondpalast-triptychon.png`; die JPEGs sind für die Bildschirmdarstellung aus den drei Teilbildern vorbereitet. Der zusätzliche Wasserenergie-Effekt ist eine optionale Originalgrafik für weitere Animationen.

Die beiden MP4-Dateien im Ordner `optional/startanimation/` sind der frühere, separat entworfene 2,4-Sekunden-Introfilm (mit/ohne Sound, 1080 × 2340). **Sie sind noch nicht in der aktuellen V3 eingebaut.** Bei späterem Einbau die leise Version verwenden und die Menü-Musik erst danach bzw. weich starten; keine Verzögerung bei wiederholter Navigation.

### 9. Technische Umsetzung und Datensicherung

- Statische responsive Web-App ohne Framework und ohne Serverabhängigkeit: `dist/index.html`, `dist/style.css`, `dist/adventure.css`, `dist/app.js`, `dist/sound.js`.
- Keine Hosting-Konten, API-Schlüssel, Zugangsdaten, personenbezogene Spielstände oder Hosting-Konfiguration im Export.
- Neutraler Standardspielername „Spieler“ statt des individuellen Namens der Original-App; auf der Profilseite änderbar.
- Bestehenden localStorage-Schlüssel `quiz-no-yaiba-v1` beibehalten, damit Updates auf derselben Domain die bisherigen Fortschritte nicht löschen. Speicherinhalt: name, xp, rounds, correct, total, wins, perfect, history, daily, coins, missions, wheel.
- `missions` speichert Bestleistungen anhand von Kapitel-ID und Missionsindex (`wisteria-0`, `water-1` usw.). `wheel` nutzt day, turns und last.
- `quiz-no-yaiba-sound`: on/off. `quiz-no-yaiba-volume`: 0 bis 1.
- Der vollständige Original-Spielstand eines Nutzers ist nicht Bestandteil des Pakets. Auf anderer Domain entsteht eigener lokaler Spielstand. Für Multiplayer/Cloudsync müsste eine separate Lösung entwickelt werden.
- Ein Fanprojekt, nicht offiziell, nicht kommerziell. Originale eigene Landschaftsgrafiken; vorhandene Quizfragen beziehen sich auf Demon Slayer. Musikdateien vom Benutzer bereitgestellt. Vor frei zugänglicher oder kommerzieller Veröffentlichung Nutzungsrechte prüfen; dieser Export enthält keine pauschale Lizenzzusage.
- Keine Anmeldung oder Zahlung nötig, um den Code lokal auszuführen.

### 10. Prüfungen und Übergabe

```bash
node scripts/test-quiz.cjs
python -m http.server 8000 --directory dist
```

Danach `http://localhost:8000` im Browser öffnen. Auf Android eine bereitgestellte Webseite oder einen lokalen Webserver benutzen; Textvorschau eines HTML-Dokuments ist kein ausgeführtes Spiel.

Getestet: die 15-Sekunden-Zeitlogik in allen Standardmodi; frühe Klicks während der Animation; Missions- und Kapitel-Sperren; kartengebundene Freischaltung; Münzen/XP; tägliche Drehkosten, Limit, Guthaben und Speichern; Audio-Umschaltung und Lautstärke mit Test-Doubles. Die vorherige Live-Entwicklervorschau zeigte Startseite, Mondrad, Pfad und Quiz. Eine eigenständige Prüfung auf dem Zielgerät, insbesondere der Musik, bleibt notwendig.

**Weiterentwicklungsauftrag:** Die App nicht durch ein neues generisches Design ersetzen. Die V3-Dateien und Assets sind Grundlage, der vorliegende Brief erklärt die bewussten Entscheidungen. Die bestehende Quizlogik und Progression erhalten, bei weiteren Funktionen das Mondlicht-Design, Karten, Kapitel und sanfte Animationen beibehalten. Änderungen am Design zuerst nachvollziehbar und in einer spielbaren Vorschau demonstrieren.
