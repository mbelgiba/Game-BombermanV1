/* Map renderer — pre-created DOM cells, updates via className only */
const CELL = { FLOOR: 0, WALL: 1, BLOCK: 2 };
const W = 15, H = 13;

let mapEl = null;
let cells = [];  // flat array [y*W+x]
let prevMap = null;

export function initMap(container) {
  mapEl = document.createElement('div');
  mapEl.id = 'game-map';
  container.appendChild(mapEl);

  cells = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const el = document.createElement('div');
      el.className = 'cell cell-floor';
      el.dataset.x = x;
      el.dataset.y = y;
      mapEl.appendChild(el);
      cells.push(el);
    }
  }
  prevMap = null;
  return mapEl;
}

export function updateMap(map) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const val = map[y][x];
      if (prevMap && prevMap[y][x] === val) continue;
      const el = cells[y * W + x];
      el.className = `cell ${val === CELL.WALL ? 'cell-wall' : val === CELL.BLOCK ? 'cell-block' : 'cell-floor'}`;
    }
  }
  prevMap = map.map(r => [...r]);
}

export function getMapEl() { return mapEl; }

export function posToStyle(x, y) {
  const cell = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--cell')) || 48;
  return { left: x * cell + 'px', top: y * cell + 'px' };
}
