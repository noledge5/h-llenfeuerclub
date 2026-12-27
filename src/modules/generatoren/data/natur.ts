import { L, P, W, type Pack } from './util';

export const natur: Pack = {
  tables: {
    WetterHimmel: L(`Klarer Himmel, so blau, dass man blinzelt ~ jahreszeit!=winter
      Schäfchenwolken, die alle in dieselbe Richtung wollen ~ jahreszeit!=winter
      Dünner Nieselregen, der erst nach einer Stunde auffällt ~ jahreszeit!=winter
      Kurze Schauer, dazwischen Sonne und ein doppelter Regenbogen ~ jahreszeit=fruehling
      Milde Luft, überall tropft und sprießt es ~ jahreszeit=fruehling
      Später Frost auf den Blüten, die Bauern fluchen ~ jahreszeit=fruehling
      Flirrende Hitze, die Straße tanzt ~ jahreszeit=sommer
      Drückende Schwüle, am Horizont türmt es sich dunkel ~ jahreszeit=sommer
      Ein Gewitter mit Hagel, so groß wie Taubeneier ~ jahreszeit=sommer
      Dichter Nebel, in dem jeder Baum wie ein Mensch aussieht ~ jahreszeit=herbst
      Sturm, der Laub und Dachziegel vor sich hertreibt ~ jahreszeit=herbst
      Goldenes Licht, kalte Finger, Spinnweben im Wind ~ jahreszeit=herbst
      Dauerregen, der Weg wird zum Bach ~ jahreszeit=herbst
      Große, langsame Flocken, die jedes Geräusch schlucken ~ jahreszeit=winter
      Eisregen, jeder Zweig wie aus Glas ~ jahreszeit=winter
      Schneesturm, die Hand vor Augen ist nur noch ein Gerücht ~ jahreszeit=winter
      Klirrend kalt und wolkenlos, der Atem gefriert im Bart ~ jahreszeit=winter`),
    WetterTemp: L(`[[1d10+6]] Grad ~ jahreszeit=fruehling
      [[1d12+20]] Grad ~ jahreszeit=sommer
      [[1d10+4]] Grad ~ jahreszeit=herbst
      minus [[1d12]] Grad ~ jahreszeit=winter`),
    WetterWind: L(`windstill, Rauch steigt senkrecht auf
      ein leichter Wind aus Westen, er riecht nach Regen
      böig, Hüte festhalten
      steifer Wind aus Norden, Fackeln flackern
      stürmisch: Nachteil auf Fernangriffe über 9 Meter
      Wind, der mitten im Satz die Richtung wechselt`),
    WetterFolge: L(`Gute Reise: Die Gruppe schafft heute etwas mehr als geplant.
      Keine Folgen, nur nasse Socken.
      Spuren sind heute leicht zu lesen (Vorteil auf Überlebenskunst).
      Spuren verschwinden innerhalb einer Stunde.
      Wahrnehmungswürfe über das Gehör haben Nachteil.
      Der Weg kostet doppelt so viel Zeit.
      Wer ohne Schutz lagert, würfelt Konstitution SG 10 oder bekommt eine Stufe Erschöpfung.`),
    WetterZeichen: L(`Die Kühe liegen, die Alten nicken wissend.
      Morgen schlägt es um. Das Knie der Wirtin schmerzt.
      Zugvögel in der falschen Jahreszeit.
      Um die Sonne steht ein Ring.
      Der Wetterhahn zeigt seit Tagen auf dasselbe Haus.`),
    NaturWas: L(`Ein Waldbrand frisst sich über den Hang, Tiere fliehen quer durchs Lager ~ gelaende=wald
      Tausende Falter steigen zugleich auf und verdunkeln den Mond ~ gelaende=wald
      Ein uralter Baum stürzt um, unter den Wurzeln liegt ein Gewölbe ~ gelaende=wald
      Ein Steinschlag, erst Kiesel, dann der halbe Hang ~ gelaende=gebirge
      Eine Lawine, ausgelöst durch einen Schrei ~ gelaende=gebirge
      Eine heiße Quelle bricht aus dem Fels, sie glüht schwach ~ gelaende=gebirge
      Gas steigt auf und entzündet sich: blaue Flammen über dem Wasser ~ gelaende=sumpf
      Der Boden sinkt, langsam, überall gleichzeitig ~ gelaende=sumpf
      Ein ganzer Hain wandert über Nacht zehn Schritte nach Osten ~ gelaende=sumpf
      Hochwasser drückt in die Unterstadt, die Ratten ziehen um ~ gelaende=stadt
      Ein Erdstoß, alle Glocken läuten von selbst ~ gelaende=stadt
      Ein Riss geht durch den Marktplatz, darin ist ein Dach zu sehen ~ gelaende=stadt
      Eine Windhose überquert die Straße und nimmt einen Karren mit ~ gelaende=strasse
      Die Brücke ist fort, der Fluss doppelt so breit ~ gelaende=strasse
      Heuschrecken, eine ganze Wolke, sehr hungrig ~ gelaende=strasse
      Die Ebbe hört nicht auf. Das Meer zieht sich immer weiter zurück ~ gelaende=kueste
      Eine Springflut schneidet den Rückweg ab ~ gelaende=kueste
      Meeresleuchten: Jede Welle brennt blau ~ gelaende=kueste
      Ein Sandsturm, der wie eine Mauer heranrollt ~ gelaende=wueste
      Regen, der erste seit neun Jahren. Binnen Stunden blüht alles ~ gelaende=wueste
      Eine Düne gibt eine Karawane frei, die seit Jahrhunderten vermisst wird ~ gelaende=wueste
      Ein Beben verschüttet den Gang und öffnet einen anderen ~ gelaende=untergrund
      Eine Höhle atmet: Luft strömt ein, dann aus, dann ein ~ gelaende=untergrund
      Lava steigt im Nachbarschacht ~ gelaende=untergrund
      Nordlichter, so tief, dass man sie berühren könnte ~ gelaende=eis
      Das Eis bricht auf, die Scholle mit dem Lager treibt davon ~ gelaende=eis
      Ein Gletscher kalbt und gibt etwas Riesiges, Dunkles frei ~ gelaende=eis`),
    NaturProbe: L(`Geschicklichkeit SG 13, sonst 2W6 Schaden und liegend
      Stärke (Athletik) SG 14, um andere festzuhalten
      Überlebenskunst SG 12, um rechtzeitig einen sicheren Platz zu finden
      drei gemeinsame Erfolge vor drei Fehlschlägen, jeder erzählt seinen Beitrag
      Konstitution SG 12 oder eine Stufe Erschöpfung`),
    NaturZeit: L(`noch [[1d4+1]] Runden
      etwa [[1d6+2]] Minuten
      eine Stunde, dann ist nichts mehr wie zuvor
      bis zum Morgengrauen
      es hat schon angefangen`),
    NaturChance: L(`Danach liegt etwas frei, das jemand gut versteckt hatte.
      Auch die Verfolger sind aufgehalten.
      Ein verletztes Tier bleibt zurück und vergisst Hilfe nicht.
      Die Leute der Gegend brauchen sofort Hilfe und zahlen mit Gastfreundschaft.
      Es war kein Zufall: In der Mitte sitzt jemand und schwitzt vor Anstrengung.`),
    KrankName: L(`{{Grau|Lach|Moor|Silber|Schlaf|Knochen|Funken|Raben}}{{fieber|husten|pocken|sucht|fäule|grippe}}
      Die {{Blaue|Leise|Lange}} {{Müdigkeit|Kälte|Traurigkeit}}`),
    KrankZeichen: L(`Die Haut wird fleckig wie alter Marmor.
      Betroffene lachen, wenn sie Schmerzen haben. Laut.
      Die Stimme wird jeden Tag tiefer, am Ende hört man sie nur noch im Bauch.
      Kleine Funken beim Niesen. In Scheunen ist das ein Problem.
      Alle träumen denselben Traum und beschreiben dieselbe Treppe.
      Die Fingernägel werden silbern, Diebe finden das interessant.
      Ständiger Durst, und Wasser schmeckt nach Eisen.`),
    KrankWeg: W('Berührung,verdorbenes Wasser,Bisse von Ratten,Sporen in alten Kellern,geliehene Kleidung,gemeinsames Singen,Münzen aus einem bestimmten Grab'),
    KrankWirkung: L(`Nachteil auf Konstitutionswürfe, bis sie geheilt ist.
      Nach jeder langen Rast Konstitution SG 12, sonst eine Stufe Erschöpfung.
      Die maximalen Trefferpunkte sinken jeden Tag um 1W6.
      Nachteil auf Wahrnehmung, alles klingt wie unter Wasser.
      Heilzauber wirken nur halb, bis das Fieber bricht.`),
    KrankHeilung: L(`ein Sud aus Mondwurz, der nur auf einem bestimmten Hügel wächst
      drei erfolgreiche Rettungswürfe an drei Tagen, bei Pflege mit Vorteil
      die Milch einer weißen Ziege und ein ehrliches Geständnis
      „Schwache Genesung“, aber der Kranke muss vorher freiwillig zustimmen
      ein Bad im Meer bei Sonnenaufgang
      das Gegenmittel besitzt genau eine Person, und die verkauft es zu teuer`),
    KrankUrsprung: L(`Ein Alchemist hat sie erfunden, um sein Heilmittel zu verkaufen.
      Sie kam mit einem Schiff, das niemand gemeldet hat.
      Sie ist uralt und wurde beim Pflügen freigelegt.
      Sie ist gar keine Krankheit, sondern ein sehr ungeschickter Zauber.
      Die Götter haben damit nichts zu tun. Sie sind selbst angesteckt.`),
  },
  specs: {
    wetter: { title: '{{Heute am Himmel|Ein Blick nach oben|Der Tag beginnt|Wetter für Reisende}}', parts: P(`himmel:Himmel={{WetterHimmel}}
      grad:Temperatur={{WetterTemp}}
      wind:Wind={{WetterWind}}
      zeichen:Vorzeichen={{WetterZeichen}}
      folge:Im Spiel={{WetterFolge}}`) },
    naturereignis: { title: '{{Die Erde hat eine Meinung|Naturgewalt|Alles in Bewegung|Lauft}}', parts: P(`was:Was geschieht={{NaturWas}}
      zeit:Es bleibt={{NaturZeit}}
      probe:Um heil davonzukommen={{NaturProbe}}
      !chance:Die Gelegenheit darin={{NaturChance}}`) },
    krankheit: { title: '{{KrankName}}', parts: P(`zeichen:Anzeichen={{KrankZeichen}}
      weg:Übertragen durch={{KrankWeg}}
      wirkung:Wirkung={{KrankWirkung}}
      heilung:Heilung={{KrankHeilung}}
      !ursprung:Ursprung={{KrankUrsprung}}`) },
  },
};
