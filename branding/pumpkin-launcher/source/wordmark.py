"""The word "Pumpkin" in Pumpkin Sans, cut from the variable font and stored as outlines."""
from functools import lru_cache
from io import BytesIO
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageDraw, ImageFont

TEXT = 'Pumpkin'
FONT = Path(__file__).parent / 'fonts/pumpkin-sans.woff2'
INSTANCE = {'wght': 800, 'wdth': 112}
LETTER_SPACING = -0.01


@lru_cache
def instance():
    return instantiateVariableFont(TTFont(FONT, recalcTimestamp=False), INSTANCE)


def placed_glyphs(size):
    """(character, glyph name, x) of every letter. The font has no kerning pair in this word."""
    font = instance()
    scale, x = size / font['head'].unitsPerEm, 0
    for character in TEXT:
        name = font.getBestCmap()[ord(character)]
        yield character, name, x
        x += font['hmtx'][name][0] * scale + LETTER_SPACING * size


def draw(pen, size, x, baseline):
    glyphs = instance().getGlyphSet()
    scale = size / instance()['head'].unitsPerEm
    for _, name, offset in placed_glyphs(size):
        glyphs[name].draw(TransformPen(pen, (scale, 0, 0, -scale, x + offset, baseline)))


def outline(size, x, baseline):
    pen = SVGPathPen(instance().getGlyphSet(), ntos=lambda n: f'{n:.2f}'.rstrip('0').rstrip('.'))
    draw(pen, size, x, baseline)
    return pen.getCommands()


def bounds(size, x, baseline):
    """Left, top, right and bottom of the drawn letters."""
    pen = BoundsPen(instance().getGlyphSet())
    draw(pen, size, x, baseline)
    return pen.bounds


def raster(image, size, x, baseline, color):
    """Draw the word onto an image; oversampled, because the letters sit on fractions of a pixel."""
    samples = 8
    stream = BytesIO()
    instance().save(stream)
    font = ImageFont.truetype(BytesIO(stream.getvalue()), round(size * samples))
    mask = Image.new('L', (image.width * samples, image.height * samples))
    pen = ImageDraw.Draw(mask)
    for character, _, offset in placed_glyphs(size):
        pen.text(((x + offset) * samples, baseline * samples), character, fill=255, font=font, anchor='ls')
    image.paste(color, mask=mask.resize(image.size, Image.Resampling.BOX))
