/** Die zwölf Landschaften, aus einzelnen Blöcken gebaut. Jeder Block gehört zu genau einer der vier Schichten. */
export type Landscape =
  | "village"
  | "factory"
  | "islands"
  | "jungle"
  | "canyon"
  | "snow"
  | "coast"
  | "nether"
  | "end"
  | "cave"
  | "desert"
  | "mushroom";
export type Layer = "low" | "mid" | "top" | "things";
export type Block = { x: number; y: number; z: number; color: string; glows: boolean; layer: Layer };

type Placed = Omit<Block, "layer"> & { ground: boolean };
type Paint = string | ((x: number, z: number) => string);

/** Kantenlänge der Grundfläche. */
const SIDE = 18;
/** Unterste Blocklage des Bodens. */
const FLOOR = -4;

/** Baukasten einer Landschaft. Der Zufall ist fest gesät, dieselbe Landschaft entsteht immer gleich. */
class Builder {
  readonly blocks = new Map<string, Placed>();
  private seed = 7;
  private layingGround = false;

  random() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  set(x: number, y: number, z: number, color: string, glows = false) {
    this.blocks.set(`${x},${y},${z}`, { x, y, z, color, glows, ground: this.layingGround });
  }

  remove(x: number, y: number, z: number) {
    this.blocks.delete(`${x},${y},${z}`);
  }

  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: string, glows = false) {
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) this.set(x, y, z, color, glows);
  }

  /** Was `build` setzt, gehört zum Boden und bleibt beim Aufklappen in dessen Schicht. */
  asGround(build: () => void) {
    this.layingGround = true;
    build();
    this.layingGround = false;
  }

  /** Kreisfläche; über die Grundfläche hinaus wird nichts gesetzt. */
  disc(cx: number, y: number, cz: number, radius: number, paint: Paint, glows = false) {
    for (let x = 0; x < SIDE; x++)
      for (let z = 0; z < SIDE; z++)
        if (Math.hypot(x - cx, z - cz) < radius) this.set(x, y, z, typeof paint === "function" ? paint(x, z) : paint, glows);
  }

  ground(height: (x: number, z: number) => number, top: (x: number, z: number, height: number) => string, soil: string, rock: string) {
    this.asGround(() => {
      for (let x = 0; x < SIDE; x++)
        for (let z = 0; z < SIDE; z++) {
          const h = height(x, z);
          for (let y = FLOOR; y < h; y++) this.set(x, y, z, y > h - 3 ? soil : rock);
          this.set(x, h, z, top(x, z, h));
        }
    });
  }

  /** Schwebender Boden: runde Oberseite, nach unten spitz zulaufend. */
  floatingGround(top: (x: number, z: number) => string, soil: string, rock: string) {
    this.asGround(() => {
      for (let x = 0; x < SIDE; x++)
        for (let z = 0; z < SIDE; z++) {
          const distance = Math.hypot(x - 8.5, z - 8.5) + (this.random() - 0.5) * 0.8;
          if (distance >= 8.8) continue;
          for (let y = -Math.round((9 - distance) * 0.9); y < 0; y++) this.set(x, y, z, y > -2 ? soil : rock);
          this.set(x, 0, z, top(x, z));
        }
    });
  }

  tree(x: number, y: number, z: number, height: number, trunk: string, leaf: string, reach = 2) {
    this.box(x, y, z, x, y + height, z, trunk);
    for (let a = -reach; a <= reach; a++)
      for (let b = 0; b <= reach + 1; b++)
        for (let c = -reach; c <= reach; c++)
          if (Math.abs(a) + Math.abs(c) + Math.max(0, b - 1) <= reach + 1 && this.random() > 0.06)
            this.set(x + a, y + height - 1 + b, z + c, leaf);
  }

  spruce(x: number, y: number, z: number, height: number, leaf: string, snow: string) {
    this.box(x, y, z, x, y + 1, z, "#5a3d2a");
    for (let k = 0; k < height; k++) {
      const reach = k === height - 1 ? 0 : (k % 2 ? 1 : 2) - (k > height - 3 ? 1 : 0);
      for (let a = -reach; a <= reach; a++)
        for (let c = -reach; c <= reach; c++)
          if (Math.abs(a) + Math.abs(c) <= reach) this.set(x + a, y + 2 + k, z + c, k % 2 === 1 || reach === 0 ? snow : leaf);
    }
  }

  house(x: number, y: number, z: number, width: number, depth: number, wall: string, beam: string, roof: string) {
    this.box(x, y, z, x + width, y + 3, z + depth, wall);
    for (const a of [x, x + width]) for (const b of [z, z + depth]) this.box(a, y, b, a, y + 3, b, beam);
    for (let k = 0; k <= Math.ceil(depth / 2) + 1; k++) {
      for (let a = x - 1; a <= x + width + 1; a++) {
        this.set(a, y + 3 + k, z - 1 + k, roof);
        this.set(a, y + 3 + k, z + depth + 1 - k, roof);
      }
      for (let b = z + k; b <= z + depth - k; b++) {
        this.set(x, y + 3 + k, b, wall);
        this.set(x + width, y + 3 + k, b, wall);
      }
    }
    this.set(x + width, y + 2, z + 1, "#ffd668", true);
    this.set(x + width, y + 2, z + depth - 1, "#ffd668", true);
    this.set(x + 1, y + 2, z + depth, "#ffd668", true);
    this.box(x + width - 2, y, z + depth, x + width - 2, y + 1, z + depth, beam);
  }

  cactus(x: number, y: number, z: number, height: number) {
    this.box(x, y, z, x, y + height - 1, z, "#4f9a4a");
    this.set(x, y + height, z, "#6cb858");
  }
}

