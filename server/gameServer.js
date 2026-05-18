const { createGameState, createBomb, createExplosion, createPowerUp, POWER_UP_TYPES } = require('./gameState');
const { CELL, MAP_WIDTH, MAP_HEIGHT } = require('./mapGenerator');
const { updateBot } = require('./botAI');

const TICK_MS = 1000 / 60;
const SPEED_COOLDOWN = { 3: 10, 4: 7, 5: 5 };
const DIRS = { up:{x:0,y:-1}, down:{x:0,y:1}, left:{x:-1,y:0}, right:{x:1,y:0} };

class GameServer {
  constructor() {
    this.rooms = new Map();
    this.clients = new Map();
    this.roomCounter = 0;
  }

  send(ws, msg) {
    if (ws.readyState === 1) ws.send(JSON.stringify(msg));
  }

  broadcastToRoom(room, msg) {
    const str = JSON.stringify(msg);
    for (const hp of room.humanPlayers) {
      if (hp.ws.readyState === 1) hp.ws.send(str);
    }
  }

  handleConnection(ws) {
    this.clients.set(ws, { roomId: null, playerIds: [], nickname: 'Player', localCount: 1 });
    ws.on('message', (data) => {
      try { this.handleMessage(ws, JSON.parse(data)); } catch(e) {}
    });
    ws.on('close', () => this.handleDisconnect(ws));
    ws.on('error', () => this.handleDisconnect(ws));
  }

  handleMessage(ws, msg) {
    const client = this.clients.get(ws);
    if (!client) return;
    switch (msg.type) {
      case 'JOIN':       this.handleJoin(ws, msg); break;
      case 'INPUT':      this.handleInput(ws, msg); break;
      case 'CHAT':       this.handleChat(ws, msg); break;
      case 'ADD_BOT':    this.handleAddBot(ws); break;
      case 'REMOVE_BOT': this.handleRemoveBot(ws); break;
      case 'MODE_SELECT':this.handleModeSelect(ws, msg); break;
      case 'START_GAME': this.handleStartGame(ws); break;
    }
  }

  handleDisconnect(ws) {
    const client = this.clients.get(ws);
    if (!client) return;
    const room = this.rooms.get(client.roomId);
    if (room) {
      if (room.status === 'playing' && room.state) {
        for (const pid of client.playerIds) {
          const p = room.state.players[pid];
          if (p) { p.isBot = true; p.nickname = `Bot ${pid+1}`; }
        }
      } else {
        room.humanPlayers = room.humanPlayers.filter(h => h.ws !== ws);
        this.broadcastLobbyState(room);
      }
    }
    this.clients.delete(ws);
  }

  handleJoin(ws, msg) {
    const client = this.clients.get(ws);
    const nickname = String(msg.nickname || 'Player').slice(0, 20);
    const localCount = msg.localCount === 2 ? 2 : 1;
    client.nickname = nickname;
    client.localCount = localCount;

    let room = this.findAvailableRoom();
    if (!room) room = this.createRoom();

    const assignedIds = [];
    for (let i = 0; i < localCount; i++) {
      const slotIndex = room.humanPlayers.length + room.botCount;
      if (slotIndex >= 4) break;
      const nick = i === 0 ? nickname : `${nickname} [P2]`;
      room.humanPlayers.push({ ws, playerId: slotIndex, nickname: nick, localIndex: i });
      assignedIds.push(slotIndex);
    }

    client.roomId = room.id;
    client.playerIds = assignedIds;

    this.send(ws, { type: 'JOINED', roomId: room.id, playerIds: assignedIds, mode: room.mode });
    this.broadcastLobbyState(room);
    this.checkAutoStart(room);
  }

  findAvailableRoom() {
    for (const [, room] of this.rooms) {
      if (room.status === 'waiting' && (room.humanPlayers.length + room.botCount) < 4) return room;
    }
    return null;
  }

  createRoom() {
    const id = `room_${++this.roomCounter}`;
    const room = { id, status: 'waiting', mode: 'classic', humanPlayers: [], botCount: 0,
      countdown: null, waitTimer: null, state: null, loop: null };
    this.rooms.set(id, room);
    return room;
  }

