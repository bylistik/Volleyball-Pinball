import './style.css';
import { PinballGame } from './pinball';

const root = document.querySelector<HTMLDivElement>('#root');
if (!root) throw new Error('Root element not found');

root.innerHTML = `
  <main class="shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="Volleyball Pinball home">
        <span class="brand-mark">VP</span>
        <span><b>VOLLEYBALL</b><small>PINBALL ARENA</small></span>
      </a>
      <div class="top-meta"><span class="live-dot"></span> ARCADE SEASON <b>01</b></div>
      <button class="icon-button" id="sound-toggle" aria-label="Toggle sound">♫</button>
    </header>

    <section class="intro">
      <div class="eyebrow"><span>01</span> THE COURT IS YOURS</div>
      <h1>OWN THE <em>RALLY.</em></h1>
      <p>Two players. Two playstyles. One legendary court.</p>
    </section>

    <section class="character-select" aria-label="Choose your player">
      <button class="character-card lera selected" data-character="lera">
        <span class="card-glow"></span>
        <span class="card-number">11</span>
        <span class="character-symbol">✦</span>
        <span class="card-bottom"><b>LERA</b><small>MIDDLE BLOCKER · ATTACK</small></span>
        <span class="selected-label">SELECTED</span>
      </button>
      <button class="character-card nika" data-character="nika">
        <span class="card-glow"></span>
        <span class="card-number">LIB</span>
        <span class="character-symbol">◈</span>
        <span class="card-bottom"><b>NIKA</b><small>LIBERO · DEFENSE</small></span>
        <span class="selected-label">SELECTED</span>
      </button>
    </section>

    <section class="game-layout">
      <div class="game-heading">
        <div><span class="eyebrow">MAIN EVENT</span><h2>NEON <em>COURT</em></h2></div>
        <div class="arena-tag"><span></span> ARENA 01 / INDOOR</div>
      </div>
      <div class="machine-wrap">
        <div class="machine-side side-left"><span>ATTACK</span><i>✦</i><span>DEFEND</span></div>
        <div class="machine">
          <div class="machine-hud">
            <div><small>SCORE</small><strong id="score">000000</strong></div>
            <div class="hud-center"><small>RALLY</small><strong id="rally">×1.0</strong></div>
            <div class="hud-right"><small>BALLS</small><strong id="balls">03</strong></div>
          </div>
          <div class="canvas-frame"><canvas id="game" aria-label="Interactive volleyball pinball table"></canvas>
            <div class="launch-hint" id="launch-hint">TAP TO SERVE <span>↗</span></div>
            <div class="game-overlay" id="game-overlay">
              <div class="overlay-panel">
                <span class="eyebrow">READY TO PLAY?</span>
                <h3>FIRST <em>SERVE.</em></h3>
                <p>Launch the ball, hit the targets and build your rally.</p>
                <button class="primary-button" id="start-game">START MATCH <span>→</span></button>
              </div>
            </div>
          </div>
          <div class="power-row">
            <div class="power-label"><span id="power-name">SPIKE DRIVE</span><b id="power-value">0%</b></div>
            <div class="power-track"><span id="power-fill"></span></div>
          </div>
          <div class="machine-controls">
            <button class="flipper-key left-key" id="left-flipper"><span>◀</span> LEFT</button>
            <button class="serve-key" id="serve">SERVE <span>↗</span></button>
            <button class="flipper-key right-key" id="right-flipper">RIGHT <span>▶</span></button>
          </div>
        </div>
        <div class="machine-side side-right"><span>COMBO</span><i>✧</i><span>BOOST</span></div>
      </div>
      <div class="mechanic-strip">
        <div><i class="mechanic-icon">✦</i><span><b>SPIKE TARGETS</b><small>Chain three hits</small></span></div>
        <div><i class="mechanic-icon">◈</i><span><b>LIBERO SAVE</b><small>Rescue the rally</small></span></div>
        <div><i class="mechanic-icon">⌁</i><span><b>SUPER RALLY</b><small>Build your multiplier</small></span></div>
      </div>
    </section>

    <footer><span>VOLLEYBALL PINBALL</span><span>BUILT FOR THE LOVE OF THE GAME <b>✦</b></span></footer>
  </main>
`;

const game = new PinballGame(document.querySelector<HTMLCanvasElement>('#game')!);
let selected: 'lera' | 'nika' = 'lera';
const cards = [...document.querySelectorAll<HTMLButtonElement>('.character-card')];
cards.forEach(card => card.addEventListener('click', () => {
  selected = card.dataset.character as 'lera' | 'nika';
  cards.forEach(c => c.classList.toggle('selected', c === card));
  game.setCharacter(selected);
  updatePowerName();
}));
const updatePowerName = () => {
  document.querySelector('#power-name')!.textContent = selected === 'lera' ? 'SPIKE DRIVE' : 'LIBERO SAVE';
};
document.querySelector('#start-game')!.addEventListener('click', () => {
  document.querySelector('#game-overlay')!.classList.add('hidden');
  game.start();
});
document.querySelector('#serve')!.addEventListener('click', () => game.launch());
document.querySelector('#launch-hint')!.addEventListener('click', () => game.launch());
document.querySelector('#left-flipper')!.addEventListener('pointerdown', e => { e.preventDefault(); game.setFlipper('left', true); });
document.querySelector('#left-flipper')!.addEventListener('pointerup', () => game.setFlipper('left', false));
document.querySelector('#right-flipper')!.addEventListener('pointerdown', e => { e.preventDefault(); game.setFlipper('right', true); });
document.querySelector('#right-flipper')!.addEventListener('pointerup', () => game.setFlipper('right', false));
document.querySelector('#sound-toggle')!.addEventListener('click', e => {
  const button = e.currentTarget as HTMLButtonElement;
  button.classList.toggle('muted');
  button.textContent = button.classList.contains('muted') ? '♪' : '♫';
});
window.addEventListener('keydown', e => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') game.setFlipper('left', true);
  if (e.code === 'ArrowRight' || e.code === 'KeyD') game.setFlipper('right', true);
  if (e.code === 'Space') { e.preventDefault(); game.launch(); }
});
window.addEventListener('keyup', e => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') game.setFlipper('left', false);
  if (e.code === 'ArrowRight' || e.code === 'KeyD') game.setFlipper('right', false);
});
