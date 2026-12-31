"""The pumpkin as cells: a cube whose ribs are parted by carved grooves, a dimple in the lid and a bent stem.

Every model is a dict of (x, y, z) to a material. The first letter names a row of tones in colors.json, the digit the tone:
r = rind (0 light to 4 the bottom of a groove), s = stem, f = flesh, g = glow.
"""
# The tones across one side, from edge to edge; '-' is a groove. The outer ribs run on around the corner.
RIBS = '012-2002-210'
RIBS_32 = '012-210012-210'
RIBS_24 = '02-2002-20'
RIBS_16 = '1-101-1'
GROOVE = 'r4'


def rib_at(x, y, side):
    """Position along the ribs: straight across each quarter of the lid, so that its grooves meet on the diagonals."""
    middle = (side - 1) / 2
    return y if abs(x - middle) >= abs(y - middle) else x


def tone(ribs, index):
    return GROOVE if ribs[index] == '-' else 'r' + ribs[index]


def bent_stem(side, floor, width, shaft, cap, bend):
    start = (side - width) // 2
    material = lambda x: 's1' if (x - start) % 3 == 1 else 's0'
    cells = {}
    for x in range(start, start + width):
        for y in range(start - bend, start + width):
            low = floor + shaft if y < start else floor
            for z in range(low, floor + shaft + cap):
                cells[x, y, z] = material(x)
    return cells


def carved(ribs=RIBS):
    """The full pumpkin. Grooves are one cell deep, the rim is bevelled by one cell."""
    side, last = len(ribs), len(ribs) - 1
    middle = last / 2
    cells = {}
    for x in range(side):
        for y in range(side):
            on_side, below_side = (x in (0, last) or y in (0, last)), (x in (1, last - 1) or y in (1, last - 1))
            rib = rib_at(x, y, side)
            for z in range(last):
                if on_side:
                    if ribs[rib] != '-':
                        cells[x, y, z] = tone(ribs, rib)
                elif below_side:
                    cells[x, y, z] = GROOVE if ribs[rib] == '-' else 'r3'
                else:
                    cells[x, y, z] = GROOVE if z == last - 1 else 'f0'
            in_dimple = max(abs(x - middle), abs(y - middle)) < 2.5
            if not on_side and not in_dimple and ribs[rib] != '-':
                cells[x, y, last] = tone(ribs, min(rib, last - rib))
    return cells | bent_stem(side, last, width=4, shaft=2, cap=2, bend=2)


def painted(ribs, stem_width, shaft, cap, bend):
    """For small icons: the same ribs as color only, because a carved step would be narrower than a pixel."""
    side, last = len(ribs), len(ribs) - 1
    middle = last / 2
    cells = {}
    for x in range(side):
        for y in range(side):
            for z in range(side):
                if z == last:
                    cells[x, y, z] = GROOVE if max(abs(x - middle), abs(y - middle)) < stem_width / 2 + 0.6 else tone(ribs, rib_at(x, y, side))
                elif x == last or y == last:
                    cells[x, y, z] = tone(ribs, y if x == last else x)
    return cells | bent_stem(side, side, stem_width, shaft, cap, bend)


def moved(cells, up):
    return {(x, y, z + up): material for (x, y, z), material in cells.items()}


def between(cells, low, high):
    return {cell: material for cell, material in cells.items() if low <= cell[2] < high}


def opened(cut=8, lift=4):
    """The lid lifted off a pumpkin that glows inside."""
    whole = carved()
    side = len(RIBS)
    body = between(whole, 0, cut)
    for x in range(2, side - 2):
        for y in range(2, side - 2):
            del body[x, y, cut - 1]
            body[x, y, cut - 2] = 'g1' if (x + y) % 3 else 'g0'
    return body | moved(between(whole, cut, 99), lift)


def sliced(cuts=(0, 4, 8, 99), gap=6):
    """The pumpkin in four layers like every model of the launcher; the uppermost is the stem."""
    whole = carved()
    rind = {cell: material for cell, material in whole.items() if material[0] != 's'}
    stem = {cell: material for cell, material in whole.items() if material[0] == 's'}
    layers = [between(rind, low, high) for low, high in zip(cuts, cuts[1:])] + [stem]
    slices = [moved(layer, index * gap) for index, layer in enumerate(layers)]
    return {cell: material for part in slices for cell, material in part.items()}
