# Etappe 2 – Online-Duell (Planung, Stand 20.12.2026)

## Freischaltung
Ausbildung (10 Runden, alle 6 Kategorien, 3 Duellsiege gegen den Mond-Rivalen) + Station 2 + Abschlussprüfung (4 von 5, 3 Versuche pro Tag).

## Anmeldung & Freunde (geändert 20.12.: keine echte Anmeldung)
- Nur Benutzername, keine E-Mail, kein Passwort, keine weiteren Daten
- Technisch: anonyme Supabase-Anmeldung (Gerät bekommt eine unsichtbare Kennung), Benutzername eindeutig (Groß-/Kleinschreibung egal), Prüfung „schon vergeben“ beim Tippen
- 3–16 Zeichen: Buchstaben, Zahlen, Leerzeichen, - und _; später nicht änderbar
- Freunde werden über ihren Benutzernamen gesucht und hinzugefügt (kein Freundescode)

## Ablauf (wie Quizduell)
- 6 Runden × 3 Fragen, asynchron
- Wer dran ist, wählt aus 3 zufälligen Kategorien; Gegner spielt dieselben 3 Fragen und wählt die nächste Kategorie
- Gleicher Fragebildschirm (Zeitlimit, Blitz, VS-Balken), keine Hilfen
- Nach jeder Runde Antworten des Gegners sichtbar
- 3 Tage nicht gespielt → automatische Niederlage
- Höchstens 3 Duelle gleichzeitig

## Online-Atem (getrennt vom normalen Atem)
- 5 Atem, +1 pro Stunde
- −1 pro verlorenem Duell (neue Duelle starten ist frei)
- Im Laden kaufbar: 1 Online-Atem für 600 Mondmünzen

## Belohnungen
- Sieg 15, Unentschieden 10, Niederlage 3 Mondmünzen (dazu 2 pro richtiger Antwort wie offline)

## Online-Arena (Gold-Stil)
- Listen: Du bist dran / Warte auf Gegner / Beendet
- „Neues Duell“ aus der Freundesliste, rotes Abzeichen wenn man dran ist (Push später)

## Supabase
- Tabellen: profiles, friends, duels, duel_rounds; Row Level Security (nur eigene Duelle)
- Cloud-Spielstand (Münzen, Figur, Fortschritt)
- Hinweis: Gratis-Projekte pausieren nach ca. 1 Woche ohne Nutzung

## Vorgehen
1. Bedienbarer Entwurf der Arena mit Beispiel-Duellen → Ok vom Nutzer abwarten
2. Erst dann Supabase anbinden
