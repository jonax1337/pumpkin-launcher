"""Build every exported brand asset from source/. Run --check to compare the committed files instead of writing them."""
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
REPOSITORY = ROOT.parents[1]
sys.path.insert(0, str(ROOT / 'source'))
import pumpkin
import voxels
import wordmark

COLORS = json.loads((ROOT / 'source/colors.json').read_text(encoding='utf-8'))
DAY_ROOM, DAY_INK = COLORS['landscapes']['village']['day']
NIGHT_INK = COLORS['landscapes']['village']['night'][1]
MARK = voxels.placed(pumpkin.carved(), canvas=100, margin=2.75)
SHADOW_COLOR, SHADOW_OPACITY = '#0A1A14', 0.18
# How far the shadow moves on the ground per block of height, towards the back right.
SHADOW_REACH = (0.55, -0.3)
ILLUSTRATIONS = {
    'pumpkin': dict(MARK, canvas=128, origin=(44, 64)),
    'pumpkin-open': dict(voxels.placed(pumpkin.opened(), canvas=100, margin=2.75), canvas=128, origin=(40, 71)),
}

ICO_SIZES = (16, 24, 32, 48, 64, 128, 256)
FAVICON_SIZES = (16, 32, 48)
ICNS_SIZES = (32, 64, 128, 256, 512, 1024)
PNG_FILES = {'16x16.png': 16, '24x24.png': 24, '32x32.png': 32, '128x128.png': 128, '128x128@2x.png': 256, '512x512.png': 512}
# In these sizes one cell is one pixel wide, so every rib has sharp edges; the full mark would blur.
PIXEL_EXACT = {
    16: pumpkin.painted(pumpkin.RIBS_16, stem_width=1, shaft=1, cap=1, bend=0),
    24: pumpkin.painted(pumpkin.RIBS_24, stem_width=2, shaft=1, cap=1, bend=1),
    32: pumpkin.painted(pumpkin.RIBS_32, stem_width=4, shaft=1, cap=1, bend=1),
}
SMALL = {size: {'cells': cells, 'canvas': size, 'cell': (1, 0.5), 'origin': (size / 2, size / 2)} for size, cells in PIXEL_EXACT.items()}
MONO = dict(MARK, cells=pumpkin.painted(pumpkin.RIBS, stem_width=4, shaft=1, cap=2, bend=2))
# The title bar of the app sets the mark at 32 px beside 18 px letters with a 10 px gap.
LOCKUP_FONT_SIZE, LOCKUP_GAP = 100 * 18 / 32, 100 * 10 / 32


def svg(body, box, attributes=''):
    left, top, width, height = (round(value, 2) for value in box)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{width:g}" height="{height:g}"'
            f' viewBox="{left:g} {top:g} {width:g} {height:g}"{attributes}>{body}</svg>\n').encode()


def mark_svg(model):
    return svg(voxels.mark_paths(model), (0, 0, model['canvas'], model['canvas']))


def illustration_svg(model):
    shadow = voxels.path_data(voxels.shadow_loops(model, SHADOW_REACH))
    return svg(f'<path fill="{SHADOW_COLOR}" fill-opacity="{SHADOW_OPACITY}" d="{shadow}"/>' + voxels.mark_paths(model),
               (0, 0, model['canvas'], model['canvas']))


def wordmark_svg(color):
    left, top, right, bottom = wordmark.bounds(100, 0, 0)
    return svg(f'<path fill="{color}" d="{wordmark.outline(100, -left, -top)}"/>', (0, 0, right - left, bottom - top))


def lockup_svg(mark, color):
    # The baseline of text that is centred beside the mark, as the browser sets it in the title bar.
    metrics = wordmark.instance()['hhea']
    baseline = 50 + (metrics.ascent + metrics.descent) / 2 / 1000 * LOCKUP_FONT_SIZE
    x = 100 + LOCKUP_GAP
    left, top, _, bottom = voxels.bounds(MARK)
    right = wordmark.bounds(LOCKUP_FONT_SIZE, x, baseline)[2]
    letters = f'<path fill="{color}" d="{wordmark.outline(LOCKUP_FONT_SIZE, x, baseline)}"/>'
    return svg(mark + letters, (left, top, right - left, bottom - top))


def icon_frame(size):
    return voxels.raster(SMALL.get(size, MARK), size)


