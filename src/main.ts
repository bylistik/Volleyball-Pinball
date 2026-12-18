import { readStored, writeStored } from './storage.mjs';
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
      <div class="top-actions"><button class="icon-button back-menu" id="back-menu" aria-label="Return to menu">⌂</button><button class="icon-button" id="sound-toggle" aria-label="Toggle sound">♫</button><button class="icon-button" id="settings-toggle" aria-expanded="false" aria-controls="settings-panel" aria-label="Open settings">⚙</button></div>
    </header>

    <section class="settings-panel" id="settings-panel" hidden aria-label="Game settings">
      <label for="volume-control">MASTER VOLUME <output id="volume-value">65%</output></label>
      <input id="volume-control" type="range" min="0" max="100" value="65" />
      <label class="motion-setting"><input id="reduced-motion" type="checkbox" /> REDUCED MOTION</label>
    </section>

    <section class="start-menu" id="start-menu">
      <div class="menu-kicker">VOLLEYBALL PINBALL / ARCADE SERIES</div>
      <h1>OWN THE <em>RALLY.</em></h1>
      <p class="menu-subtitle">Две легенды площадки. Одна арена. Твой матч начинается здесь.</p>
      <div class="menu-mode">
        <button class="mode-card selected" data-mode="arcade" aria-pressed="true"><b>ARCADE</b><small>Свободная игра · рекорд</small></button>
        <button class="mode-card" data-mode="career" aria-pressed="false"><b>CAREER</b><small>Испытания · прогресс</small></button>
      </div>
      <div class="menu-label">ВЫБЕРИ СВОЮ ЛЕГЕНДУ</div>
      <div class="menu-players">
        <button class="menu-player lera selected" data-menu-character="lera" aria-pressed="true"><img src="./assets/characters/lera/idle.png" alt="Лера"/><span class="player-number">#11</span><b>ЛЕРА</b><small>«Я пробью даже идеальную защиту»</small><i>АТАКА · МОЩНЫЙ БЛОК</i></button>
        <button class="menu-player nika" data-menu-character="nika" aria-pressed="false"><img src="./assets/characters/nika/idle.png" alt="Ника"/><span class="player-number">#14</span><b>НИКА</b><small>«Пока мяч в игре — я его достану»</small><i>ЗАЩИТА · НЕВЕРОЯТНЫЙ СЕЙВ</i></button>
      </div>
      <button class="menu-play" id="menu-play">ВЫЙТИ НА ПЛОЩАДКУ <span>→</span></button>
      <div class="menu-foot">УПРАВЛЕНИЕ: ЛЕВЫЙ / ПРАВЫЙ ФЛИППЕР · ЗАРЯД ПУСКА</div>
    </section>
    <section class="intro">
      <div class="eyebrow"><span>01</span> THE COURT IS YOURS</div>
      <h1>OWN THE <em>RALLY.</em></h1>
      <p>Two players. Two playstyles. One legendary court.</p>
    </section>

    <section class="character-select" aria-label="Choose your player">
      <button class="character-card lera selected" data-character="lera" aria-pressed="true">
        <img class="character-art" src="./assets/characters/lera/idle.png" alt="Anime portrait of Lera, number 11" loading="eager" /><span class="card-number">11</span><span class="character-symbol">✦</span>
        <span class="card-bottom"><b>LERA</b><small>MIDDLE BLOCKER · ATTACK</small></span>
        <span class="selected-label">SELECTED</span>
      </button>
      <button class="character-card nika" data-character="nika" aria-pressed="false">
        <img class="character-art" src="./assets/characters/nika/idle.png" alt="Anime portrait of Nika, number 14" loading="eager" /><span class="card-number">14</span><span class="character-symbol">◈</span>
        <span class="card-bottom"><b>NIKA</b><small>LIBERO · DEFENSE</small></span>
        <span class="selected-label">SELECTED</span>
      </button>
    </section>

    <section class="game-layout">
      <div class="game-heading">
        <div><span class="eyebrow">MAIN EVENT</span><h2>NEON <em>COURT</em></h2></div>
        <div class="arena-tag"><span></span> ARENA 01 / INDOOR</div>
      </div>
      <div class="career-bar">
        <div class="career-copy"><span>CAREER MODE</span><b id="career-stage">EXHIBITION MATCH</b><small id="career-objective">Play freely and set a new high score.</small></div>
        <button id="career-toggle" type="button" aria-pressed="false">START CAREER</button>
      </div>
      <div class="machine-wrap">
        <div class="machine-side side-left"><span>ATTACK</span><i>✦</i><span>DEFEND</span></div>
        <div class="machine">
          <div class="machine-hud">
            <div><small>SCORE</small><strong id="score">000000</strong></div>
            <div class="hud-center"><small>RALLY</small><strong id="rally">×1.0</strong></div>
            <div class="hud-right"><small>BALLS</small><strong id="balls">03</strong></div>
          </div>
          <div class="record-line"><span>PERSONAL BEST</span><b id="best-score">000000</b></div>
          <div class="target-progress" aria-label="Target combo progress">
            <span class="target-caption">TARGET BANK</span>
            <div class="target-lamps"><i id="target-lamp-1"></i><i id="target-lamp-2"></i><i id="target-lamp-3"></i></div>
            <b id="target-count">0 / 3</b>
          </div>
          <div class="canvas-frame"><canvas id="game" width="420" height="720" aria-label="Interactive volleyball pinball table"></canvas>
            <div class="launch-hint" id="launch-hint">TAP SERVE TO CONTINUE</div>
            <div class="game-overlay" id="game-overlay">
              <div class="overlay-panel">
                <span class="eyebrow">READY TO PLAY?</span>
                <h3>FIRST <em>SERVE.</em></h3>
                <p>Hold SERVE to pull back the spring plunger, release to launch, then use LEFT and RIGHT flippers.</p>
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
            <button class="serve-key" id="serve">HOLD TO LAUNCH <span>↗</span></button>
            <button class="flipper-key right-key" id="right-flipper">RIGHT <span>▶</span></button>
          </div>
          <button class="special-button" id="special" disabled><span id="special-state">SPIKE</span> <b>USE SPECIAL</b> <kbd>E</kbd></button>
          <button class="pause-button" id="pause-game" type="button" disabled>Ⅱ &nbsp; PAUSE MATCH</button>
        </div>
        <div class="machine-side side-right"><span>COMBO</span><i>✧</i><span>BOOST</span></div>
      </div>
      <div class="mechanic-strip">
        <div><i class="mechanic-icon">✦</i><span><b>SPIKE TARGETS</b><small>Chain three hits</small></span></div>
        <div><i class="mechanic-icon">◈</i><span><b>LIBERO RESCUE</b><small>One clutch save per ball</small></span></div>
        <div><i class="mechanic-icon">⌁</i><span><b>ORBIT RAMP</b><small>Loop for bonus points</small></span></div>
      </div>
    </section>

    <footer><span>VOLLEYBALL PINBALL</span><span>BUILT FOR THE LOVE OF THE GAME <b>✦</b></span></footer>
  </main>
