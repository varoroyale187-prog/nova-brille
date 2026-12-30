# Nova auf der Meta Ray-Ban Display

So läuft es: Du tippst auf der Brille ins Feld „Frag Nova …“ und diktierst. Die Brille schickt die Frage verschlüsselt über das Internet an Nova auf deinem PC. Nova erledigt es und die Antwort steht im Display (und wird vorgelesen, wenn du willst).

Nova am PC muss laufen und Internet haben. Die Brille braucht Internet über dein Handy.

## 1. Nova am PC aktualisieren (ab 0.67.0)
`Nova_0.67.0_PC.zip` installieren wie immer.

## 2. Brillen-Link holen
In Nova: **Einstellungen → Brille (Meta Ray-Ban Display) → „Brillen-Link kopieren“**.

Der Link sieht so aus: `https://varoroyale187-prog.github.io/nova-brille/#k=…`
Alles hinter `#k=` ist dein Schlüssel. Gib den Link niemandem. Wenn er doch mal weg ist: „Neuen Link machen“, dann geht der alte sofort nicht mehr.

Am einfachsten schickst du dir den Link selbst aufs Handy (z. B. per WhatsApp an dich selbst oder Discord).

## 3. Entwicklermodus (nur wenn „Web apps“ fehlt)
Erst nachsehen: Meta-AI-App → **Geräte** → deine Display-Brille → **Einstellungen** → **App connections** (deutsch evtl. „App-Verbindungen“). Steht dort **Web apps**, kannst du Schritt 3 überspringen.

Sonst:
1. Meta-AI-App und Brille auf den neuesten Stand bringen.
2. Auf **wearables.developer.meta.com** ein Entwicklerkonto anlegen und die Identität bestätigen (Ausweis + Live-Selfie, das verlangt Meta seit 9.12.2026).
3. Dort unter **Members** dein eigenes Meta-Konto als Testkonto eintragen: E-Mail eingeben, **Get link**, Einladung mit diesem Konto annehmen.
4. Meta-AI-App → **Einstellungen** → **App Info (deutsch: „App-Informationen“)** → **fünfmal auf die App-Version tippen** → Schalter **Developer Mode** einschalten → **Enable**.
5. Meta-AI-App einmal ganz schließen und wieder öffnen.

## 4. Nova als App hinzufügen
In der Meta-AI-App auf dem Handy (Stand Metas Hilfeseite, 30.12.2026):
1. Oben links **Menü** (☰)
2. **Geräteeinstellungen**
3. **Apps** → **Verwalten**
4. Ganz unten **Verknüpfung hinzufügen** (englisch „Add a shortcut“)
5. Den Brillen-Link aus Schritt 2 einfügen (ganz, mit `#k=…`) und den Schritten folgen

Danach liegt Nova im App-Raster auf der Brille. Die Brille braucht Version 131 oder neuer.

## Benutzen
- Nova öffnen. Oben steht „Nova ist da“, wenn der PC erreichbar ist (sonst „Nova am PC ist aus“).
- Das Feld **Frag Nova …** ist ausgewählt: kneifen (Neural Band) oder aufs Touchpad tippen → Metas Eingabe geht auf → diktieren → absenden.
- Während Nova arbeitet, schauen die Augen nach oben und unten. Dann kommt die Antwort.
- **Sprechen** (ab 0.67.2, nur mit Entwicklermodus): antippen, Frage sagen. Nach kurzer Stille oder mit „Stopp“ geht sie an Nova. Oben steht dann, was Nova verstanden hat.
- **Foto** (ab 0.67.2, nur mit Entwicklermodus): macht ein Bild mit der Brillen-Kamera, Nova sagt, was zu sehen ist. Steht vorher etwas im Feld, ist das die Frage zum Bild. Braucht in Nova den kostenlosen Google-Schlüssel (Einstellungen → Freie KIs).
- **Weiter (1/3)**: lange Antworten seitenweise lesen.
- **Ton: an/aus**: ob die Brille die Antwort vorliest.
- Wenn Meta dir Sprachsteuerung für Web-Apps freischaltet (WebMCP, ist bei Meta standardmäßig aus): „Hey Meta, frag Nova, …“, solange Nova vorne offen ist.

## Grenzen (heute)
- Nova läuft nur, solange die App auf der Brille offen ist. „Hey Nova“ als Weckwort geht auf der Brille nicht, „Hey Meta“ lässt sich nicht ersetzen.
- Sprechen und Foto gehen nur mit Metas Entwicklermodus (geprüftes Entwicklerkonto + dein Meta-Konto als Testkonto „Connected“). Ohne ihn steht im Display, dass Meta es nicht freigibt.
- Foto und Tonaufnahme gehen verschlüsselt an deinen PC; das Foto schickt Nova zum Ansehen an Googles freie KI. Gespeichert wird nichts.
- Vorlesen nutzt die Stimme der Brille. Ob sie Deutsch gut kann, ist noch nicht getestet.
- Antworten sind kurz gehalten (höchstens etwa 1500 Zeichen).

## Wie es geschützt ist
- Die Brillen-Seite liegt öffentlich im Netz, enthält aber keinen Schlüssel. Der Schlüssel steht nur hinter `#` in deinem Link; dieser Teil geht nie an einen Server.
- Fragen und Antworten laufen verschlüsselt (AES-256) über einen geheimen Briefkasten bei ntfy.sh. ntfy sieht nur Datenmüll.
- Der Brillen-Schlüssel ist ein eigener: Er öffnet nicht die Handy-Verbindung und nicht das Finanz-Cockpit.
- Alte oder doppelt eingeworfene Nachrichten ignoriert Nova und meldet sie der Wache. Bei Sicherheitssperre am PC antwortet Nova der Brille nicht.
- Meta kennt den Link, weil du ihn in der Meta-AI-App einträgst. Wer ihn hat, kann Nova Fragen schicken.
- Was die Brille fragt, darf Nova so erledigen, als würdest du es am PC sagen. Deshalb: Link wie ein Passwort behandeln.
