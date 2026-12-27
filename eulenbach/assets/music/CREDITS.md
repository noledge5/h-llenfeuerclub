# Musik / Music

Die eingebaute Musik stammt von **Kevin MacLeod** ([incompetech.com](https://incompetech.com)) und steht unter der Lizenz
**Creative Commons: By Attribution 4.0** (https://creativecommons.org/licenses/by/4.0/). Die Stücke wurden für die Datei
verkleinert (Ogg Opus, 48 kbit/s, `afconvert` + `tools/caf2ogg.py`), sonst unverändert.

| Datei | Stimmung | Stück | ISRC |
|---|---|---|---|
| `day.opus` | Abend im Dorf | „Village Consort“ (03:35) | USUAN1700007 |
| `night.opus` | Geheimnisvoll | „The Path of the Goblin King“ (03:26) | USUAN1100873 |
| `wonder.opus` | Staunen | „Frost Waltz“ (02:15) | USUAN1100516 |
| `tension.opus` | Unheimlich | „Lost Frontier“ (04:25) | USUAN1300039 |
| `fight.opus` | Kampf | „Clash Defiant“ (06:16) | USUAN1600003 |

Nennung, wie der Autor sie wünscht:

> "Village Consort" Kevin MacLeod (incompetech.com)  
> Licensed under Creative Commons: By Attribution 4.0 License  
> http://creativecommons.org/licenses/by/4.0/

> "The Path of the Goblin King" Kevin MacLeod (incompetech.com)  
> Licensed under Creative Commons: By Attribution 4.0 License  
> http://creativecommons.org/licenses/by/4.0/

> "Frost Waltz" Kevin MacLeod (incompetech.com)  
> Licensed under Creative Commons: By Attribution 4.0 License  
> http://creativecommons.org/licenses/by/4.0/

> "Lost Frontier" Kevin MacLeod (incompetech.com)  
> Licensed under Creative Commons: By Attribution 4.0 License  
> http://creativecommons.org/licenses/by/4.0/

> "Clash Defiant" Kevin MacLeod (incompetech.com)  
> Licensed under Creative Commons: By Attribution 4.0 License  
> http://creativecommons.org/licenses/by/4.0/

## Neu kodieren

```sh
afconvert -f WAVE -d LEI16@48000 "Village Consort.mp3" day.wav
afconvert -f caff -d opus -b 48000 day.wav day.caf
python3 tools/caf2ogg.py day.caf assets/music/day.opus
```
