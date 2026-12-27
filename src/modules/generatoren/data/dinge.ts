import { L, P, W, type Pack } from './util';

export const dinge: Pack = {
  tables: {
    SchatzMuenzen: L(`[[4d6]] Goldmünzen, [[6d6]] Silbermünzen und [[2d6]] Knöpfe, die jemand für Münzen hielt ~ stufe<=2
      [[2d6*10]] Goldmünzen und [[4d6*10]] Silbermünzen ~ stufe>=3 und stufe<=4
      [[4d6*50]] Goldmünzen in drei Ledersäcken ~ stufe>=5 und stufe<=8
      [[6d6*100]] Goldmünzen, teils mit dem Kopf vergessener Könige ~ stufe>=9 und stufe<=12
      [[4d6*1000]] Goldmünzen und [[5d6*100]] Platinmünzen ~ stufe>=13 und stufe<=16
      [[12d6*1000]] Goldmünzen, der Boden ist nicht mehr zu sehen ~ stufe>=17`),
    SchatzStein: L(`[[1d4+1]] Achate, je 10 Goldmünzen ~ stufe<=4
      ein Bernstein mit eingeschlossener Libelle, 25 Goldmünzen ~ stufe<=4
      [[1d6]] Mondsteine, je 50 Goldmünzen ~ stufe>=3 und stufe<=8
      [[1d6]] Granate, je 100 Goldmünzen ~ stufe>=5 und stufe<=12
      ein Topas, so groß wie ein Taubenei, 500 Goldmünzen ~ stufe>=5 und stufe<=12
      [[1d4+1]] Smaragde, je 1.000 Goldmünzen ~ stufe>=9
      ein schwarzer Diamant, der kein Licht zurückgibt, 5.000 Goldmünzen ~ stufe>=13`),
    SchatzKunst: L(`ein Silberbecher mit tanzenden Füchsen
      ein Elfenbeinkamm mit einer Widmung
      eine Goldmaske ohne Augenlöcher
      ein Wandteppich, auf dem eine Jagd rückwärts läuft
      eine Spieluhr, die ein unbekanntes Schlaflied spielt
      ein Schachspiel aus Jade, ein Bauer fehlt
      ein kleines Porträt in einem schweren Rahmen, die Augen wurden später gemalt
      ein Trinkhorn mit Silberbeschlag und Bissspuren
      eine Schriftrollenhülle aus Drachenleder`),
    SchatzWert: L(`etwa 25 Goldmünzen wert ~ stufe<=4
      etwa 250 Goldmünzen wert ~ stufe>=5 und stufe<=10
      etwa 2.500 Goldmünzen wert ~ stufe>=11`),
    SchatzMagie: L(`3x nichts Magisches, aber jemand war vor Kurzem hier und hat etwas zurückgelegt
      3x [[1d2]] Heiltränke ~ stufe<=4
      eine Schriftrolle mit einem Zauber des ersten Grades ~ stufe<=4
      [[1d4]] Tränke der Großen Heilung ~ stufe>=5 und stufe<=10
      ein Umhang des Schutzes ~ stufe>=5 und stufe<=12
      {{^Gegenstand}} mit {{MagKraft}} ~ stufe>=5
      eine Waffe +2, in den Griff ist ein Name geritzt ~ stufe>=9
      eine Schriftrolle mit einem Zauber des siebten Grades ~ stufe>=13`),
    SchatzHaken: L(`Der Schatz gehört jemandem, und derjenige hat ihn nicht vergessen.
      Eine Münze ist verflucht: Ihr Besitzer verliert jede Wette.
      Unter dem Gold liegt eine zweite Kiste, die atmet.
      Alles ist mit einem Farbstoff markiert, den Zöllner kennen.
      Kein Haken. Manchmal hat man einfach Glück.
      Ein Brief liegt dabei: „Bitte zurückbringen. Er weiß nicht, dass ich ihn verkaufe.“`),
    SchatzVersteck: L(`in einer Truhe unter einer viel größeren, leeren Truhe
      eingemauert, der Mörtel ist heller
      in einem ausgehöhlten Betstuhl
      an einem Seil im Brunnen
      im Bauch einer ausgestopften Bärin
      ganz offen auf dem Tisch, daneben ein Schild: „Bitte nicht.“`),
    Gegenstand: L(`3x {{ein:nom:MagAdj+MagDing}}`),
    MagAdj: W('silbern,alt,schwarz,zerkratzt,unscheinbar,kostbar,gläsern,warm,schwer,verbeult,blau,beinern'),
    MagDing: L(`Ring|m
      Umhang|m
      Dolch|m
      Stab|m
      Helm|m
      Amulett|n
      Kompass|m
      Laterne|f
      Brosche|f
      Flöte|f
      Spiegel|m
      Handschuhe|p
      Stiefel|p
      Glocke|f
      Schlüssel|m
      Würfel|m`),
    MagName: L(`{{Kurzname}}s {{Versprechen|Trotz|letztes Wort|Geduld|guter Rat|Abschied}}
      {{Nebel|Sturm|Dämmer|Asche|Stern|Rost|Schwur}}{{finger|flüsterer|kind|zahn|wächter|bringer}}
      Das {{Lachen|Auge|Gewissen}} der {{Königin|Krähe|Tiefe}}`),
    MagKraft: L(`einer Klinge aus Licht, die man dreimal am Tag für eine Minute ziehen kann
      der Kraft, einmal am Tag durch eine Wand zu sehen
      dem Wissen, wo Norden, Wasser und Gefahr liegen
      einem Echo, das einen Satz bis morgen aufbewahrt
      Schutz vor Feuer, solange man nicht lügt`),
    MagWirkung: L(`Dreimal am Tag: Eine Kerzenflamme in Sichtweite gehorcht dir eine Minute lang. ~ sg=1
      Du weißt immer, ob dich jemand beobachtet, aber nicht, wer. ~ sg=1
      Einmal am Tag landest du sanft, egal, wie tief du fällst. ~ sg=1
      Einmal am Tag kannst du einen misslungenen Geschicklichkeitswurf wiederholen. ~ sg=1
      Tiere greifen dich nie zuerst an. ~ sg=1
      Du verstehst jede Schrift, solange du sie laut vorliest. ~ sg=1
      Einmal am Tag wirst du bis zum Ende deines nächsten Zuges unsichtbar. ~ sg=2
      Dreimal am Tag teleportierst du dich 9 Meter weit an einen Ort, den du siehst. ~ sg=2
      Du bist resistent gegen Kälteschaden und hinterlässt keine Spuren im Schnee. ~ sg=2
      +1 auf Rüstungsklasse und Rettungswürfe, solange du allein stehst. ~ sg=2
      Wer dich verwundet, spürt den Schmerz: 1W6 psychischer Schaden als Reaktion, dreimal am Tag. ~ sg=2
      Einmal am Tag hält er für 10 Minuten eine Tür gegen alles geschlossen. ~ sg=2
      Einmal am Tag hältst du die Zeit für alle anderen an und bekommst sofort einen weiteren Zug. ~ sg=3
      Du kannst fliegen, 18 Meter pro Zug, solange dich jemand sieht. ~ sg=3
      Einmal am Tag befiehlst du einem Element: 8W6 Schaden in 6 Metern Umkreis, Geschicklichkeit SG 17 halbiert. ~ sg=3
      Wenn du stirbst, stehst du mit 1 Trefferpunkt wieder auf. Dann zerbricht der Gegenstand. ~ sg=3
      Du sprichst mit jedem Toten, der weniger als hundert Jahre tot ist, und er muss höflich sein. ~ sg=3`),
    MagStufe: [{ text: 'ungewoehnlich', condition: 'seltenheit=ungewoehnlich' }, { text: 'selten', condition: 'seltenheit=selten' }, { text: 'sehr-selten', condition: 'seltenheit=sehr-selten' }, { text: 'ungewoehnlich', weight: 5, condition: 'seltenheit=egal' }, { text: 'selten', weight: 3, condition: 'seltenheit=egal' }, { text: 'sehr-selten', condition: 'seltenheit=egal' }],
    MagSg: [{ text: '1', condition: 'selten=ungewoehnlich' }, { text: '2', condition: 'selten=selten' }, { text: '3', condition: 'selten=sehr-selten' }],
    MagStufeText: [{ text: 'ungewöhnlich, keine Einstimmung nötig', condition: 'sg=1' }, { text: 'selten, erfordert Einstimmung', condition: 'sg=2' }, { text: 'sehr selten, erfordert Einstimmung', condition: 'sg=3' }],
    MagEigenart: L(`Wird in der Nähe von Drachen warm.
      Beschwert sich im Traum, wenn er lange nicht benutzt wurde.
      Riecht nach dem Zuhause der Person, die ihn trägt.
      Kann nicht verloren, nur verschenkt werden.
      Summt mit, wenn jemand singt, immer eine Terz zu tief.
      Bei Vollmond erscheint darauf eine Inschrift: ein Einkaufszettel.
      Wiegt nichts, solange man die Wahrheit sagt.`),
    MagHerkunft: L(`geschmiedet als Hochzeitsgeschenk für eine Hochzeit, die nie stattfand
      aus dem Metall eines gefallenen Sterns, vom Lehrling heimlich fertiggestellt
      gehörte der letzten Hofzauberin, bis zum Schluss
      von Kobolden gebaut, aus Versehen
      ein Gott hat ihn verloren und noch nicht bemerkt
      im Magen eines Purpurwurms gefunden, unversehrt`),
    MagPreis: L(`Nach jeder Benutzung vergisst man, was man zuletzt gegessen hat.
      Der Vorbesitzer lebt noch und sucht.
      Beim zehnten Gebrauch erfüllt er stattdessen den Wunsch eines anderen.
      Er lässt sich nur ablegen, wenn jemand darum bittet.
      Kein Preis. Das ist das Verdächtige daran.`),
    'Fundstück': L(`ein halber Brief: „… und vertrau auf keinen Fall dem“
      drei Zähne, alle von verschiedenen Leuten
      ein Schlüssel mit einem Anhänger „Nummer 9“
      eine tote Maus in einem winzigen Mantel
      ein Lebkuchenherz mit dem Namen {{Kurzname}}
      ein Würfel, der auf der Sechs etwas schwerer ist
      eine Eintrittskarte für eine Hinrichtung, verlegt auf morgen
      ein Glasauge, braun
      eine Murmel, in der ein Sturm tobt
      ein Stück Kreide und eine Strichliste mit 41 Strichen
      ein Fingerhut aus Gold
      ein sorgfältig gefaltetes Blatt: leer
      ein Taschentuch mit den Initialen der Königin
      ein lebender Käfer in einer Streichholzschachtel, er heißt Bruno
      eine Phiole mit der Aufschrift „Auf keinen Fall mischen“
      eine zweite Phiole mit derselben Aufschrift
      ein Stück Käse, sehr alt, sehr stolz
      eine Kette aus Kronkorken
      ein Pfandschein über einen Drachenzahn
      ein Notizbuch mit Beschreibungen aller Gruppenmitglieder
      eine Feder, die immer nach oben fällt
      ein Kinderbild: Haus, Sonne, drei Personen, eine durchgestrichen
      ein Ring, innen graviert: „Verzeih mir.“
      vier Kupfermünzen und ein Loch in der Tasche
      ein Rezept für Zwiebelsuppe, das eigentlich ein Code ist
      ein Knochen mit Zahnabdrücken, menschlichen
      ein kleiner Spiegel, die Rückseite zeigt eine andere Person
      ein Bündel Steckbriefe, eines mit Schnurrbart verziert
      ein getrockneter Frosch am Band
      eine Schachfigur, schwarze Dame
      ein Stück Seife in Form eines Drachen
      ein Mietvertrag für ein Haus, das es nicht gibt
      eine Handvoll Samen, sie bewegen sich leicht
      ein Dietrich, abgebrochen, die andere Hälfte steckt irgendwo
      ein Liebesgedicht, holprig, mit Korrekturen in fremder Schrift
      ein Säckchen Salz und eine Warnung
      ein Amulett gegen Wölfe, deutlich angebissen
      ein Kerzenstummel, der nicht kürzer wird
      eine Mundharmonika mit einem klemmenden Ton
      ein Splitter einer Krone
      ein Zettel: „Klopf viermal. Nicht dreimal!“
      eine Rechnung über elf Särge, bezahlt
      ein Holzpferdchen mit drei Beinen
      ein versiegelter Umschlag, adressiert an den Finder
      eine Schnur mit neun Knoten
      ein Seestern, noch feucht
      ein Zopf, blond, mit Schleife
      ein Fernrohr, durch das man alles kleiner sieht
      ein Mitgliedsausweis der Gilde der Unsichtbaren
      ein Kieselstein mit aufgemaltem Gesicht
      ein Stück Landkarte, darauf nur Wasser
      eine Pfeife, die niemand hört, außer allen Hunden
      ein Orden für Tapferkeit, verliehen an ein Pferd
      eine Haarnadel mit Gift an der Spitze
      ein Taschenkalender, ein Tag ist rot umkreist: heute
      ein Bündel Dietriche, beschriftet nach Wochentagen
      eine Tüte gebrannter Mandeln, noch warm
      ein Handschuh mit sechs Fingern
      ein Siegelstempel des Bürgermeisters, gefälscht
      eine kleine Glocke ohne Klöppel, sie klingt trotzdem
      ein Backenzahn aus Silber
      ein Gebetbuch mit ausgeschnittener Mitte, darin eine Phiole
      ein Knäuel rote Wolle, das Ende führt aus der Tasche hinaus
      ein Vertrag mit einem Teufel, Kleingedrucktes unterstrichen
      ein Stück Bernstein mit einer Fee darin
      ein Schuldschein über 300 Goldmünzen, ausgestellt auf {{Wer}}
      ein Paar Kinderhandschuhe
      ein Apfel mit einem Bissen darin, er wird nicht braun
      ein Brillenglas, durch das alles freundlich aussieht
      ein sehr kleines Buch: „Die Rechte der Goblins“
      ein Pfeil, die Spitze zeigt immer auf den Schützen
      eine Dose Schuhcreme und ein geheimes Fach darin
      ein blutiger Verband mit eingestickter Rose
      ein Zugvogelring mit fremden Schriftzeichen
      eine Rassel aus Kürbis
      ein Stück Kohle, das nie erkaltet
      eine Liste mit fünf Namen, vier sind abgehakt
      ein Damenschuh aus Glas, Größe 37
      ein Beutel Sand aus einer Wüste, die singt
      ein Theaterzettel, Hauptrolle: der Tote
      ein Stein, der im Dunkeln leise lacht
      ein Rabenschnabel an einer Kette
      eine Taschenuhr, sie läuft rückwärts
      ein Bierdeckel mit einem Fluchtplan
      eine Muschel, in der man eine Stadt hört
      ein Gutschein für eine Mahlzeit in der Taverne „{{TaverneName}}“
      ein angebissener Keks und ein schlechtes Gewissen auf einem Zettel
      eine Nadel, die immer nach Hause zeigt, aber nach wessen?
      drei gleiche Ringe in drei verschiedenen Größen
      ein Fläschchen Tränen, beschriftet: „Freude“
      eine Vogelscheuche in Daumengröße
      ein Kartenspiel mit fünf Assen
      ein Haarband, das im Mondlicht verschwindet
      ein Testament, in dem alles einer Katze vermacht wird
      eine Eichel aus Kupfer, sie keimt
      ein Passierschein für ein Tor, das zugemauert ist
      ein Stück Eis, das nicht schmilzt
      ein Zauberspruch auf Butterbrotpapier, fettig, aber lesbar
      eine Puppe, die der Gruppe erschreckend ähnlich sieht
      der Schlüssel zu dieser Tür. Genau zu dieser`),
    BuchTitel: L(`Hundert Arten, einen Troll zu grüßen, und eine, die er mag
      Die wahre Geschichte der falschen Königin
      Kräuter, die lügen
      Gespräche mit meinem Schwert
      Grundkurs Nekromantie, Band 2 (Band 1 fehlt)
      Das Buch der leeren Seiten, zweite, verbesserte Auflage
      Wie ich den Winter überlebte und warum mein Bruder nicht
      Kleine Drachenkunde für Eilige
      Sitten und Unsitten der Goblins
      Gesänge des ertrunkenen Klosters
      Die Kunst, eine Tür zu sein
      Vom richtigen Umgang mit Göttern in schwieriger Laune`),
    BuchAussehen: L(`in grünes Leder gebunden, warm wie eine Hand
      kaum größer als eine Streichholzschachtel, mit Lupe
      angesengt, die letzten zehn Seiten fehlen
      mit einem Schloss, der Schlüssel klebt hinten drin
      wasserfleckig, zwischen den Seiten steckt Seetang
      prächtig vergoldet, der Buchrücken knurrt leise`),
    BuchZitat: L(`„Wer dies laut liest, hat bereits den ersten Fehler gemacht.“
      „Am dritten Tag ging uns das Wasser aus, am vierten der gute Rat.“
      „Eine Tür, die man nicht sieht, ist noch lange keine Wand.“
      „Füttere sie niemals nach dem Läuten.“
      „Man sagt, er sei gestorben. Ich habe heute mit ihm gefrühstückt.“
      „Der Weg ist leicht zu finden. Es ist der Rückweg, der wandert.“`),
    BuchRand: L(`Auf Seite [[2d100]] hat jemand notiert: „Stimmt nicht! Ich war dort.“
      Ein gepresstes Kleeblatt markiert das Kapitel über Grabkammern.
      Alle Namen eines bestimmten Barons sind geschwärzt.
      Die ersten Buchstaben jeder Seite ergeben eine Wegbeschreibung.
      Ein Ausleihzettel: Der letzte Leser heißt {{Wer}}, vor hundert Jahren und noch einmal letzte Woche.`),
    BuchNutzen: L(`Wer es liest (4 Stunden), hat einmal Vorteil auf einen passenden Wissenswurf.
      Es enthält die Schwachstelle eines bestimmten Ungeheuers.
      Ein Sammler zahlt dafür [[2d6*10]] Goldmünzen, ein anderer das Doppelte, damit es verbrennt.
      Zwischen den Zeilen steht mit Milch geschrieben ein Zauberspruch des ersten Grades.
      Es bringt nichts. Aber es ist wirklich gut geschrieben.`),
    BriefAn: L(`Liebste {{Kurzname}},
      Mein lieber Bruder,
      An den, der dies findet:
      Hochverehrter Herr Baron,
      Alter Freund,
      {{Kurzname}}, du Schuft!`),
    BriefText: L(`wenn du das liest, bin ich schon über die Grenze. Such mich nicht. Das Geld liegt, wo wir als Kinder die Kröte begraben haben. Nimm nur, was du brauchst, und lass den Ring liegen. Lass ihn wirklich liegen.
      es ist so gekommen, wie du gesagt hast. Sie haben die Tür geöffnet. Seitdem singt es nachts im Keller, und Mutter singt mit. Komm bald. Bring Salz.
      die Lieferung ist angekommen, aber es sind neun Kisten statt acht. Wir haben die neunte nicht bestellt. Sie steht jetzt im Hof. Der Hund geht nicht mehr hinaus.
      ich schreibe mit links, die rechte Hand gehorcht mir nicht mehr. Sie schreibt nachts selbst Briefe. Glaub keinem davon. Diesem hier kannst du trauen.
      wir haben einander nie gemocht, deshalb weiß ich, dass du ehrlich bist. In drei Wochen wird man mich zum Helden machen. Frag dann bitte jemanden, wer an der Brücke wirklich stehen blieb.
      der Winter war lang, aber die Kinder sind gewachsen. Eines mehr sitzt jetzt am Tisch, und keiner von uns traut sich zu fragen, woher es kam. Es isst wenig und kennt alle Lieder.
      hiermit kündige ich. Die Bezahlung war gut, die Kollegen freundlich. Aber niemand hat mir gesagt, dass die Statuen nach Feierabend die Plätze tauschen.`),
    BriefEnde: L(`In Liebe und Eile, {{Kurzname}}
      Verbrenne diesen Brief. {{Kurzname}}
      In alter Freundschaft, {{Kurzname}}. Nachtrag: Trau dem Boten nicht.
      Gezeichnet mit drei Kreuzen und einem Fettfleck
      Auf bald, so oder so. {{Kurzname}}`),
    BriefForm: L(`auf der Rückseite einer Speisekarte, hastig geschrieben
      feinstes Papier, rotes Siegel, bereits einmal geöffnet
      mit Kohle auf ein Stück Segeltuch
      in Spiegelschrift, der Absender hatte Übung
      tränenfleckig, oder es war Regen`),
    BriefWahr: L(`Der Absender lebt und sitzt keine hundert Schritte entfernt.
      Der Brief ist zwanzig Jahre alt. Die Tinte ist frisch.
      Er wurde absichtlich verloren, damit die Gruppe ihn findet.
      Die Empfängerin wartet noch immer auf Nachricht.
      Alles stimmt, bis auf einen einzigen Satz.`),
  },
  specs: {
    schatz: { title: '{{Der Lohn der Mühe|Es glitzert|Unter Staub und Spinnweben|Was die Toten hüten}}', parts: P(`muenzen:Münzen={{SchatzMuenzen}}
      stein:Edelsteine={{SchatzStein}}
      kunst:Kunst={{SchatzKunst}}, {{SchatzWert}}
      magie:Magie={{SchatzMagie}}
      klein:Dazwischen={{Fundstück}}
      !wo:Versteck={{SchatzVersteck}}
      !haken:Der Haken={{SchatzHaken}}`) },
    gegenstand: { pre: '{{#selten=MagStufe}}{{#sg=MagSg}}', title: '{{$ding}}', parts: P(`ding:Name={{MagName}}
      form:Gestalt={{Gegenstand}}
      stufe:Seltenheit={{MagStufeText}}
      wirkung:Wirkung={{MagWirkung}}
      eigen:Eigenart={{MagEigenart}}
      herkunft:Herkunft={{MagHerkunft}}
      !preis:Der Preis={{MagPreis}}`) },
    taschen: { title: '{{In der linken Tasche|Ganz unten im Beutel|Was so übrig bleibt|Taschen leeren, bitte}}', parts: P(`eins:Zuerst={{Fundstück}}
      zwei:Dann={{Fundstück}}
      drei:Und ganz unten={{Fundstück}}
      geld:Kleingeld=[[3d6]] Kupfermünzen, [[1d6]] Silbermünzen`) },
    buch: { title: '{{$titel}}', parts: P(`titel:Titel={{BuchTitel}}
      von:Verfasst von={{Wer}}
      form:Äußeres={{BuchAussehen}}
      zitat:Aufgeschlagen steht da={{BuchZitat}}
      rand:Randnotiz={{BuchRand}}
      !nutzen:Nutzen={{BuchNutzen}}`) },
    brief: { title: '{{Ein Brief ohne Absender|Gefundene Zeilen|Nachricht an niemanden|Mit zittriger Hand}}', parts: P(`form:Äußeres={{BriefForm}}
      anrede:Anrede={{BriefAn}}
      text:Text={{BriefText}}
      schluss:Schluss={{BriefEnde}}
      !wahr:Dahinter steckt={{BriefWahr}}`) },
  },
};
