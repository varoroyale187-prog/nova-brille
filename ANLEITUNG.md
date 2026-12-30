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
Meta-AI-App → **Geräte** → Display-Brille → **Einstellungen** → **App connections** → **Web apps** → **Add a web app**
- Name: `Nova`
- Adresse: den Brillen-Link aus Schritt 2 einfügen (ganz, mit `#k=…`)

Danach ist Nova in der App-Liste auf der Brille.

## Benutzen
- Nova öffnen. Oben steht „Nova ist da“, wenn der PC erreichbar ist (sonst „Nova am PC ist aus“).
- Das Feld **Frag Nova …** ist ausgewählt: kneifen (Neural Band) oder aufs Touchpad tippen → Metas Eingabe geht auf → diktieren → absenden.
- Während Nova arbeitet, schauen die Augen nach oben und unten. Dann kommt die Antwort.
- **Weiter (1/3)**: lange Antworten seitenweise lesen.
- **Vorlesen: an/aus**: ob die Brille die Antwort vorliest.
- Wenn Meta dir Sprachsteuerung für Web-Apps freischaltet (WebMCP, ist bei Meta standardmäßig aus): „Hey Meta, frag Nova, …“, solange Nova vorne offen ist.

## Grenzen (heute)
- Nova läuft nur, solange die App auf der Brille offen ist. „Hey Nova“ als Weckwort geht auf der Brille nicht, „Hey Meta“ lässt sich nicht ersetzen.
- Direkt ins Brillen-Mikrofon sprechen und die Kamera nutzen geht nur mit Entwicklermodus. Kommt als zweiter Schritt.
- Vorlesen nutzt die Stimme der Brille. Ob sie Deutsch gut kann, ist noch nicht getestet.
- Antworten sind kurz gehalten (höchstens etwa 1500 Zeichen).

## Wie es geschützt ist
- Die Brillen-Seite liegt öffentlich im Netz, enthält aber keinen Schlüssel. Der Schlüssel steht nur hinter `#` in deinem Link; dieser Teil geht nie an einen Server.
- Fragen und Antworten laufen verschlüsselt (AES-256) über einen geheimen Briefkasten bei ntfy.sh. ntfy sieht nur Datenmüll.
- Der Brillen-Schlüssel ist ein eigener: Er öffnet nicht die Handy-Verbindung und nicht das Finanz-Cockpit.
- Alte oder doppelt eingeworfene Nachrichten ignoriert Nova und meldet sie der Wache. Bei Sicherheitssperre am PC antwortet Nova der Brille nicht.
- Meta kennt den Link, weil du ihn in der Meta-AI-App einträgst. Wer ihn hat, kann Nova Fragen schicken.
- Was die Brille fragt, darf Nova so erledigen, als würdest du es am PC sagen. Deshalb: Link wie ein Passwort behandeln.
