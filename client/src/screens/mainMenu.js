/* Main Menu — Minecraft-style animated menu */
import { sound } from '../soundManager.js';

export function showMainMenu(onPlay, onHowTo) {
  const el = document.getElementById('screen-menu');
  el.innerHTML = `
    <div class="particles" id="menu-particles"></div>
    <div class="menu-wrap">
      <div class="menu-logo">💣 BOMBER<span>MAN</span></div>
      <div class="menu-tagline">Multiplayer • LAN • 4 Players</div>
      <div class="menu-buttons">
        <button class="btn btn-primary" id="btn-play">▶ PLAY</button>
        <button class="btn btn-secondary" id="btn-local">👥 LOCAL CO-OP</button>
        <button class="btn btn-secondary" id="btn-howto">📖 HOW TO PLAY</button>
      </div>
      <div style="margin-top:32px;color:var(--muted);font-size:11px;text-align:center;font-family:var(--font-px);letter-spacing:1px;">
        Share your IP with friends to play!
      </div>
    </div>
  `;

  spawnParticles();

  document.getElementById('btn-play').onclick = () => { sound.countdown(); onPlay(1); };
  document.getElementById('btn-local').onclick = () => { sound.countdown(); onPlay(2); };
  document.getElementById('btn-howto').onclick = () => { onHowTo(); };
}

export function showHowToPlay(onBack) {
  const el = document.getElementById('screen-menu');
  el.innerHTML = `
    <div class="particles" id="menu-particles"></div>
    <div class="menu-wrap" style="max-width:640px;width:95vw;">
      <div class="menu-logo" style="font-size:clamp(14px,3vw,28px);margin-bottom:32px;">📖 HOW TO PLAY</div>
      <div class="glass-card" style="width:100%;text-align:left;">
        <div class="section-title">GAME MODES</div>
        <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:20px;">
          <div><span style="color:var(--p1);font-weight:700;">🏆 Classic</span> — Last bomber standing wins. 3 lives each.</div>
          <div><span style="color:var(--p2);font-weight:700;">⭐ Score Attack</span> — Most points in 3 minutes. Destroy blocks & players.</div>
          <div><span style="color:var(--p3);font-weight:700;">🏰 Territory</span> — Claim the most map territory by destroying blocks.</div>
        </div>
        <div class="section-title">CONTROLS</div>
        <table style="width:100%;font-size:12px;border-collapse:collapse;">
          <tr style="color:var(--muted)"><td style="padding:4px 8px;">Player</td><td>Move</td><td>Bomb</td></tr>
          <tr style="color:var(--p1)"><td style="padding:4px 8px;">P1</td><td>W A S D</td><td>Space</td></tr>
          <tr style="color:var(--p2)"><td style="padding:4px 8px;">P2</td><td>↑ ↓ ← →</td><td>Enter</td></tr>
          <tr style="color:var(--p3)"><td style="padding:4px 8px;">P3</td><td>I J K L</td><td>U</td></tr>
          <tr style="color:var(--p4)"><td style="padding:4px 8px;">P4</td><td>Numpad 8/2/4/6</td><td>Num5</td></tr>
        </table>
        <div class="section-title" style="margin-top:20px;">POWER-UPS</div>
        <div style="display:flex;gap:16px;flex-wrap:wrap;">
          <div>💣 <b>+Bomb</b> — more bombs at once</div>
          <div>🔥 <b>+Flame</b> — bigger explosions</div>
          <div>⚡ <b>+Speed</b> — move faster</div>
        </div>
      </div>
      <button class="btn btn-secondary" id="btn-back" style="margin-top:20px;">← BACK</button>
    </div>
  `;
  spawnParticles();
  document.getElementById('btn-back').onclick = onBack;
}

function spawnParticles() {
  const container = document.getElementById('menu-particles');
  if (!container) return;
  const emojis = ['💣','💥','⭐','🔥','⚡','💀'];
  for (let i = 0; i < 20; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = 12 + Math.random() * 20;
    p.style.cssText = `
      width:${size}px;height:${size}px;
      left:${Math.random()*100}%;
      animation-duration:${6+Math.random()*10}s;
      animation-delay:${-Math.random()*10}s;
      background:${['#ff6b35','#00d4ff','#a8ff3e','#ff3eb5'][i%4]};
      opacity:0.08;
    `;
    container.appendChild(p);
  }
}
