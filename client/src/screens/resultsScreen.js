/* Results Screen — winner announcement + scores table */
import { sound } from '../soundManager.js';

const MEDALS = ['🥇','🥈','🥉','💀'];
const MODE_LABELS = { classic:'🏆 Classic', score:'⭐ Score Attack', territory:'🏰 Territory Defense' };

export function showResults(data, myPlayerIds, onPlayAgain, onMainMenu) {
  sound.victory();

  const { winnerId, winnerName, scores, territory, mode } = data;
  const el = document.getElementById('screen-results');

  // Build sorted score list
  const entries = scores.map((s, i) => ({
    id: i, score: s,
    territory: territory ? (territory[i] || 0) : null,
  })).sort((a,b) => {
    if (mode === 'territory') return b.territory - a.territory;
    return b.score - a.score;
  });

  el.innerHTML = `
    <div class="particles" id="results-particles"></div>
    <div class="results-wrap" style="position:relative;z-index:1;">
      <div style="margin-bottom:8px;color:var(--muted);font-size:12px;letter-spacing:4px;text-transform:uppercase;font-family:var(--font-px);">
        ${MODE_LABELS[mode] || mode} — GAME OVER
      </div>

      <div class="winner-banner">
        ${winnerId !== null && winnerId !== undefined
          ? `🎉 ${escHtml(winnerName)} WINS!`
          : '🤝 IT\'S A DRAW!'}
      </div>
      <div class="winner-emoji">${winnerId !== null ? '🏆' : '🤝'}</div>

      <table class="scores-table">
        <thead>
          <tr>
            <th>#</th>
            <th>PLAYER</th>
            <th>SCORE</th>
            ${mode === 'territory' ? '<th>TERRITORY</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${entries.map((e, rank) => `
            <tr class="${rank === 0 ? 'rank-1' : ''}">
              <td><span class="medal">${MEDALS[rank] || '💀'}</span></td>
              <td>${escHtml(`Player ${e.id + 1}`)}</td>
              <td>${e.score} pts</td>
              ${mode === 'territory' ? `<td>${e.territory} cells</td>` : ''}
            </tr>
          `).join('')}
        </tbody>
      </table>

      <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:8px;">
        <button class="btn btn-primary" id="btn-play-again">▶ PLAY AGAIN</button>
        <button class="btn btn-secondary" id="btn-main-menu">🏠 MAIN MENU</button>
      </div>
    </div>
  `;

  spawnConfetti();
  document.getElementById('btn-play-again').onclick = onPlayAgain;
  document.getElementById('btn-main-menu').onclick  = onMainMenu;
}

function spawnConfetti() {
  const c = document.getElementById('results-particles');
  if (!c) return;
  const emojis = ['🎉','⭐','💥','🏆','🔥'];
  for (let i = 0; i < 25; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = 10 + Math.random() * 16;
    p.style.cssText = `
      width:${size}px;height:${size}px;
      left:${Math.random()*100}%;
      animation-duration:${4+Math.random()*6}s;
      animation-delay:${-Math.random()*5}s;
      background:${['#ff6b35','#00d4ff','#a8ff3e','#ff3eb5','#ffd700'][i%5]};
      border-radius:${Math.random()>0.5?'50%':'4px'};
    `;
    c.appendChild(p);
  }
}

function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