`;

const game = new PinballGame(document.querySelector<HTMLCanvasElement>('#game')!);
const settingsToggle=document.querySelector<HTMLButtonElement>('#settings-toggle')!;
const settingsPanel=document.querySelector<HTMLElement>('#settings-panel')!;
const volumeControl=document.querySelector<HTMLInputElement>('#volume-control')!;
const volumeValue=document.querySelector<HTMLOutputElement>('#volume-value')!;
const reducedMotionControl=document.querySelector<HTMLInputElement>('#reduced-motion')!;
const savedVolume=Math.max(0,Math.min(100,Number(readStored('vp-volume','65'))));
volumeControl.value=String(savedVolume);volumeValue.value=savedVolume+'%';
reducedMotionControl.checked=readStored('vp-reduced-motion','off')==='on';
game.setVolume(savedVolume/100);game.setReducedMotion(reducedMotionControl.checked);document.documentElement.classList.toggle('reduce-motion',reducedMotionControl.checked);
settingsToggle.addEventListener('click',()=>{
  const open=settingsPanel.hidden;
  settingsPanel.hidden=!open;
  settingsToggle.setAttribute('aria-expanded',String(open));
});
volumeControl.addEventListener('input',()=>{
  const value=Number(volumeControl.value);
  volumeValue.value=value+'%';game.setVolume(value/100);
});
reducedMotionControl.addEventListener('change',()=>{game.setReducedMotion(reducedMotionControl.checked);document.documentElement.classList.toggle('reduce-motion',reducedMotionControl.checked);});
const careerToggle=document.querySelector<HTMLButtonElement>('#career-toggle')!;
careerToggle.addEventListener('click',()=>{
  const enabled=careerToggle.getAttribute('aria-pressed')!=='true';
  selectedMode=enabled?'career':'arcade';
  writeStored('vp-mode',selectedMode);
  document.querySelectorAll<HTMLButtonElement>('.mode-card').forEach(button=>{
    const active=button.dataset.mode===selectedMode;
    button.classList.toggle('selected',active);
    button.setAttribute('aria-pressed',String(active));
  });
  careerToggle.setAttribute('aria-pressed',String(enabled));
  careerToggle.textContent=enabled?'CAREER ACTIVE':'START CAREER';
  careerToggle.classList.toggle('active',enabled);
  game.setCareerMode(enabled);
});
let selected: 'lera' | 'nika' = readStored('vp-character','lera') === 'nika' ? 'nika' : 'lera';
 game.setCharacter(selected);
const cards = [...document.querySelectorAll<HTMLButtonElement>('.character-card')];
cards.forEach(card=>{const active=card.dataset.character===selected;card.classList.toggle('selected',active);card.setAttribute('aria-pressed',String(active));});
document.querySelector('#power-name')!.textContent=selected==='lera'?'SPIKE DRIVE':'LIBERO SAVE';
cards.forEach(card => card.addEventListener('click', () => {
  selected = card.dataset.character as 'lera' | 'nika';
  writeStored('vp-character',selected);
  cards.forEach(c => {
    const isSelected = c === card;
    c.classList.toggle('selected', isSelected);
    c.setAttribute('aria-pressed', String(isSelected));
  });
  game.setCharacter(selected);
  document.querySelector('#power-name')!.textContent = selected === 'lera' ? 'SPIKE DRIVE' : 'LIBERO SAVE';
}));
let paused=false;
let selectedMode:'arcade'|'career'=readStored('vp-mode','arcade')==='career'?'career':'arcade';
document.querySelectorAll<HTMLButtonElement>('.mode-card').forEach(button=>{const active=button.dataset.mode===selectedMode;button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active));});
const menuScreen=document.querySelector<HTMLElement>('#start-menu')!;
const menuPlayers=[...document.querySelectorAll<HTMLButtonElement>('.menu-player')];
menuPlayers.forEach(button=>{const active=button.dataset.menuCharacter===selected;button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active));});
menuPlayers.forEach(button=>button.addEventListener('click',()=>{
  const who=button.dataset.menuCharacter as 'lera'|'nika';
  menuPlayers.forEach(item=>{const active=item===button;item.classList.toggle('selected',active);item.setAttribute('aria-pressed',String(active));});
  document.querySelector<HTMLButtonElement>('.character-card[data-character="'+who+'"]')?.click();
}));
document.querySelectorAll<HTMLButtonElement>('.mode-card').forEach(button=>button.addEventListener('click',()=>{
  selectedMode=button.dataset.mode as 'arcade'|'career';
  writeStored('vp-mode',selectedMode);
  document.querySelectorAll('.mode-card').forEach(item=>{const active=item===button;item.classList.toggle('selected',active);item.setAttribute('aria-pressed',String(active));});
}));
document.querySelector<HTMLButtonElement>('#menu-play')!.addEventListener('click',()=>{
  document.body.classList.add('match-mode');
  menuScreen.classList.add('menu-hidden');
  document.querySelector('.intro')?.classList.add('menu-hidden');
  document.querySelector('.character-select')?.classList.add('menu-hidden');
  document.querySelector('.game-layout')?.classList.add('game-active');
  document.querySelector('#game-overlay')?.classList.add('hidden');
  const careerEnabled=selectedMode==='career';
  careerToggle.setAttribute('aria-pressed',String(careerEnabled));
  careerToggle.textContent=careerEnabled?'CAREER ACTIVE':'START CAREER';
  careerToggle.classList.toggle('active',careerEnabled);
  game.setCareerMode(careerEnabled);
  game.start();
  game.refreshLayout();
  document.querySelector<HTMLButtonElement>('#pause-game')!.disabled=false;
});
document.querySelector<HTMLButtonElement>('#back-menu')!.addEventListener('click',()=>{
  game.stop();paused=false;
  document.body.classList.remove('match-mode');
  menuScreen.classList.remove('menu-hidden');
  document.querySelector('.intro')?.classList.remove('menu-hidden');
  document.querySelector('.character-select')?.classList.remove('menu-hidden');
  document.querySelector('.game-layout')?.classList.remove('game-active');
  document.querySelector('#game-overlay')?.classList.add('hidden');
  pauseButton.disabled=true;
});
const overlay=document.querySelector<HTMLDivElement>('#game-overlay')!;
const overlayTitle=overlay.querySelector('h3')!;
const overlayCopy=overlay.querySelector('p')!;
const startButton=document.querySelector<HTMLButtonElement>('#start-game')!;
const pauseButton=document.querySelector<HTMLButtonElement>('#pause-game')!;
document.querySelector('#start-game')!.addEventListener('click', () => {
  overlay.classList.add('hidden');
  if(paused){game.togglePause();paused=false;pauseButton.textContent='Ⅱ  PAUSE MATCH';overlayTitle.innerHTML='FIRST <em>SERVE.</em>';overlayCopy.textContent='Hold SERVE to launch. Touch the left half of the playfield for the left flipper and the right half for the right flipper.';startButton.textContent='START MATCH →';}
  else {
    overlayTitle.innerHTML='FIRST <em>SERVE.</em>';
    overlayCopy.textContent='Hold SERVE to pull back the spring plunger, release to launch, then use LEFT and RIGHT flippers.';
    startButton.textContent='START MATCH →';
    game.start();game.refreshLayout();pauseButton.disabled=false;pauseButton.textContent='Ⅱ  PAUSE MATCH';
  }
});
pauseButton.addEventListener('click',()=>{
  if(pauseButton.disabled)return;
  paused=game.togglePause();
  if(paused){
    overlayTitle.innerHTML='MATCH <em>PAUSED.</em>';
    overlayCopy.textContent='Your table is waiting. Resume when you are ready.';
    startButton.textContent='RESUME MATCH →';
    overlay.classList.remove('hidden');
    pauseButton.textContent='▶  RESUME';
  }else{
    overlay.classList.add('hidden');
    pauseButton.textContent='Ⅱ  PAUSE MATCH';
  }
});
const serveButton=document.querySelector<HTMLButtonElement>('#serve')!;
serveButton.addEventListener('pointerdown',event=>{
  event.preventDefault();
  serveButton.setPointerCapture(event.pointerId);
  game.setPlunger(true);
});
const releasePlunger=()=>game.setPlunger(false);
serveButton.addEventListener('pointerup',releasePlunger);
serveButton.addEventListener('pointercancel',()=>game.cancelPlunger());
serveButton.addEventListener('lostpointercapture',()=>game.cancelPlunger());
document.querySelector('#special')!.addEventListener('click', () => game.activateSpecial());

const bindFlipper = (id: string, side: 'left'|'right') => {
  const button = document.querySelector<HTMLButtonElement>(id)!;
  const release = () => game.setFlipper(side, false);
  button.addEventListener('pointerdown', e => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    game.setFlipper(side, true);
  });
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
};
bindFlipper('#left-flipper', 'left');
bindFlipper('#right-flipper', 'right');

// Direct touch controls on the playfield: left half = left flipper,
// right half = right flipper. Pointer IDs allow both flippers to be held
// simultaneously and ensure a finger leaving the canvas releases cleanly.
const playfield = document.querySelector<HTMLCanvasElement>('#game')!;
const screenTouches = new Map<number, 'left'|'right'>();
const releaseScreenTouch = (pointerId:number) => {
  const side=screenTouches.get(pointerId);
  if(!side)return;
  screenTouches.delete(pointerId);
  game.setFlipper(side,[...screenTouches.values()].includes(side));
};
playfield.addEventListener('pointerdown', event => {
  if(event.pointerType==='mouse' && event.button!==0)return;
  event.preventDefault();
  const rect=playfield.getBoundingClientRect();
  const side: 'left'|'right'=event.clientX<rect.left+rect.width/2?'left':'right';
  screenTouches.set(event.pointerId,side);
  try{playfield.setPointerCapture(event.pointerId);}catch{/* Pointer may already be cancelled. */}
  game.setFlipper(side,true);
});
playfield.addEventListener('pointerup', event => releaseScreenTouch(event.pointerId));
playfield.addEventListener('pointercancel', event => releaseScreenTouch(event.pointerId));
playfield.addEventListener('lostpointercapture', event => releaseScreenTouch(event.pointerId));

// Never leave a flipper or plunger held if iOS interrupts the page or app focus.
const releaseAllControls=()=>{
  // Clear captured touch IDs as well as releasing the flippers. iOS can suspend
  // the page without delivering pointerup; stale IDs must never keep a side held.
  screenTouches.clear();
  game.cancelInputs();
};
window.addEventListener('blur',releaseAllControls);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)releaseAllControls();
});

const soundButton=document.querySelector<HTMLButtonElement>('#sound-toggle')!;
const initiallyMuted=readStored('vp-sound','on')==='off';
soundButton.classList.toggle('muted',initiallyMuted);
soundButton.textContent=initiallyMuted?'♪':'♫';
soundButton.setAttribute('aria-pressed',String(!initiallyMuted));
soundButton.addEventListener('click', e => {
  const button = e.currentTarget as HTMLButtonElement;
  const enabled = game.toggleSound();
  button.classList.toggle('muted', !enabled);
  button.textContent = enabled ? '♫' : '♪';
  button.setAttribute('aria-label', enabled ? 'Mute sound' : 'Enable sound');
  button.setAttribute('aria-pressed',String(enabled));
});
window.addEventListener('keydown', e => {
  if(e.code==='F3'){e.preventDefault();const enabled=game.toggleDebugOverlay();console.info('Pinball debug overlay',enabled?'enabled':'disabled');}
  if(['ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') game.setFlipper('left', true);
  if (e.code === 'ArrowRight' || e.code === 'KeyD') game.setFlipper('right', true);
  if (e.code === 'Space') { e.preventDefault(); if(!e.repeat) game.setPlunger(true); }
  if (e.code === 'KeyE') game.activateSpecial();
  if (e.code === 'KeyP' && !e.repeat && !pauseButton.disabled) pauseButton.click();
});
window.addEventListener('keyup', e => {
  if (e.code === 'Space') game.setPlunger(false);
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') game.setFlipper('left', false);
  if (e.code === 'ArrowRight' || e.code === 'KeyD') game.setFlipper('right', false);
});
// Backgrounding pauses the match; releaseAllControls above owns all held-input cleanup.
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&!paused&&!pauseButton.disabled){
    paused=game.togglePause();
    if(paused){
      overlayTitle.innerHTML='MATCH <em>PAUSED.</em>';
      overlayCopy.textContent='Match paused while the game was in the background.';
      startButton.textContent='RESUME MATCH →';
      overlay.classList.remove('hidden');
      pauseButton.textContent='▶  RESUME';
    }
  }
});


// Restrict game gesture suppression to the cabinet. Menus and settings remain
// selectable and retain normal browser context-menu behaviour.
const isCabinetInteraction=(target:EventTarget|null)=>target instanceof Element &&
  Boolean(target.closest('#game,.touch-controls,.cabinet,.game-stage'));
document.addEventListener('contextmenu',event=>{if(isCabinetInteraction(event.target))event.preventDefault();});
document.addEventListener('selectstart',event=>{if(isCabinetInteraction(event.target))event.preventDefault();});
document.addEventListener('dragstart',event=>{if(isCabinetInteraction(event.target))event.preventDefault();});
document.addEventListener('gesturestart',event=>{if(isCabinetInteraction(event.target))event.preventDefault();},{passive:false});
document.addEventListener('gesturechange',event=>{if(isCabinetInteraction(event.target))event.preventDefault();},{passive:false});
document.addEventListener('gestureend',event=>{if(isCabinetInteraction(event.target))event.preventDefault();},{passive:false});

let lastCabinetTouchEnd = 0;
document.addEventListener('touchend', event => {
  if(!isCabinetInteraction(event.target))return;
  const now = Date.now();
  // iOS Safari's legacy double-tap page zoom is suppressed only on the cabinet.
  if (now - lastCabinetTouchEnd <= 320) event.preventDefault();
  lastCabinetTouchEnd = now;
}, { passive: false });

document.addEventListener('touchmove', event => {
  // Pinch gestures are blocked only while interacting with the actual game cabinet.
  if (event.touches.length > 1 && isCabinetInteraction(event.target)) event.preventDefault();
}, { passive: false });

if('serviceWorker' in navigator){
  window.addEventListener('load',()=>{
    navigator.serviceWorker.register('./sw.js').catch(error=>console.warn('Offline support unavailable',error));
  });
}
