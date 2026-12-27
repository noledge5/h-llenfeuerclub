import { L, P, W, type Pack } from './util';

export const magie: Pack = {
  tables: {
    Wildmagie: L(`Deine Haare stehen eine Stunde lang zu Berge und zeigen nach Norden.
      Es regnet Fische in 9 Metern Umkreis. Frische.
      Du sprichst eine Minute lang nur in Reimen. Zauber mit Worten wirken trotzdem.
      Alle Metallgegenstände in 6 Metern Umkreis summen denselben Ton.
      Dein Schatten steht auf, verbeugt sich und setzt sich eine Runde lang hin.
      Ein kleiner, sehr empörter Geist beschwert sich über den Lärm und verschwindet.
      Du schrumpfst für eine Minute auf 30 Zentimeter. Deine Stimme nicht.
      Alle Feuer in Sichtweite brennen eine Minute lang grün und kalt.
      Du heilst 2W8 Trefferpunkte und riechst nach Erdbeeren.
      Der nächste Angriff gegen dich trifft stattdessen ein Butterbrot, das aus dem Nichts erscheint.
      Ein Baum wächst in einer Runde an deinem Standort empor. Du sitzt jetzt 6 Meter hoch darin.
      Deine Haut wird eine Stunde lang blau. Sie leuchtet, wenn du lügst.
      Alle in 9 Metern Umkreis tauschen reihum die Plätze.
      Drei Hühner erscheinen. Eines davon ist unverwundbar.
      Du kannst eine Minute lang fliegen, aber nur rückwärts.
      Die Schwerkraft dreht sich für einen Atemzug um: Alle machen einen Hüpfer, 1W4 Wuchtschaden für alle mit Helm.
      Deine Waffe wird eine Minute lang zu einer sehr starken Selleriestange (gleicher Schaden).
      Ein Feuerball geht los, 3 Meter hinter der Stelle, die du gemeint hast.
      Du bist bis zum Ende deines nächsten Zuges unsichtbar. Deine Kleidung nicht.
      Alles in 6 Metern Umkreis schmeckt eine Stunde lang nach Pfefferminze.
      Ein Regenbogen verbindet dich mit dem nächsten Gegner. Ihr spürt beide jeden Schaden des anderen, eine Runde lang.
      Ein freundliches Gespenst folgt dir bis zum Morgen und kommentiert alles.
      Die Tür, die dir am nächsten ist, führt für eine Minute an einen anderen Ort.
      Du bekommst einen prächtigen Schnurrbart. Er bleibt bis zum nächsten Vollmond.
      Jede Münze in deinem Beutel zeigt jetzt dein Gesicht. Es zwinkert.
      Zeitschluckauf: Du wiederholst deinen letzten Zug, genau so.
      Alle Pflanzen in 18 Metern Umkreis blühen auf und niesen.
      Du verstehst eine Stunde lang Steine. Sie haben wenig zu erzählen, aber viel Geduld.
      Eine Kapelle aus unsichtbaren Musikern begleitet den Rest des Kampfes.
      Dein nächster Zauber kostet keinen Zauberplatz.
      Dein nächster Zauber kostet zwei.
      Schnee fällt in 9 Metern Umkreis. Der Boden wird für eine Minute zu schwierigem Gelände.
      Ein Kieselstein in deiner Tasche ist jetzt sehr, sehr wichtig. Du weißt nicht, warum.
      Alle deine Verbündeten fühlen sich kurz gelobt: je 1W4 temporäre Trefferpunkte.
      Dein linker Schuh wird lebendig und läuft weg, 9 Meter pro Runde.
      Du teleportierst dich 18 Meter in eine zufällige Richtung.
      Eine riesige Hand aus Licht hebt dich auf, betrachtet dich und stellt dich vorsichtig zurück.
      Für eine Minute kannst du nur flüstern. Das Flüstern ist einen Kilometer weit zu hören.
      Alle Waffen in 9 Metern Umkreis sind für eine Runde weich wie Wolle.
      Ein zweites Du erscheint, sagt „Nicht die linke Tür“ und löst sich auf.
      Es wird Nacht, nur hier, für zehn Minuten.
      Dein Rucksack enthält jetzt genau einen Gegenstand mehr als vorher.
      Eine Taube landet auf deinem Kopf. Sie bringt Post von gestern.
      Du wächst auf doppelte Größe, eine Minute lang: Vorteil auf Stärkewürfe.
      Der Boden wird in 6 Metern Umkreis spiegelglatt: Geschicklichkeit SG 13 oder liegend.
      Alle sehen für eine Runde die Gedanken der anderen als kleine Bilder über den Köpfen.
      Blitze umspielen dich: Wer dich berührt, bekommt 1W8 Blitzschaden, eine Minute lang.
      Dein Name fällt allen in Hörweite für eine Stunde nicht mehr ein.
      Ein Portal öffnet sich, ein Kobold schaut heraus, sagt „Falsches Stockwerk“ und schließt es.
      Du kannst eine Stunde lang unter Wasser atmen, aber nur unter Wasser. Halte einen Eimer bereit.
      Ein goldener Käfig aus Licht schützt dich: +2 auf die Rüstungsklasse, bis du dich bewegst.
      Jedes Wort, das du sagst, erscheint eine Minute lang als Rauchschrift.
      In 9 Metern Umkreis öffnet sich jedes Schloss. Wirklich jedes.
      In 9 Metern Umkreis schließt sich jedes Schloss, auch Gürtelschnallen.
      Du bist für eine Runde aus Glas. Geht der nächste Treffer daneben, hören es alle.
      Ein kleiner Mond umkreist deinen Kopf und spendet Licht, bis zur nächsten Rast.
      Alle Toten in 18 Metern Umkreis setzen sich auf, seufzen und legen sich wieder hin.
      Dein Magen knurrt so laut, dass alle in 9 Metern Umkreis kurz erschrecken: Weisheit SG 12 oder verängstigt für eine Runde.
      Du tauschst mit einem Verbündeten eine Stunde lang die Stimme.
      Für eine Runde hat jeder Gegner in 18 Metern Umkreis Schluckauf: Nachteil auf Konzentration.
      Schmetterlinge ersetzen die nächste Ladung Pfeile, die auf dich abgeschossen wird.
      Der Wind trägt deine Schritte: doppelte Bewegungsrate, eine Minute lang.
      Deine Schuhe kleben fest. Barfuß geht es weiter.
      Ein uralter Drache träumt kurz von dir. Er wird sich erinnern.
      Es erscheint ein Stuhl. Bequem. Er bleibt.
      Du siehst eine Minute lang alles Magische leuchten, auch die Dinge, die sich verstecken.
      Alle Farben verschwinden für zehn Minuten aus deiner Umgebung.
      Du verwandelst dich bis zum Ende deines nächsten Zuges in eine Topfpflanze. Du kannst rascheln.
      Alle in 9 Metern Umkreis lachen über denselben Witz, den niemand erzählt hat.
      Der zuletzt gewirkte Zauber wirkt noch einmal, auf ein zufälliges Ziel.
      Feuerwerk schreibt deinen größten Wunsch an den Himmel.
      Du alterst um 1W10 Jahre. Morgen früh wieder zurück.
      Ein Frosch fällt aus deinem Ärmel. Er behauptet, ein Prinz zu sein. Er ist keiner.
      Alles Wasser in 9 Metern Umkreis wird zu Tee.
      Du hinterlässt bis zum Morgen brennende Fußspuren. Sie sind warm, aber harmlos.
      Eine Glocke schlägt dreizehnmal. Alle Untoten in Hörweite halten eine Runde inne.
      Dein Umhang wird schwer wie Blei: halbe Bewegungsrate für eine Minute.
      Du kannst für die nächsten zehn Minuten nicht lügen, aber sehr gut ausweichen.
      Aus deinen Fingern schießen harmlose Funken, sobald du auf etwas zeigst.
      Ein Riss in der Luft zeigt für eine Runde, was in genau einem Jahr an diesem Ort geschieht.
      Du verlierst eine Erinnerung an ein Mittagessen. Du vermisst sie trotzdem.
      Du bekommst sofort die Wirkung einer kurzen Rast. Alle anderen bekommen Gähnen.
      Ein Stein in Sichtweite verwandelt sich in Brot. Ein Brot in Sichtweite in Stein.
      Alle Knoten in 6 Metern Umkreis gehen auf.
      Dir wachsen für eine Stunde Kiemen, Federn oder ein Geweih. Such dir eins aus.
      Eine Mauer aus Seifenblasen trennt das Schlachtfeld für eine Runde. Pfeile bleiben stecken.
      Der Gegner mit den wenigsten Trefferpunkten schläft ein, bis ihn jemand weckt.
      Das älteste Lebewesen in Sichtweite fühlt sich plötzlich wieder jung.
      Du hörst eine Stunde lang alles, was über dich gesagt wird, egal wo.
      Dein Zauberbuch, dein Fokus oder deine Waffe hat ab jetzt einen Namen. Er ist albern und gilt.
      Unter dir öffnet sich ein Loch, 3 Meter tief. Es ist mit Laub gefüllt.
      Es wird so still, dass für eine Runde niemand Zauber mit Worten wirken kann.
      Ein Zufallstier in Sichtweite kann eine Stunde lang sprechen und ist nachtragend.
      Dein nächster Schlag klingt wie eine Kirchenglocke: +1W6 Donnerschaden.
      Für eine Minute ist oben links. Geschicklichkeitswürfe haben Nachteil.
      Ein Handwerker aus einer anderen Ebene repariert ungefragt den letzten zerbrochenen Gegenstand.
      Du leuchtest wie eine Laterne, bis du schläfst. Verstecken ist unmöglich.
      Zwei Schwerter beginnen zu streiten, wer schärfer ist. Beide bekommen eine Minute lang +1.
      Die Sterne rücken kurz zusammen, um besser zu sehen. Du hast Vorteil auf deinen nächsten Wurf.
      Nichts geschieht. Aber alle wissen, dass es noch kommt.`),
    WildDauer: L(`einen Moment
      bis zum Ende des nächsten Zuges
      eine Minute
      bis jemand laut lacht
      bis zur nächsten kurzen Rast
      so lange, bis alle es vergessen haben`),
    WildZeichen: L(`Kurz davor riecht es nach Ozon und Orangen.
      Die Luft flimmert violett, und alle Katzen in der Nähe sehen herüber.
      Ein Ton wie von einer nassen Glasscheibe, dann ein Plopp.
      Für einen Wimpernschlag laufen alle Schatten in die falsche Richtung.
      Deine Fingerspitzen werden taub, und der Zauber entscheidet selbst.
      Die Runen am Boden sortieren sich alphabetisch.`),
    EreignisWas: L(`Alle Türen im Ort führen für eine Stunde in das Zimmer dahinter, nur ein Jahrhundert früher.
      Die Toten auf dem Friedhof klopfen im Takt. Es ist ein Tanzlied.
      Der Mond bleibt über dem Kirchturm stehen und kommt näher, wenn niemand hinsieht.
      Alle Bücher schreiben über Nacht ein zusätzliches Kapitel, in dem die Gruppe vorkommt.
      Es schneit Asche, warm und süß. Wo sie liegt, wachsen am Morgen Lilien.
      Jeder Spiegel zeigt den Raum, aber leer.
      Die Tiere sprechen von Mitternacht bis zum ersten Hahnenschrei. Der Hahn ist der Klügste.
      Eine Treppe aus Licht steht auf dem Feld. Sie führt nach oben und ist abgenutzt.
      Zauber wirken doppelt so stark und immer ein wenig anders, als man wollte.
      Ein ganzes Haus ist über Nacht durchsichtig geworden, samt Bewohnern.
      Für die Dauer einer Stunde verstehen alle jede Sprache, auch das Knarren der Dielen.`),
    EreignisUrsache: L(`Ein Lehrling hat das falsche Buch zugeklappt.
      Zwei Welten streifen einander wie Schiffe im Nebel.
      Unter dem Ort wurde ein altes Siegel verschoben, vermutlich beim Kellerbau.
      Ein sterbender Zauberer verschenkt seine Macht an alle, die in der Nähe sind.
      Eine Göttin hat Geburtstag.
      Jemand hat einen Wunsch falsch formuliert.`),
    EreignisFolge: L(`Hört es bis zum Morgen nicht auf, bleibt es für immer.
      Danach fehlt eine Person, und nur die Gruppe erinnert sich an sie.
      Jemand möchte es wiederholen, diesmal mit Absicht.
      Es lockt Zauberkundige aus dem ganzen Land an, auch die falschen.
      Die Kinder des Ortes behalten einen Funken davon zurück.`),
    EreignisHalt: L(`Etwas, das gestohlen wurde, muss vor Sonnenaufgang zurück.
      Jemand muss sich entschuldigen, laut und ehrlich.
      Der Mittelpunkt ist ein gewöhnlicher Kochtopf. Er muss umgedreht werden.
      Es genügt, die Quelle zu finden und ihr zuzuhören.
      Der Zauber endet, wenn die Glocke rückwärts geläutet wird.`),
    FluchName: L(`Der {{schwere|stumme|geteilte|ewige|gestohlene}} {{Schlaf|Schatten|Name|Hunger|Winter}}
      Das {{dritte|kalte|leere|geliehene}} {{Herz|Auge|Lachen|Leben}}
      Die {{Schuld|Gabe|Umarmung}} der {{Krähe|Witwe|Weberin|Tiefe}}`),
    FluchWirkung: L(`Alles Essen schmeckt nach Asche. Nach drei Tagen zählt keine Ration mehr.
      Jede Nacht schreibt die eigene Hand einen Brief an den schlimmsten Feind.
      Der eigene Schatten kommt immer eine Sekunde später. Er holt auf.
      Alle Tiere laufen davon. Bis auf die Krähen, die kommen näher.
      Nachteil auf Rettungswürfe, solange jemand den Verfluchten beim Namen nennt.
      Wer lügt, spuckt eine Kröte aus. Bei einer großen Lüge zwei.
      Berührtes Gold wird für einen Tag zu Laub.
      Jeden Morgen fehlt ein Wort. Es kommt nicht zurück.
      Schlaf bringt keine Erholung, sondern den immer gleichen Traum von einer Tür.
      Bei Vollmond wächst Fell, bei Neumond fällt alles aus, auch die Fingernägel.`),
    FluchAus: L(`ein geplündertes Grab, dessen Inschrift niemand lesen konnte
      ein gebrochenes Versprechen, gegeben auf einer Brücke
      ein Ring, der sich nicht mehr abziehen lässt
      die letzten Worte einer zu Unrecht Verurteilten
      ein geöffnetes Glas, in dem es klopfte
      ein Kuss, der eigentlich jemand anderem galt`),
    FluchZeichen: L(`schwarze Adern, die langsam auf das Herz zuwachsen
      eine weiße Strähne, die jeden Tag breiter wird
      Kerzen brennen in seiner Nähe nach unten
      Milch gerinnt, Uhren bleiben stehen
      ein Auge ändert die Farbe
      der Name verblasst auf jedem Papier`),
    FluchBrechen: L(`Das Gestohlene zurückbringen, und zwar zu Fuß.
      Jemand muss den Fluch freiwillig übernehmen. Er wird dabei halb so stark.
      Dreimal vergeben, davon einmal sich selbst.
      Den wahren Namen der verfluchenden Person rückwärts in fließendes Wasser sprechen.
      „Fluch brechen“ hilft nur bis zum nächsten Neumond. Es sei denn, der Gegenstand wird zerstört.
      Eine Nacht auf dem Grab schlafen und nichts bitten.`),
    FluchVorteil: L(`Der Verfluchte kann Tote flüstern hören, und sie sagen die Wahrheit.
      Er friert nie mehr.
      Andere Flüche prallen an ihm ab. Dieser hier ist eifersüchtig.
      Er sieht im Dunkeln, aber nur Dinge, die lügen.
      Es gibt keinen. Nur Gesellschaft.`),
    TraumBild: L(`Du stehst in einem Haus aus deiner Kindheit, aber es hat eine Tür zu viel.
      Ein weißer Hirsch trägt eine Laterne im Geweih und wartet, bis du folgst.
      Das Meer hat sich zurückgezogen. Auf dem Grund liegt eine Stadt, und in jedem Fenster brennt Licht.
      Du sitzt an einem langen Tisch. Alle, die du je verloren hast, reichen dir Brot.
      Ein Turm aus Uhren. Alle gehen verschieden, nur eine steht. Sie trägt deinen Namen.
      Du fliegst über den Wald, und die Bäume formen einen Satz, dessen Ende fehlt.
      Eine Krähe zieht einen roten Faden aus deiner Brust und spannt ihn über das Tal.
      Du kämpfst gegen jemanden ohne Gesicht. Als der Helm fällt, bist du es.`),
    TraumStimme: L(`„Du kommst zu spät. Komm trotzdem.“
      „Zähl die Stufen. Eine davon lügt.“
      „Er ist nicht dein Feind. Er ist dein Nachfolger.“
      „Lass das Feuer nicht ausgehen, solange sie singt.“
      „Was du suchst, trägst du seit drei Tagen bei dir.“
      „Wenn die Glocke schweigt, lauf.“
      „Ich habe deinen Namen behalten. Hol ihn dir.“`),
    TraumEnde: L(`Du wachst mit Sand in den Schuhen auf.
      Beim Erwachen hältst du eine Feder, und sie ist nass.
      Alle am Lagerfeuer sind wach. Alle haben dasselbe geträumt.
      Du erwachst, bevor die Tür aufgeht. Die Klinke war schon unten.
      Es ist noch dunkel, und jemand sagt leise deinen Namen. Dann nicht mehr.
      Den Rest der Nacht riecht es nach Schnee.`),
    TraumDeutung: L(`Eine echte Warnung. Es geschieht in [[1d4+1]] Tagen.
      Eine Erinnerung, die jemand anderem gehört.
      Ein Hilferuf von einer Gefangenen, die Träume verschicken kann.
      Ein Köder. Wer dem Bild folgt, wird erwartet.
      Der Ort existiert. Er liegt zwei Tagesreisen entfernt.
      Nur ein Traum. Aber der Spieler darf ihn einmal gegen Vorteil eintauschen.`),
  },
  specs: {
    wildmagie: { title: '{{Magie außer Rand und Band|Das war nicht geplant|Ein Funke zu viel|Der Zauber hat eigene Ideen}}', parts: P(`zeichen:Vorzeichen={{WildZeichen}}
      effekt:Was geschieht={{Wildmagie}}
      zweiter:Falls es noch einmal zündet={{Wildmagie}}
      dauer:Wenn nichts anderes dabeisteht, dauert es={{WildDauer}}`) },
    'magie-ereignis': { title: '{{Die Nacht der|Die Stunde der}} {{offenen Türen|leisen Schritte|falschen Sterne|langen Schatten|sprechenden Steine}}', parts: P(`was:Was geschieht={{EreignisWas}}
      zuerst:Zuerst bemerkt es={{Wer}}, {{Aussehen}}
      !ursache:Ursache={{EreignisUrsache}}
      !halt:So endet es={{EreignisHalt}}
      !folge:Folgen={{EreignisFolge}}`) },
    fluch: { title: '{{FluchName}}', parts: P(`zeichen:Zeichen={{FluchZeichen}}
      wirkung:Wirkung={{FluchWirkung}}
      !aus:Ausgelöst durch={{FluchAus}}
      !brechen:So bricht man ihn={{FluchBrechen}}
      !vorteil:Die Kehrseite={{FluchVorteil}}`) },
    traum: { title: '{{In der dritten Nacht|Was der Schlaf bringt|Bilder hinter geschlossenen Augen|Zwischen zwei Atemzügen}}', parts: P(`bild:Das Bild={{TraumBild}}
      stimme:Eine Stimme sagt={{TraumStimme}}
      ende:Das Erwachen={{TraumEnde}}
      !deutung:Bedeutung={{TraumDeutung}}`) },
  },
};
