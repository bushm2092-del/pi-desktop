// The three fills and the final silhouette match web/public/pi-badge.svg.
const palette = { red: "#e58a7a", gold: "#eab65d", blue: "#4f8db4" };

type Cell = readonly [number, number];
interface Block {
  color: string;
  x: number;
  y: number;
  start: number;
  end: number;
  rotation: number;
  slide: number;
  base: number;
  cx: number;
  cy: number;
  clear?: number;
  falls: number[];
}

// Resolve collisions once, before embedding the timeline in the startup document.
// Coordinates count up from the floor. A block's original landing position also
// locates its dashed outline, even when a later clear lowers the block.
export function landingSequence() {
  const blocks: Block[] = [];
  const rows: Block[][] = [];

  function drop(color: string, start: number, end: number, left: number, cells: readonly Cell[], rotation = 0, slide = 0) {
    let base = rows.length;
    while (base > 0 && !cells.some(([x, y]) => rows[base + y - 1]?.some(b => b.x === left + x))) base--;

    const cx = left + cells.reduce((sum, [x]) => sum + x, 0) / cells.length;
    const cy = base + cells.reduce((sum, [, y]) => sum + y, 0) / cells.length;
    for (const [dx, dy] of cells) {
      const x = left + dx;
      const y = base + dy;
      const block: Block = { color, start, end, x, y, base, cx, cy, rotation, slide, falls: [] };
      blocks.push(block);
      (rows[y] ??= []).push(block);
    }
    for (let index = rows.length - 1; index >= 0; index--) {
      if (rows[index].length !== 6) continue;
      const time = end + 0.135;
      for (const block of rows[index]) block.clear = time;
      rows.splice(index, 1);
      for (const row of rows.slice(index)) {
        for (const block of row) block.falls.push(time);
      }
    }
  }

  const pair = [[0, 0], [1, 0]] as const;
  const { red, gold, blue } = palette;
  drop(gold, 0, 0.81, 0, pair, 1);
  drop(red, 0.24, 1.06, 2, [[0, 0], [1, 0], [2, 0]], -1);
  drop(blue, 0.74, 1.55, 1, [[0, 0], [0, 1], [1, 1]], 1);
  drop(blue, 1.01, 1.84, 5, [[0, 0]]);
  drop(gold, 2.03, 2.89, 4, [[0, 0], [0, 1]], -1);
  drop(blue, 2.34, 3.16, 0, [[0, 0], [1, 0], [1, 1]], 0, 1);
  drop(gold, 2.71, 3.48, 2, pair, -1);
  drop(red, 3.25, 4.02, 1, [[0, 1], [1, 1], [2, 1], [2, 0]], 1);
  drop(blue, 3.58, 4.38, 4, pair, -1, 0.52);
  return blocks;
}
