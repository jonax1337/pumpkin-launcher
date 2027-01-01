"""Turn the cells of pumpkin.py into flat shapes, SVG paths and pixels.

Cells are projected onto a triangular lattice: every cell covers a hexagon of six
triangles, two per visible face. Painting the cells back to front leaves exactly one
owner per triangle, so the exported shapes never overlap and hidden faces disappear.

A model is a dict of its `cells` and where they stand: `canvas` (side of the square picture),
`origin` (the point (0, 0, 0)) and `cell` (half the width and half the height of a top face).
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

# Light falls from the top left. Every face has its own tones, so shaded orange turns red instead of brown.
TONES = json.loads((Path(__file__).parent / 'colors.json').read_text(encoding='utf-8'))['mark']
# Lattice triangles of the three visible faces, relative to the centre of the hexagon, all with the same orientation.
FACES = {
    'top': (((0, 0), (-1, -1), (0, -2)), ((0, 0), (0, -2), (1, -1))),
    'left': (((0, 0), (-1, 1), (-1, -1)), ((0, 0), (0, 2), (-1, 1))),
    'right': (((0, 0), (1, -1), (1, 1)), ((0, 0), (1, 1), (0, 2))),
}


def shade(material, face):
    return TONES[material[0]][face][int(material[1])]


def lattice_bounds(cells):
    us, vs = [x - y for x, y, _ in cells], [x + y - 2 * z for x, y, z in cells]
    return min(us) - 1, min(vs) - 2, max(us) + 1, max(vs) + 2


def bounds(model):
    """Left, top, right and bottom edge of the model on its canvas."""
    left, top, right, bottom = lattice_bounds(model['cells'])
    return [value for corner in project(model, [(left, top), (right, bottom)]) for value in corner]


def placed(cells, canvas, margin):
    """The model as large as the canvas allows, in its middle."""
    left, top, right, bottom = lattice_bounds(cells)
    # True isometry: a top face is sqrt(3) times as wide as high.
    height = (canvas - 2 * margin) / max((right - left) * 3 ** 0.5, bottom - top)
    width = height * 3 ** 0.5
    return {'cells': cells, 'canvas': canvas, 'cell': (width, height),
            'origin': (canvas / 2 - (left + right) / 2 * width, canvas / 2 - (top + bottom) / 2 * height)}


def visible_triangles(model):
    """Map each visible lattice triangle to (material, face, plane) of the cell in front."""
    owner = {}
    for (x, y, z), material in sorted(model['cells'].items(), key=lambda cell: sum(cell[0])):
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
    (cx, cy), (w, h) = model['origin'], model['cell']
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


def area(loop):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(loop, loop[1:] + loop[:1]))) / 2


def path_data(loops):
    number = lambda n: f'{n:.2f}'.rstrip('0').rstrip('.')
    return ''.join('M' + 'L'.join(f'{number(x)} {number(y)}' for x, y in loop) + 'Z' for loop in loops)


def mark_paths(model):
    """Coloured paths; a silhouette below them keeps hairlines between neighbouring shapes closed."""
    triangles = visible_triangles(model)
    path = lambda color, corners: f'<path fill="{color}" d="{path_data([project(model, l) for l in outlines(corners)])}"/>'
    under = group(triangles, lambda material, face, plane: 's0' if material[0] == 's' else 'r2')
    tones = group(triangles, lambda material, face, plane: shade(material, face))
    return ''.join([path(shade(material, 'left'), corners) for material, corners in under.items()]
                   + [path(color, corners) for color, corners in tones.items()])


def mono_paths(model, gap, groove):
    """One colour: every rib is a solid shape; the grooves stay empty and a gap parts the faces."""
    ribs = {corners: value for corners, value in visible_triangles(model).items() if value[0] != groove}
    faces = group(ribs, lambda material, face, plane: (material[0] == 's', face, plane))
    loops = [inset(project(model, loop), gap / 2) for corners in faces.values() for loop in outlines(corners)]
    # What is left of a rib behind the stem would only be a splinter.
    return f'<path d="{path_data([loop for loop in loops if area(loop) > 5 * gap * gap])}"/>'


def shadow_loops(model, reach):
    """Shadow of the model on the ground as overlapping loops; reach is the offset per cell of height."""
    columns = {}
    for x, y, z in model['cells']:
        columns.setdefault((x, y), []).append(z)
    # Neighbouring columns of the same height share one loop: first along x, then equal strips along y.
    strips = {}
    for (x, y), heights in sorted(columns.items(), key=lambda column: column[0][::-1]):
        spans = strips.setdefault(y, [])
        extent = min(heights), max(heights) + 1
        if spans and spans[-1][1] == x and spans[-1][2] == extent:
            spans[-1][1] = x + 1
        else:
            spans.append([x, x + 1, extent])
    boxes = []
    for y, spans in sorted(strips.items()):
        for left, right, extent in spans:
            above = next((box for box in boxes if box[:3] == [left, right, extent] and box[4] == y), None)
            if above:
                above[4] = y + 1
            else:
                boxes.append([left, right, extent, y, y + 1])
    loops = []
    for left, right, extent, back, front in boxes:
        ground = [(x + reach[0] * z, y + reach[1] * z) for z in extent for x in (left, right) for y in (back, front)]
        loops.append(project(model, convex_hull([(x - y, x + y) for x, y in ground])))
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
    samples, band, reach = 8, 64, 64
    (cx, cy), (w, h) = model['origin'], model['cell']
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