def mac_frame(size):
    """The mark on the day room of the village, in the shape and margins of Apple's icon grid (824 of 1024 px)."""
    samples = 8
    half = round(size * 824 / 1024 / 2)
    axis = np.abs((np.arange(size * samples) + 0.5) / samples - size / 2) / half
    inside = (axis[None, :] ** 5 + axis[:, None] ** 5 <= 1).reshape(size, samples, size, samples)
    tile = Image.new('RGBA', (size, size), DAY_ROOM)
    tile.putalpha(Image.fromarray(np.round(inside.mean(axis=(1, 3)) * 255).astype(np.uint8)))
    mark = voxels.raster(SMALL[size // 2], size // 2) if size // 2 in SMALL else voxels.raster(MARK, round(size * 0.56))
    offset = (size - mark.width) // 2
    tile.alpha_composite(mark, (offset, offset))
    return tile


def illustration(model, size):
    """Shadow and pumpkin as pixels, for the installer bitmaps."""
    samples = 4
    scale = size * samples / model['canvas']
    mask = Image.new('L', (size * samples,) * 2)
    pen = ImageDraw.Draw(mask)
    for loop in voxels.shadow_loops(model, SHADOW_REACH):
        pen.polygon([(x * scale, y * scale) for x, y in loop], fill=round(255 * SHADOW_OPACITY))
    result = Image.new('RGBA', (size, size), SHADOW_COLOR)
    result.putalpha(mask.resize((size, size), Image.Resampling.BOX))
    result.alpha_composite(voxels.raster(model, size))
    return result


def installer_sidebar():
    canvas = Image.new('RGB', (328, 628), DAY_ROOM)
    size = 54
    left, top, _, _ = wordmark.bounds(size, 0, 0)
    wordmark.raster(canvas, size, 40 - left, 48 - top, DAY_INK)
    pumpkin = illustration(ILLUSTRATIONS['pumpkin'], 325)
    canvas.paste(pumpkin, (14, 284), pumpkin)
    return canvas


def installer_header():
    canvas = Image.new('RGB', (300, 114), DAY_ROOM)
    mark = voxels.raster(MARK, 72)
    canvas.paste(mark, (14, 21), mark)
    wordmark.raster(canvas, 40, 98, 72, DAY_INK)
    return canvas


def encoded(image, file_format, **options):
    stream = BytesIO()
    image.save(stream, file_format, **options)
    return stream.getvalue()


def multi_size(frames, file_format, **options):
    return encoded(frames[-1], file_format, append_images=frames[:-1], **options)


def exports():
    """Path below branding/pumpkin-launcher to file content."""
    frames = {size: icon_frame(size) for size in {*ICO_SIZES, *PNG_FILES.values()}}
    colored, single = voxels.mark_paths(MARK), voxels.mono_paths(MONO, gap=2.4, groove=pumpkin.GROOVE)
    files = {
        'assets/mark.svg': mark_svg(MARK),
        'assets/mark-small.svg': mark_svg(SMALL[16]),
        'assets/mark-mono.svg': svg(single, (0, 0, 100, 100), ' fill="currentColor"'),
        'assets/lockup.svg': lockup_svg(colored, DAY_INK),
        'assets/lockup-light.svg': lockup_svg(colored, NIGHT_INK),
        'assets/lockup-mono.svg': lockup_svg(single, 'currentColor'),
        'wordmark/dark.svg': wordmark_svg(DAY_INK),
        'wordmark/light.svg': wordmark_svg(NIGHT_INK),
        'web/favicon.svg': mark_svg(SMALL[16]),
        'web/favicon.ico': multi_size([frames[s] for s in FAVICON_SIZES], 'ICO', sizes=[(s, s) for s in FAVICON_SIZES]),
        'assets/icon.ico': multi_size([frames[s] for s in ICO_SIZES], 'ICO', sizes=[(s, s) for s in ICO_SIZES]),
        'assets/icon.icns': multi_size([mac_frame(s) for s in ICNS_SIZES], 'ICNS'),
        'installer/sidebar.bmp': encoded(installer_sidebar(), 'BMP'),
        'installer/header.bmp': encoded(installer_header(), 'BMP'),
    }
    files |= {f'illustration/{name}.svg': illustration_svg(model) for name, model in ILLUSTRATIONS.items()}
    files['illustration/pumpkin-layers.svg'] = mark_svg(voxels.placed(pumpkin.sliced(), canvas=204, margin=4))
    files['illustration/mac-icon.png'] = encoded(mac_frame(512), 'PNG')
    files |= {f'assets/{name}': encoded(frames[size], 'PNG') for name, size in PNG_FILES.items()}
    return dict(sorted(files.items()))


def manifest(files):
    content = {
        'brand': 'Pumpkin Launcher',
        'identity': 'Block Pumpkin',
        'mark': 'assets/mark.svg',
        'lockup': 'assets/lockup.svg',
        'wordmark': {'text': wordmark.TEXT, 'font': 'Pumpkin Sans', 'weight': wordmark.INSTANCE['wght'],
                     'width': wordmark.INSTANCE['wdth'], 'letterSpacing': wordmark.LETTER_SPACING},
        'palette': COLORS,
        'files': {path: {'bytes': len(data), 'sha256': sha256(data).hexdigest()} for path, data in files.items()},
    }
    return (json.dumps(content, indent=2) + '\n').encode()


def main():
    files = exports()
    targets = {ROOT / path: data for path, data in files.items()}
    targets[ROOT / 'manifest.json'] = manifest(files)
    targets[REPOSITORY / 'app-icon.svg'] = files['assets/mark.svg']
    if '--check' in sys.argv:
        stale = [str(path.relative_to(REPOSITORY)) for path, data in targets.items() if not path.is_file() or path.read_bytes() != data]
        if stale:
            sys.exit('Out of date, run build.py: ' + ', '.join(stale))
        print(f'Brand assets match their sources: {len(targets)} files.')
        return
    for path, data in targets.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    print(f'Built {len(targets)} brand files.')


if __name__ == '__main__':
    main()
