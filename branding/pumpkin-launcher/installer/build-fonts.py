"""Cut the installer's static TTFs from the variable Pumpkin Sans in source/fonts.

Run: python branding/pumpkin-launcher/installer/build-fonts.py
Generator only; ordinary builds use the committed TTFs.
"""

from pathlib import Path
import shutil

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[3]
SOURCE = Path(__file__).resolve().parents[1] / 'source/fonts'
DESTINATION = ROOT / 'src-tauri/installer/theme/fonts'
# File, GDI family, bold flag, cut. GDI only knows regular and bold, so the heading is a family of its own.
HEADING = 'Pumpkin Sans Display'
CUTS = (
    ('PumpkinSans-Regular.ttf', 'Pumpkin Sans', False, {'wght': 450, 'wdth': 100}),
    ('PumpkinSans-Bold.ttf', 'Pumpkin Sans', True, {'wght': 700, 'wdth': 100}),
    ('PumpkinSansDisplay-Bold.ttf', HEADING, True, {'wght': 800, 'wdth': 112}),
)


def cut(filename: str, family: str, bold: bool, location: dict[str, int]) -> None:
    with TTFont(SOURCE / 'pumpkin-sans.woff2', recalcTimestamp=False) as font:
        instantiateVariableFont(font, location, inplace=True)
        font.flavor = None
        # GDI adds artificial weight when the font does not carry the requested one.
        font['OS/2'].usWeightClass = 700 if bold else 400
        font['OS/2'].fsSelection = (font['OS/2'].fsSelection & ~(1 << 5 | 1 << 6)) | (1 << (5 if bold else 6))
        font['head'].macStyle = (font['head'].macStyle & ~1) | int(bold)
        if family == HEADING:
            # GDI line height comes from the win metrics; the page title sits in a low fixed-height label.
            font['OS/2'].usWinAscent, font['OS/2'].usWinDescent = 930, 200
        style = 'Bold' if bold else 'Regular'
        copyright_notice = font['name'].getDebugName(0)
        font['name'].names = []
        names = {0: copyright_notice, 1: family, 2: style, 3: f'{family}-{style}-PumpkinInstaller',
                 4: f'{family} {style}', 6: f'{family.replace(" ", "")}-{style}'}
        for name_id, value in names.items():
            font['name'].setName(value, name_id, 3, 1, 0x409)
        font.save(DESTINATION / filename, reorderTables=True)
        print(f'Generated {filename}: {family} {style}')


def build() -> None:
    DESTINATION.mkdir(parents=True, exist_ok=True)
    for definition in CUTS:
        cut(*definition)
    shutil.copyfile(SOURCE / 'MonaSans-OFL.txt', DESTINATION / 'MonaSans-OFL.txt')


if __name__ == '__main__':
    build()