function village(b: Builder) {
  b.ground(
    (x, z) => (x + z < 9 ? 3 : x + z < 14 ? 2 : x > 12 && z < 5 ? 1 : 0),
    (x, z) => ((x * 3 + z) % 5 ? "#7cc24a" : "#8ed058"),
    "#a06a3c",
    "#8c8f9a",
  );
  for (let x = 9; x <= 17; x++)
    for (let z = 13; z <= 15; z++) {
      b.remove(x, 0, z);
      b.set(x, -1, z, "#4aa7dc");
    }
  b.house(1, 4, 1, 5, 4, "#f3e2c2", "#7a4a28", "#d9492f");
  b.tree(14, 2, 2, 3, "#7a4a28", "#ff8a2b");
  b.tree(2, 1, 14, 3, "#7a4a28", "#ffb63a");
  for (let x = 8; x <= 12; x++)
    for (let z = 6; z <= 9; z++) if (x + z >= 14) b.set(x, 1, z, (x + z) % 2 ? "#f6cf4b" : "#e9b832");
  const pumpkins = [
    [15, 8],
    [15, 10],
    [13, 11],
    [16, 6],
    [6, 12],
    [8, 12],
  ];
  for (const [x, z] of pumpkins) {
    b.set(x, 1, z, "#ff7a1a");
    b.set(x, 2, z, "#4f8a3a");
  }
}

