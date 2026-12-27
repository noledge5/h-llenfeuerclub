# Runden-Server

Verbindet die Handys der Spielenden mit dem Browser der Spielleitung. Der Server liefert die gebaute App aus und reicht Nachrichten weiter. Er kennt keine Regeln, prüft keine Inhalte und schreibt nichts auf die Festplatte.

## Am Spieltisch oder im Klassenzimmer

```bash
npm run build
npm run server
```

1. Auf dem Rechner der Spielleitung `http://localhost:8787` öffnen, unter Spielen, Spieler auf „Runde öffnen“ klicken.
2. Alle Geräte ins selbe WLAN. QR-Code scannen oder `http://<IP des Rechners>:8787` öffnen. Der Server nennt die Adresse beim Start.
3. Name eingeben, Figur wählen, fertig.

Browser speichern je Adresse getrennt. Wer vorher unter einer anderen Adresse gearbeitet hat, nimmt die Kampagne als Sicherung mit.

**Es klappt nicht?** Die Firewall muss Port 8787 erlauben. Viele Schul- und Gastnetze trennen Geräte voneinander, dann hilft ein Hotspot vom Handy oder Laptop. Der Browser der Spielleitung muss offen bleiben: Nur er kennt die Kampagne.

## Im Internet

Es genügt ein Rechner mit Node und einem Reverse Proxy, der HTTPS spricht und WebSockets unter `/ws` durchreicht. Räume liegen im Arbeitsspeicher, deshalb genau eine Instanz starten. Nach einem Neustart öffnet der Browser der Spielleitung denselben Raum von selbst wieder. Der Code ist die einzige Hürde zum Beitreten: Gib ihn nur deiner Gruppe.

## Was geheim bleibt

Der Browser der Spielleitung baut für jede Person eine eigene Fassung (`src/modules/spieler/projektion.ts`, gefiltert durch `src/core/visibility.ts`) und schickt nur diese. Geheimnisse, verborgene Figuren, Fallen und geheime Würfe erreichen weder Server noch Handy. Auf Karten ist der Nebel in das Bild eingebrannt. Nachrichten an die Gruppe laufen im Klartext durch den Server, im WLAN ohne HTTPS auch durch die Luft.

## Protokoll

JSON über WebSocket, Pfad `/ws`. `GET /api/status` nennt App, Version und Adressen im Netz.

| Von | Nachricht | Bedeutung |
|---|---|---|
| Spielleitung | `{t:'raum', code?, secret?}` | Raum öffnen oder wieder übernehmen |
| Server | `{t:'raum', code, secret}` | Code zum Beitreten, Geheimnis zum Übernehmen |
| Server | `{t:'spieler', liste:[{id,name,online}]}` | wer da ist, an die Spielleitung |
| Spielleitung | `{t:'an', an, d, merken?}` | an eine Person, mehrere oder `'*'`. Mit `merken` bekommt sie es nach einem Abriss erneut |
| Spielleitung | `{t:'raus', id}`, `{t:'schliessen'}` | Person entfernen, Raum schließen |
| Spielende | `{t:'beitreten', code, name, token}` | `token` erkennt das Gerät wieder |
| Server | `{t:'drin', id, name, leitung}` | angekommen, danach folgt alles Gemerkte |
| Server | `{t:'dm', d}` | Nachricht der Spielleitung |
| Spielende | `{t:'an', d}` | Wunsch, kommt als `{t:'von', von, d}` an |
| Server | `{t:'leitung', da}` | Spielleitung verbunden oder weg |
| Server | `{t:'abgeloest'}` | ein anderes Fenster hat die Runde übernommen |
| Server | `{t:'fehler', grund}` | Grund als Kürzel |
| alle | `{t:'ping'}`, `{t:'pong'}` | Lebenszeichen |

Grenzen: 12 Spielende je Raum, 16 KB und 25 Nachrichten je Sekunde von Spielenden, 2 MB je Nachricht von der Spielleitung. Was in `d` steht, beschreibt `src/modules/spieler/typen.ts`.

Tests: `npx vitest run server`
