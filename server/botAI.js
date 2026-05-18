/**
 * Bot AI for Bomberman
 * Uses BFS pathfinding to make intelligent decisions:
 * 1. Flee from explosions / bomb danger zones
 * 2. Place bombs near destructible blocks or players
 * 3. Chase nearest player when safe
 */

const { CELL } = require('./mapGenerator');

const DIRECTIONS = [
    { x: 0, y: -1, key: 'up' },
    { x: 0, y:  1, key: 'down' },
    { x: -1, y: 0, key: 'left' },
    { x:  1, y: 0, key: 'right' },
];

/**
 * Computes danger map — cells that will be in an explosion soon.
 */
function computeDangerMap(state) {
    const danger = new Set();
    for (const bomb of state.bombs) {
        danger.add(`${bomb.x},${bomb.y}`);
        for (const dir of DIRECTIONS) {
            for (let r = 1; r <= bomb.range; r++) {
                const nx = bomb.x + dir.x * r;
                const ny = bomb.y + dir.y * r;
                if (state.map[ny]?.[nx] === CELL.WALL) break;
                danger.add(`${nx},${ny}`);
                if (state.map[ny]?.[nx] === CELL.BLOCK) break;
            }
        }
    }
    // Active explosions
    for (const exp of state.explosions) {
        for (const cell of exp.cells) {
            danger.add(`${cell.x},${cell.y}`);
        }
    }
    return danger;
}

/**
 * BFS to find nearest safe cell from current position.
 */
function bfsToSafety(state, bot, dangerMap) {
    const visited = new Set();
    const queue = [{ x: bot.x, y: bot.y, path: [] }];
    visited.add(`${bot.x},${bot.y}`);

    while (queue.length > 0) {
        const { x, y, path } = queue.shift();
        if (!dangerMap.has(`${x},${y}`)) {
            return path[0] || null; // return first step direction
        }
        for (const dir of DIRECTIONS) {
            const nx = x + dir.x;
            const ny = y + dir.y;
            const key = `${nx},${ny}`;
            if (!visited.has(key) && state.map[ny]?.[nx] === CELL.FLOOR) {
                visited.add(key);
                queue.push({ x: nx, y: ny, path: path.length ? path : [dir.key] });
            }
        }
    }
    return null;
}

/**
 * BFS toward a target cell.
 */
function bfsToTarget(state, from, target, dangerMap) {
    const visited = new Set();
    const queue = [{ x: from.x, y: from.y, path: [] }];
    visited.add(`${from.x},${from.y}`);

    while (queue.length > 0) {
        const { x, y, path } = queue.shift();
        if (x === target.x && y === target.y) {
            return path[0] || null;
        }
        for (const dir of DIRECTIONS) {
            const nx = x + dir.x;
            const ny = y + dir.y;
            const key = `${nx},${ny}`;
            const cell = state.map[ny]?.[nx];
            if (!visited.has(key) && (cell === CELL.FLOOR) && !dangerMap.has(key)) {
                visited.add(key);
                queue.push({ x: nx, y: ny, path: path.length ? path : [dir.key] });
            }
        }
    }
    return null;
}

/**
 * Check if placing a bomb here would be safe (bot can escape).
 */
function canEscapeAfterBomb(state, bot) {
    const fakeBomb = {
        x: bot.x, y: bot.y,
        range: bot.flameRange,
        timer: 150,
        playerId: bot.id,
    };
    const fakeState = { ...state, bombs: [...state.bombs, fakeBomb] };
    const danger = computeDangerMap(fakeState);
    const escape = bfsToSafety(fakeState, bot, danger);
    return escape !== null;
}

/**
 * Check if any adjacent cell has a block or enemy player.
 */
function isNextToBlockOrPlayer(state, bot) {
    for (const dir of DIRECTIONS) {
        const nx = bot.x + dir.x;
        const ny = bot.y + dir.y;
        const cell = state.map[ny]?.[nx];
        if (cell === CELL.BLOCK) return true;
        for (const p of state.players) {
            if (p.id !== bot.id && p.alive && p.x === nx && p.y === ny) return true;
        }
    }
    return false;
}

/**
 * Main bot decision function.
 * Returns { keys: {...}, placeBomb: bool }
 */
function updateBot(state, bot) {
    const keys = { up: false, down: false, left: false, right: false, bomb: false };

    const dangerMap = computeDangerMap(state);
    const inDanger = dangerMap.has(`${bot.x},${bot.y}`);

    // 1. Flee if in danger
    if (inDanger) {
        const safeDir = bfsToSafety(state, bot, dangerMap);
        if (safeDir) keys[safeDir] = true;
        return { keys, placeBomb: false };
    }

    // 2. Place bomb if next to block/player and escape is possible
    if (isNextToBlockOrPlayer(state, bot) && bot.activeBombs < bot.maxBombs && bot.bombCooldown <= 0) {
        if (canEscapeAfterBomb(state, bot)) {
            const danger2 = computeDangerMap(state);
            const escapeDir = bfsToSafety(state, bot, danger2);
            if (escapeDir) keys[escapeDir] = true;
            return { keys, placeBomb: true };
        }
    }

    // 3. Chase nearest player or block
    // Find nearest target
    let target = null;
    let minDist = Infinity;

    for (const p of state.players) {
        if (p.id !== bot.id && p.alive) {
            const dist = Math.abs(p.x - bot.x) + Math.abs(p.y - bot.y);
            if (dist < minDist) {
                minDist = dist;
                target = { x: p.x, y: p.y };
            }
        }
    }

    // Also consider nearby blocks as targets
    for (const dir of DIRECTIONS) {
        const nx = bot.x + dir.x;
        const ny = bot.y + dir.y;
        if (state.map[ny]?.[nx] === CELL.BLOCK) {
            const dist = 1;
            if (dist < minDist) {
                minDist = dist;
                target = { x: nx, y: ny };
            }
        }
    }

    if (target) {
        const moveDir = bfsToTarget(state, bot, target, dangerMap);
        if (moveDir) keys[moveDir] = true;
    } else {
        // Random wander
        const walkable = DIRECTIONS.filter(d => {
            const nx = bot.x + d.x;
            const ny = bot.y + d.y;
            return state.map[ny]?.[nx] === CELL.FLOOR && !dangerMap.has(`${nx},${ny}`);
        });
        if (walkable.length > 0) {
            const pick = walkable[Math.floor(Math.random() * walkable.length)];
            keys[pick.key] = true;
        }
    }

    return { keys, placeBomb: false };
}

module.exports = { updateBot };
