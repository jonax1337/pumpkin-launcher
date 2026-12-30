"""Turn the block lists of pumpkin.json into flat shapes, SVG paths and pixels.

Blocks are projected onto a triangular lattice: every block covers a hexagon of six
triangles, two per visible face. Painting the blocks back to front leaves exactly one
owner per triangle, so the exported shapes never overlap and hidden faces disappear.
"""
import json
from math import floor
from pathlib import Path

import numpy as np
from PIL import Image

SOURCE = json.loads((Path(__file__).parent / 'pumpkin.json').read_text(encoding='utf-8'))
# Light falls from the top left: brightness of the top, left and right face of a block.
SHADES = {'top': 1.12, 'left': 0.9, 'right': 0.66}
# Lattice triangles of the three visible faces, relative to the centre of the hexagon, all with the same orientation.
FACES = {
    'top': (((0, 0), (-1, -1), (0, -2)), ((0, 0), (0, -2), (1, -1))),
    'left': (((0, 0), (-1, 1), (-1, -1)), ((0, 0), (0, 2), (-1, 1))),
    'right': (((0, 0), (1, -1), (1, 1)), ((0, 0), (1, 1), (0, 2))),
}


def blocks(model):
    """[x, y, z, material] of a model whose layers are written from top to bottom, rows from back to front."""
    height = len(model['layers'])
    return [(x, y, height - 1 - depth, cell)
            for depth, layer in enumerate(model['layers'])
            for y, row in enumerate(layer)
            for x, cell in enumerate(row) if cell != '.']


def shade(material, face):
    color = SOURCE['materials'][material]
    channels = (int(color[i:i + 2], 16) for i in (1, 3, 5))
    return '#' + ''.join(f'{min(255, floor(c * SHADES[face] + 0.5)):02x}' for c in channels)


def visible_triangles(model):
    """Map each visible lattice triangle to (material, face, plane) of the block in front."""
    owner = {}
    for x, y, z, material in sorted(blocks(model), key=lambda b: b[0] + b[1] + b[2]):
        u, v = x - y, x + y - 2 * z
        planes = {'top': z, 'left': y, 'right': x}
        for face, pair in FACES.items():
            for corners in pair:
                points = [(u + du, v + dv) for du, dv in corners]
                start = points.index(min(points))
                owner[tuple(points[start:] + points[:start])] = (material, face, planes[face])
    return owner


def group(triangles, key):
    groups = {}
    for corners, value in triangles.items():
        groups.setdefault(key(*value), []).append(corners)
    return dict(sorted(groups.items()))


def cross(a, b, c):
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])


def outlines(triangles):
    """Outer edges of equally oriented triangles as closed loops without collinear points."""
    edges = set()
    for corners in triangles:
        for edge in zip(corners, corners[1:] + corners[:1]):
            if edge[::-1] in edges:
                edges.remove(edge[::-1])
            else:
                edges.add(edge)
    following = {}
    for start, end in sorted(edges):
        following.setdefault(start, []).append(end)
    loops = []
    while following:
        first = min(following)
        loop, previous, point = [first], None, first
        while True:
            ends = following[point]
            # Where two parts touch in a single point, the sharper turn keeps them apart.
            end = max(ends, key=lambda e: cross(previous, point, e)) if previous else ends[0]
            ends.remove(end)
            if not ends:
                del following[point]
            if end == first:
                break
            loop.append(end)
            previous, point = point, end
        loops.append([p for i, p in enumerate(loop) if cross(loop[i - 1], p, loop[(i + 1) % len(loop)])])
    return loops


def project(model, loop):
    (cx, cy), (w, h) = model['origin'], model['block']
    return [(cx + u * w, cy + v * h) for u, v in loop]


def inset(loop, distance):
    """Move every edge of a loop inwards; the corners follow."""
    lines = []
    for a, b in zip(loop, loop[1:] + loop[:1]):
        dx, dy = b[0] - a[0], b[1] - a[1]
        length = (dx * dx + dy * dy) ** 0.5
        lines.append((a[0] - dy / length * distance, a[1] + dx / length * distance, dx, dy))
    result = []
    for (px, py, pdx, pdy), (qx, qy, qdx, qdy) in zip(lines[-1:] + lines[:-1], lines):
        t = ((qx - px) * qdy - (qy - py) * qdx) / (pdx * qdy - pdy * qdx)
        result.append((px + t * pdx, py + t * pdy))
    return result


