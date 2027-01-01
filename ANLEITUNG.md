# Nova auf der Meta Ray-Ban Display

So läuft es (ab 0.67.5): Du öffnest Nova auf der Brille und siehst nur seine Augen. Du sagst „Hey Nova, …“, die Brille schickt das Gesprochene verschlüsselt über das Internet an Nova auf deinem PC, und Nova antwortet mit seiner Stimme. Der Text steht dabei kurz klein unter den Augen.

Nova am PC muss laufen und Internet haben. Die Brille braucht Internet über dein Handy.

## 1. Nova am PC aktualisieren (ab 0.67.5)
`Nova_0.67.5_PC.zip` installieren wie immer. Die Brille braucht mindestens diese Version am PC: Ältere Versionen reden über einen Dienst (ntfy.sh), der Webseiten wie die Brillen-App seit dem 16.12.2026 aussperrt. Mit einer älteren Version steht im Display „Nova am PC antwortet nicht. Läuft dort Nova 0.67.5 oder neuer?“.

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

## Benutzen (nur Augen, „Hey Nova“)
- Nova öffnen. Du siehst nur die Augen. **Augen offen = Nova hört zu.** Beim allerersten Mal fragt die Brille, ob Nova das Mikrofon benutzen darf, und es steht da „Kneifen, dann höre ich zu“: einmal kneifen und erlauben. Danach hört Nova beim Öffnen von selbst zu.
- **„Hey Nova, wie wird das Wetter morgen?“** in einem Satz sagen. Oder erst nur **„Hey Nova“**: Die Augen zucken, ein leiser Ton, darunter steht „Ja?“. Dann die Frage stellen.
- Während Nova nachdenkt, werden die Augen klein und wippen; darunter steht, was Nova verstanden hat. Dann spricht Nova die Antwort.
- Direkt nach einer Antwort kannst du etwa 10 Sekunden lang ohne „Hey Nova“ weiterreden.
- **„Hey Nova, was siehst du?“** macht ein Foto mit der Brillen-Kamera und Nova sagt, was zu sehen ist. Braucht in Nova den kostenlosen Google-Schlüssel (Einstellungen → Freie KIs).
- **Ohne Mikrofon-Freigabe von Meta** (Meldung „Meta gibt das Mikrofon nicht frei“): Dann geht es über Metas Diktat. Auf die Augen kneifen, die Frage sprechen, bestätigen. Nova antwortet mit Stimme. „Hey Nova“ ohne Kneifen geht so nicht, dafür braucht es keinen Entwicklermodus. Sobald Meta das Mikrofon freigibt, schaltet Nova beim nächsten Öffnen von selbst auf Zuhören um.
- **Kneifen auf die Augen** schaltet das Mikrofon aus (Augen zu) und wieder an. Kneifen, während Nova spricht, bringt Nova zum Schweigen.
- **Nach unten** (Daumen wischen) zeigt den Knopf **Tasten**, kneifen öffnet die alte Ansicht: Feld „Frag Nova …“ zum Diktieren, „Sprechen“, „Foto“, „Weiter“, „Ton an/aus“. Mit „Zurück“ kommst du wieder zu den Augen.
- **Vorschau am PC:** In Nova unter Einstellungen → Brille gibt es „Vorschau am PC öffnen“. Das zeigt dieselbe Seite im Browser, so groß wie das Display der Brille. Zum Ansehen gedacht: Wenn du dort das Mikrofon einschaltest, hört dich auch Nova am PC selbst, und es kann zwei Antworten geben.

## Nova-Karte bei den Widgets (Hauptbildschirm)
Den Eintrag „Meta AI fragen“ auf dem Hauptbildschirm kann keine App ersetzen. Meta erlaubt aber eine kleine Karte bei den Widgets: vom Hauptbildschirm nach oben wischen, dort **Widgets verwalten** und die Karte **Nova** einschalten. Kneifen auf die Karte öffnet Nova. Taucht die Karte nicht auf: Nova in der Meta-AI-App einmal entfernen und mit dem Brillen-Link neu hinzufügen. Ob deine Brillen-Version Karten von Web-Apps schon zeigt, hängt von Meta ab.