function factory(b: Builder) {
  b.ground(
    (x, z) => (x < 7 && z < 8 ? 1 : 0),
    (x, z) => ((x + z) % 2 ? "#9aa3a8" : "#a9b2b6"),
    "#7b8288",
    "#5d6369",
  );
  // Ofen mit Schornstein
  b.box(2, 2, 2, 5, 9, 5, "#b5583a");
  b.box(2, 10, 2, 5, 10, 5, "#8c3f29");
  b.box(3, 11, 3, 4, 12, 4, "#e9eef0");
  for (let y = 3; y < 9; y += 2) b.box(2, y, 6, 5, y, 6, "#c96a47");
  // Großes Zahnrad
  for (let u = -4; u <= 4; u++)
    for (let v = -4; v <= 4; v++) {
      const distance = Math.hypot(u, v);
      const tooth =
        (Math.abs(u) === 4 && v === 0) || (Math.abs(v) === 4 && u === 0) || (Math.abs(u) === 3 && Math.abs(v) === 3);
      if ((distance <= 3.4 && distance > 1) || tooth) b.set(11 + u, 6 + v, 4, "#e5b03a");
    }
  b.box(11, 6, 4, 11, 6, 5, "#8c5a1e");
  b.box(10, 1, 3, 12, 1, 4, "#6b4a30");
  // Kleines Rad
  for (let u = -2; u <= 2; u++)
    for (let v = -2; v <= 2; v++) {
      const distance = Math.hypot(u, v);
      if (distance <= 2.3 && distance > 0.5) b.set(15, 4 + u, 10 + v, "#d98a45");
    }
  b.set(15, 4, 10, "#6b4a30");
  b.set(15, 1, 10, "#6b4a30");
  // Kupferrohr
  b.box(6, 1, 9, 6, 1, 16, "#d4763c");
  b.box(6, 1, 16, 11, 1, 16, "#d4763c");
  b.set(6, 2, 9, "#efa066");
  b.box(11, 1, 16, 11, 3, 16, "#d4763c");
  // Förderband
  for (let z = 9; z < 17; z++) b.box(1, 1, z, 3, 1, z, z % 2 ? "#3b4147" : "#4a5157");
  for (const z of [10, 13, 16]) b.set(2, 2, z, "#ffb63a");
  b.tree(15, 1, 15, 2, "#7a4a28", "#6fbf4a", 1);
}

function islands(b: Builder) {
  b.floatingGround((x, z) => ((x + z) % 3 ? "#9fdc7c" : "#b0e58e"), "#c79a72", "#a99bc0");
  b.tree(4, 1, 5, 3, "#8a5f4a", "#ff9cc4");
  b.tree(13, 1, 6, 2, "#8a5f4a", "#bfeedd");
  b.tree(5, 1, 13, 2, "#8a5f4a", "#fff4fa");
  ["#ff6b7a", "#ffb347", "#ffe066", "#7fd98a", "#6fb7ff", "#b48cff"].forEach((color, k) => b.box(8, 1 + k, 8, 10, 1 + k, 10, color));
  b.box(9, 7, 9, 9, 8, 9, "#ffffff");
  // Bach, der über den Rand fällt
  b.box(17, -5, 9, 17, 0, 9, "#8fd8ff");
  b.box(14, 0, 9, 16, 0, 9, "#8fd8ff");
  b.box(12, 1, 13, 13, 1, 14, "#ffb347");
}

function jungle(b: Builder) {
  b.ground(
    (x, z) => (x < 8 && z < 8 ? 2 : 0),
    () => (b.random() > 0.3 ? "#3f7d4c" : "#4f9259"),
    "#3a4a45",
    "#2c3836",
  );
  // Tempel mit leuchtendem Tor
  for (let x = 2; x <= 10; x++)
    for (let y = 1; y <= 9; y++)
      for (let z = 3; z <= 5; z++) if (x < 5 || x > 7 || y > 6) b.set(x, y, z, b.random() > 0.35 ? "#7d8b86" : "#5f7f66");
  b.box(5, 1, 4, 7, 6, 4, "#48f0dc", true);
  b.box(1, 10, 2, 11, 10, 6, "#69786f");
  b.box(3, 11, 3, 9, 11, 5, "#7d8b86");
  b.box(5, 12, 4, 7, 12, 4, "#5f7f66");
  for (let k = 0; k < 3; k++) b.box(4, 1, 6 + k, 8, 2 - k, 6 + k, "#8b9a94");
  const vines = [
    [2, 4],
    [4, 2],
    [9, 5],
    [10, 3],
  ];
  for (const [x, length] of vines) b.box(x, 10 - length, 6, x, 9, 6, "#5fae4e");
  b.tree(15, 1, 3, 6, "#4f3a2c", "#2f7a45", 3);
  b.tree(3, 1, 14, 4, "#4f3a2c", "#3b8f50", 2);
  for (const x of [4, 8]) {
    b.box(x, 1, 10, x, 2, 10, "#4f3a2c");
    b.set(x, 3, 10, "#ffd668", true);
  }
  b.disc(14, 0, 14, 2.6, "#1f9c99");
}

