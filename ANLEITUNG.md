# Nova auf der Meta Ray-Ban Display

So läuft es (ab 0.67.7): Du öffnest Nova auf der Brille und siehst nur seine Augen. Du sagst „Hey Nova, …“ und Nova antwortet mit Stimme, der Text steht klein unter den Augen. Die Brille spricht dafür direkt mit Google Gemini. Dein PC muss für normale Fragen nicht laufen, die Brille braucht nur Internet über dein Handy.

Den PC braucht Nova weiter für alles, was dort passiert oder liegt: Programme, Musik, Kalender, Notizen, Discord.

## 1. Nova am PC aktualisieren (0.67.7)
`Nova_0.67.7_PC.zip` installieren wie immer. Danach **einmal** Nova am PC laufen lassen und Nova auf der Brille öffnen: Dabei bekommt die Brille deinen Google-Schlüssel, deine Stimme und das, was Nova über dich weiß. Ab dann geht es auch mit ausgeschaltetem PC.

Voraussetzung: In Nova unter **Einstellungen → Freie KIs** steht dein Google-Schlüssel (derselbe, den der Live-Modus am PC benutzt).

Abschalten: **Einstellungen → Brille → „Schnelle Antworten auf der Brille“ → Aus**. Beim nächsten Kontakt löscht die Brille den Schlüssel, und alles läuft wieder über den PC.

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
- Nova öffnen. Nova begrüßt dich kurz („Guten Abend, Chef“) und hört ab dann **immer** zu, solange die App offen ist. Du siehst nur die Augen, keine Knöpfe und keinen Text. Beim allerersten Mal fragt die Brille, ob Nova das Mikrofon benutzen darf: erlauben.
- **„Hey Nova, wie wird das Wetter morgen?“** in einem Satz sagen. Oder erst nur **„Hey Nova“**, dann die Frage.
- Was du sagst, läuft als Text unter den Augen mit. So siehst du, ob Nova dich richtig verstanden hat. Darunter steht dann Novas Antwort, dazu spricht Nova sie.
- Nova reagiert **nur, wenn „Nova“ vorkommt**. Sätze ohne „Nova“ erscheinen kurz und blass, sonst passiert nichts. Einzige Ausnahme: Hat Nova dich gerade etwas gefragt, gilt deine Antwort 20 Sekunden lang auch ohne „Hey Nova“.
- **Kneifen** bringt Nova zum Schweigen, während Nova spricht, und räumt eine Karte weg. Das Mikrofon bleibt dabei an. Zuhören beenden heißt: Nova schließen.
- **„Hey Nova, was siehst du?“** macht ein Foto mit der Brillen-Kamera und Nova sagt, was zu sehen ist.
- **Ohne Mikrofon-Freigabe von Meta** (Meldung „Meta gibt das Mikrofon nicht frei“): Dann geht es nur über Metas Diktat. Auf die Augen kneifen, die Frage sprechen, bestätigen. Sobald Meta das Mikrofon freigibt, hört Nova beim nächsten Öffnen von selbst zu.
- **Vorschau am PC:** In Nova unter Einstellungen → Brille gibt es „Vorschau am PC öffnen“. Das zeigt dieselbe Seite im Browser, so groß wie das Display der Brille. Zum Ansehen gedacht: Das Mikrofon geht auch dort an, dann hört dich Nova am PC doppelt, und es kann zwei Antworten geben.

## Nova-Karte bei den Widgets (Hauptbildschirm)
Den Eintrag „Meta AI fragen“ auf dem Hauptbildschirm kann keine App ersetzen. Meta erlaubt aber eine kleine Karte bei den Widgets: vom Hauptbildschirm nach oben wischen, dort **Widgets verwalten** und die Karte **Nova** einschalten. Kneifen auf die Karte öffnet Nova. Taucht die Karte nicht auf: Nova in der Meta-AI-App einmal entfernen und mit dem Brillen-Link neu hinzufügen. Ob deine Brillen-Version Karten von Web-Apps schon zeigt, hängt von Meta ab.

## Welche KI Nova am PC nimmt (ab 0.67.8)
Nova fragt nicht mehr, ob es Claude oder ChatGPT nehmen soll. Was die Brille selbst kann (Fragen, Texte, Rechnen, Übersetzen), beantwortet Google direkt und kostenlos. Braucht es den PC, versuchen es zuerst die freien KIs, für die Brille die schnelle Sorte. Nur was die nicht schaffen (Programmieren, Bildschirm bedienen), geht über deine Abos: ChatGPT zuerst, Claude danach. Ändern: **Einstellungen → Gehirn**. Die bezahlte Claude-API nimmt Nova weiter nur nach deinem Ja.

## Discord auf der Brille (ab 0.67.6)
Es gibt zwei Wege, und sie ergänzen sich:

**1. Nova sagt es an und zeigt es (Server von Novas Discord-Bot).** Schreibt jemand auf einem Server, auf dem Novas Bot Mitglied ist, sagt Nova: „Max hat auf Discord geschrieben. Soll ich Discord öffnen?“ Dann:
- **„Ja“** sagen (ohne „Hey Nova“, etwa 25 Sekunden lang) oder auf die Augen **kneifen**. Ohne Mikrofon-Freigabe von Meta geht nur das Kneifen.
- Die Brille zeigt die letzten Nachrichten des Kanals, die neueste unten. **Hoch/runter** blättert, **links/rechts** wechselt den Kanal (die vier zuletzt aktiven), **Kneifen** lädt neu, **Zurück** führt wieder zu den Augen.
- Jederzeit von dir aus: **„Hey Nova, öffne Discord“**. Oben steht das Discord-Logo mit dem Server und wer zuletzt geschrieben hat. Nova hört auch hier weiter zu: Mit „Hey Nova, …“ geht es zurück zu den Augen.
- „Nein“ oder einfach nichts sagen: Nova lässt es. Angesagt wird höchstens alle anderthalb Minuten, was dazwischen kommt, steht dann in der Ansicht.
- Abschalten: Nova am PC → Einstellungen → Brille → „Discord auf der Brille“ → „Nicht ansagen“.

Voraussetzungen: In Nova am PC ist unter Einstellungen → Discord der Bot-Token eingetragen, und der Bot ist auf deinen Server eingeladen (Anleitung in der README, „Discord verbinden“). Im Discord Developer Portal muss beim Bot **Message Content Intent** an sein, sonst sieht er nur, dass jemand geschrieben hat, aber nicht was.

Was dieser Weg nicht kann: deine **privaten Chats** mit Freunden und Server, auf denen der Bot nicht ist. Discord verbietet es, ein Nutzerkonto von einem Programm lesen zu lassen, und sperrt dafür Konten. Und Nova meldet nur, solange Nova auf der Brille offen ist. Antworten schreiben geht weiter über Nova („Hey Nova, schreib in allgemein, dass ich komme“, mit Rückfrage am PC).

**2. Metas Benachrichtigungen vom Handy (alles von Discord, auch private Chats).** Die Brille kann die Mitteilungen deines Handys anzeigen, so wie bei WhatsApp. Meta nennt das „Mirrored notifications“, es ist eine Beta und von Haus aus ausgeschaltet:
- Meta-AI-App → Einstellungen deiner Brille → **Notifications** (Benachrichtigungen) → **Mirrored notifications** einschalten.
- Am iPhone zusätzlich: Einstellungen → Bluetooth → das „i“ neben der Brille → **Systemmitteilungen teilen** einschalten.
- In der Discord-App am Handy müssen Mitteilungen erlaubt sein.

Das läuft ganz ohne Nova und auch dann, wenn Nova nicht offen ist. Nova kann diese Mitteilungen nicht lesen und nicht öffnen. (Quelle für die Schritte: Berichte zum Brillen-Update 131; die Namen der Menüpunkte können bei dir leicht anders heißen.)

## Wenn das Mikrofon nicht freigegeben wird
Nova aufs Display legen geht auch ohne Entwicklermodus. Für Mikrofon und Kamera verlangt Meta (Entwickler-Doku, Stand Dezember 2026) alles zusammen:
1. Dein Entwicklerkonto auf wearables.developer.meta.com ist mit Ausweis und Selfie (oder als Firma) bestätigt.
2. Dein Meta-Konto ist dort unter Team → Members als Testkonto verbunden („Connected“).
3. In der Meta-AI-App ist der Entwicklermodus an: Einstellungen → App-Informationen → fünfmal auf die App-Version tippen → Schalter an → „Enable“.
4. Die Brille hat Version 131 oder neuer (Meta-AI-App → Geräte → Brille → Zahnrad → Allgemein → Info → Release-Version).
Danach die Meta-AI-App ganz schließen und neu öffnen, die Brille neu starten.

## Wetter-Karte
„Hey Nova, wie wird das Wetter morgen?“ oder „… in Rom?“: Die Augen rücken nach oben und darunter erscheint die Karte mit den nächsten Tagen. Ohne Ort gilt Bozen. Sie verschwindet nach 20 Sekunden, bei der nächsten Frage oder wenn du kneifst. Antwortet der Wetterdienst nicht, zeigt Nova die letzten Werte (höchstens 3 Stunden alt, mit „Stand 20:15“) oder sagt, dass die Karte gerade nicht geht. Die Karte gibt es nur auf dem direkten Weg (Google-Schlüssel), dafür auch ohne PC.

