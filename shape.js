// Builds the puzzle object from two characters, as in Two Sides. Plain JS, no Three.js.
// A block is kept where it falls inside BOTH characters, so one wall shows the first
// and the other wall shows the second.

// 5 x 7 pixel glyphs. "#" is a block. Words or pictures can be added the same way.
const FONT = {
  0: [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  1: ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  2: [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  3: ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  4: ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  5: ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  6: [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  7: ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
  8: [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  9: [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
};

// Returns the blocks as { x, y, z, half }, centred around 0. half is 0 (P1) or 1 (P2).
export const buildCells = (leftChar, rightChar) => {
  const left = FONT[leftChar];
  const right = FONT[rightChar];
  const cells = [];
  for (let row = 0; row < 7; row++) {
    const rowCells = [];
    for (let i = 0; i < 5; i++) {
      for (let k = 0; k < 5; k++) {
        if (right[row][i] !== "#" || left[row][k] !== "#") continue;
        const x = i - 2; // read left to right on the right wall
        const z = 2 - k; // read left to right on the left wall
        rowCells.push({ x, y: 3 - row, z });
      }
    }
    // The players look at the object diagonally, so "left to right" is x - z.
    // Each row is cut in the middle, which gives the halves a jagged edge. An odd block
    // goes to whoever has fewer so far, so both halves stay about the same size.
    rowCells.sort((a, b) => a.x - a.z - (b.x - b.z));
    const p1Ahead = cells.filter((c) => c.half === 0).length * 2 > cells.length;
    const cut = p1Ahead ? Math.floor(rowCells.length / 2) : Math.ceil(rowCells.length / 2);
    rowCells.forEach((cell, n) => cells.push({ ...cell, half: n < cut ? 0 : 1 }));
  }
  return cells;
};
