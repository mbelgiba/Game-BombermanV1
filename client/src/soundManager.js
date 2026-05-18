/* Procedural sound effects via Web Audio API — no audio files needed */
const ctx = new (window.AudioContext || window.webkitAudioContext)();

function play(type, freq, duration, opts = {}) {
  if (ctx.state === 'suspended') ctx.resume();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.type = opts.wave || 'square';
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (opts.freqEnd) osc.frequency.exponentialRampToValueAtTime(opts.freqEnd, ctx.currentTime + duration);

  const vol = opts.vol || 0.2;
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + duration);
}

function noise(duration, vol = 0.3) {
  if (ctx.state === 'suspended') ctx.resume();
  const bufSize = ctx.sampleRate * duration;
  const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const gain = ctx.createGain();
  src.connect(gain);
  gain.connect(ctx.destination);
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  src.start();
  src.stop(ctx.currentTime + duration);
}

export const sound = {
  placeBomb()  { play('bomb', 200, 0.1, { wave: 'square', freqEnd: 100 }); },
  explosion()  { noise(0.4, 0.5); play('exp', 80, 0.3, { wave: 'sawtooth', freqEnd: 30, vol: 0.3 }); },
  powerUp()    { [400,600,800].forEach((f,i) => setTimeout(() => play('pu', f, 0.08, {wave:'sine',vol:.2}), i*80)); },
  playerDeath(){ noise(0.3, 0.4); play('death', 300, 0.4, { wave:'sawtooth', freqEnd:50, vol:.4 }); },
  victory()    { [523,659,784,1047].forEach((f,i) => setTimeout(() => play('v',f,.2,{wave:'sine',vol:.3}), i*150)); },
  countdown()  { play('cd', 440, 0.1, { wave:'square', vol:.2 }); },
  countdownGo(){ [440,880].forEach((f,i) => setTimeout(() => play('cg',f,.2,{wave:'square',vol:.3}), i*100)); },
  chat()       { play('chat', 600, 0.05, { wave:'sine', vol:.1 }); },
};