## Grenzen (heute)
- Nova hört nur, solange die App auf der Brille offen und vorne ist. Ein Weckwort bei geschlossener App geht nicht, dort gilt weiter nur „Hey Meta“.
- Das Mikrofon geht nur mit Metas Entwicklermodus (geprüftes Entwicklerkonto + dein Meta-Konto als Testkonto „Connected“). Ohne ihn steht im Display, dass Meta es nicht freigibt; Kneifen und Diktat geht trotzdem.
- Auf dem direkten Weg gilt „Was beim direkten Weg wohin geht“ ganz unten. Ist er abgeschaltet, gilt: Solange die Augen offen sind, geht **jeder Satz, den das Mikrofon hört**, verschlüsselt an deinen PC. Dort macht Novas Spracherkennung Text daraus (derselbe Dienst wie am PC) und prüft, ob „Nova“ gemeint war. Ist Nova nicht gemeint, passiert nichts und nichts wird gespeichert. Wenn du das nicht willst: Nova schließen.
- Immer zuhören kostet Akku und Datenvolumen, weil jeder laut genug gesprochene Satz hinausgeht. Ist die App nicht mehr vorne oder das Display aus, ist auch das Mikrofon aus.
- Die Leitung zwischen Brille und PC läuft über den kostenlosen Dienst ppng.io (ein „Piping Server“, gemacht für Übertragungen zwischen zwei Geräten). Er speichert nichts und sieht nur Verschlüsseltes, gibt aber keine Garantie, dass er immer erreichbar ist. Fällt er aus, steht im Display „Der Dienst für die Leitung zum PC (ppng.io) ist von hier nicht erreichbar“.
- Aufträge an den PC dauern länger als normale Fragen: Die Brille fragt den PC, der erledigt es und meldet zurück. Rechne mit ein paar Sekunden.
- Ohne den direkten Weg gehen Foto und Ton verschlüsselt an deinen PC; das Foto schickt Nova zum Ansehen an Googles freie KI. Gespeichert wird nichts.
- Kommt Novas eigene Stimme nicht durch (zu lang oder Sprachdienst aus), liest die Brille mit ihrer eingebauten Stimme vor. Ob die Deutsch gut kann, ist noch nicht getestet.
- Antworten sind kurz gehalten (höchstens etwa 1500 Zeichen).
- Stand 1.1.2027: im Test-Browser mit Test-Mikrofon geprüft. Der direkte Weg lief dabei gegen einen nachgebauten Google-Dienst, nicht gegen den echten. Auf der echten Brille ist beides noch nicht geprüft.

## Wie es geschützt ist
- Die Brillen-Seite liegt öffentlich im Netz, enthält aber keinen Schlüssel. Der Schlüssel steht nur hinter `#` in deinem Link; dieser Teil geht nie an einen Server.
- Fragen und Antworten laufen verschlüsselt (AES-256) über geheime Pfade beim Dienst ppng.io. Der Dienst reicht sie nur durch, speichert nichts und sieht nur Datenmüll.
- Der Brillen-Schlüssel ist ein eigener: Er öffnet nicht die Handy-Verbindung und nicht das Finanz-Cockpit.
- Alte oder wiederholte Nachrichten ignoriert Nova und meldet sie der Wache. Bei Sicherheitssperre am PC antwortet Nova der Brille nicht.
- Meta kennt den Link, weil du ihn in der Meta-AI-App einträgst. Wer ihn hat, kann Nova Fragen schicken.
- Was die Brille fragt, darf Nova so erledigen, als würdest du es am PC sagen. Deshalb: Link wie ein Passwort behandeln.

## Was beim direkten Weg wohin geht (ab 0.67.7)
- Solange die Augen offen sind, geht jeder laut genug gesprochene Satz an Google, auch wenn Nova nicht gemeint war. Google erkennt daran, ob „Nova“ vorkam. Das gilt, solange Nova offen ist. Schließen beendet es.
- Fotos gehen nur dann an Google, wenn du Nova etwas zu sehen gibst („was siehst du?“).
- Fragst du nach dem Wetter, fragt die Brille den Wetterdienst Open-Meteo. Er bekommt nur den Ort, keinen Schlüssel und nicht deinen Satz.
- Mit einem kostenlosen Google-Schlüssel darf Google die Inhalte laut seinen Bedingungen zur Verbesserung seiner Dienste verwenden.
- Der Schlüssel liegt auf der Brille im Speicher der App. Geht die Brille verloren: in Google AI Studio den Schlüssel löschen und in Nova „Neuen Link machen“.

## Gestaltung
Das Discord-Logo ist eine Marke von Discord Inc. (Zeichnung aus Simple Icons, CC0). Nova gehört nicht zu Discord.

Wetterdaten: [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0). Die Wetter-Icons sind für Nova selbst gezeichnet.

Farben, Rundungen und Abstände folgen Metas „UI Toolkit for Meta Ray-Ban Display“ (© Meta Platforms, Apache License 2.0).