def path_data(loops):
    number = lambda n: f'{n:.2f}'.rstrip('0').rstrip('.')
    return ''.join('M' + 'L'.join(f'{number(x)} {number(y)}' for x, y in loop) + 'Z' for loop in loops)


def mark_paths(model):
    """Coloured paths; a silhouette below them keeps hairlines between neighbouring shapes closed."""
    triangles = visible_triangles(model)
    path = lambda color, corners: f'<path fill="{color}" d="{path_data([project(model, l) for l in outlines(corners)])}"/>'
    stem = lambda material, face, plane: material == 's'
    under = group(triangles, stem)
    tones = group(triangles, lambda material, face, plane: shade(material, face))
    return ''.join([path(shade('s' if is_stem else 'b', 'left'), corners) for is_stem, corners in under.items()]
                   + [path(color, corners) for color, corners in tones.items()])


def mono_paths(model, gap):
    """One colour: every plane is a solid shape, only the gaps between the planes draw the blocks."""
    planes = group(visible_triangles(model), lambda material, face, plane: (material == 's', face, plane))
    loops = [inset(project(model, loop), gap / 2) for corners in planes.values() for loop in outlines(corners)]
    return f'<path d="{path_data(loops)}"/>'


def shadow_loops(model, reach):
    """Shadow of the model on the ground as overlapping loops; reach is the offset per block of height."""
    columns = {}
    for x, y, z, _ in blocks(model):
        columns.setdefault((x, y), []).append(z)
    loops = []
    for (x, y), heights in sorted(columns.items()):
        for low in (z for z in heights if z - 1 not in heights):
            high = next(z for z in range(low, low + len(heights) + 1) if z not in heights)
            ground = [(x + dx + reach[0] * z, y + dy + reach[1] * z) for z in (low, high) for dx in (0, 1) for dy in (0, 1)]
            loops.append(project(model, convex_hull([(gx - gy, gx + gy) for gx, gy in ground])))
    return loops


def convex_hull(points):
    points = sorted(set(points))
    half = []
    for direction in (points, points[::-1]):
        chain = []
        for p in direction:
            while len(chain) > 1 and cross(chain[-2], chain[-1], p) <= 1e-9:
                chain.pop()
            chain.append(p)
        half += chain[:-1]
    return half


def raster(model, size):
    """Pixels of the mark: each sample asks the lattice which triangle it falls into."""
    samples, band, reach = 8, 64, 32
    (cx, cy), (w, h) = model['origin'], model['block']
    cell = lambda u, v: [np.clip(np.floor(i).astype(int) + reach, 0, 2 * reach - 1) for i in (u, (v - u) / 2, (v + u) / 2)]
    colors = np.zeros((2 * reach,) * 3 + (4,), dtype=np.float32)
    for corners, (material, face, _) in visible_triangles(model).items():
        color = shade(material, face)
        colors[tuple(cell(*(sum(axis) / 3 for axis in zip(*corners))))] = [int(color[i:i + 2], 16) for i in (1, 3, 5)] + [1]
    axis = (np.arange(size * samples) + 0.5) * model['canvas'] / (size * samples)
    u = (axis[None, :] - cx) / w
    rows = []
    for top in range(0, size, band):
        v = (axis[top * samples:(top + band) * samples, None] - cy) / h
        a, b, c = cell(u, v)
        rows.append(colors[a, b, c].reshape(-1, samples, size, samples, 4).mean(axis=(1, 3)))
    pixels = np.concatenate(rows)
    alpha = pixels[..., 3:]
    color = np.divide(pixels[..., :3], alpha, out=np.zeros_like(pixels[..., :3]), where=alpha > 0)
    return Image.fromarray(np.round(np.concatenate([color, alpha * 255], axis=2)).astype(np.uint8))