function canyon(b: Builder) {
  b.ground(
    (x, z) => {
      const edge = Math.min(x, z);
      return edge < 2 ? 7 : edge < 4 ? 4 : edge < 5 ? 2 : 0;
    },
    (_x, _z, height) => (height > 3 ? "#ef8a4a" : "#e8703a"),
    "#c44a2c",
    "#8a2f34",
  );
  for (const block of b.blocks.values()) if (block.y > 0 && block.y % 3 === 0) block.color = "#f3a768";
  // Arena mit Feuerring
  for (let x = 6; x < SIDE; x++)
    for (let z = 6; z < SIDE; z++) {
      const distance = Math.hypot(x - 11.5, z - 11.5);
      if (distance < 4.6) b.set(x, 1, z, distance > 3.6 ? "#a8706a" : (x + z) % 2 ? "#d9b6a0" : "#cda48c");
      else if (distance < 5.6) b.set(x, 0, z, "#ffb02e", true);
    }
  b.box(11, 2, 11, 11, 9, 11, "#5a2a3a");
  b.box(12, 6, 11, 14, 9, 11, "#d8283c");
  b.box(13, 6, 11, 13, 9, 11, "#ff5a4a");
  const pillars = [
    [8, 14, 3],
    [15, 8, 4],
    [15, 15, 2],
    [8, 8, 2],
  ];
  for (const [x, z, height] of pillars) b.box(x, 2, z, x, 1 + height, z, "#e9c7a8");
}

function snow(b: Builder) {
  b.ground(
    (x, z) => (x + z < 10 ? 2 : x + z < 13 ? 1 : 0),
    () => (b.random() > 0.2 ? "#f6fbff" : "#e6f1fb"),
    "#b9cfe4",
    "#7d93b5",
  );
  for (let x = 9; x < SIDE; x++)
    for (let z = 10; z < SIDE; z++) if (Math.hypot(x - 14, z - 14) < 4.2) b.set(x, 0, z, (x + z) % 4 ? "#8fd0f2" : "#b5e3fa");
  b.house(2, 3, 2, 5, 4, "#8a5a3a", "#5f3b26", "#eef6ff");
  b.spruce(14, 1, 3, 8, "#2f6b5a", "#f6fbff");
  b.spruce(10, 1, 2, 6, "#377a66", "#f6fbff");
  b.spruce(3, 1, 13, 7, "#2f6b5a", "#f6fbff");
  b.spruce(16, 1, 8, 5, "#377a66", "#f6fbff");
  b.box(9, 1, 9, 9, 2, 9, "#5f3b26");
  b.set(9, 3, 9, "#ffd668", true);
  b.box(6, 1, 14, 7, 2, 15, "#f6fbff");
  b.set(6, 3, 14, "#f6fbff");
}

function coast(b: Builder) {
  b.ground(
    () => -1,
    (x, z) => ((x * 2 + z * 3) % 7 ? "#3cc4cf" : "#59d3da"),
    "#2ba6b8",
    "#1f7f9a",
  );
  b.disc(6, 0, 6, 5.4, "#f7e6b4");
  b.disc(6, 1, 6, 3.6, "#b9c1c9");
  // Leuchtturm
  for (let y = 2; y < 12; y++) {
    const reach = y < 6 ? 2 : 1;
    for (let a = -reach; a <= reach; a++)
      for (let c = -reach; c <= reach; c++)
        if (Math.abs(a) + Math.abs(c) < reach * 2) b.set(6 + a, y, 6 + c, Math.floor(y / 2) % 2 ? "#ffffff" : "#ef4b45");
  }
  b.box(5, 12, 5, 7, 12, 7, "#3a4757");
  b.set(6, 13, 6, "#ffe38a", true);
  b.box(5, 14, 5, 7, 14, 7, "#ef4b45");
  b.set(6, 15, 6, "#ef4b45");
  // Steg und Boot
  b.box(5, 0, 11, 6, 0, 16, "#a87548");
  b.box(9, 0, 14, 12, 0, 15, "#d9492f");
  b.box(10, 0, 14, 11, 0, 15, "#8a5a3a");
  b.box(14, 0, 4, 15, 0, 4, "#ff7f8a");
  b.set(14, 0, 5, "#ffb347");
  b.set(15, 0, 10, "#b48cff");
  b.set(2, 0, 14, "#ff7f8a");
}