## Wenn das Mikrofon nicht freigegeben wird
Nova aufs Display legen geht auch ohne Entwicklermodus. Für Mikrofon und Kamera verlangt Meta (Entwickler-Doku, Stand Dezember 2026) alles zusammen:
1. Dein Entwicklerkonto auf wearables.developer.meta.com ist mit Ausweis und Selfie (oder als Firma) bestätigt.
2. Dein Meta-Konto ist dort unter Team → Members als Testkonto verbunden („Connected“).
3. In der Meta-AI-App ist der Entwicklermodus an: Einstellungen → App-Informationen → fünfmal auf die App-Version tippen → Schalter an → „Enable“.
4. Die Brille hat Version 131 oder neuer (Meta-AI-App → Geräte → Brille → Zahnrad → Allgemein → Info → Release-Version).
Danach die Meta-AI-App ganz schließen und neu öffnen, die Brille neu starten.

## Grenzen (heute)
- Nova hört nur, solange die App auf der Brille offen und vorne ist. Ein Weckwort bei geschlossener App geht nicht, dort gilt weiter nur „Hey Meta“.
- Das Mikrofon geht nur mit Metas Entwicklermodus (geprüftes Entwicklerkonto + dein Meta-Konto als Testkonto „Connected“). Ohne ihn steht im Display, dass Meta es nicht freigibt; die Tasten-Ansicht mit Diktat geht trotzdem.
- Solange die Augen offen sind, geht **jeder Satz, den das Mikrofon hört**, verschlüsselt an deinen PC. Dort macht Novas Spracherkennung Text daraus (derselbe Dienst wie am PC) und prüft, ob „Nova“ gemeint war. Ist Nova nicht gemeint, passiert nichts und nichts wird gespeichert. Wenn du das nicht willst: kneifen, Augen zu.
- Wird um dich herum lange geredet, ohne dass Nova gemeint ist, schließt Nova nach 15 Sätzen in 5 Minuten von selbst die Augen (jeder Satz geht sonst an den PC, das kostet Akku und Datenvolumen). Einmal kneifen weckt ihn wieder.
- Die Leitung zwischen Brille und PC läuft über den kostenlosen Dienst ppng.io (ein „Piping Server“, gemacht für Übertragungen zwischen zwei Geräten). Er speichert nichts und sieht nur Verschlüsseltes, gibt aber keine Garantie, dass er immer erreichbar ist. Fällt er aus, steht im Display „Der Dienst für die Leitung zum PC (ppng.io) ist von hier nicht erreichbar“.
- Nova antwortet nicht sofort: Satz zu Ende, hochladen, verstehen, antworten, Stimme zurückschicken. Rechne mit ein paar Sekunden.
- Foto und Ton gehen verschlüsselt an deinen PC; das Foto schickt Nova zum Ansehen an Googles freie KI. Gespeichert wird nichts.
- Kommt Novas eigene Stimme nicht durch (zu lang oder Sprachdienst aus), liest die Brille mit ihrer eingebauten Stimme vor. Ob die Deutsch gut kann, ist noch nicht getestet.
- Antworten sind kurz gehalten (höchstens etwa 1500 Zeichen).
- Stand 1.1.2027: im Test-Browser mit Test-Mikrofon geprüft, und zwar über den echten Dienst ppng.io. Auf der echten Brille noch nicht.

## Wie es geschützt ist
- Die Brillen-Seite liegt öffentlich im Netz, enthält aber keinen Schlüssel. Der Schlüssel steht nur hinter `#` in deinem Link; dieser Teil geht nie an einen Server.
- Fragen und Antworten laufen verschlüsselt (AES-256) über geheime Pfade beim Dienst ppng.io. Der Dienst reicht sie nur durch, speichert nichts und sieht nur Datenmüll.
- Der Brillen-Schlüssel ist ein eigener: Er öffnet nicht die Handy-Verbindung und nicht das Finanz-Cockpit.
- Alte oder wiederholte Nachrichten ignoriert Nova und meldet sie der Wache. Bei Sicherheitssperre am PC antwortet Nova der Brille nicht.
- Meta kennt den Link, weil du ihn in der Meta-AI-App einträgst. Wer ihn hat, kann Nova Fragen schicken.
- Was die Brille fragt, darf Nova so erledigen, als würdest du es am PC sagen. Deshalb: Link wie ein Passwort behandeln.
