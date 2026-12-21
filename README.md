# Quiz no Yaiba

Inoffizielles, nicht kommerzielles Dämonenjäger-Fanquiz – als Android-App mit automatischen Updates.

**Version 2.1.5**

## So funktioniert es

- **`www/`** enthält die eigentliche App (HTML, CSS, JavaScript, Bilder, Musik).
  Netlify veröffentlicht diesen Ordner. Jede Änderung hier ist beim nächsten Öffnen der App automatisch da.
- **Die Android-App** ist eine feste Hülle (Capacitor). Sie lädt die App von Netlify und speichert sie
  für den Offline-Betrieb. Eine neue APK ist nur nötig, wenn sich Icon, App-Name oder die Hülle ändern.
- **GitHub Actions** baut die APK automatisch (`.github/workflows/android.yml`) und legt sie unter
  **Releases** ab. Von Hand starten: Reiter **Actions** → „Android-App bauen“ → **Run workflow**.

## Einrichtung

1. **Netlify:** „Add new site“ → „Import an existing project“ → GitHub → `quiz-no-yaiba`.
   Einstellungen werden aus `netlify.toml` gelesen (Ordner `www`, kein Build-Befehl).
   Seitenname: **`quiz-no-yaiba`**, damit die Adresse `https://quiz-no-yaiba.netlify.app` lautet.
   Bei einem anderen Namen muss die Adresse in `capacitor.config.json` angepasst werden.
2. **APK installieren:** Unter **Releases** die Datei `quiz-no-yaiba.apk` auf dem Handy herunterladen,
   antippen und die Installation erlauben. Beim ersten Start braucht die App einmal Internet.

## Wichtig

- **`android-signing/release.keystore`** ist der Signaturschlüssel der App. Nur Updates mit demselben
  Schlüssel lassen sich über die installierte App installieren. Nicht löschen, Repo privat halten.
- Spielstände werden im Speicher der App auf dem Gerät gesichert und hängen an der Netlify-Adresse.
  Die Adresse darf sich deshalb nicht mehr ändern.
- Fragen stehen in `www/questions.js` (Stand: bis einschließlich Hashira-Training, ohne Infinity Castle).
- Bei jeder neuen Version `VERSION` in `www/sw.js` und die Versionsangabe im Footer von `www/index.html` erhöhen.

## Tests

```
node scripts/test-quiz.cjs
```

## Inhalt

| Pfad | Zweck |
|---|---|
| `www/` | Die App selbst |
| `assets/` | Icon und Startbild für die Android-App |
| `capacitor.config.json` | Einstellungen der Android-Hülle |
| `netlify.toml` | Einstellungen für Netlify |
| `scripts/` | Logiktests und ältere Musikgeneratoren (die aktuelle Musik ist KI-erzeugt) |
| `docs/` | Designschema |

Keine Verbindung zu den Rechteinhabern von Demon Slayer. Grafik und Musik wurden für diese App neu erstellt.