function nether(b: Builder) {
  const lava = (x: number, z: number) => ((x * 2 + z) % 5 ? "#ff8420" : "#ffb23a");
  b.ground(
    (x, z) => (z < 3 ? 6 : z < 5 ? 3 : x < 2 ? 2 : 0),
    (x, z) => ((x * 3 + z) % 5 ? "#a5343f" : "#b8434a"),
    "#74202f",
    "#451a2c",
  );
  // Lavafall über beide Stufen in den See
  b.disc(12, 0, 10, 4.7, lava, true);
  b.asGround(() => {
    for (let x = 10; x <= 12; x++) {
      for (let z = 0; z <= 2; z++) b.set(x, 6, z, lava(x, z), true);
      for (let y = 3; y <= 6; y++) b.set(x, y, 3, lava(x, y), true);
      b.set(x, 3, 4, lava(x, 4), true);
      for (let y = 0; y <= 3; y++) b.set(x, y, 5, lava(x, y), true);
    }
  });
  // Portalrahmen auf seinem Podest
  b.box(2, 1, 7, 6, 1, 15, "#5a4a58");
  b.box(3, 2, 8, 4, 10, 14, "#35264f");
  b.box(3, 3, 9, 4, 9, 13, "#a765ff", true);
  for (const [y, z] of [
    [10, 9],
    [10, 13],
    [6, 14],
    [4, 8],
    [2, 11],
  ])
    b.set(4, y, z, "#54407c");
  // Pilzbäume mit Leuchtknollen und Basaltsäulen
  b.tree(15, 7, 1, 2, "#6d2a3c", "#e0484a", 1);
  b.set(16, 8, 1, "#ffd06a", true);
  b.tree(10, 1, 16, 2, "#1f5a5c", "#2fae9f", 1);
  b.set(10, 3, 17, "#ffd06a", true);
  b.box(16, 1, 14, 16, 3, 14, "#4d4352");
  b.box(16, 1, 15, 16, 2, 15, "#5c5162");
  b.set(15, 1, 15, "#4d4352");
}

function end(b: Builder) {
  b.floatingGround((x, z) => ((x * 2 + z) % 5 ? "#f1ebb4" : "#e4dc9c"), "#cfc384", "#8a7aa8");
  // Obsidiansäule mit Kristall
  b.box(5, 1, 5, 9, 2, 9, "#4a3a70");
  b.box(6, 3, 6, 8, 10, 8, "#38295a");
  b.box(6, 5, 6, 8, 5, 8, "#5c4790");
  b.box(6, 9, 6, 8, 9, 8, "#5c4790");
  b.set(7, 12, 7, "#d765d8", true);
  b.box(6, 13, 7, 8, 13, 7, "#f08ae8", true);
  b.box(7, 13, 6, 7, 13, 8, "#ff9cf0", true);
  b.set(7, 14, 7, "#ffd9fb", true);
  const chorus = (x: number, z: number, height: number) => {
    b.box(x, 1, z, x, height, z, "#8b5fae");
    b.box(x - 1, height - 1, z, x + 1, height - 1, z, "#8b5fae");
    b.box(x - 1, height, z, x - 1, height + 1, z, "#8b5fae");
    b.set(x - 1, height + 2, z, "#f3d5fa");
    b.set(x + 1, height, z, "#f3d5fa");
    b.set(x, height + 1, z, "#f3d5fa");
  };
  chorus(13, 10, 5);
  chorus(5, 13, 4);
  chorus(12, 3, 3);
  b.box(10, 1, 14, 10, 3, 14, "#4a3a70");
  b.set(10, 4, 14, "#ff9cf0", true);
}

