/**
 * Game State Manager
 * Pure data — no I/O, no timers. The source of truth for a game session.
 */

const { generateMap, getSpawnPositions, MAP_WIDTH, MAP_HEIGHT, CELL } = require('./mapGenerator');

const POWER_UP_TYPES = ['bombs', 'flames', 'speed'];

const PLAYER_COLORS = ['#ff6b35', '#00d4ff', '#a8ff3e', '#ff3eb5'];
const PLAYER_NAMES_DEFAULT = ['Player 1', 'Player 2', 'Player 3', 'Player 4'];

function createGameState(mode = 'classic', playerCount = 4) {
    const map = generateMap();
    const spawns = getSpawnPositions();

    const players = [];
    for (let i = 0; i < playerCount; i++) {
        players.push(createPlayer(i, spawns[i]));
    }

    return {
        mode,           // 'classic' | 'score' | 'territory'
        status: 'playing',  // 'playing' | 'ended'
        tick: 0,
        timer: mode === 'score' ? 180 * 60 : mode === 'territory' ? 300 * 60 : null, // 3min in ticks for score mode
        map,
        mapWidth: MAP_WIDTH,
        mapHeight: MAP_HEIGHT,
        players,
        bombs: [],
        explosions: [],
        powerUps: [],
        scores: players.map(() => 0),
        territory: mode === 'territory' ? initTerritory(playerCount) : null,
        winner: null,
        CELL,
    };
}

function createPlayer(index, spawn) {
    return {
        id: index,
        x: spawn.x,
        y: spawn.y,
        // Pixel sub-position for smooth movement
        px: spawn.x * 48,
        py: spawn.y * 48,
        dx: 0,
        dy: 0,
        lives: 3,
        alive: true,
        isBot: false,
        nickname: PLAYER_NAMES_DEFAULT[index],
        color: PLAYER_COLORS[index],
        // Power-up stats
        maxBombs: 1,
        activeBombs: 0,
        flameRange: 2,
        speed: 3,          // pixels per tick
        // Animation state
        direction: 'down',
        moving: false,
        invincible: 0,     // ticks of invincibility after respawn
        // Input state
        keys: { up: false, down: false, left: false, right: false, bomb: false },
        bombCooldown: 0,
        moveCooldown: 0,
    };
}

function initTerritory(playerCount) {
    // Each player "owns" their quadrant
    const terr = {};
    for (let i = 0; i < playerCount; i++) {
        terr[i] = 0;
    }
    return terr;
}

function createBomb(playerId, x, y, flameRange, tick) {
    return {
        id: `bomb_${playerId}_${tick}`,
        playerId,
        x,
        y,
        timer: 150,    // 2.5 seconds at 60fps
        range: flameRange,
        exploded: false,
    };
}

function createExplosion(cells, playerId, tick) {
    return {
        id: `exp_${playerId}_${tick}`,
        cells,         // [{x, y, type: 'center'|'h'|'v'|'tip_*'}]
        playerId,
        duration: 45,  // 0.75 seconds
    };
}

function createPowerUp(x, y, type) {
    return { x, y, type, id: `pu_${x}_${y}` };
}

module.exports = {
    createGameState,
    createPlayer,
    createBomb,
    createExplosion,
    createPowerUp,
    POWER_UP_TYPES,
    PLAYER_COLORS,
};
