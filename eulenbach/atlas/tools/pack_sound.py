#!/usr/bin/env python3
"""Packs the music and sounds of the DM helper for Atlas VTT's sound library.

Writes atlas/Eulenbach Klang.zip: one folder with Musik/ and Ambiente/, the files named as the
DM helper names them, and the credits. Atlas plays music and ambience, no one-shot effects, so the
effects stay in the DM helper. The zip has fixed dates, so an unchanged
sound set gives the same bytes (no churn in git).
"""
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'atlas' / 'Eulenbach Klang.zip'
TOP = 'Eulenbach Klang'
DATE = (2026, 12, 14, 0, 0, 0)

MUSIC = {  # file → mood in the DM helper and piece (assets/music/CREDITS.md)
    'day': 'Abend im Dorf (Village Consort)',
    'night': 'Geheimnisvoll (The Path of the Goblin King)',
    'wonder': 'Staunen (Frost Waltz)',
    'tension': 'Unheimlich (Lost Frontier)',
    'fight': 'Kampf (Clash Defiant)',
}
ATMO = {'wind': 'Wind', 'fire': 'Feuerknistern', 'rain': 'Regen und Sturm', 'hum': 'Nebelsummen', 'drops': 'Tropfen'}


def add(z: zipfile.ZipFile, name: str, data: bytes) -> None:
    info = zipfile.ZipInfo(f'{TOP}/{name}', DATE)
    info.compress_type = zipfile.ZIP_STORED  # Opus does not shrink
    info.external_attr = 0o644 << 16
    z.writestr(info, data)


def main() -> None:
    sound = ROOT / 'assets' / 'sound'
    music = ROOT / 'assets' / 'music'
    with zipfile.ZipFile(OUT, 'w') as z:
        for key, name in MUSIC.items():
            add(z, f'Musik/{name}.opus', (music / f'{key}.opus').read_bytes())
        for key, name in ATMO.items():
            add(z, f'Ambiente/{name}.opus', (sound / f'{key}.opus').read_bytes())
        add(z, 'CREDITS Musik.md', (music / 'CREDITS.md').read_bytes())
        add(z, 'CREDITS Ambiente.md', (sound / 'CREDITS.md').read_bytes())
    print(f'wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)')


if __name__ == '__main__':
    main()