function cave(b: Builder) {
  const stone = (x: number, z: number) => ((x * 3 + z) % 5 ? "#8d95a6" : "#9aa2b2");
  b.ground(
    (x, z) => (Math.min(x, z) < 6 ? 10 - Math.floor(Math.max(x, z) / 3.4) : 0),
    (x, z, height) => (height > 0 ? ((x + z) % 3 ? "#74a85c" : "#84b868") : stone(x, z)),
    "#6b7386",
    "#4b5266",
  );
  // Halle unter dem Berg, nach vorn offen
  for (let x = 3; x < SIDE; x++)
    for (let z = 3; z < SIDE; z++) {
      for (let y = 1; y <= 6; y++) b.remove(x, y, z);
      b.set(x, 0, z, stone(x, z));
    }
  const stalactites = [
    [5, 5, 1],
    [5, 8, 3],
    [5, 11, 2],
    [8, 5, 2],
    [10, 5, 1],
  ];
  b.asGround(() => {
    for (const [x, z, length] of stalactites) b.box(x, 7 - length, z, x, 6, z, "#7d8598");
    // Stollen mit Stützbalken und Schwellen
    b.box(12, 1, 0, 14, 4, 2, "#22263a");
    b.box(11, 1, 3, 11, 4, 3, "#8a5a36");
    b.box(15, 1, 3, 15, 4, 3, "#8a5a36");
    b.box(11, 5, 3, 15, 5, 3, "#a26c42");
    for (let z = 3; z < SIDE; z += 2) b.box(11, 0, z, 15, 0, z, "#7a5236");
  });
  // Gleis und Lore
  for (const x of [12, 14]) b.box(x, 1, 3, x, 1, 17, "#c9d0dc");
  b.box(12, 2, 9, 14, 3, 12, "#b5523a");
  b.box(12, 4, 9, 14, 4, 12, "#8c3a2c");
  b.box(12, 5, 10, 14, 5, 11, "#ffc93c");
  b.set(13, 6, 10, "#ffe07a");
  // Kristalle
  const crystal = (x: number, z: number, height: number, [front, side, tip]: string[]) => {
    b.box(x, 1, z, x, height, z, front, true);
    b.set(x, height + 1, z, tip, true);
    b.box(x + 1, 1, z, x + 1, height - 2, z, side, true);
    b.box(x, 1, z + 1, x, height - 3, z + 1, front, true);
    b.set(x, height - 2, z + 1, tip, true);
  };
  crystal(6, 9, 6, ["#6ad4ff", "#3fa9e6", "#d3f7ff"]);
  crystal(6, 13, 4, ["#b48cff", "#8d62e6", "#e8dbff"]);
}

function desert(b: Builder) {
  b.ground(
    () => 0,
    (x, z) => ((x * 2 + z) % 7 ? "#f3d491" : "#eac87f"),
    "#d79f58",
    "#a8683f",
  );
  // Stufenpyramide
  let y = 1;
  for (let step = 0; step < 6; step++) {
    const rise = step % 2;
    b.box(step, y, step, 12 - step, y + rise, 12 - step, step % 2 ? "#e8953f" : "#f2b45e");
    y += rise + 1;
  }
  b.box(6, y, 6, 6, y + 1, 6, "#ffd83d");
  // Eingang
  b.box(4, 1, 11, 8, 4, 13, "#f9e6bb");
  b.box(5, 1, 13, 7, 3, 13, "#4a2a30");
  b.box(4, 5, 11, 8, 5, 13, "#2fa5ae");
  for (const x of [3, 9]) {
    b.set(x, 1, 14, "#a8683f");
    b.set(x, 2, 14, "#ffb02e", true);
  }
  // Oase
  b.disc(14.5, 0, 14, 2.7, "#35b5c9");
  b.box(15, 1, 10, 15, 6, 10, "#9a6a3e");
  b.set(15, 7, 10, "#5fc05a");
  for (const [a, c] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    for (const reach of [1, 2]) b.set(15 + a * reach, 7, 10 + c * reach, "#4fae4e");
    b.set(15 + a * 2, 6, 10 + c * 2, "#3f9a45");
  }
  b.cactus(15, 1, 3, 3);
  b.cactus(1, 1, 15, 2);
}