  broadcastLobbyState(room) {
    const players = [
      ...room.humanPlayers.map(h => ({ nickname: h.nickname, isBot: false, slot: h.playerId })),
      ...Array.from({ length: room.botCount }, (_, i) => ({
        nickname: `Bot ${i + 1}`, isBot: true, slot: room.humanPlayers.length + i
      }))
    ];
    this.broadcastToRoom(room, { type: 'LOBBY_STATE', players, mode: room.mode,
      total: room.humanPlayers.length + room.botCount });
  }

  handleAddBot(ws) {
    const client = this.clients.get(ws);
    const room = this.rooms.get(client?.roomId);
    if (!room || room.status !== 'waiting') return;
    if (room.humanPlayers.length + room.botCount >= 4) return;
    room.botCount++;
    this.broadcastLobbyState(room);
    this.checkAutoStart(room);
  }

  handleRemoveBot(ws) {
    const client = this.clients.get(ws);
    const room = this.rooms.get(client?.roomId);
    if (!room || room.status !== 'waiting' || room.botCount === 0) return;
    room.botCount--;
    this.broadcastLobbyState(room);
  }

  handleModeSelect(ws, msg) {
    const client = this.clients.get(ws);
    const room = this.rooms.get(client?.roomId);
    if (!room || room.status !== 'waiting') return;
    if (['classic','score','territory'].includes(msg.mode)) {
      room.mode = msg.mode;
      this.broadcastLobbyState(room);
    }
  }

  handleStartGame(ws) {
    const client = this.clients.get(ws);
    const room = this.rooms.get(client?.roomId);
    if (!room || room.status !== 'waiting') return;
    if (room.humanPlayers.length + room.botCount >= 1) this.startCountdown(room);
  }

  checkAutoStart(room) {
    const count = room.humanPlayers.length + room.botCount;
    if (count >= 4) {
      clearTimeout(room.waitTimer);
      room.waitTimer = null;
      this.startCountdown(room);
    } else if (count >= 2 && !room.waitTimer && room.status === 'waiting') {
      room.waitTimer = setTimeout(() => {
        if (room.status === 'waiting') this.startCountdown(room);
      }, 20000);
    }
  }

  startCountdown(room) {
    if (room.status !== 'waiting') return;
    room.status = 'countdown';
    clearTimeout(room.waitTimer);
    let count = 10;
    this.broadcastToRoom(room, { type: 'COUNTDOWN', count });
    room.countdown = setInterval(() => {
      count--;
      this.broadcastToRoom(room, { type: 'COUNTDOWN', count });
      if (count <= 0) { clearInterval(room.countdown); this.startGame(room); }
    }, 1000);
  }

  startGame(room) {
    const total = room.humanPlayers.length + room.botCount;
    if (total < 1) return;
    room.status = 'playing';
    room.state = createGameState(room.mode, total);

    // Apply nicknames
    room.humanPlayers.forEach(hp => {
      if (room.state.players[hp.playerId]) {
        room.state.players[hp.playerId].nickname = hp.nickname;
      }
    });
    for (let i = 0; i < room.botCount; i++) {
      const pid = room.humanPlayers.length + i;
      if (room.state.players[pid]) {
        room.state.players[pid].isBot = true;
        room.state.players[pid].nickname = `Bot ${i+1}`;
      }
    }

    this.broadcastToRoom(room, { type: 'GAME_START' });
    room.loop = setInterval(() => this.gameTick(room), TICK_MS);
  }

  handleInput(ws, msg) {
    const client = this.clients.get(ws);
    const room = this.rooms.get(client?.roomId);
    if (!room?.state || room.status !== 'playing') return;
    // msg.inputs: [{playerId, keys:{up,down,left,right,bomb}}]
    if (!Array.isArray(msg.inputs)) return;
    for (const inp of msg.inputs) {
      const p = room.state.players[inp.playerId];
      if (p && !p.isBot && client.playerIds.includes(inp.playerId)) {
        p.keys = inp.keys;
      }
    }
  }

  handleChat(ws, msg) {
    const client = this.clients.get(ws);
    const room = this.rooms.get(client?.roomId);
    if (!room) return;
    const text = String(msg.text || '').slice(0, 200);
    this.broadcastToRoom(room, { type: 'CHAT', nickname: client.nickname, text });
  }

