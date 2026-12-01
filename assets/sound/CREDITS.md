# Atmosphäre und Effekte / Atmosphere and effects

Alle eingebauten Geräusche sind Aufnahmen von [freesound.org](https://freesound.org) unter **Creative Commons 0** (gemeinfrei,
keine Nennung nötig; wir nennen sie trotzdem). Verwendet wurden die HQ-Vorschauen, geschnitten, im Pegel angeglichen und bei
den Schleifen nahtlos überblendet mit `tools/prep_sound.py`, dann Ogg Opus (`afconvert` + `tools/caf2ogg.py`).

| Datei | Im Programm | Aufnahme | Von | Bearbeitung (`prep_sound.py`) |
|---|---|---|---|---|
| `wind.opus` | Wind | [Wind through trees (loop)](https://freesound.org/s/444921/) | NomadApe | `--start 2 --len 45 --loop 3 --rms 0.06` |
| `fire.opus` | Feuerknistern | [Hearthfire (Louder)](https://freesound.org/s/836535/) | SilverIllusionist | `--start 10 --len 55 --loop 3 --rms 0.07` |
| `rain.opus` | Regen und Sturm | [rain_thunder_loop.flac](https://freesound.org/s/423610/) | Nimlos | `--start 0 --len 34 --loop 2 --rms 0.07` |
| `hum.opus` | Nebelsummen | [Enchanted cave](https://freesound.org/s/714699/) | xkeril | `--start 0 --len 31 --loop 3 --rms 0.05` |
| `drops.opus` | Tropfen | [Drops in the small cave](https://freesound.org/s/402929/) | Selector | `--start 22 --len 45 --loop 3 --peak 0.6` |
| `hit.opus` | Treffer | [Sword Hit](https://freesound.org/s/442769/) | qubodup | `--fade-out 0.1` |
| `door.opus` | Tür knarrt | [Heavy Door Creaking_05.wav](https://freesound.org/s/455324/) | rambler52 | `--fade-out 0.3` |
| `bell.opus` | Glocke | [bec low bell solo.wav](https://freesound.org/s/554655/) | HMTSCCSound | `--start 0.25 --len 9.5 --fade-out 3` |
| `thunder.opus` | Donner | [Thunder Clap OWB KY 441x16.wav by Dave Welsh](https://freesound.org/s/194364/) | undefined | `--start 12.5 --len 11 --fade-in 0.3 --fade-out 4` |
| `sparkle.opus` | Funkeln | [GLEAM-GLOW-SFX-CHIME.wav](https://freesound.org/s/351408/) | newagesoup | `--start 1.2 --len 4.1 --fade-out 0.6` |
| `crack.opus` | Knacken | [branch breaking forest twig snap crunch.wav](https://freesound.org/s/452570/) | kyles | `(ganz)` |
| `hiss.opus` | Zischen | [Basic Fire Whoosh 2](https://freesound.org/s/260555/) | LookIMadeAThing | `--len 2.5 --fade-out 0.8` |
| `thud.opus` | Dumpfer Schlag | [BODY FALL - V HVY - DIRT](https://freesound.org/s/504626/) | leonelmail | `(ganz)` |
| `fanfare.opus` | Fanfare | [Success Fanfare Trumpets.mp3](https://freesound.org/s/456966/) | FunWithSound | `--fade-out 0.3` |

Neu machen: Vorschau laden (`https://cdn.freesound.org/previews/…-hq.mp3`), dann

```sh
afconvert -f WAVE -d LEI16@48000 wind.mp3 wind.wav
python3 tools/prep_sound.py wind.wav cut.wav --start 2 --len 45 --loop 3 --rms 0.06
afconvert -f caff -d opus -b 48000 cut.wav wind.caf     # Effekte: -b 64000
python3 tools/caf2ogg.py wind.caf assets/sound/wind.opus
```