function mushroom(b: Builder) {
  b.ground(
    (x, z) => (x + z < 9 ? 1 : 0),
    (x, z) => ((x * 3 + z) % 5 ? "#a08bb0" : "#b09cbe"),
    "#8a5f4c",
    "#6c6880",
  );
  // Bucht
  for (let x = 11; x < SIDE; x++)
    for (let z = 11; z < SIDE; z++)
      if (Math.hypot(x - 17, z - 17) < 5.6) {
        b.remove(x, 0, z);
        b.set(x, -1, z, "#5a9fe0");
      }
  const giant = (x: number, z: number, stem: number, caps: number[], cap: string) => {
    b.disc(x, 1, z, 1.5, "#f4ead6");
    for (let y = 2; y < stem; y++) b.disc(x, y, z, 1.1, "#f4ead6");
    caps.forEach((radius, k) => b.disc(x, stem + k, z, radius, cap));
  };
  giant(6, 5, 8, [4.8, 4.8, 3.9, 2.4], "#e2453d");
  for (const [x, y, z] of [
    [10, 9, 6],
    [9, 8, 8],
    [7, 9, 9],
    [3, 8, 8],
    [6, 11, 5],
    [8, 10, 7],
    [4, 10, 7],
    [9, 10, 4],
  ])
    b.set(x, y, z, "#fff6ea");
  giant(14, 5, 5, [3.2, 2.4], "#b9824f");
  // Pilzhaus
  b.box(3, 1, 12, 7, 3, 15, "#f4ead6");
  b.disc(5, 4, 13.5, 3.9, "#f0a03c");
  b.disc(5, 5, 13.5, 3, "#f0a03c");
  b.disc(5, 6, 13.5, 1.6, "#f7b557");
  b.box(5, 1, 15, 5, 2, 15, "#7a4a28");
  b.set(7, 2, 13, "#ffd668", true);
  b.set(3, 2, 15, "#ffd668", true);
  for (const [x, z, cap] of [
    [10, 12, "#e2453d"],
    [10, 16, "#f0a03c"],
    [15, 9, "#e2453d"],
  ] as const) {
    b.set(x, 1, z, "#f4ead6");
    b.set(x, 2, z, cap);
  }
}

const BUILDERS: Record<Landscape, (builder: Builder) => void> = {
  village,
  factory,
  islands,
  jungle,
  canyon,
  snow,
  coast,
  nether,
  end,
  cave,
  desert,
  mushroom,
};
export const LANDSCAPES = Object.keys(BUILDERS) as readonly Landscape[];

/** Landschaften ohne Sockel: Ihr Schatten fällt mit Abstand auf den Tisch. */
export const FLOATING: ReadonlySet<Landscape> = new Set<Landscape>(["islands", "end"]);

/** Höhen, an denen der Boden in ebene Schichten geschnitten wird. */
const DEFAULT_CUT = { top: 0, mid: -2 };
const CUTS: Partial<Record<Landscape, { top: number; mid: number }>> = {
  islands: { top: 0, mid: -3 },
  coast: { top: -1, mid: -2 },
  end: { top: 0, mid: -3 },
};

export function landscapeBlocks(id: Landscape): Block[] {
  const builder = new Builder();
  BUILDERS[id](builder);
  const cut = CUTS[id] ?? DEFAULT_CUT;
  const layerOf = ({ y, ground }: Placed): Layer => {
    if (y < cut.mid) return "low";
    if (y < cut.top) return "mid";
    return ground || y === cut.top ? "top" : "things";
  };
  return [...builder.blocks.values()].map((placed) => {
    const { x, y, z, color, glows } = placed;
    return { x, y, z, color, glows, layer: layerOf(placed) };
  });
}

/** Biome aus der Zeit vor den Landschaften, soweit sie nicht gleich heißen. */
const FORMER_BIOMES: ReadonlyMap<string, Landscape> = new Map([
  ["plains", "village"],
  ["forest", "jungle"],
  ["sea", "coast"],
]);

/** Landschaft zu einem gespeicherten oder mitgebrachten Namen; Unbekanntes ergibt `null`. */
export function landscapeOf(biome: string | undefined): Landscape | null {
  if (biome === undefined) return null;
  return LANDSCAPES.find((id) => id === biome) ?? FORMER_BIOMES.get(biome) ?? null;
}