  // ─── GAME TICK ────────────────────────────────────────────────────────────
  gameTick(room) {
    const s = room.state;
    if (!s || s.status === 'ended') return;

    s.tick++;

    // Update bots
    for (const p of s.players) {
      if (p.isBot && p.alive) {
        const { keys, placeBomb } = updateBot(s, p);
        p.keys = keys;
        if (placeBomb) p.keys.bomb = true;
      }
    }

    // Process players
    for (const p of s.players) {
      if (!p.alive) continue;
      if (p.invincible > 0) p.invincible--;
      if (p.bombCooldown > 0) p.bombCooldown--;

      // Movement
      if (p.moveCooldown > 0) {
        p.moveCooldown--;
      } else {
        let moved = false;
        for (const [dir, delta] of Object.entries(DIRS)) {
          if (!p.keys[dir]) continue;
          const nx = p.x + delta.x;
          const ny = p.y + delta.y;
          if (this.canWalk(s, nx, ny, p.id)) {
            p.x = nx; p.y = ny;
            p.direction = dir;
            p.moving = true;
            p.moveCooldown = SPEED_COOLDOWN[p.speed] || 10;
            moved = true;
            break;
          }
        }
        if (!moved) p.moving = false;
      }

      // Collect power-ups
      const puIdx = s.powerUps.findIndex(pu => pu.x === p.x && pu.y === p.y);
      if (puIdx !== -1) {
        const pu = s.powerUps.splice(puIdx, 1)[0];
        this.applyPowerUp(p, pu.type);
        s.scores[p.id] = (s.scores[p.id] || 0) + 10;
      }

      // Place bomb
      if (p.keys.bomb && p.activeBombs < p.maxBombs && p.bombCooldown <= 0) {
        if (!s.bombs.find(b => b.x === p.x && b.y === p.y)) {
          s.bombs.push(createBomb(p.id, p.x, p.y, p.flameRange, s.tick));
          p.activeBombs++;
          p.bombCooldown = 5;
        }
      }
    }

    // Update bombs
    for (let i = s.bombs.length - 1; i >= 0; i--) {
      const bomb = s.bombs[i];
      bomb.timer--;
      if (bomb.timer <= 0) {
        this.explodeBomb(s, bomb);
        s.bombs.splice(i, 1);
      }
    }

    // Update explosions
    for (let i = s.explosions.length - 1; i >= 0; i--) {
      s.explosions[i].duration--;
      if (s.explosions[i].duration <= 0) s.explosions.splice(i, 1);
    }

    // Score/territory timers
    if (s.timer !== null) {
      s.timer--;
      if (s.timer <= 0) { this.endGame(room, s); return; }
    }

    // Win condition
    this.checkWinCondition(room, s);

    // Broadcast every 2 ticks (~30/s)
    if (s.tick % 2 === 0) this.broadcastGameState(room);
  }

  canWalk(s, x, y, playerId) {
    if (x < 0 || y < 0 || x >= MAP_WIDTH || y >= MAP_HEIGHT) return false;
    if (s.map[y][x] !== CELL.FLOOR) return false;
    if (s.bombs.find(b => b.x === x && b.y === y)) return false;
    if (s.players.find(p => p.id !== playerId && p.alive && p.x === x && p.y === y)) return false;
    return true;
  }

