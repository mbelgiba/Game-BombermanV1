/**
 * Map Generator for Bomberman
 * Creates a 15x13 grid with fixed walls and random destructible blocks.
 * Guarantees safe zones around each player spawn point.
 */

const MAP_WIDTH = 15;
const MAP_HEIGHT = 13;

// Cell types
const CELL = {
    FLOOR: 0,
    WALL: 1,    // indestructible
    BLOCK: 2,   // destructible
};

// Player spawn positions (corners)
const SPAWN_POSITIONS = [
    { x: 1, y: 1 },                          // P1 — top-left
    { x: MAP_WIDTH - 2, y: 1 },              // P2 — top-right
    { x: 1, y: MAP_HEIGHT - 2 },             // P3 — bottom-left
    { x: MAP_WIDTH - 2, y: MAP_HEIGHT - 2 }, // P4 — bottom-right
];

// Safe cells around each spawn (L-shaped 2-cell corridor)
const SAFE_OFFSETS = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 2, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: 2 },
];

function generateMap(blockDensity = 0.65) {
    const grid = [];

    // Initialize grid
    for (let y = 0; y < MAP_HEIGHT; y++) {
        grid[y] = [];
        for (let x = 0; x < MAP_WIDTH; x++) {
            // Border walls
            if (x === 0 || y === 0 || x === MAP_WIDTH - 1 || y === MAP_HEIGHT - 1) {
                grid[y][x] = CELL.WALL;
            }
            // Fixed pillar walls (every even x, even y in interior)
            else if (x % 2 === 0 && y % 2 === 0) {
                grid[y][x] = CELL.WALL;
            }
            else {
                grid[y][x] = CELL.FLOOR;
            }
        }
    }

    // Collect safe cells from all spawns
    const safeCells = new Set();
    for (const spawn of SPAWN_POSITIONS) {
        for (const offset of SAFE_OFFSETS) {
            // Mirror offsets for right-side and bottom spawns
            const dx = spawn.x === 1 ? offset.x : -offset.x;
            const dy = spawn.y === 1 ? offset.y : -offset.y;
            safeCells.add(`${spawn.x + dx},${spawn.y + dy}`);
        }
    }

    // Place random blocks on floor cells
    for (let y = 1; y < MAP_HEIGHT - 1; y++) {
        for (let x = 1; x < MAP_WIDTH - 1; x++) {
            if (grid[y][x] === CELL.FLOOR && !safeCells.has(`${x},${y}`)) {
                if (Math.random() < blockDensity) {
                    grid[y][x] = CELL.BLOCK;
                }
            }
        }
    }

    return grid;
}

function getSpawnPositions() {
    return SPAWN_POSITIONS.map(p => ({ ...p }));
}

function isCellWalkable(grid, x, y) {
    if (x < 0 || y < 0 || x >= MAP_WIDTH || y >= MAP_HEIGHT) return false;
    return grid[y][x] === CELL.FLOOR;
}

module.exports = {
    generateMap,
    getSpawnPositions,
    isCellWalkable,
    MAP_WIDTH,
    MAP_HEIGHT,
    CELL,
};
