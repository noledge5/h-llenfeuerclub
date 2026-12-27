import { L, P, W, type Pack } from './util';

export const abenteuer: Pack = {
  tables: {
    AbTitel: L(`Der Fluch von {{DorfName}}
      Die letzte Nacht in {{DorfName}}
      Das {{Gold|Grab|Lied|Herz|Schweigen}} der {{Hexe|Königin|Riesen|Ertrunkenen|Raben}}
      Neun Kerzen für {{DorfName}}
      Unter dem {{schwarzen|gläsernen|schlafenden|hohlen}} Berg
      Wenn die Glocken schweigen
      {{Kurzname}} und das Tor im See`),
    AbAufhaenger: L(`Die Gruppe erbt ein Haus. Im Keller sitzt bereits jemand und wartet auf sie.
      Ein sterbender Bote drückt ihnen ein Paket in die Hand: „Nicht nach Norden bringen!“ Die Adresse liegt im Norden.
      Auf einem Steckbrief sind ihre eigenen Gesichter zu sehen, das Datum ist von morgen.
      In {{DorfName}} sind über Nacht alle Erwachsenen verschwunden. Die Kinder sind ruhig, zu ruhig.
      Ein Kind bezahlt sie mit einer Königskrone, um seinen Hund zu finden.
      Bei einem Fest bleibt die Zeit stehen, nur für die Gruppe nicht.
      Ein Richter braucht Geschworene von außerhalb. Angeklagt ist ein Geist.
      Der Leuchtturm sendet Hilferufe, obwohl er vor Jahren ins Meer gestürzt ist.
      Eine Karawane heuert sie an. Am ersten Abend zählt jemand nach: Es ist ein Reisender zu viel.
      Ein Drache bittet um Hilfe. Jemand hat ihm seinen Schatz geschenkt, und er will ihn nicht.`),
    AbGegner: L(`jemand, der die Toten zurückholt, um nicht länger allein zu sein: {{Wer}}
      {{Wer}}, {{Beruf}}, freundlich, beliebt und seit hundert Jahren nicht gealtert
      eine Hexe, die Erinnerungen sammelt und dafür Wünsche erfüllt
      ein General, der den verlorenen Krieg noch einmal führen will, diesmal mit Golems
      ein Kult aus lauter netten Nachbarn
      ein junger Drache, der sich als Fürst ausgibt und es besser macht als der alte
      das Spiegelbild einer Heldin, das genug hat vom Nachmachen
      eine Händlerin, die Unglück kauft und in Flaschen weiterverkauft
      ein Baum, der träumt, und alle Träume werden wahr
      der eigene Auftraggeber, der noch nicht weiß, dass er besessen ist`),
    AbWendung: L(`Der Schurke versucht, etwas viel Schlimmeres aufzuhalten.
      Die gerettete Person wollte gar nicht gerettet werden.
      Alles geschah schon einmal, und damals hat die Gruppe verloren.
      Der gesuchte Gegenstand ist lebendig und hat eine Meinung.
      Der Auftraggeber und der Gegner sind Geschwister.
      Das Dorf wusste es von Anfang an.
      Der Ort liegt nicht weit entfernt, sondern lange zurück.
      Das Ungeheuer ist der verschwundene Held von damals.
      Wer siegt, muss den Platz des Besiegten einnehmen.`),
    AbOrt: L(`ein Kloster, das kopfüber in einer Schlucht hängt
      eine versunkene Stadt, die einmal im Jahr auftaucht
      ein Theater, in dem das Stück nie endet
      ein Turm mit unendlich vielen Kellern
      ein Wald, in dem jeder Baum eine Tür hat
      das Innere eines schlafenden Steinriesen
      eine Burg aus Eis, die langsam schmilzt
      ein Schlachtfeld, auf dem es immer noch dämmert
      ein Archiv, das alles aufschreibt, was darin gesagt wird`),
    AbFinale: L(`auf einer Brücke, die hinter ihnen einstürzt
      während einer Sonnenfinsternis, genau sieben Minuten lang
      mitten auf einem Maskenball, und niemand sonst darf etwas merken
      in einem Raum, in dem jede Lüge ein Stück Boden verschwinden lässt
      auf dem Rücken eines erwachenden Riesen
      vor Gericht, mit Worten statt Waffen, bis jemand die Tür verriegelt
      im steigenden Wasser, und das Tor lässt sich nur von einer Seite schließen`),
    AbLohn: L(`[[4d6*10]] Goldmünzen und ein Gefallen, der überall gilt
      ein Stück Land mit einem Haus, das Geschichten hat
      ein magischer Gegenstand, der seinen Namen erst noch bekommt
      der Dank eines ganzen Dorfes: Hier zahlt die Gruppe nie wieder
      eine Karte zum nächsten Abenteuer`),
    QuestTitel: L(`{{Der verschwundene|Der falsche|Der letzte}} {{Müller|Erbe|Kurier|Zeuge|Lehrling}}
      {{Die gestohlene|Die singende|Die leere}} {{Glocke|Krone|Truhe|Klinge|Wiege}}
      Kein Wort zu {{Kurzname}}
      Ein Paket nach {{DorfName}}
      Schulden bei {{Kurzname}}
      Wer hat Angst vor der Nummer vier?`),
    QuestZiel: L(`Finde {{Wer}}, seit [[1d6+1]] Tagen verschwunden, zuletzt gesehen bei {{DorfName}}
      Bringe {{QuestDing}} ungeöffnet nach {{DorfName}}
      Vertreibe, was in der alten Mühle haust, ohne die Mühle anzuzünden
      Stiehl {{QuestDing}} zurück, bevor es versteigert wird
      Beschütze {{Wer}} drei Nächte lang
      Finde heraus, wer den Brunnen vergiftet
      Bewache eine Hochzeit, bei der niemand die Gäste kennt
      Begleite die Steuerkasse durch den Pass
      Hole [[1d4+2]] Blüten einer Pflanze, die nur auf Gräbern wächst
      Überrede zwei verfeindete Familien zu einem gemeinsamen Essen
      Beweise, dass der Verurteilte unschuldig ist. Er wird morgen früh gehängt
      Fange das Tier, das alle für ein Ungeheuer halten, lebend`),
    QuestDing: L(`eine Truhe, aus der es ab und zu niest
      ein versiegeltes Testament
      das Schwert der Stadtgründerin
      einen Käfig mit einem Tuch darüber
      ein Kochbuch mit Randnotizen
      die Glasaugen einer Statue
      ein Ei, das jeden Tag wärmer wird`),
    QuestSchritt: L(`Befrage {{Kurzname}} in der Taverne „{{TaverneName}}“
      Untersuche die Spuren am alten Steinbruch
      Besorge einen Schlüssel, den {{Wer}} um den Hals trägt
      Finde den Führer, der den Weg durchs Moor kennt
      Lies die Gemeindebücher, eine Seite fehlt
      Gewinne das Vertrauen der Straßenkinder`),
    QuestHaken: L(`Die Belohnung stammt aus der Beute eines Überfalls.
      Eine zweite Gruppe hat denselben Auftrag und ist besser gelaunt.
      Der Auftrag ist ein Test. Die eigentliche Aufgabe kommt danach.
      Wer den Auftrag erfüllt, macht sich einen mächtigen Feind.
      Der Auftraggeber lügt über den Grund, nicht über die Gefahr.
      Es gibt eine Frist, von der niemand etwas gesagt hat.
      Die Zielperson bittet um Hilfe und bietet das Doppelte.`),
    QuestFolge: L(`Gelingt es nicht, zieht das halbe Dorf fort.
      Beim Scheitern übernimmt eine Bande den Ort.
      Erfolg spricht sich herum: Beim nächsten Besuch gibt es ein Fest und drei neue Bitten.
      Wird sie abgelehnt, versucht es ein Kind allein.
      Wer hier hilft, hat bei der nächsten Gerichtsverhandlung einen Fürsprecher.`),
    DunName: L(`Die {{Kammern|Gruft|Schächte|Hallen|Zisterne}} {{des stummen Königs|der neun Lügen|der Rostmutter|des ersten Drachen|der ertrunkenen Mönche}}
      Das {{Hohle|Verkehrte|Atmende|Vergessene}} {{Verlies|Kloster|Bergwerk|Observatorium}}
      {{Kurzname}}s letztes Versteck`),
    DunZweck: L(`eine Münzprägeanstalt für ein Reich, das nie gegründet wurde
      ein Gefängnis für genau eine Gefangene
      das Grab einer Architektin, die den Tod verlaufen lassen wollte
      eine Schule für Diebe, die Abschlussprüfung läuft noch
      ein Tempel, dessen Gott ausgezogen ist
      ein Bergwerk, das auf eine Tür stieß
      eine Bibliothek, in der die Bücher angekettet sind, aus gutem Grund
      ein Weinkeller, der einfach nicht aufhörte`),
    DunEingang: L(`hinter einem Wasserfall, der nach oben fließt
      durch den Rauchabzug einer Bäckerei
      am Grund eines trockenen Brunnens, 24 Meter tief
      unter einem Altar, der sich nur bei Gesang bewegt
      im hohlen Stamm der ältesten Eiche
      eine gewöhnliche Kellertür, vor der [[2d4]] Paar Schuhe stehen`),
    DunBewohner: L(`Kobolde, die sich für die Hausverwaltung halten und Eintritt verlangen
      Skelette, die weiter ihrer Arbeit nachgehen, solange niemand sie stört
      eine Räuberbande, die den tieferen Teil aus Angst vernagelt hat
      Riesenspinnen und eine einzige, sehr höfliche, sprechende
      ein Kult, der gerade umzieht und überall Kisten stehen hat
      Pilzwesen, die über Sporen sprechen und Lärm hassen
      ein Goblinstamm im Bürgerkrieg wegen eines Stuhls`),
    DunMechanik: L(`Das Wasser steigt mit jeder Stunde. Kammern verschwinden, andere werden schwimmend erreichbar.
      Jede Tür, die sich schließt, öffnet anderswo eine andere.
      Licht lockt etwas an. Dunkelheit auch, aber etwas anderes.
      Die Schwerkraft zeigt immer zur nächsten Wand mit einem Auge.
      Alles Gesprochene kommt eine Stunde später als Echo zurück, manchmal mit Antwort.
      Die Räume sind Zahnräder. Zur vollen Stunde drehen sie sich weiter.`),
    DunSchatz: L(`{{SchatzKunst}} und [[4d6*10]] Goldmünzen
      eine Waffe, die sich ihren Träger aussucht
      das Tagebuch der letzten Expedition, die letzte Seite ist noch feucht
      ein Brunnen, der eine einzige Frage beantwortet
      eine Tür, die an jeden Ort führt, an dem die Gruppe schon einmal war, genau einmal`),
    DunHerr: L(`{{BossName}}
      ein Wächter aus Stein, der auf eine Ablösung wartet, die nie kam
      ein Gallertwürfel, in dem man noch die Krone des Vorbesitzers sieht
      ein Geist, der glaubt, die Gruppe seien die Handwerker`),
    RaumArt: L(`Eine runde Kammer, deren Boden ein Mosaik mit einer fehlenden Fliese ist
      Ein langer Speisesaal, gedeckt für zwölf, der Staub liegt nur auf elf Tellern
      Eine Küche, in der ein Messer langsam und von allein Gemüse schneidet
      Ein Schlafsaal mit Betten in drei verschiedenen Größen, alle sehr ordentlich
      Eine Halle voller Spiegel, einer ist zugehängt
      Ein Lagerraum mit Fässern, aus denen es leise summt
      Ein Garten unter der Erde, die Pflanzen drehen sich zum Fackellicht
      Eine Werkstatt voller halb fertiger Puppen
      Ein Treppenhaus, dessen Stufen Namen tragen
      Ein leerer Raum. Die Kratzspuren beginnen an der Decke`),
    RaumRiecht: L(`kalter Rauch und Veilchen;nasser Stein;Eisen, wie vor einem Gewitter;frisch gebackenes Brot;Lampenöl und altes Papier;gar keiner, und das fällt auf;verbranntes Haar;Pilze und Honig`.replace(/;/g, '\n')),
    RaumHoert: L(`ein Tropfen in viel zu gleichmäßigem Takt;fernes Kinderlachen;Ketten hinter der Wand;das eigene Herz, aber doppelt;ein Kratzen, das aufhört, sobald man lauscht;leise Orgelmusik;Wind, obwohl nichts sich bewegt`.replace(/;/g, '\n')),
    RaumDing: L(`eine Statue, deren Hand zum Schütteln ausgestreckt ist
      ein Schreibpult mit einem angefangenen Brief: „Wenn ihr das lest, seid ihr zu früh.“
      eine Truhe mit drei Schlössern und nur einem Schlüsselloch
      ein Vogelkäfig mit offener Tür und einer schwebenden Feder
      ein Kamin, dessen Feuer nach innen brennt
      ein Schachbrett, Weiß ist am Zug
      ein Wandteppich, auf dem die Gruppe den Raum betritt`),
    RaumGefahr: L(`Der Teppich hat Hunger.
      Eine Druckplatte unter der dritten Fliese löst Pfeile aus.
      Die Luft ist schwer: Offenes Feuer führt zu einer Stichflamme.
      Wer etwas mitnimmt, hört ab sofort Schritte hinter sich.
      Unter der Decke hängen Mäntelchen. Es sind Schwarmfledermäuse.
      Keine Gefahr. Aber alles sieht danach aus.`),
    RaumFund: L(`[[2d6]] Goldmünzen und ein Milchzahn in einem Samtbeutel
      ein loser Stein, dahinter ein Schlüssel aus Glas
      eine Karte des nächsten Raumes, mit einem roten Kreuz an der falschen Stelle
      ein Trank ohne Etikett, er riecht nach Erdbeeren
      {{Fundstück}}`),
    BossVor: W('Morvath,Ysolde,Karnak,Vexaria,Grimmhild,Ossian,Belisar,Nachtmar,Thessaly,Urgoth,Mirelle,Zarathan'),
    BossName: L(`{{BossVor}} {{der Aschekönig|der Vielstimmige|der Ungekrönte|der letzte Riese|der Zahnsammler}}
      {{BossVor}}, {{Klinge der Dämmerung|Stimme aus dem Brunnen|Schrecken von Rabenstein|Krone aus Knochen|Auge des Sturms}}`),
    BossArt: L(`ein Hauptmann der Goblins mit einer viel zu großen Krone ~ stufe<=4
      ein Nekromant im ersten Lehrjahr, überfordert und gefährlich ~ stufe<=4
      eine Bärin, in der ein Dämon wohnt ~ stufe<=6
      eine Werwölfin, die das Dorf liebt ~ stufe<=6
      ein Oger, der Gedichte schreibt ~ stufe<=6
      ein Vampir, der seine Burg nicht mehr verlassen kann ~ stufe>=6 und stufe<=14
      ein junger roter Drache mit einem sehr alten Groll ~ stufe>=6 und stufe<=14
      eine Medusa, die ihre Opfer als Garten pflegt ~ stufe>=3 und stufe<=10
      ein Erzmagier, der sein eigenes Spiegelbild gefangen hält ~ stufe>=10
      ein Leichnam, der seine eigene Sterblichkeit vermisst ~ stufe>=14
      ein uralter Drache, der die Zeit in seinem Hort versteckt ~ stufe>=14
      ein Dämonenfürst mit einem gültigen Vertrag ~ stufe>=14
      ein Sturmriese, der den Himmel zurückhaben will ~ stufe>=10`),
    BossZiel: L(`will die Welt nicht zerstören, sondern anhalten, genau in diesem Augenblick
      will wiederhaben, was ihm die Vorfahren der Gruppe genommen haben
      will geliebt werden und lässt keine andere Möglichkeit zu
      will einen Gott töten und hat gute Gründe
      baut ein Heer auf, um eine Tür zu bewachen, die nie wieder aufgehen darf
      will sterben, aber nur durch jemanden, der es verdient`),
    BossAuftritt: L(`Alle Fackeln neigen sich in dieselbe Richtung.
      Zuerst kommt der Applaus: Jemand klatscht langsam im Dunkeln.
      Die Musik setzt ein, bevor jemand eine Kapelle sieht.
      Sitzt beim Essen und bietet Stühle an.
      Der Boden bebt im Takt der Schritte.
      Spricht zuerst durch den Mund eines besiegten Gegners.`),
    BossPhase: L(`Bei der Hälfte der Trefferpunkte zerbricht die Rüstung. Darunter ist nur Licht: schneller, aber leichter zu treffen.
      Bei der Hälfte der Trefferpunkte stürzt die Decke ein. Der Kampf geht im Regen weiter, auf drei Trümmerinseln.
      Bei der Hälfte der Trefferpunkte teilt sich der Gegner in zwei schwächere, die sich streiten.
      Bei der Hälfte der Trefferpunkte bittet er um Gnade. Er meint es ernst. Für genau eine Runde.
      Jede Runde erlischt eine der sechs Kerzen. Brennt keine mehr, ist er unverwundbar, bis jemand eine anzündet.`),
    BossSchwach: L(`Der eigene, wahre Name, ausgesprochen von jemandem, der ihn vergeben kann
      Glockenklang: Nachteil auf den nächsten Angriff
      Eitelkeit. Er kann keine Herausforderung ablehnen
      ein Medaillon in der linken Tasche mit dem Bild eines Kindes
      Salz auf der Türschwelle hält ihn eine Runde lang auf
      Verbündete, die nur aus Angst dienen und auf ein Zeichen warten`),
    BegWer: L(`[[1d4+1]] Wölfe, mager und verzweifelt ~ gelaende=wald
      eine Eulenbärin, die ihr Junges sucht ~ gelaende=wald
      ein Holzfäller, der sich weigert, den Wald zu verlassen, und sagt, warum ~ gelaende=wald
      eine Dryade, die um einen Gefallen bittet: „Nur ein kleines Feuer. Dort drüben. Bei denen.“ ~ gelaende=wald
      ein Hügelriese, der Steine zum Zeitvertreib rollt ~ gelaende=gebirge
      [[1d4+2]] Zwerge, die einen Tunnel suchen, den sie selbst gegraben haben ~ gelaende=gebirge
      eine Harpyie, die singen übt und Kritik verträgt ~ gelaende=gebirge
      ein Bergsteiger, seit Tagen in einer Spalte, redet mit seinem Seil ~ gelaende=gebirge
      ein Irrlicht, das den Weg zeigt. Es ist sogar der richtige ~ gelaende=sumpf
      [[1d6+2]] Echsenmenschen auf dem Weg zu einer Beerdigung ~ gelaende=sumpf
      eine Moorhexe, die Kröten nach Größe sortiert ~ gelaende=sumpf
      ein halb versunkener Wagen, die Pferde leben noch ~ gelaende=sumpf
      [[1d4+2]] Taschendiebe mit perfekter Arbeitsteilung ~ gelaende=stadt
      eine Verfolgungsjagd über die Dächer, jemand fällt der Gruppe vor die Füße ~ gelaende=stadt
      zwei Wachen, die sich als eine dritte Wache ausgeben ~ gelaende=stadt
      ein Straßenprediger, der die Namen der Gruppe kennt ~ gelaende=stadt
      ein Zollposten, den es gestern noch nicht gab ~ gelaende=strasse
      eine Theatertruppe mit gebrochenem Rad und gebrochenem Hauptdarsteller ~ gelaende=strasse
      [[1d6+3]] Räuber, die zum ersten Mal räubern ~ gelaende=strasse
      ein Leichenzug, dessen Sarg klopft ~ gelaende=strasse
      ein gestrandeter Wal, um den sich zwei Dörfer streiten ~ gelaende=kueste
      [[1d4+1]] Meermenschen, die etwas zurückbringen, das über Bord ging ~ gelaende=kueste
      eine Flasche mit Post, die Antwort wird noch heute erwartet ~ gelaende=kueste
      Riesenkrabben beim Umzug, [[2d4]] Stück, quer über den Strand ~ gelaende=kueste
      ein Kamel ohne Reiter, mit vollen Wasserschläuchen ~ gelaende=wueste
      [[1d4+2]] Nomaden, die zum Tee bitten, Ablehnen wäre schlimm ~ gelaende=wueste
      eine Oase, die sich bewegt ~ gelaende=wueste
      ein Riesenskorpion auf einem Berg glänzender Dinge ~ gelaende=wueste
      [[2d4]] Goblins, die ein Fest feiern und Gäste brauchen ~ gelaende=untergrund
      ein Rostmonster, zahm, sucht ein neues Zuhause ~ gelaende=untergrund
      eine Tiefenzwergin mit einer Karte und ohne Licht ~ gelaende=untergrund
      ein Fluss voller leuchtender Fische, die in eine Richtung fliehen ~ gelaende=untergrund
      ein Winterwolf, der sprechen kann und friert ~ gelaende=eis
      ein eingefrorenes Schiff, an Bord brennt Licht ~ gelaende=eis
      [[1d4+1]] Jäger, die einem Wesen folgen, das ihnen folgt ~ gelaende=eis
      ein junges Mammut im Eisloch, die Herde wartet ~ gelaende=eis`),
    BegTun: L(`streiten gerade, wer schuld ist
      haben die Gruppe noch nicht bemerkt
      warten genau auf die Gruppe, woher auch immer sie es wussten
      sind auf der Flucht vor etwas Größerem
      brauchen dringend Hilfe und schämen sich dafür
      halten die Gruppe für jemand anderen`),
    BegBuehne: L(`ein umgestürzter Baum, dahinter dichtes Gestrüpp ~ gelaende=wald
      eine Lichtung mit einem Kreis aus Pilzen ~ gelaende=wald
      ein schmaler Pfad, rechts Fels, links nichts ~ gelaende=gebirge
      eine schwankende Hängebrücke mit fehlenden Brettern ~ gelaende=gebirge
      ein Knüppeldamm, daneben trügerisch grünes Moos ~ gelaende=sumpf
      Nebel bis zur Hüfte, darunter Wasser unbekannter Tiefe ~ gelaende=sumpf
      eine Sackgasse mit Wäscheleinen und neugierigen Fenstern ~ gelaende=stadt
      ein überfüllter Marktplatz, voll mit Obst und Zeugen ~ gelaende=stadt
      ein Hohlweg zwischen zwei Hecken ~ gelaende=strasse
      eine Raststelle mit kaltem Feuer und warmem Tee ~ gelaende=strasse
      glitschige Felsen, die Flut kommt in einer Stunde ~ gelaende=kueste
      das Wrack eines Fischkutters ~ gelaende=kueste
      eine Düne, die leise singt ~ gelaende=wueste
      eine halb verschüttete Tempeltreppe ~ gelaende=wueste
      ein Felssims über einem unterirdischen See ~ gelaende=untergrund
      eine Halle voller mannshoher Pilze ~ gelaende=untergrund
      ein zugefrorener See, das Eis knackt ~ gelaende=eis
      eine Schneewehe mit Blick auf den einzigen Unterschlupf ~ gelaende=eis`),
    BegLoesung: L(`Mit Essen und Geduld wird daraus eine Freundschaft.
      Wer zuerst die Waffe senkt, bekommt eine ehrliche Auskunft.
      Es geht um einen Gegenstand, den die Gruppe zufällig dabeihat.
      Ein Kampf ist möglich, aber teuer. Weggehen kostet nur Stolz.
      Kommt später in der Kampagne zurück, je nachdem, wie es heute endet.`),
    HintWer: L(`[[1d4+3]] Banditen in geflickten Uniformen
      [[2d4]] Goblins und ein sehr alter Goblin, der alles leitet
      [[1d4+1]] Söldner mit einem Auftrag und einem Porträt der Gruppe
      [[1d3+1]] Riesenspinnen, geduldig wie die Nacht
      [[1d6+2]] Kultisten, die niemanden töten, nur mitnehmen wollen
      ein einzelner Schütze, der den Eindruck erweckt, es seien zehn`),
    HintKoeder: L(`ein weinendes Kind am Wegrand. Es ist geschminkt
      ein voller Geldbeutel, exakt in der Mitte
      Hilferufe, immer mit denselben Worten
      ein gebrochenes Wagenrad und eine sehr dankbare Dame
      ein verletztes Reh mit einem Seil am Bein
      gar keiner. Es ist einfach zu still`),
    HintTrick: L(`Ein Netz fällt von oben, erst dann kommen die Pfeile.
      Rauch nimmt die Sicht, die Angreifer kennen den Boden auswendig.
      Zuerst werden die Lichtquellen ausgeschaltet.
      Der Rückweg wird versperrt, bevor vorn überhaupt etwas geschieht.
      Zwei Angreifer spielen Opfer und wechseln in Runde zwei die Seite.
      Sie zielen auf die Rucksäcke, nicht auf die Menschen.`),
    HintZeichen: L(`Kein Vogel singt, obwohl es Morgen ist (Wahrnehmung SG [[1d6+10]])
      Frisch geschnittene Zweige mit welken Blättern (Naturkunde SG [[1d4+10]])
      Ein Metallknopf blitzt im Gebüsch (Wahrnehmung SG [[1d6+11]])
      Fußspuren, die nur hinein-, aber nicht hinausführen (Überlebenskunst SG [[1d4+11]])`),
    HintFlucht: L(`Fällt die Anführung, fliehen die anderen in alle Richtungen.
      Nach drei Runden ertönt ein Pfiff, und sie ziehen sich geordnet zurück.
      Sie ergeben sich, sobald jemand Magie einsetzt.
      Sie verhandeln, wenn die Gruppe das Doppelte bietet.`),
    FalleOrt: L(`ein Gang mit auffällig sauberem Boden
      eine Truhe, die leicht schief steht
      eine Türklinke, blank poliert
      eine Treppe, deren siebte Stufe heller ist
      ein Altar mit einer Vertiefung in Handform
      ein Regal, aus dem genau ein Buch herausragt`),
    FalleAus: L(`eine Druckplatte unter einer losen Fliese
      ein Stolperdraht aus Frauenhaar, kaum zu sehen
      ein Gegengewicht: Wer etwas herunternimmt, löst sie aus
      eine Rune, die auf Körperwärme reagiert
      das Öffnen ohne den richtigen Schlüssel
      jedes laut gesprochene Wort`),
    FalleWirkung: L(`Speere schießen aus der Wand: {{FalleSchaden}} Stichschaden, Geschicklichkeit SG {{$fsg}} halbiert.
      Der Boden klappt weg: Sturz in eine Grube, {{FalleSchaden}} Wuchtschaden, Geschicklichkeit SG {{$fsg}} rettet an die Kante.
      Grünes Gas strömt ein: {{FalleSchaden}} Giftschaden, Konstitution SG {{$fsg}} halbiert.
      Eine Flammenzunge fegt durch den Raum: {{FalleSchaden}} Feuerschaden, Geschicklichkeit SG {{$fsg}} halbiert.
      Ein Blitz springt von Metall zu Metall: {{FalleSchaden}} Blitzschaden, Konstitution SG {{$fsg}} halbiert.
      Eiskaltes Wasser flutet die Kammer: {{FalleSchaden}} Kälteschaden, Stärke SG {{$fsg}}, sonst wird man umgerissen.`),
    FalleSchaden: L(`[[2d10]] (2W10) ~ stufe<=4
      [[4d10]] (4W10) ~ stufe>=5 und stufe<=10
      [[10d10]] (10W10) ~ stufe>=11 und stufe<=16
      [[18d10]] (18W10) ~ stufe>=17`),
    FalleSG: L(`[[1d3+10]] ~ stufe<=4
      [[1d3+12]] ~ stufe>=5 und stufe<=10
      [[1d3+15]] ~ stufe>=11`),
    FalleHinweis: L(`Ein vertrocknetes Skelett zeigt mit dem Finger auf die Stelle.
      Feine Kratzspuren an der gegenüberliegenden Wand
      Jemand hat vor langer Zeit mit Kreide „NEIN“ geschrieben.
      Der Staub liegt überall, nur hier nicht.
      Ein kaum hörbares Ticken`),
    FalleWeg: L(`Ein Keil in der Mechanik genügt (Diebeswerkzeug SG {{$fsg}}).
      Ein Gewicht von etwa zehn Kilo hält die Platte unten.
      Die Rune verlischt, wenn man sie mit Wasser übergießt.
      Hinter einem losen Stein sitzt der Hebel des Erbauers (Nachforschung SG {{$fsg}}).
      Einfach darüberspringen: 3 Meter, Stärke (Athletik) SG 10`),
    RaetselForm: L(`Vier Statuen halten Schalen: Feuer, Wasser, Erde und nichts.
      Ein Mosaik zeigt den Nachthimmel, aber ein Sternbild ist falsch.
      Fünf Glocken verschiedener Größe hängen über einem Notenblatt aus Stein.
      Eine Waage, auf der einen Schale liegt eine Feder, die nicht zu heben ist.
      Drei Türen mit drei Sprüchen, und nur einer davon ist wahr.
      Ein Schachbrett im Boden mit lebensgroßen Figuren. Schwarz fehlt der König.
      Ein Spiegel, in dem der Raum eine Tür mehr hat.
      Eine Sonnenuhr in einem Raum ohne Sonne.`),
    RaetselLoesung: L(`Man muss sich selbst als fehlendes Teil an die leere Stelle stellen.
      Der Kinderreim aus dem Dorf nennt die Reihenfolge.
      Nicht die Dinge bewegen, sondern das Licht.
      Die Antwort lautet: nichts tun und eine Minute schweigen.
      Etwas Eigenes, das einem wichtig ist, muss zurückgelassen werden.
      Rückwärts: Alles, was der letzte Besucher tat, muss ungeschehen gemacht werden.`),
    RaetselHinweis: L(`An der Wand steht: „Der Letzte war zu laut.“
      Abdrücke im Staub zeigen, wo etwas gestanden hat.
      Im Tagebuch eines Vorgängers ist genau diese Seite angesengt.
      Ein Geist seufzt jedes Mal, wenn die Gruppe falsch liegt.
      Das Wandbild zeigt die Lösung, aber gespiegelt.
      Eine Ratte läuft immer denselben sicheren Weg.`),
    RaetselFehler: L(`Bei jedem Fehler wird es kälter. Beim dritten Mal gefriert die Tür für eine Stunde.
      Jeder Fehler ruft [[1d4]] Skelette, die höflich, aber bestimmt sind.
      Ein Fehler kostet nur Zeit. Die ist allerdings knapp.
      Der Raum dreht sich um eine Tür weiter.
      Man vergisst den letzten Satz, den man gehört hat.`),
    KonfSeite: L(`die Holzfäller von {{DorfName}}
      der Zirkel der Druiden
      die Kirche der Laterne
      die Zunft der Weber
      ein Clan der Zwerge
      die Fischer am Nordufer
      eine reiche Witwe mit eigener Leibwache
      die Flüchtlinge aus dem Osten
      der junge Baron
      eine Goblinsippe mit gültigem Mietvertrag`),
    KonfWarum: L(`ein Stück Land, das auf zwei Karten zwei verschiedenen Leuten gehört
      eine Quelle, die nur noch für einen reicht
      eine geplatzte Verlobung
      einen Mord, für den beide die andere Seite verantwortlich machen
      das Recht, das große Fest auszurichten
      einen heiligen Baum, unter dem Silber liegt`),
    KonfZeit: L(`Morgen Abend soll es ein Treffen geben. Beide Seiten bringen heimlich Waffen mit.
      Die erste Scheune hat schon gebrannt.
      Noch grüßt man sich auf der Straße. Noch.
      In drei Tagen kommt der Richter, und er ist gekauft.
      Zwei Kinder aus beiden Lagern sind zusammen fortgelaufen.`),
    KonfDritte: L(`Eine dritte Partei hat alles angezettelt und will beide billig aufkaufen.
      Der ursprüngliche Vertrag existiert noch, eingemauert in der Kapelle.
      Beide haben recht. Das macht es schwer.
      Das Opfer des angeblichen Mordes lebt und versteckt sich.`),
  },
  specs: {
    abenteuer: { title: '{{AbTitel}}', parts: P(`haken:Aufhänger={{AbAufhaenger}}
      gegner:Dahinter steckt={{AbGegner}}
      ort:Schauplatz={{AbOrt}}
      zweiter:Zwischenstation={{DorfName}}, {{DorfLage}}
      hilfe:Unerwartete Hilfe={{Wer}}, {{Aussehen}}
      finale:Finale={{AbFinale}}
      lohn:Lohn={{AbLohn}}
      !wende:Wendung={{AbWendung}}
      !frist:Wenn niemand eingreift={{DorfNot}}`) },
    quest: { title: '{{QuestTitel}}', parts: P(`geber:Auftraggeber={{Wer}}, {{Aussehen}}
      ziel:Auftrag={{QuestZiel}}
      schritt:Erster Schritt={{QuestSchritt}}
      lohn:Belohnung={{[[2d6*10]] Goldmünzen|[[3d6*10]] Goldmünzen, die Hälfte im Voraus|[[1d6*10]] Goldmünzen und {{Fundstück}}|[[2d6*10]] Goldmünzen und freie Unterkunft im „{{TaverneName}}“}}
      !haken:Der Haken={{QuestHaken}}
      !folge:Folgen={{QuestFolge}}`) },
    dungeon: { title: '{{$ort}}', parts: P(`ort:Name={{DunName}}
      eingang:Der Eingang={{DunEingang}}
      raum:Der erste Raum={{RaumArt}}. Geruch: {{RaumRiecht}}.
      !zweck:Einst war es={{DunZweck}}
      !bewohner:Heute hausen hier={{DunBewohner}}
      !mechanik:Das Besondere={{DunMechanik}}
      !raetsel:Ein Rätsel={{RaetselForm}}
      !herr:Ganz unten={{DunHerr}}
      !schatz:Der Schatz={{DunSchatz}}`) },
    raum: { title: '{{Hinter der nächsten Tür|Ein Schritt weiter|Die Tür schwingt auf|Am Ende des Ganges}}', parts: P(`bild:Auf den ersten Blick={{RaumArt}}.
      riecht:Geruch={{RaumRiecht}}
      hoert:Geräusch={{RaumHoert}}
      ding:Mittendrin={{RaumDing}}
      !gefahr:Gefahr={{RaumGefahr}}
      !fund:Wer sucht, findet={{RaumFund}}`) },
    boss: { title: '{{$wer}}', parts: P(`wer:Name={{BossName}}
      art:Was es ist={{BossArt}}
      auftritt:Auftritt={{BossAuftritt}}
      ort:Schlachtfeld={{AbOrt}}
      !ziel:Ziel={{BossZiel}}
      !phase:Zweite Phase={{BossPhase}}
      !schwach:Schwäche={{BossSchwach}}`) },
    begegnung: { title: '{{Unterwegs|Nicht allein|Halt, wer da|Zwischen zwei Orten|Etwas bewegt sich}}', parts: P(`wer:Man trifft auf={{BegWer}}
      buehne:Schauplatz={{BegBuehne}}
      tun:Sie={{BegTun}}
      !loesung:So kann es ausgehen={{BegLoesung}}
      !fund:Zurück bleibt={{Fundstück}}`) },
    hinterhalt: { title: '{{Zu still|Aus dem Schatten|Runter|Kein Zufall}}', parts: P(`ort:Schauplatz={{BegBuehne}}
      koeder:Der Köder={{HintKoeder}}
      !zeichen:Verräterisches Zeichen={{HintZeichen}}
      !wer:Es lauern={{HintWer}}
      !trick:Ihr Plan={{HintTrick}}
      !flucht:Wenn es kippt={{HintFlucht}}`) },
    falle: { pre: '{{#fsg=FalleSG}}', title: '{{Der falsche Schritt|Klick|Die Rechnung des Baumeisters|Nicht anfassen|Das letzte Hindernis}}', parts: P(`ort:Ort={{FalleOrt}}
      hinweis:Hinweis={{FalleHinweis}}
      !ausloeser:Auslöser={{FalleAus}}
      !finden:Entdecken=Wahrnehmung oder Nachforschung SG {{$fsg}}
      !wirkung:Wirkung={{FalleWirkung}}
      !weg:Entschärfen={{FalleWeg}}`) },
    raetsel: { title: '{{Die stumme Kammer|Drei Versuche|Was fehlt hier|Die Prüfung der Baumeisterin|Denk noch einmal}}', parts: P(`form:Was die Gruppe sieht={{RaetselForm}}
      hinweis:Erster Hinweis={{RaetselHinweis}}
      zweiter:Zweiter Hinweis={{RaetselHinweis}}
      !loesung:Lösung={{RaetselLoesung}}
      !fehler:Bei einem Fehler={{RaetselFehler}}`) },
    konflikt: { title: 'Der Streit von {{DorfName}}', parts: P(`eins:Die eine Seite={{KonfSeite}}
      zwei:Die andere Seite={{KonfSeite}}
      warum:Es geht um={{KonfWarum}}
      stand:Stand der Dinge={{KonfZeit}}
      person:Zwischen den Stühlen={{Wer}}, {{Aussehen}}
      !dritte:Was keiner weiß={{KonfDritte}}`) },
  },
};