  explodeBomb(s, bomb) {
    const cells = [{ x: bomb.x, y: bomb.y, type: 'center' }];
    const dirKeys = ['up','down','left','right'];
    const deltas = [[0,-1],[0,1],[-1,0],[1,0]];

    for (let d = 0; d < 4; d++) {
      const [dx, dy] = deltas[d];
      for (let r = 1; r <= bomb.range; r++) {
        const nx = bomb.x + dx * r;
        const ny = bomb.y + dy * r;
        if (nx < 0 || ny < 0 || nx >= MAP_WIDTH || ny >= MAP_HEIGHT) break;
        const cell = s.map[ny][nx];
        if (cell === CELL.WALL) break;
        const isLast = r === bomb.range || cell === CELL.BLOCK || (s.map[ny + dy]?.[nx + dx] === CELL.WALL);
        const type = isLast ? `tip_${dirKeys[d]}` : (dx === 0 ? 'v' : 'h');
        cells.push({ x: nx, y: ny, type });
        if (cell === CELL.BLOCK) {
          s.map[ny][nx] = CELL.FLOOR;
          s.scores[bomb.playerId] = (s.scores[bomb.playerId] || 0) + 5;
          if (s.mode === 'territory') {
            const owner = this.getTerritoryOwner(nx, ny);
            if (owner !== null && s.territory) s.territory[owner]++;
          }
          // Power-up drop (30% chance)
          if (Math.random() < 0.3) {
            const type = POWER_UP_TYPES[Math.floor(Math.random() * POWER_UP_TYPES.length)];
            s.powerUps.push(createPowerUp(nx, ny, type));
          }
          break;
        }
        // Chain bomb
        const chainBomb = s.bombs.find(b => b.x === nx && b.y === ny);
        if (chainBomb) { chainBomb.timer = 1; }
      }
    }

    // Damage players in explosion
    for (const cell of cells) {
      for (const p of s.players) {
        if (p.alive && p.x === cell.x && p.y === cell.y && p.invincible === 0) {
          p.lives--;
          if (p.lives <= 0) {
            p.alive = false;
            s.scores[bomb.playerId] = (s.scores[bomb.playerId] || 0) + 100;
            // Drop power-up on death
            if (!s.powerUps.find(pu => pu.x === p.x && pu.y === p.y)) {
              const type = POWER_UP_TYPES[Math.floor(Math.random() * POWER_UP_TYPES.length)];
              s.powerUps.push(createPowerUp(p.x, p.y, type));
            }
          } else {
            p.invincible = 180; // 3 seconds
          }
        }
      }
    }

    // Reduce bomb count for owner
    const owner = s.players[bomb.playerId];
    if (owner) owner.activeBombs = Math.max(0, owner.activeBombs - 1);

    s.explosions.push(createExplosion(cells, bomb.playerId, s.tick));
  }

  getTerritoryOwner(x, y) {
    const midX = Math.floor(MAP_WIDTH / 2);
    const midY = Math.floor(MAP_HEIGHT / 2);
    if (x < midX && y < midY) return 0;
    if (x >= midX && y < midY) return 1;
    if (x < midX && y >= midY) return 2;
    if (x >= midX && y >= midY) return 3;
    return null;
  }

  applyPowerUp(player, type) {
    if (type === 'bombs')  player.maxBombs  = Math.min(player.maxBombs + 1, 8);
    if (type === 'flames') player.flameRange = Math.min(player.flameRange + 1, 8);
    if (type === 'speed')  player.speed      = Math.min(player.speed + 1, 5);
  }

  checkWinCondition(room, s) {
    const alive = s.players.filter(p => p.alive);
    if (s.mode === 'classic') {
      if (alive.length <= 1) {
        this.endGame(room, s, alive[0]);
      }
    }
  }

  endGame(room, s, winner = null) {
    s.status = 'ended';
    clearInterval(room.loop);
    room.loop = null;
    room.status = 'ended';

    // Determine winner by scores for score/territory modes
    if (!winner && s.mode !== 'classic') {
      let best = -1, bestId = 0;
      for (let i = 0; i < s.scores.length; i++) {
        const score = s.mode === 'territory' ? (s.territory?.[i] || 0) : s.scores[i];
        if (score > best) { best = score; bestId = i; }
      }
      winner = s.players[bestId];
    }

    this.broadcastToRoom(room, {
      type: 'GAME_OVER',
      winnerId: winner?.id ?? null,
      winnerName: winner?.nickname ?? 'Draw',
      scores: s.scores,
      territory: s.territory,
      mode: s.mode,
    });

    // Clean up room after 30s
    setTimeout(() => this.rooms.delete(room.id), 30000);
  }

  broadcastGameState(room) {
    const s = room.state;
    const msg = JSON.stringify({
      type: 'GAME_STATE',
      tick: s.tick,
      map: s.map,
      players: s.players.map(p => ({
        id: p.id, x: p.x, y: p.y, lives: p.lives, alive: p.alive,
        direction: p.direction, moving: p.moving, nickname: p.nickname,
        color: p.color, invincible: p.invincible > 0, isBot: p.isBot,
        maxBombs: p.maxBombs, flameRange: p.flameRange, speed: p.speed,
        activeBombs: p.activeBombs,
      })),
      bombs: s.bombs.map(b => ({ x: b.x, y: b.y, playerId: b.playerId, timer: b.timer })),
      explosions: s.explosions.map(e => ({ cells: e.cells, duration: e.duration })),
      powerUps: s.powerUps,
      scores: s.scores,
      territory: s.territory,
      timer: s.timer,
      mode: s.mode,
    });
    for (const hp of room.humanPlayers) {
      if (hp.ws.readyState === 1) hp.ws.send(msg);
    }
  }
}

module.exports = GameServer;
