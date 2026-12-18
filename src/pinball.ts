import { readStored, writeStored } from './storage.mjs';
import { closestPointOnSegment, clampVectorMagnitude } from './physics-core.mjs';
type Character = 'lera' | 'nika';
const storedNumber=(key:string,fallback:number)=>{const value=Number(readStored(key,String(fallback)));return Number.isFinite(value)?value:fallback;};
const reactSafeGlow=(who:Character,lera:number,nika:number)=>who==='lera'?8+lera*12:8+nika*12;
type Vec = { x: number; y: number };
type Bumper = { x: number; y: number; r: number; label: string; type: 'attack'|'save'|'combo'; pulse: number; lock: number };
type Particle = {x:number;y:number;vx:number;vy:number;life:number;max:number;size:number;color:string;ring?:boolean;streak?:boolean;ray?:boolean};
type StandupTarget = {x:number;y:number;label:string;down:number;cooldown:number};

export class PinballGame {
  private canvas: HTMLCanvasElement;
  private arenaImage = new Image();
  private volleyballImage = new Image();
  private leraImage = new Image();
  private nikaImage = new Image();
  private pinballAssets: Record<'attack'|'save'|'combo'|'target'|'flipper'|'shooter'|'net'|'orbit'|'sling'|'inlane'|'plunger'|'apron'|'sideRails'|'court'|'targetBank'|'plinth'|'hud',HTMLImageElement> = {attack:new Image(),save:new Image(),combo:new Image(),target:new Image(),flipper:new Image(),shooter:new Image(),net:new Image(),orbit:new Image(),sling:new Image(),inlane:new Image(),plunger:new Image(),apron:new Image(),sideRails:new Image(),court:new Image(),targetBank:new Image(),plinth:new Image(),hud:new Image()};
  private poseCurrent: 'idle'|'run'|'receive'|'jump' = 'idle';
  private posePrevious: 'idle'|'run'|'receive'|'jump' = 'idle';
  private poseBlend = 1;
  private poseImages: Record<Character, Record<'idle'|'run'|'receive'|'jump', HTMLImageElement>> = {
    lera: {idle:new Image(),run:new Image(),receive:new Image(),jump:new Image()},
    nika: {idle:new Image(),run:new Image(),receive:new Image(),jump:new Image()}
  };
  private arenaReady = false;
  private ctx: CanvasRenderingContext2D;
  private resizeObserver: ResizeObserver | null = null;
  private width = 420;
  private height = 720;
  private ball: Vec = { x: 378, y: 602 };
  private ballAngle = 0;
  private velocity: Vec = { x: 0, y: 0 };
  private active = false;
  private running = false;
  private paused = false;
  private character: Character = 'lera';
  private left = false;
  private right = false;
  private leftAnim = 0;
  private rightAnim = 0;
  private score = 0;
  private best = Math.max(0,storedNumber('vp-best',0));
  private power = 0;
  private rally = 1;
  private balls = 3;
  private targets = 0;
  private bankProgress = 0;
  private careerMode = false;
  private careerLevel = Math.max(1,Math.min(6,Math.floor(storedNumber('vp-career-level',1)||1)));
  private careerBanks = 0;
  private readonly careerGoals = [
    {score:6500,banks:1,name:'FIRST RALLY'},
    {score:12000,banks:1,name:'TARGET HUNTER'},
    {score:19000,banks:2,name:'ORBIT MASTER'},
    {score:28000,banks:2,name:'ACE MACHINE'},
    {score:40000,banks:3,name:'CHAMPION COURT'}
  ];
  private nikaRescueReady = true;
  private rampCooldown = 0;
  private rampRide = 0;
  private netCooldown = 0;
  private netShake = 0;
  private leftHitCooldown = 0;
  private rightHitCooldown = 0;
  private leftSlingCooldown = 0;
  private rightSlingCooldown = 0;
  private lastTime = 0;
  private accumulator = 0;
  private leftAngularVelocity = 0;
  private rightAngularVelocity = 0;
  private plungerHeld = false;
  private plungerCharge = 0;
  private guidedLaunch = false;
  private guidedLaunchSpeed = 0;
  private particles: Particle[] = [];
  private trail: Vec[] = [];
  private toastTimer = 0;
  private specialFlash = 0;
  private specialFlashColor = '#ff527d';
  private characterReact = 0;
  private characterReactSide = 0;
  private leraReact = 0;
  private nikaReact = 0;
  private soundEnabled = readStored('vp-sound','on') !== 'off';
  private volume = Math.max(0,Math.min(1,storedNumber('vp-volume',0.65)));
  private reducedMotion = readStored('vp-reduced-motion','off') === 'on';
  private debugOverlay = false;
  private audio: AudioContext | null = null;
  private readonly colors = { pink:'#ff527d', cyan:'#5ae9f5', gold:'#ffd77a' };
  private bankTargets: StandupTarget[] = [
    {x:145,y:132,label:'ACE',down:0,cooldown:0},
    {x:210,y:118,label:'BLOCK',down:0,cooldown:0},
    {x:275,y:132,label:'DIG',down:0,cooldown:0}
  ];
  private bumpers: Bumper[] = [
    {x:116,y:198,r:37,label:'SPIKE',type:'attack',pulse:0,lock:0},
    {x:304,y:198,r:37,label:'SAVE',type:'save',pulse:0,lock:0},
    {x:210,y:322,r:43,label:'RALLY',type:'combo',pulse:0,lock:0},
    {x:104,y:420,r:26,label:'RECEIVE',type:'save',pulse:0,lock:0},
    {x:316,y:420,r:26,label:'DIVE',type:'save',pulse:0,lock:0}
  ];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D is not supported');
    this.ctx = context;
    this.arenaImage.onload = () => { this.arenaReady = true; this.draw(); };
    this.arenaImage.onerror = () => { this.arenaReady = false; this.draw(); };
    this.arenaImage.src = './arena-bg.png';
    this.volleyballImage.onload = () => this.draw();
    this.volleyballImage.onerror = () => this.draw(); 
    this.volleyballImage.src = './volleyball.png';
    const assetRoot='./assets/pinball/';
    this.pinballAssets.attack.src=assetRoot+'bumper-attack.png';this.pinballAssets.save.src=assetRoot+'bumper-save.png';this.pinballAssets.combo.src=assetRoot+'bumper-combo.png';
    this.pinballAssets.target.src=assetRoot+'target.png';this.pinballAssets.flipper.src=assetRoot+'flipper.png';this.pinballAssets.shooter.src=assetRoot+'shooter-rail.png';this.pinballAssets.net.src=assetRoot+'net-hd.png';this.pinballAssets.orbit.src=assetRoot+'orbit-ramp-hd.png';this.pinballAssets.sling.src=assetRoot+'slingshot-hd.png';this.pinballAssets.inlane.src=assetRoot+'inlane-rails-hd.png';this.pinballAssets.plunger.src=assetRoot+'plunger-hd.png';this.pinballAssets.apron.src=assetRoot+'drain-apron-hd.png';this.pinballAssets.sideRails.src=assetRoot+'cabinet-side-rails-hd.png';this.pinballAssets.court.src=assetRoot+'playfield-markings-hd.png';this.pinballAssets.targetBank.src=assetRoot+'target-bank-hd.png';this.pinballAssets.plinth.src=assetRoot+'athlete-plinth-hd.png';this.pinballAssets.hud.src=assetRoot+'backglass-hud-hd.png';
    for(const asset of Object.values(this.pinballAssets))asset.onload=()=>this.draw();
    this.leraImage.onload=()=>this.draw();this.leraImage.src='./assets/characters/lera/idle.png';
    this.nikaImage.onload=()=>this.draw();this.nikaImage.src='./assets/characters/nika/idle.png';
    for(const who of ['lera','nika'] as const){
      const folder='./assets/characters/'+who+'/';
      const poses=this.poseImages[who];
      poses.idle.src=folder+'idle.png';
      poses.run.src=folder+'run.png';
      poses.receive.src=folder+'receive-wide.png';
      poses.jump.src=folder+'jump-block.png';
      for(const img of Object.values(poses))img.onload=()=>this.draw();
    }
    this.resize();
    window.addEventListener('resize', this.resize);
    if(typeof ResizeObserver!=='undefined'){
      this.resizeObserver=new ResizeObserver(()=>this.resize());
      this.resizeObserver.observe(this.canvas);
    }
    this.updateHud();
    this.draw();
    requestAnimationFrame(this.loop);
  }

  setVolume(value:number) {
    this.volume=Math.max(0,Math.min(1,value));
    writeStored('vp-volume',this.volume);
  }

  setReducedMotion(enabled:boolean) {
    this.reducedMotion=enabled;
    writeStored('vp-reduced-motion',enabled?'on':'off');
  }

  toggleDebugOverlay() {
    this.debugOverlay=!this.debugOverlay;
    this.draw();
    return this.debugOverlay;
  }

  toggleSound() {
    this.soundEnabled = !this.soundEnabled;
    writeStored('vp-sound',this.soundEnabled?'on':'off');
    if (this.soundEnabled && !this.audio) {
      const AudioContextClass = window.AudioContext;
      if (AudioContextClass) this.audio = new AudioContextClass();
    }
    return this.soundEnabled;
  }

  private tone(frequency:number,duration=.09,wave:OscillatorType='sine',volume=.035) {
    if (!this.soundEnabled) return;
    try {
      if (!this.audio) this.audio = new window.AudioContext();
      if (this.audio.state === 'suspended') void this.audio.resume();
      const oscillator = this.audio.createOscillator();
      const gain = this.audio.createGain();
      oscillator.type = wave;
      oscillator.frequency.setValueAtTime(frequency,this.audio.currentTime);
      gain.gain.setValueAtTime(volume*this.volume,this.audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001,this.audio.currentTime+duration);
      oscillator.connect(gain);gain.connect(this.audio.destination);
      oscillator.start();oscillator.stop(this.audio.currentTime+duration);
    } catch { /* Audio is optional; gameplay must remain available. */ }
  }

  setCharacter(character: Character) {
    if (this.character === character) return;
    this.character = character;
    this.power = Math.max(0, this.power - 10);
    this.nikaRescueReady = true;
    this.updateHud();
    this.draw();
  }

  start() {
    if (!this.running) {
      this.score = 0;
      this.power = 0;
      this.rally = 1;
      this.balls = 3;
      this.targets = 0;
      this.bankProgress = 0;
      this.careerBanks=0;
      this.nikaRescueReady = true;
      for (const bumper of this.bumpers) { bumper.pulse = 0; bumper.lock = 0; }
      for (const target of this.bankTargets) {target.down=0;target.cooldown=0;}
    }
    this.running = true;
    this.paused = false;
    this.active = false;
    this.rampRide = 0;this.rampCooldown=0;this.netCooldown=0;this.netShake=0;
    this.leftHitCooldown=0;this.rightHitCooldown=0;this.leftSlingCooldown=0;this.rightSlingCooldown=0;
    this.left=false;this.right=false;this.leftAnim=0;this.rightAnim=0;
    this.accumulator=0;this.trail=[];this.particles=[];
    this.plungerHeld = false;
    this.ball = {x:365,y:604};
    this.guidedLaunch=false;
    this.guidedLaunchSpeed=0;
    this.velocity = {x:0,y:0};
    this.plungerCharge = 0;
    this.updateHud();
    this.showHint(true);
    this.toast('PULL THE PLUNGER');
  }

  stop() {
    this.running=false;
    this.active=false;
    this.paused=false;
    this.left=false;
    this.right=false;
    this.plungerHeld=false;
    this.guidedLaunch=false;
    this.velocity={x:0,y:0};
    this.trail=[];
    this.particles=[];
    this.updateHud();
    this.draw();
  }

  togglePause() {
    if(!this.running)return false;
    this.paused=!this.paused;
    if(this.paused){this.left=false;this.right=false;this.plungerHeld=false;}
    return this.paused;
  }

  setCareerMode(enabled:boolean) {
    this.careerMode=enabled;
    this.careerBanks=0;
    this.updateHud();
  }

  setPlunger(down:boolean) {
    if (!this.running || this.active || this.paused) return;
    if (down) {
      this.plungerHeld = true;
      return;
    }
    if (!this.plungerHeld) return;
    this.plungerHeld = false;
    this.launch();
  }

  // Interruptions (pointercancel, app switch, lost focus) must never fire a serve.
  cancelInputs() {
    this.left=false;this.right=false;
    this.leftAngularVelocity=0;this.rightAngularVelocity=0;
    this.plungerHeld=false;this.plungerCharge=0;
  }

  cancelPlunger() {
    this.plungerHeld=false;
    this.plungerCharge=0;
  }

  launch() {
    if (this.active || !this.running) return;
    const charge = Math.max(0,Math.min(1,this.plungerCharge));
    this.active = true;
    this.ball = {x:365,y:604};
    this.guidedLaunch=true;
    this.guidedLaunchSpeed=520+charge*240;
    this.velocity={x:0,y:0};
    this.plungerCharge=0;
    this.trail = [];
    this.burst(this.ball.x, this.ball.y, this.accent(), 18);
    this.tone(520 + charge*180,.16,'triangle',.045);
    this.showHint(false);
    this.toast(charge>.75?'FULL POWER SERVE!':'BALL IN PLAY!');
  }

  activateSpecial() {
    if (!this.active || this.paused || this.power < 100) return;
    this.power = 0;
    this.specialFlash = this.reducedMotion ? .18 : .72;
    this.specialFlashColor = this.character === 'lera' ? this.colors.pink : this.colors.cyan;
    this.rally = Math.min(9, this.rally + 1);
    if (this.character === 'lera') {
      const speed = Math.hypot(this.velocity.x, this.velocity.y) || 1;
      this.velocity.x = this.velocity.x / speed * 850;
      this.velocity.y = Math.min(-620, this.velocity.y / speed * 850);
      this.addScore(1800);
      this.burst(this.ball.x, this.ball.y, this.colors.pink, 54);
      this.signatureBurst(this.ball.x,this.ball.y,this.colors.pink,1.25);
      this.tone(880,.28,'sawtooth',.055);
      this.toast('POWER SPIKE!');
    } else {
      this.velocity.y = -Math.max(720, Math.abs(this.velocity.y) * 1.3);
      this.velocity.x *= 1.22;
      this.nikaRescueReady = true;
      this.addScore(1500);
      this.burst(this.ball.x, this.ball.y, this.colors.cyan, 54);
      this.signatureBurst(this.ball.x,this.ball.y,this.colors.cyan,1.25);
      this.tone(660,.32,'triangle',.055);
      this.toast('LIBERO SAVE!');
    }
    this.updateHud();
  }

  setFlipper(side: 'left'|'right', down: boolean) {
    if(this.paused&&down)return;
    if (side === 'left') this.left = down;
    else this.right = down;
  }

  refreshLayout() {
    // The match screen is revealed after construction; wait for iOS layout
    // to commit the visible canvas dimensions before its first match frame.
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      this.resize();
      this.draw();
    }));
  }

  private resize = () => {
    const rect = this.canvas.getBoundingClientRect();
    // The game is created while its parent is hidden in the start menu.
    // Wait until it has real dimensions instead of stretching a 1×1 canvas.
    if(rect.width<2||rect.height<2)return;
    const dpr=Math.min(window.devicePixelRatio||1,3);
    const pixelWidth=Math.max(1,Math.floor(rect.width*dpr));
    const pixelHeight=Math.max(1,Math.floor(rect.height*dpr));
    if(this.canvas.width!==pixelWidth||this.canvas.height!==pixelHeight){
      this.canvas.width=pixelWidth;
      this.canvas.height=pixelHeight;
    }
    this.ctx.setTransform(pixelWidth/420,0,0,pixelHeight/720,0,0);
    this.draw();
  };

  private loop = (time: number) => {
    const frameDt = Math.min((time - (this.lastTime || time)) / 1000, 0.05);
    this.lastTime = time;
    if(this.running && !this.active && this.plungerHeld) this.plungerCharge=Math.min(1,this.plungerCharge+frameDt*0.72);
    if (this.running && this.active && !this.paused) {
      // Fixed-step simulation keeps collisions stable across 60/120/144 Hz displays.
      this.accumulator = Math.min(this.accumulator + frameDt, 0.1);
      // 240 Hz collision sampling reduces tunnelling through narrow targets and rail edges.
      const step = 1 / 240;
      while (this.accumulator >= step && this.running && this.active) {
        this.update(step);
        this.accumulator -= step;
      }
    } else {
      this.accumulator = 0;
    }
    this.draw();
    requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    this.leftHitCooldown = Math.max(0, this.leftHitCooldown - dt);
    this.rightHitCooldown = Math.max(0, this.rightHitCooldown - dt);
    this.leftSlingCooldown = Math.max(0,this.leftSlingCooldown-dt);
    this.rightSlingCooldown = Math.max(0,this.rightSlingCooldown-dt);
    this.rampCooldown = Math.max(0, this.rampCooldown - dt);
    this.netCooldown = Math.max(0, this.netCooldown - dt);
    this.toastTimer = Math.max(0, this.toastTimer - dt);
    this.specialFlash = Math.max(0,this.specialFlash-dt*1.7);
    this.characterReact = Math.max(0,this.characterReact-dt*2.8);
    this.leraReact = Math.max(0,this.leraReact-dt*2.6);
    this.nikaReact = Math.max(0,this.nikaReact-dt*2.6);
    if(this.guidedLaunch){
      this.ball.x=365;
      this.ball.y-=this.guidedLaunchSpeed*dt;
      this.ballAngle+=dt*7;
      this.trail.push({x:this.ball.x,y:this.ball.y});
      if(this.trail.length>10)this.trail.shift();
      if(this.ball.y<=142){
        this.ball.y=142;
        this.guidedLaunch=false;
        this.velocity.x=-210;
        this.velocity.y=-Math.max(300,this.guidedLaunchSpeed*.55);
        this.burst(this.ball.x,this.ball.y,this.colors.gold,16);
        this.tone(760,.12,'triangle',.04);
        this.toast('BALL IN PLAY!');
      }
      this.updateHud();
      return;
    }
    if(this.rampRide>0){
      this.rampRide=Math.max(0,this.rampRide-dt);
      const t=Math.max(0,Math.min(1,1-this.rampRide/.62));
      const u=1-t;
      this.ball.x=u*u*u*355+3*u*u*t*398+3*u*t*t*393+t*t*t*348;
      this.ball.y=u*u*u*492+3*u*u*t*430+3*u*t*t*330+t*t*t*298;
      this.ballAngle+=dt*8;
      this.velocity.x=0;this.velocity.y=0;
      if(this.rampRide===0){
        this.ball.x=348;this.ball.y=298;
        this.velocity.x=-210;this.velocity.y=-330;
        this.addScore(900*this.rally);
        this.power=Math.min(100,this.power+18);
        this.rally=Math.min(9,this.rally+.35);
        this.burst(350,410,this.colors.gold,26);
        this.tone(990,.2,'sine',.05);
        this.toast('ORBIT RAMP!');
      }
      this.updateHud();
      return;
    }
    if (this.toastTimer === 0) document.querySelector('#launch-hint')?.classList.remove('visible');
    const previousLeft = this.leftAnim;
    const previousRight = this.rightAnim;
    this.leftAnim += ((this.left ? 1 : 0) - this.leftAnim) * Math.min(1, dt * 19);
    this.rightAnim += ((this.right ? 1 : 0) - this.rightAnim) * Math.min(1, dt * 19);
    // Convert flipper animation into angular velocity for physically meaningful hits.
    this.leftAngularVelocity = (-0.42 * (this.leftAnim - previousLeft)) / dt;
    this.rightAngularVelocity = (0.42 * (this.rightAnim - previousRight)) / dt;

    this.netShake=Math.max(0,this.netShake-dt*2.8);
    this.velocity.y += 690 * dt;
    this.ball.x += this.velocity.x * dt;
    // Smoothly crossfade authored character poses instead of popping between sprites.
    let nextPose:'idle'|'run'|'receive'|'jump'='idle';
    if(this.ball.y>470)nextPose='receive';
    else if(this.ball.y>245&&this.ball.y<355&&this.velocity.y<80)nextPose='jump';
    else if(Math.abs(this.velocity.x)>260)nextPose='run';
    if(nextPose!==this.poseCurrent){this.posePrevious=this.poseCurrent;this.poseCurrent=nextPose;this.poseBlend=0;}
    this.poseBlend=Math.min(1,this.poseBlend+dt*9);
    this.ball.y += this.velocity.y * dt;
    this.ballAngle += Math.hypot(this.velocity.x,this.velocity.y) * dt / 12;

    // Side rails and upper rail.
    if (this.ball.x < 42) { this.ball.x = 42; this.velocity.x = Math.abs(this.velocity.x) * .86; this.burst(42,this.ball.y,this.accent(),5); }
    if (this.ball.x > 378) { this.ball.x = 378; this.velocity.x = -Math.abs(this.velocity.x) * .86; this.burst(378,this.ball.y,this.accent(),5); }
    if (this.ball.y < 101) { this.ball.y = 101; this.velocity.y = Math.abs(this.velocity.y) * .82; }

    // Volleyball net: a timed block rebound, not a decorative line.
    if (this.netCooldown <= 0 && this.ball.y > 260 && this.ball.y < 286 && this.ball.x > 67 && this.ball.x < 353 && Math.abs(this.velocity.y) > 90) {
      this.ball.y = this.velocity.y > 0 ? 287 : 259;
      this.velocity.y = -this.velocity.y * (this.character === 'lera' ? 1.18 : .96);
      this.velocity.x += (this.ball.x - 210) * .7;
      this.netCooldown = .42;
      this.netShake = 1;
      const netSpecialist=this.ball.y<275;
      this.addScore(netSpecialist ? 360 : 300);
      this.power = Math.min(100, this.power + (netSpecialist ? 14 : 11));
      if(netSpecialist)this.leraReact=1;else this.nikaReact=1;
      this.rally = Math.min(9, this.rally + .18);
      this.burst(this.ball.x, 274, this.character === 'lera' ? this.colors.pink : this.colors.cyan, 16);
      this.toast(this.character === 'lera' ? 'IRON BLOCK!' : 'SOFT TOUCH!');
    }

    // Bumpers with per-target lockout to prevent score farming while overlapping.
    for (const b of this.bumpers) {
      b.pulse = Math.max(0, b.pulse - dt * 3.2);
      b.lock = Math.max(0, b.lock - dt);
      const dx = this.ball.x - b.x, dy = this.ball.y - b.y;
      const distance = Math.hypot(dx, dy);
      const min = b.r + 10;
      if (distance < min && distance > 0) {
        const nx = dx / distance, ny = dy / distance;
        this.ball.x = b.x + nx * min;
        this.ball.y = b.y + ny * min;
        const dot = this.velocity.x * nx + this.velocity.y * ny;
        if (dot < 0) {
          const specialist = (b.type === 'attack' && b.y < 300) || (b.type === 'save' && b.y >= 300);
          const restitution = specialist ? 1.62 : 1.28;
          this.velocity.x -= (1 + restitution) * dot * nx;
          this.velocity.y -= (1 + restitution) * dot * ny;
          this.velocity.x *= 1.035;
          this.velocity.y *= 1.035;
          if (b.lock <= 0) this.hitBumper(b);
        }
      }
    }

    // Stand-up target bank: target faces remain solid even during score lockout.
    // Cooldown suppresses repeat awards, never the physical collision surface.
    for(const target of this.bankTargets){
      target.cooldown=Math.max(0,target.cooldown-dt);
      target.down=Math.max(0,target.down-dt);
      const dx=this.ball.x-target.x,dy=this.ball.y-target.y;
      if(Math.abs(dx)<17 && Math.abs(dy)<12){
        if(Math.abs(this.velocity.y)>=Math.abs(this.velocity.x)){
          const normal=dy<0?-1:1;
          this.ball.y=target.y+normal*12;
          if(this.velocity.y*normal<0)this.velocity.y=-this.velocity.y*.9;
        }else{
          const normal=dx<0?-1:1;
          this.ball.x=target.x+normal*17;
          if(this.velocity.x*normal<0)this.velocity.x=-this.velocity.x*.88;
        }
        if(target.cooldown>0)continue;
        target.down=.34;target.cooldown=1.1;
        this.specialFlash=Math.max(this.specialFlash,this.reducedMotion?.06:.14);this.specialFlashColor=this.colors.gold;
        this.signatureBurst(target.x,target.y,this.colors.gold,.68);
        this.addScore(650*this.rally);this.power=Math.min(100,this.power+12);
        this.leraReact=1;
        this.rally=Math.min(9,this.rally+.22);this.bankProgress++;
        this.burst(target.x,target.y,this.colors.gold,18);this.tone(820,.12,'triangle',.04);
        this.toast(target.label+' TARGET!');
        if(this.bankProgress>=3){this.bankProgress=0;this.careerBanks++;this.specialFlash=this.reducedMotion?.12:.42;this.specialFlashColor=this.colors.gold;this.signatureBurst(210,145,this.colors.gold,1.35);this.addScore(1800);this.power=Math.min(100,this.power+18);this.rally=Math.min(9,this.rally+.5);this.toast('TARGET BANK COMPLETE!');}
      }
    }

    // Flipper collision uses segment distance and only scores on a real impact.
    const leftBlade = this.flipperGeometry('left', this.leftAnim);
    const rightBlade = this.flipperGeometry('right', this.rightAnim);
    this.collideFlipper(96,620,leftBlade.x,leftBlade.y,leftBlade.angle,this.leftAngularVelocity,this.leftHitCooldown,'left');
    this.collideFlipper(324,620,rightBlade.x,rightBlade.y,rightBlade.angle,this.rightAngularVelocity,this.rightHitCooldown,'right');

    // Triangular rubber slingshots use segment collision, not a proximity score trigger.
    this.collideSling(54,520,96,585,'left');
    this.collideSling(366,520,324,585,'right');

    // Orbit ramp entry switch: only a genuine upward-moving lane shot can enter.
    // The ball then travels along the visible wireform before being returned to play.
    if(this.rampCooldown<=0 && this.ball.x>352 && this.ball.y>330 && this.ball.y<505 && this.velocity.y< -80){
      this.rampCooldown=2.2;
      this.rampRide=.62;
      this.velocity.x=0;this.velocity.y=0;
      this.burst(355,this.ball.y,this.colors.gold,10);
      this.tone(620,.08,'triangle',.035);
      this.toast('ORBIT ENTRY!');
    }

    // Nika's libero instinct: one automatic save per ball, then the ultimate can recharge it.
    if (this.character === 'nika' && this.nikaRescueReady && this.ball.y > 642 && this.power >= 25) {
      this.nikaRescueReady = false;
      this.power = Math.max(0, this.power - 25);
      this.ball.y = 625;
      this.velocity.y = -690;
      this.velocity.x = this.ball.x < 210 ? 230 : -230;
      this.addScore(1200);
      this.rally = Math.min(9, this.rally + .6);
      this.burst(this.ball.x,this.ball.y,this.colors.cyan,36);
      this.tone(760,.22,'triangle',.05);
      this.toast('LIBERO RESCUE!');
    }

    // Global speed governor keeps high-energy pinball shots controllable and prevents tunnelling.
    const limited=clampVectorMagnitude(this.velocity.x,this.velocity.y,860);
    this.velocity.x=limited.x;this.velocity.y=limited.y;

    for (const p of this.particles) {
      if(p.ring){p.size+=dt*175;}else{p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 150 * dt;}
      p.life -= dt; if(this.reducedMotion)p.life-=dt*.7;
    }
    this.particles = this.particles.filter(p => p.life > 0);
    this.trail.push({x:this.ball.x,y:this.ball.y});
    if (this.trail.length > 10) this.trail.shift();

    // Lower return guides funnel side-lane shots back toward the flippers.
    // Only the narrow center drain between the flipper tips can consume a ball.
    if(this.ball.y>648){
      if(this.ball.x<174){
        this.ball.x=174;
        this.velocity.x=Math.max(110,Math.abs(this.velocity.x)*.72);
        this.velocity.y*=.9;
      }else if(this.ball.x>246){
        this.ball.x=246;
        this.velocity.x=-Math.max(110,Math.abs(this.velocity.x)*.72);
        this.velocity.y*=.9;
      }
    }
    if(this.ball.y>690 && this.ball.x>=174 && this.ball.x<=246) this.loseBall();
    this.updateHud();
  }

  private collideSling(x1:number,y1:number,x2:number,y2:number,side:'left'|'right') {
    const closest=closestPointOnSegment(this.ball.x,this.ball.y,x1,y1,x2,y2);
    const px=closest.x,py=closest.y,ox=this.ball.x-px,oy=this.ball.y-py;
    const dist=Math.hypot(ox,oy),radius=12;
    const cooldown=side==='left'?this.leftSlingCooldown:this.rightSlingCooldown;
    if(dist>=radius||dist===0)return;
    let nx=ox/dist,ny=oy/dist;
    // Orient the normal toward the playfield so the rubber cannot pull the ball outward.
    if(side==='left'&&nx<0){nx=-nx;ny=-ny;}
    if(side==='right'&&nx>0){nx=-nx;ny=-ny;}
    this.ball.x=px+nx*radius;this.ball.y=py+ny*radius;
    const approach=this.velocity.x*nx+this.velocity.y*ny;
    if(approach>=0)return;
    const kick=-(1+1.12)*approach;
    this.velocity.x+=kick*nx;this.velocity.y+=kick*ny;
    // The contact impulse already supplies the energy; avoid an arbitrary global speed boost.
    if(cooldown>0)return;
    if(side==='left')this.leftSlingCooldown=.22;else this.rightSlingCooldown=.22;
    this.addScore(180);this.power=Math.min(100,this.power+5);
    this.burst(px,py,this.accent(),13);this.tone(390,.08,'square',.03);
    this.toast('SLINGSHOT!');
  }

  private collideFlipper(
    x1:number,y1:number,x2:number,y2:number,angle:number,angularVelocity:number,
    cooldown:number,side:'left'|'right'
  ) {
    const closest=closestPointOnSegment(this.ball.x,this.ball.y,x1,y1,x2,y2);
    const px=closest.x, py=closest.y;
    const ox=this.ball.x-px, oy=this.ball.y-py;
    const distance=Math.hypot(ox,oy);
    const contactRadius=17;
    if(distance>=contactRadius || distance===0) return;

    const nx=ox/distance, ny=oy/distance;
    // The flipper surface velocity is tangent to its rotation around the pivot.
    const rx=px-x1, ry=py-y1;
    const surfaceVx=-angularVelocity*ry;
    const surfaceVy= angularVelocity*rx;
    const relativeVx=this.velocity.x-surfaceVx;
    const relativeVy=this.velocity.y-surfaceVy;
    const normalSpeed=relativeVx*nx+relativeVy*ny;
    this.ball.x=px+nx*contactRadius;
    this.ball.y=py+ny*contactRadius;
    // Hit cooldown throttles awards only. The moving flipper remains a solid surface
    // and must still return an approaching ball while its score lamp is cooling down.
    if(normalSpeed>=0) return;

    const pressed=side==='left'?this.left:this.right;
    const restitution=pressed?0.78:0.68;
    const impulse=-(1+restitution)*normalSpeed;
    this.velocity.x+=impulse*nx;
    this.velocity.y+=impulse*ny;

    // A small tangential transfer makes the rising bat impart a real pinball-style kick.
    const tangentX=-ny, tangentY=nx;
    const tangentSpeed=relativeVx*tangentX+relativeVy*tangentY;
    const tangentImpulse=Math.max(-55,Math.min(55,-tangentSpeed*0.07));
    this.velocity.x+=tangentImpulse*tangentX;
    this.velocity.y+=tangentImpulse*tangentY;
    const speed=Math.hypot(this.velocity.x,this.velocity.y);
    if(speed>1050){this.velocity.x*=1050/speed;this.velocity.y*=1050/speed;}

    if(cooldown>0)return;
    if(side==='left') this.leftHitCooldown=.14; else this.rightHitCooldown=.14;
    this.addScore(pressed?180:90);
    this.power=Math.min(100,this.power+12);
    this.nikaReact=Math.max(this.nikaReact,.55);
    this.rally=Math.min(9,this.rally+.12);
    this.burst(this.ball.x,this.ball.y,this.accent(),pressed?16:9);
    this.tone(pressed?480:340,.07,'square',.025);
    if(pressed) this.toast('NIKA SAVE!');
  }

  private hitBumper(b:Bumper) {
    b.pulse=1; b.lock=.34;
    // Upper attack bumpers belong to Lera; lower defensive bumpers belong to Nika.
    const specialist=(b.type==='attack'&&b.y<300)||(b.type==='save'&&b.y>=300);
    const base=b.type==='combo'?520:280;
    this.addScore(Math.round(base*this.rally*(specialist?1.85:1)));
    this.rally=Math.min(9,this.rally+(specialist ? .28 : .14));
    this.power=Math.min(100,this.power+(specialist?19:10));
    const color=b.type==='attack'?this.colors.pink:b.type==='save'?this.colors.cyan:this.colors.gold;
    this.characterReact=1;this.characterReactSide=b.type==='attack'?-1:b.type==='save'?1:0;
    if(b.type==='attack')this.leraReact=1;else if(b.type==='save')this.nikaReact=1;
    this.specialFlash=Math.max(this.specialFlash,this.reducedMotion?.08:.2);this.specialFlashColor=color;
    this.burst(b.x,b.y,color,22);
    this.tone(specialist?740:440,.11,'triangle',.04);
    if(b.type!=='combo') {
      this.targets++;
      if(this.targets>=3) {
        this.targets=0;
        this.rally=Math.min(9,this.rally+.75);
        this.power=Math.min(100,this.power+14);
        this.addScore(1400);
        this.toast('3 TARGET COMBO!');
        this.specialFlash=this.reducedMotion?.12:.38;this.specialFlashColor=this.colors.gold;
        this.characterReact=1;this.characterReactSide=0;this.leraReact=Math.max(this.leraReact,.7);this.nikaReact=Math.max(this.nikaReact,.7);
        this.burst(210,310,this.colors.gold,34);
        this.signatureBurst(210,310,this.colors.gold,1);
      }
    }
    if(this.power>=100) this.toast('SPECIAL READY!');
  }

  private loseBall() {
    this.active=false;
    this.paused=false;
    this.rampRide=0;
    this.balls--;
    this.rally=1;
    this.targets=0;
    this.bankProgress=0;
    if(this.balls<=0) {
      this.running=false;
      this.balls=3;
      this.best=Math.max(this.best,this.score);
      writeStored('vp-best',this.best);
      let careerWon=false;
      if(this.careerMode){
        const goal=this.careerGoals[Math.max(0,Math.min(this.careerGoals.length-1,this.careerLevel-1))];
        careerWon=this.score>=goal.score&&this.careerBanks>=goal.banks;
        if(careerWon){
          this.careerLevel=Math.min(this.careerGoals.length+1,this.careerLevel+1);
          writeStored('vp-career-level',this.careerLevel);
        }
      }
      this.toast(careerWon?'CAREER STAGE CLEARED!':'MATCH OVER');
      document.querySelector('#game-overlay')?.classList.remove('hidden');
      const title=document.querySelector('#game-overlay h3');
      const copy=document.querySelector('#game-overlay p');
      if(title)title.innerHTML='MATCH <em>OVER.</em>';
      if(copy)copy.textContent=careerWon?'Stage cleared! Final score: '+this.score.toLocaleString()+'. The next career challenge is unlocked.':'Final score: '+this.score.toLocaleString()+' points.'+(this.careerMode?' Career objective not yet complete.':' Ready for another rally?');
      const pause=document.querySelector<HTMLButtonElement>('#pause-game');
      if(pause)pause.disabled=true;
      const start=document.querySelector<HTMLButtonElement>('#start-game');
      if(start) start.textContent='PLAY AGAIN →';
    } else {
      this.nikaRescueReady=true;
      this.toast('NEXT SERVE!');
      this.showHint(true);
    }
    this.updateHud();
  }

  private addScore(value:number) { this.score+=Math.max(0,Math.round(value)); }

  private updateHud() {
    const set=(id:string,value:string)=>{const el=document.querySelector(id);if(el)el.textContent=value;};
    set('#score',String(this.score).padStart(6,'0'));
    set('#rally','×'+this.rally.toFixed(1));
    set('#balls',String(this.balls).padStart(2,'0'));
    set('#power-value',Math.floor(this.power)+'%');
    const fill=document.querySelector<HTMLElement>('#power-fill');
    if(fill)fill.style.width=this.power+'%';
    set('#best-score',String(this.best).padStart(6,'0'));
    const stage=Math.max(1,Math.min(this.careerGoals.length,this.careerLevel));
    const goal=this.careerGoals[stage-1];
    set('#career-stage',this.careerMode?'STAGE '+String(stage).padStart(2,'0')+' · '+goal.name:(this.careerLevel>this.careerGoals.length?'CAREER COMPLETE':'EXHIBITION MATCH'));
    set('#career-objective',this.careerMode?'Score '+goal.score.toLocaleString()+' pts · complete '+goal.banks+' target bank'+(goal.banks===1?'':'s'):'Play freely and set a new high score.');
    set('#target-count',String(this.bankProgress)+' / 3');
    for(let i=1;i<=3;i++)document.querySelector('#target-lamp-'+i)?.classList.toggle('lit',i<=this.bankProgress);
    const special=document.querySelector<HTMLButtonElement>('#special');
    if(special){special.disabled=this.power<100||!this.active;special.classList.toggle('ready',this.power>=100&&this.active);}
    set('#special-state',this.power>=100?'READY':this.character==='lera'?'SPIKE':'SAVE');
  }

  private showHint(show:boolean) { document.querySelector('#launch-hint')?.classList.toggle('visible',show); }

  private toast(message:string) {
    const el=document.querySelector<HTMLDivElement>('#launch-hint');
    if(!el)return;
    el.textContent=message;
    el.classList.add('visible');
    this.toastTimer=1.15;
  }

  private burst(x:number,y:number,color:string,count:number) {
    const particleCount=this.reducedMotion?Math.max(3,Math.round(count*.28)):count;
    for(let i=0;i<particleCount;i++){
      const a=Math.random()*Math.PI*2,speed=65+Math.random()*240;
      this.particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:.35+Math.random()*.55,max:.9,size:1.5+Math.random()*3.5,color,streak:!this.reducedMotion&&i%3===0});
    }
    // Expanding impact halo makes hard hits readable without changing collision physics.
    if(!this.reducedMotion){
      this.particles.push({x,y,vx:0,vy:0,life:.34,max:.34,size:7,color,ring:true});
      this.particles.push({x,y,vx:0,vy:0,life:.22,max:.22,size:3,color:'#ffffff',ring:true});
    }
  }

  private signatureBurst(x:number,y:number,color:string,scale=1){
    if(this.reducedMotion)return;
    for(const radius of [10,19,29])this.particles.push({x,y,vx:0,vy:0,life:.42,max:.42,size:radius*scale,color,ring:true});
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,speed=95+((i%2)*45);
      this.particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:.32,max:.32,size:2.1, color,ray:true});
    }
  }

  private accent(){return this.character==='lera'?this.colors.pink:this.colors.cyan;}

  private draw() {
    const c=this.ctx;
    c.clearRect(0,0,this.width,this.height);
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    if (this.arenaReady) {
      c.drawImage(this.arenaImage, 0, 0, this.width, this.height);
    } else {
      // Self-contained court fallback: the table remains recognizable if arena artwork
      // fails to load (for example after an interrupted mobile cache update).
      const bg=c.createLinearGradient(0,0,0,this.height);
      bg.addColorStop(0,'#07152e');bg.addColorStop(.38,'#17345a');bg.addColorStop(1,'#03091a');
      c.fillStyle=bg;c.fillRect(0,0,this.width,this.height);
      c.fillStyle='#071329';c.fillRect(0,0,420,78);
      c.strokeStyle='#69e9f4';c.lineWidth=3;c.strokeRect(12,82,396,620);
      c.fillStyle='#b97850';c.fillRect(34,101,352,548);
      const wood=c.createLinearGradient(34,101,386,649);
      wood.addColorStop(0,'#8e513e');wood.addColorStop(.5,'#e6aa70');wood.addColorStop(1,'#78423e');
      c.fillStyle=wood;c.fillRect(42,108,336,536);
      c.strokeStyle='rgba(255,239,210,.48)';c.lineWidth=2;c.strokeRect(52,118,316,516);
      c.strokeStyle='rgba(255,245,220,.3)';c.lineWidth=1;
      for(let y=145;y<625;y+=38){c.beginPath();c.moveTo(48,y);c.lineTo(372,y);c.stroke();}
      c.fillStyle='#0a1934';c.fillRect(58,250,304,70);
      c.strokeStyle='#a5f7ff';c.lineWidth=3;
      for(let x=64;x<=356;x+=16){c.beginPath();c.moveTo(x,258);c.lineTo(x,314);c.stroke();}
      for(let y=260;y<=314;y+=12){c.beginPath();c.moveTo(60,y);c.lineTo(360,y);c.stroke();}
      c.strokeStyle='#ffdc9a';c.lineWidth=2;c.strokeRect(72,130,276,90);
      c.fillStyle='rgba(7,17,39,.7)';c.fillRect(84,140,252,68);
      c.fillStyle='#f7fbff';c.font='900 14px sans-serif';c.textAlign='center';c.fillText('VOLLEYBALL PINBALL',210,169);
      c.fillStyle='#6feaf2';c.font='700 8px sans-serif';c.fillText('ARENA 01',210,188);
      c.strokeStyle='#9ceff7';c.lineWidth=4;
      c.beginPath();c.moveTo(44,110);c.lineTo(44,610);c.moveTo(376,110);c.lineTo(376,610);c.stroke();
    }
    // Slow arena light sweeps add depth while keeping the authored court artwork intact.
    if(!this.reducedMotion){
      const time=performance.now()*.00022;
      c.save();c.globalCompositeOperation='screen';
      for(let i=0;i<2;i++){
        const side=i===0?0:420;
        const drift=Math.sin(time+i*Math.PI)*24;
        const beam=c.createLinearGradient(side,90,210+drift,390);
        beam.addColorStop(0,i===0?'rgba(75,190,255,.13)':'rgba(255,85,170,.13)');
        beam.addColorStop(.55,'rgba(120,210,255,.035)');
        beam.addColorStop(1,'rgba(120,210,255,0)');
        c.fillStyle=beam;c.beginPath();
        if(i===0){c.moveTo(0,86);c.lineTo(105+drift,86);c.lineTo(245+drift,390);c.lineTo(75,390);}
        else{c.moveTo(420,86);c.lineTo(315+drift,86);c.lineTo(175+drift,390);c.lineTo(345,390);}
        c.closePath();c.fill();
      }
      const sweepX=210+Math.sin(time*1.35)*112;
      const glow=c.createRadialGradient(sweepX,220,4,sweepX,220,145);
      glow.addColorStop(0,'rgba(225,248,255,.075)');glow.addColorStop(1,'rgba(120,205,255,0)');
      c.fillStyle=glow;c.fillRect(40,100,340,300);
      c.restore();
    }

    // Precision arena architecture: illuminated stands, roof truss and court edge inlays.
    this.drawArenaArchitecture();

    // Stadium luminaires and ambient architecture are baked into the HD arena artwork.
    if(this.specialFlash>0){
      c.save();c.globalAlpha=this.specialFlash*.18;c.fillStyle=this.specialFlashColor;c.fillRect(0,0,this.width,this.height);c.restore();
      c.save();c.globalAlpha=this.specialFlash*.5;c.strokeStyle=this.specialFlashColor;c.lineWidth=5;c.shadowColor=this.specialFlashColor;c.shadowBlur=22;
      c.strokeRect(12,104,396,540);c.restore();
    }

    // Arena floor pulse follows the active rally, remaining subtle between contacts.
    if(this.active&&!this.reducedMotion){
      const pulse=.025+Math.min(.045,Math.hypot(this.velocity.x,this.velocity.y)/18000);
      c.save();c.globalAlpha=pulse;c.fillStyle=this.accent();
      c.fillRect(38,100,5,520);c.fillRect(377,100,5,520);c.restore();
    }

    // Backglass character portraits and match identity.
    c.save();
    const hudFrame=this.pinballAssets.hud;
    if(hudFrame.complete&&hudFrame.naturalWidth>0)c.drawImage(hudFrame,0,0,420,100);
    const drawPortrait=(img:HTMLImageElement,x:number,y:number,w:number,h:number)=>{
      if(!img.complete||img.naturalWidth===0)return;
      const scale=Math.min(w/img.naturalWidth,h/img.naturalHeight);
      const dw=img.naturalWidth*scale,dh=img.naturalHeight*scale;
      c.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
    };
    // Three-piece backglass: player identity wings, segmented score window and live match telemetry.
    const wing=(x:number,color:string)=>{
      const panel=c.createLinearGradient(x,8,x+62,72);
      panel.addColorStop(0,'rgba(3,13,31,.28)');panel.addColorStop(.5,'rgba(6,21,43,.82)');panel.addColorStop(1,'rgba(3,13,31,.28)');
      c.fillStyle=panel;c.strokeStyle=color;c.lineWidth=.8;
      c.beginPath();c.roundRect(x,8,62,64,6);c.fill();c.stroke();
      c.globalAlpha=.35;c.strokeStyle='#ffffff';c.beginPath();c.moveTo(x+7,11);c.lineTo(x+55,11);c.stroke();c.globalAlpha=1;
    };
    wing(8,'rgba(255,119,183,.8)');wing(350,'rgba(104,231,255,.8)');
    c.save();c.shadowColor='#63e9ff';c.shadowBlur=13;
    const scorePanel=c.createLinearGradient(82,8,338,72);
    scorePanel.addColorStop(0,'rgba(5,16,35,.94)');scorePanel.addColorStop(.5,'rgba(12,34,58,.97)');scorePanel.addColorStop(1,'rgba(5,16,35,.94)');
    c.fillStyle=scorePanel;c.strokeStyle='rgba(125,222,248,.8)';c.lineWidth=1;
    c.beginPath();c.roundRect(82,8,256,64,7);c.fill();c.stroke();c.restore();
    drawPortrait(this.leraImage,13,12,52,56);
    drawPortrait(this.nikaImage,355,12,52,56);
    c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle='#ff9ab7';c.font='900 9px sans-serif';c.fillText('LERA',78,31);
    c.fillStyle='#f6fbff';c.font='900 17px sans-serif';c.fillText('11',78,54);
    c.textAlign='right';c.fillStyle='#83f2f6';c.font='900 9px sans-serif';c.fillText('NIKA',342,31);
    c.fillStyle='#f6fbff';c.font='900 17px sans-serif';c.fillText('14',342,54);
    c.textAlign='center';c.fillStyle='#80eaf4';c.font='900 8px sans-serif';c.fillText('VOLLEYBALL PINBALL',210,22);
    // Six individual score windows give the backglass a physical segmented-counter feel.
    const scoreText=String(this.score).padStart(6,'0');
    for(let i=0;i<6;i++){
      const x=153+i*19;
      c.fillStyle='rgba(1,8,20,.88)';c.strokeStyle='rgba(111,211,238,.36)';c.lineWidth=.7;
      c.beginPath();c.roundRect(x,29,17,23,3);c.fill();c.stroke();
      c.fillStyle='#f4fcff';c.shadowColor='#7ceaff';c.shadowBlur=5;
      c.font='900 13px monospace';c.fillText(scoreText[i],x+8.5,45);c.shadowBlur=0;
    }
    c.fillStyle='#a9b9d1';c.font='700 7px sans-serif';c.fillText('BALL '+Math.max(0,4-this.balls)+' / 3',144,64);
    c.fillStyle='#ffd98e';c.fillText('RALLY  x'+this.rally.toFixed(1),276,64);
    // Ball lamps show remaining stock independently of the text label.
    for(let i=0;i<3;i++){
      c.fillStyle=i<this.balls?'#7beaff':'#31435b';
      c.shadowColor=i<this.balls?'#69eaff':'transparent';c.shadowBlur=i<this.balls?6:0;
      c.beginPath();c.arc(119+i*9,62,2.5,0,Math.PI*2);c.fill();
    }
    c.shadowBlur=0;c.restore();

    // Full-height HD player art is part of the arena, not just the selection cards.
    // Keep both athletes in the outer lanes so the ball path and pinball targets stay clear.
    const drawAthlete=(img:HTMLImageElement,x:number,y:number,w:number,h:number,alpha:number)=>{
      if(!img.complete||img.naturalWidth===0)return;
      const scale=Math.min(w/img.naturalWidth,h/img.naturalHeight);
      const dw=img.naturalWidth*scale,dh=img.naturalHeight*scale;
      c.save();c.globalAlpha=alpha;c.shadowColor='#65dff8';c.shadowBlur=12;
      c.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);c.restore();
    };
    // Crossfade between the original HD pose drawings for fluid animation.
    const activePose=this.active?this.poseCurrent:'idle';
    const previousPose=this.active?this.posePrevious:'idle';
    const selected=this.character;
    const drawCharacter=(who:Character,x:number,y:number,h:number)=>{
      const chosen=who===selected;
      const opacity=chosen ? .98 : .78;
      const tint=who==='lera'?'#ff4bb8':'#43dfff';
      const poses=this.poseImages[who];
      const w=who==='lera'?138:144;
      const px=x+w/2;
      const baseY=y+h;
      const plinth=this.pinballAssets.plinth;
      // Recessed athlete bay: architectural frame, vertical light blades and a soft overhead beam.
      // The center lane stays open; all stage geometry is confined to each athlete's side bay.
      c.save();
      const bay=c.createLinearGradient(x-13,baseY-150,x+92,baseY-8);
      bay.addColorStop(0,'rgba(3,10,27,.02)');bay.addColorStop(.18,'rgba(5,16,36,.58)');
      bay.addColorStop(.52,'rgba(9,24,48,.22)');bay.addColorStop(1,'rgba(2,8,22,.04)');
      c.fillStyle=bay;c.beginPath();c.roundRect(x-13,baseY-151,104,145,9);c.fill();
      c.strokeStyle=who==='lera'?'rgba(255,91,190,.48)':'rgba(75,224,255,.48)';
      c.lineWidth=1;c.beginPath();c.moveTo(x-9,baseY-143);c.lineTo(x-9,baseY-20);
      c.moveTo(x+87,baseY-143);c.lineTo(x+87,baseY-20);c.stroke();
      const beam=c.createLinearGradient(px-22,baseY-154,px+25,baseY-24);
      beam.addColorStop(0,who==='lera'?'rgba(255,130,210,.16)':'rgba(111,237,255,.16)');
      beam.addColorStop(1,'rgba(255,255,255,0)');
      c.fillStyle=beam;c.beginPath();c.moveTo(px-12,baseY-151);c.lineTo(px+12,baseY-151);
      c.lineTo(px+43,baseY-18);c.lineTo(px-43,baseY-18);c.closePath();c.fill();
      // Contact shadow anchors the transparent athlete art to the physical plinth.
      const ground=c.createRadialGradient(px,baseY-8,3,px,baseY-8,55);
      ground.addColorStop(0,'rgba(0,0,0,.62)');ground.addColorStop(.55,'rgba(0,0,0,.28)');
      ground.addColorStop(1,'rgba(0,0,0,0)');
      c.fillStyle=ground;c.beginPath();c.ellipse(px,baseY-8,55,13,0,0,Math.PI*2);c.fill();
      c.restore();
      // Dedicated stage light and engraved role plate make each half read as a separate court zone.
      c.save();
      const stage=c.createRadialGradient(px,baseY-48,5,px,baseY-48,74);
      stage.addColorStop(0,who==='lera'?'rgba(255,66,181,.18)':'rgba(67,223,255,.18)');
      stage.addColorStop(.52,who==='lera'?'rgba(255,66,181,.07)':'rgba(67,223,255,.07)');
      stage.addColorStop(1,'rgba(0,0,0,0)');
      c.fillStyle=stage;c.fillRect(x-28,baseY-126,w+56,150);
      c.restore();
      if(plinth.complete&&plinth.naturalWidth>0){
        c.save();c.globalAlpha=opacity;c.shadowColor=tint;c.shadowBlur=chosen?13:6;
        c.drawImage(plinth,x-12,baseY-17,102,34);c.restore();
      }
      c.save();
      const plate=c.createLinearGradient(x,baseY-138,x+78,baseY-138);
      plate.addColorStop(0,'#061329');plate.addColorStop(.5,'#183554');plate.addColorStop(1,'#061329');
      c.fillStyle=plate;c.strokeStyle=tint;c.lineWidth=.8;c.shadowColor=tint;c.shadowBlur=reactSafeGlow(who,this.leraReact,this.nikaReact);
      c.beginPath();c.roundRect(x+1,baseY-140,76,13,3);c.fill();c.stroke();
      c.shadowBlur=0;c.fillStyle='#eafaff';c.font='800 6px sans-serif';c.textAlign='center';
      c.fillText(who==='lera'?'LERA  /  ATTACK':'NIKA  /  LIBERO',px,baseY-131);
      c.restore();
      if(this.poseBlend<1&&activePose!==previousPose){
        drawAthlete(poses[previousPose],x,y,w,h,opacity*(1-this.poseBlend));
      }
      const react=who==='lera'?this.leraReact:this.nikaReact;
      const rolePose: 'idle'|'run'|'receive'|'jump'=who==='lera'
        ? (this.ball.y<300?'jump':Math.abs(this.velocity.x)>300?'run':'idle')
        : (this.ball.y>390?'receive':Math.abs(this.velocity.x)>300?'run':'idle');
      const bob=this.reducedMotion?0:Math.sin(performance.now()*.025)*react*3;
      const squash=this.reducedMotion?1:1+react*.045;
      c.save();c.translate(px,baseY-h*.46+bob);c.scale(1/squash,squash);c.translate(-px,-(baseY-h*.46));
      drawAthlete(poses[rolePose],x+(this.reducedMotion?0:(who==='lera'?-1:1)*react*3),y,w,h,opacity);
      c.restore();
      if(chosen){
        c.save();c.globalAlpha=.38+Math.sin(performance.now()*.003)*.12;
        c.strokeStyle=tint;c.lineWidth=1.4;c.shadowColor=tint;c.shadowBlur=14;
        c.beginPath();c.ellipse(px,baseY-3,who==='lera'?49:52,6,0,0,Math.PI*2);c.stroke();c.restore();
      }
    };
    // Authored cabinet rails and etched court markings; gameplay geometry remains unchanged.
    const sideRails=this.pinballAssets.sideRails;
    if(sideRails.complete&&sideRails.naturalWidth>0){
      c.save();c.drawImage(sideRails,0,90,54,590);c.translate(420,0);c.scale(-1,1);c.drawImage(sideRails,0,90,54,590);c.restore();
    }
    const courtArt=this.pinballAssets.court;
    if(courtArt.complete&&courtArt.naturalWidth>0)c.drawImage(courtArt,0,0,this.width,this.height);

    // Hand-finished court surface: layered lacquer, wood grain, edge chamfers and court enamel.
    this.drawCourtSurface();

    // Fine court enamel and lane inlays sit beneath every physical playfield component.
    this.drawPlayfieldFinish();

    // Two recessed, illuminated team halves: warm magenta for Lera's attack zone,
    // cool cyan for Nika's libero zone. The court markings and ball remain unobscured.
    c.save();
    const leraZone=c.createRadialGradient(210,205,18,210,205,190);
    leraZone.addColorStop(0,'rgba(255,57,177,.13)');
    leraZone.addColorStop(.58,'rgba(255,57,177,.045)');
    leraZone.addColorStop(1,'rgba(255,57,177,0)');
    c.fillStyle=leraZone;c.fillRect(22,86,376,232);
    const nikaZone=c.createRadialGradient(210,510,20,210,510,185);
    nikaZone.addColorStop(0,'rgba(50,207,255,.13)');
    nikaZone.addColorStop(.58,'rgba(50,207,255,.045)');
    nikaZone.addColorStop(1,'rgba(50,207,255,0)');
    c.fillStyle=nikaZone;c.fillRect(22,390,376,244);
    c.restore();

    // Team identity plates sit in the outer gutters like illuminated pinball inserts.
    // They reinforce the two volleyball roles without covering the central ball lane.
    const drawRolePlate=(x:number,y:number,title:string,sub:string,color:string)=>{
      c.save();
      const pulse=this.reducedMotion?1:.92+Math.sin(performance.now()*.003+y)*.08;
      c.globalAlpha=pulse;
      c.shadowColor=color;c.shadowBlur=10;
      const plate=c.createLinearGradient(x,y,x+62,y+34);
      plate.addColorStop(0,'rgba(4,12,31,.96)');
      plate.addColorStop(.5,'rgba(18,34,61,.96)');
      plate.addColorStop(1,'rgba(4,12,31,.96)');
      c.fillStyle=plate;c.strokeStyle=color;c.lineWidth=1.15;
      c.beginPath();c.roundRect(x,y,62,34,5);c.fill();c.stroke();
      c.shadowBlur=0;c.globalAlpha=pulse*.22;c.strokeStyle='#ffffff';c.lineWidth=.6;
      c.beginPath();c.moveTo(x+5,y+3);c.lineTo(x+57,y+3);c.stroke();
      c.globalAlpha=pulse;c.textAlign='center';c.textBaseline='middle';
      c.fillStyle='#f7fbff';c.font='900 7px sans-serif';c.fillText(title,x+31,y+12);
      c.fillStyle=color;c.font='900 10px sans-serif';c.fillText(sub,x+31,y+25);
      c.restore();
    };
    drawRolePlate(8,350,'ATTACK','+50',this.colors.pink);
    drawRolePlate(8,390,'BLOCK','+50',this.colors.pink);
    drawRolePlate(350,350,'RECEIVE','+50',this.colors.cyan);
    drawRolePlate(350,390,'DEFENCE','+50',this.colors.cyan);

    // Render larger athletes after the opaque court layers, but before the live net,
    // targets, bumpers, ball and flippers. This preserves visibility and real depth.
    drawCharacter('lera',141,119,166);
    drawCharacter('nika',138,440,166);

    // Sculpted target-bank header artwork replaces the old Canvas plaque and text.
    const bankArt=this.pinballAssets.targetBank;
    if(bankArt.complete&&bankArt.naturalWidth>0)c.drawImage(bankArt,90,82,240,88);

    this.drawShooterLane();

    // High-detail authored net artwork; only the slight impact displacement is animated.
    c.save();
    const netAsset=this.pinballAssets.net;
    const netOffset=this.reducedMotion?0:Math.sin(performance.now()*.012)*this.netShake*2;
    c.save();c.translate(0,netOffset);
    // Tournament net posts and tension cables, rendered as real cabinet hardware.
    const post=(x:number)=>{
      const steel=c.createLinearGradient(x-5,0,x+5,0);
      steel.addColorStop(0,'#061329');steel.addColorStop(.2,'#7d9fb7');
      steel.addColorStop(.46,'#f1fcff');steel.addColorStop(.68,'#46647f');steel.addColorStop(1,'#07152b');
      c.fillStyle=steel;c.shadowColor='#61e5ff';c.shadowBlur=5;
      c.beginPath();c.roundRect(x-4,250,8,83,3);c.fill();c.shadowBlur=0;
      c.fillStyle='#e8faff';c.beginPath();c.arc(x,251,4,0,Math.PI*2);c.fill();
      c.fillStyle='#07152b';c.beginPath();c.arc(x,331,5,0,Math.PI*2);c.fill();
      c.fillStyle='#d8f8ff';c.beginPath();c.arc(x-1,330,1.6,0,Math.PI*2);c.fill();
    };
    post(61);post(359);
    // Dark backing and fine woven mesh keep the net legible at mobile scale.
    c.fillStyle='rgba(2,11,27,.56)';c.fillRect(65,265,290,48);
    c.strokeStyle='rgba(158,211,232,.62)';c.lineWidth=.65;
    for(let x=68;x<=352;x+=9){c.beginPath();c.moveTo(x,265);c.lineTo(x,313);c.stroke();}
    for(let y=268;y<=310;y+=7){c.beginPath();c.moveTo(65,y);c.lineTo(355,y);c.stroke();}
    const cable=c.createLinearGradient(0,258,0,318);
    cable.addColorStop(0,'#f5ffff');cable.addColorStop(.25,'#83a9c1');
    cable.addColorStop(.5,'#f2fcff');cable.addColorStop(.78,'#34516d');cable.addColorStop(1,'#c4e7f5');
    c.strokeStyle=cable;c.lineWidth=3.2;c.shadowColor='#7ceaff';c.shadowBlur=5;
    c.beginPath();c.moveTo(61,264);c.lineTo(359,264);c.moveTo(61,314);c.lineTo(359,314);c.stroke();c.shadowBlur=0;
    if(netAsset.complete&&netAsset.naturalWidth>0)c.drawImage(netAsset,58,258,304,62);
    c.restore();
    // A brief elastic ripple makes net contact readable without changing the collision model.
    if(this.netShake>.04&&!this.reducedMotion){
      const impactX=Math.max(76,Math.min(344,this.ball.x));
      const phase=1-this.netShake;
      c.save();c.globalAlpha=this.netShake*.68;c.strokeStyle='#a5f7ff';c.lineWidth=1.5;
      c.shadowColor='#62eaff';c.shadowBlur=10;
      for(let ring=0;ring<2;ring++){
        const radius=8+phase*34+ring*13;
        c.beginPath();c.ellipse(impactX,289+netOffset,radius,7+phase*5,0,Math.PI,Math.PI*2);c.stroke();
      }
      c.restore();
    }
    c.restore();

    // Stainless orbit wireform is a dedicated high-resolution raster asset.
    const orbitAsset=this.pinballAssets.orbit;
    if(orbitAsset.complete&&orbitAsset.naturalWidth>0){
      const rampPulse=!this.reducedMotion&&this.rampCooldown>1.82?Math.max(0,(2.2-this.rampCooldown)/.38):0;
      c.save();c.shadowColor='#69eaff';c.shadowBlur=8+rampPulse*20;
      if(rampPulse>0){c.globalAlpha=.72+rampPulse*.28;c.strokeStyle='#9af7ff';c.lineWidth=2+rampPulse*2;c.beginPath();c.ellipse(365,394,31+rampPulse*10,74+rampPulse*12,-.12,0,Math.PI*2);c.stroke();}
      c.drawImage(orbitAsset,318,286,92,220);c.restore();
    }

    // Authored target illustrations with live recoil and state labels.
    c.save();
    const targetImage=this.pinballAssets.target;
    for(const t of this.bankTargets){
      const lowered=t.down>0;const recoil=lowered?Math.sin((1-t.down/.34)*Math.PI)*5:0;const y=t.y+(lowered?8-recoil:0);
      const hit=Math.max(0,Math.min(1,t.down/.34));
      if(hit>0){c.save();c.globalAlpha=hit*(this.reducedMotion?.22:.58);c.strokeStyle=this.colors.gold;c.lineWidth=2+hit*2;c.shadowColor=this.colors.gold;c.shadowBlur=10+hit*18;c.beginPath();c.ellipse(t.x,y+3,28+hit*12,18+hit*7,0,0,Math.PI*2);c.stroke();c.restore();}
      // A layered chrome pedestal makes the stand-up target read as mounted hardware.
      c.save();
      const pedestal=c.createLinearGradient(t.x-27,y+19,t.x+27,y+28);
      pedestal.addColorStop(0,'#061329');pedestal.addColorStop(.22,'#b8d7e7');
      pedestal.addColorStop(.5,'#385873');pedestal.addColorStop(.82,'#d9f5ff');pedestal.addColorStop(1,'#07152b');
      c.fillStyle=pedestal;c.strokeStyle='rgba(236,252,255,.85)';c.lineWidth=.9;
      c.beginPath();c.roundRect(t.x-28,y+18,56,10,3);c.fill();c.stroke();
      c.fillStyle='rgba(3,11,25,.85)';c.fillRect(t.x-21,y+21,42,2);
      c.restore();
      if(targetImage.complete&&targetImage.naturalWidth>0)c.drawImage(targetImage,t.x-37,y-31,74,62);
      else{
        c.save();c.shadowColor=this.colors.gold;c.shadowBlur=9;
        c.fillStyle='#173451';c.strokeStyle='#f5d99a';c.lineWidth=2;
        c.beginPath();c.roundRect(t.x-21,y-25,42,43,6);c.fill();c.stroke();
        c.fillStyle='#fff0bd';c.font='900 8px sans-serif';c.textAlign='center';c.fillText(t.label,t.x,y-4);
        c.restore();
      }
    }
    c.restore();

    // Illuminated switch inserts: each bank target has its own physical lamp and status ring.
    for(let i=0;i<3;i++){
      const target=this.bankTargets[i];
      const x=target.x,y=target.y+38;
      const lit=target.cooldown>0;
      c.save();
      c.fillStyle='rgba(2,9,22,.92)';c.strokeStyle='rgba(184,219,238,.72)';c.lineWidth=1;
      c.beginPath();c.ellipse(x,y,12,5,0,0,Math.PI*2);c.fill();c.stroke();
      const glow=c.createRadialGradient(x,y-1,1,x,y,lit?14:8);
      glow.addColorStop(0,lit?'rgba(255,224,151,.95)':'rgba(91,132,159,.35)');
      glow.addColorStop(1,'rgba(91,132,159,0)');
      c.fillStyle=glow;c.beginPath();c.arc(x,y,14,0,Math.PI*2);c.fill();
      c.fillStyle=lit?'#ffe3a0':'#52657b';c.beginPath();c.arc(x,y,2.4,0,Math.PI*2);c.fill();
      c.restore();
    }

    // Three physical-looking bank lamps mirror the progress of the target sequence.
    for(let i=0;i<3;i++){
      const lit=i<this.bankProgress;
      const x=165+i*45,y=163;
      const glow=lit?1:0;
      c.save();
      if(lit&&!this.reducedMotion){
        const pulse=.72+Math.sin(performance.now()*.009+i*.8)*.18;
        c.globalAlpha=pulse;c.shadowColor=this.colors.gold;c.shadowBlur=15;
      }else c.globalAlpha=lit?.9:.28;
      c.fillStyle=lit?'#ffe39a':'#53647f';
      c.beginPath();c.arc(x,y,lit?4.5:3.2,0,Math.PI*2);c.fill();
      if(lit){c.strokeStyle='#fff4c9';c.lineWidth=1;c.beginPath();c.arc(x,y,7,0,Math.PI*2);c.stroke();}
      c.restore();
    }

    // Authored metallic bumper illustrations; scale pulse is driven by collision state.
    for(const bumper of this.bumpers){
      const asset=this.pinballAssets[bumper.type];
      const color=bumper.type==='attack'?this.colors.pink:bumper.type==='save'?this.colors.cyan:this.colors.gold;
      const pulse=bumper.pulse;
      const size=(bumper.r+16)*2+pulse*10;
      c.save();c.translate(bumper.x,bumper.y);
      if(!this.reducedMotion&&pulse>0)c.rotate(Math.sin(pulse*Math.PI*2)*pulse*.12);
      c.shadowColor=color;c.shadowBlur=6+pulse*25;
      // Local light spill briefly illuminates the wood beneath a struck bumper.
      if(pulse>.025&&!this.reducedMotion){
        const spill=c.createRadialGradient(0,0,bumper.r*.25,0,0,bumper.r+42);
        spill.addColorStop(0,color+'44');spill.addColorStop(.58,color+'18');spill.addColorStop(1,color+'00');
        c.globalAlpha=pulse*.72;c.fillStyle=spill;c.beginPath();c.arc(0,0,bumper.r+42,0,Math.PI*2);c.fill();
      }
      if(pulse>0){c.globalAlpha=.18+pulse*.28;c.fillStyle=color;c.beginPath();c.arc(0,0,bumper.r+12+pulse*13,0,Math.PI*2);c.fill();}
      if(asset.complete&&asset.naturalWidth>0)c.drawImage(asset,-size/2,-size/2,size,size);

      // Concentric machined bezel: polished outer lip, dark gasket and inner light pipe.
      const outer=bumper.r+13;
      const chrome=c.createLinearGradient(-outer,-outer,outer,outer);
      chrome.addColorStop(0,'#f5ffff');chrome.addColorStop(.16,'#6f8fa9');
      chrome.addColorStop(.34,'#d9f4ff');chrome.addColorStop(.58,'#243f5d');
      chrome.addColorStop(.82,'#a8c9dc');chrome.addColorStop(1,'#07152b');
      c.shadowBlur=0;c.lineWidth=4.2;c.strokeStyle=chrome;
      c.beginPath();c.arc(0,0,outer,0,Math.PI*2);c.stroke();
      c.lineWidth=1.3;c.strokeStyle='rgba(244,253,255,.92)';
      c.beginPath();c.arc(0,0,outer-3.2,-2.45,.65);c.stroke();
      c.lineWidth=1.8;c.strokeStyle=color;c.shadowColor=color;c.shadowBlur=5+pulse*16;
      c.beginPath();c.arc(0,0,bumper.r+8,0,Math.PI*2);c.stroke();
      c.shadowBlur=0;
      // Six recessed torx-like fasteners give each bumper a bolted-down cabinet mount.
      for(let bolt=0;bolt<6;bolt++){
        const a=bolt*Math.PI/3-Math.PI/2;
        const bx=Math.cos(a)*(outer-1),by=Math.sin(a)*(outer-1);
        c.fillStyle='#061326';c.beginPath();c.arc(bx,by,2.8,0,Math.PI*2);c.fill();
        const head=c.createLinearGradient(bx-2,by-2,bx+2,by+2);
        head.addColorStop(0,'#f5ffff');head.addColorStop(.42,'#829fb5');head.addColorStop(1,'#1a304b');
        c.fillStyle=head;c.beginPath();c.arc(bx,by,1.85,0,Math.PI*2);c.fill();
        c.strokeStyle='rgba(3,12,27,.8)';c.lineWidth=.55;
        c.beginPath();c.moveTo(bx-1,by);c.lineTo(bx+1,by);c.stroke();
      }
      if(pulse>0&&!this.reducedMotion){
        c.globalAlpha=pulse*.85;c.strokeStyle=color;c.lineWidth=1.5;
        c.beginPath();c.arc(0,0,bumper.r+19+(1-pulse)*12,0,Math.PI*2);c.stroke();
      }
      c.restore();
    }
    this.drawBumperFasteners();

    // Mirrored high-detail slingshot assemblies replace the old polygon-and-stroke construction.
    const slingAsset=this.pinballAssets.sling;
    if(slingAsset.complete&&slingAsset.naturalWidth>0){
      c.save();c.shadowColor=this.accent();c.shadowBlur=8;
      c.drawImage(slingAsset,38,494,106,100);
      c.translate(420,0);c.scale(-1,1);c.drawImage(slingAsset,38,494,106,100);
      c.restore();
    }
    // Dedicated mirrored HD rail artwork and sculpted lower drain apron.
    const inlane=this.pinballAssets.inlane;
    if(inlane.complete&&inlane.naturalWidth>0){
      c.save();c.drawImage(inlane,66,503,92,122);
      c.translate(420,0);c.scale(-1,1);c.drawImage(inlane,66,503,92,122);c.restore();
    }
    this.drawFlipperMounts();
    this.drawFlipper(96,620,this.leftAnim,'left');
    this.drawFlipper(324,620,this.rightAnim,'right');
    const apron=this.pinballAssets.apron;
    if(apron.complete&&apron.naturalWidth>0)c.drawImage(apron,80,637,260,76);

    // Speed-responsive volleyball trail: a soft outer glow and a narrow luminous core.
    if(this.active){
      const speed=Math.hypot(this.velocity.x,this.velocity.y);
      const energy=Math.max(0,Math.min(1,speed/850));
      if(this.trail.length>1){
        c.save();c.lineCap='round';c.lineJoin='round';
        for(let i=1;i<this.trail.length;i++){
          const a=this.trail[i-1],b=this.trail[i];
          const age=i/this.trail.length;
          c.globalAlpha=age*(.08+energy*.19);
          c.strokeStyle=this.accent();c.lineWidth=(1.6+energy*4.2)*age;
          c.shadowColor=this.accent();c.shadowBlur=4+energy*10;
          c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
          if(i>this.trail.length-4){
            c.globalAlpha=age*(.12+energy*.2);
            c.strokeStyle='#e9fcff';c.lineWidth=.8+energy*1.1;c.shadowBlur=2;
            c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
          }
        }
        c.restore();
      }
      this.drawBall(this.ball.x,this.ball.y);
    }else { this.drawBall(365,604); if(this.running) this.drawPlunger(); }

    for(const p of this.particles){
      c.save();c.globalAlpha=Math.max(0,p.life/p.max);c.shadowBlur=p.ring?15:9;c.shadowColor=p.color;c.strokeStyle=p.color;c.fillStyle=p.color;
      if(p.ring){c.lineWidth=p.color==='#ffffff'?1.5:2.4;c.beginPath();c.arc(p.x,p.y,p.size,0,Math.PI*2);c.stroke();}
      else{c.beginPath();c.arc(p.x,p.y,p.size,0,Math.PI*2);c.fill();}
      c.restore();
    }

    // Final chrome cabinet hardware catches the moving arena lights.
    this.drawCabinetHardware();

    // Character-tinted arena light.
    const vignette=c.createRadialGradient(210,330,190,210,330,450);
    vignette.addColorStop(0,'rgba(0,0,0,0)');vignette.addColorStop(1,'rgba(0,0,0,.46)');
    c.fillStyle=vignette;c.fillRect(0,0,this.width,this.height);
    if(this.debugOverlay)this.drawDebugOverlay();
  }

  private drawDebugOverlay() {
    const c=this.ctx;
    c.save();
    c.setLineDash([5,4]);c.lineWidth=1.2;
    // Collision geometry is drawn from the same coordinates used by update().
    c.strokeStyle='rgba(255,91,130,.9)';
    for(const bumper of this.bumpers){c.beginPath();c.arc(bumper.x,bumper.y,bumper.r+10,0,Math.PI*2);c.stroke();}
    c.strokeStyle='rgba(255,214,105,.95)';
    for(const target of this.bankTargets)c.strokeRect(target.x-17,target.y-12,34,24);
    c.strokeStyle='rgba(98,239,255,.9)';
    c.beginPath();c.moveTo(42,101);c.lineTo(42,690);c.moveTo(378,101);c.lineTo(378,690);c.moveTo(67,260);c.lineTo(353,260);c.moveTo(67,286);c.lineTo(353,286);c.stroke();
    c.beginPath();c.moveTo(54,520);c.lineTo(96,585);c.moveTo(366,520);c.lineTo(324,585);c.stroke();
    const left=this.flipperGeometry('left',this.leftAnim),right=this.flipperGeometry('right',this.rightAnim);
    c.strokeStyle='#ff69c5';c.beginPath();c.moveTo(96,620);c.lineTo(left.x,left.y);c.stroke();
    c.strokeStyle='#61edff';c.beginPath();c.moveTo(324,620);c.lineTo(right.x,right.y);c.stroke();
    c.setLineDash([]);
    c.strokeStyle='#ffffff';c.lineWidth=1.5;c.beginPath();c.arc(this.ball.x,this.ball.y,10,0,Math.PI*2);c.stroke();
    c.beginPath();c.moveTo(this.ball.x,this.ball.y);c.lineTo(this.ball.x+this.velocity.x*.12,this.ball.y+this.velocity.y*.12);c.stroke();
    c.fillStyle='rgba(2,8,20,.88)';c.fillRect(7,7,174,53);
    c.fillStyle='#f4fbff';c.font='700 9px monospace';c.textAlign='left';
    c.fillText('DEBUG · F3 TOGGLE',14,20);
    c.fillText('BALL '+this.ball.x.toFixed(1)+', '+this.ball.y.toFixed(1),14,33);
    c.fillText('VEL '+this.velocity.x.toFixed(0)+', '+this.velocity.y.toFixed(0),14,46);
    c.restore();
  }

  private drawArenaArchitecture() {
    const c=this.ctx;
    const time=this.reducedMotion?0:performance.now()*.001;
    c.save();

    // Recessed spectator galleries sit outside the active ball lanes.
    for(const side of [0,1]){
      const x=side===0?22:382;
      const gradient=c.createLinearGradient(x,0,x+16,0);
      gradient.addColorStop(0,'rgba(3,10,25,.05)');
      gradient.addColorStop(.45,'rgba(8,24,48,.58)');
      gradient.addColorStop(1,'rgba(3,10,25,.08)');
      c.fillStyle=gradient;c.fillRect(x,112,16,500);
      for(let row=0;row<17;row++){
        const y=128+row*27;
        for(let seat=0;seat<3;seat++){
          const sx=x+3+seat*4.8;
          const phase=(row*7+seat*11+side*5)%9;
          const glow=.22+((phase%4)*.08)+(!this.reducedMotion?Math.max(0,Math.sin(time*1.6+row*.43+seat))*.12:0);
          c.globalAlpha=glow;
          c.fillStyle=phase%3===0?'#ff8db4':phase%3===1?'#72e9f4':'#d6e8ff';
          c.beginPath();c.arc(sx,y,1.35,0,Math.PI*2);c.fill();
        }
      }
    }
    c.globalAlpha=1;

    // Roof truss and suspended arena luminaires add a real stadium silhouette.
    const roof=c.createLinearGradient(0,82,0,112);
    roof.addColorStop(0,'rgba(5,13,31,.96)');
    roof.addColorStop(.55,'rgba(27,52,79,.92)');
    roof.addColorStop(1,'rgba(5,13,31,.12)');
    c.fillStyle=roof;c.fillRect(18,82,384,31);
    c.strokeStyle='rgba(160,220,239,.58)';c.lineWidth=1;
    c.beginPath();c.moveTo(24,91);c.lineTo(396,91);c.moveTo(31,103);c.lineTo(389,103);c.stroke();
    for(let i=0;i<9;i++){
      const x=39+i*42.75;
      c.strokeStyle='rgba(122,190,218,.32)';
      c.beginPath();c.moveTo(x,91);c.lineTo(x+18,103);c.lineTo(x+36,91);c.stroke();
    }
    for(const x of [72,210,348]){
      const pulse=this.reducedMotion?1:.84+Math.sin(time*1.8+x)*.1;
      c.save();c.globalAlpha=pulse;
      const glow=c.createRadialGradient(x,108,1,x,108,29);
      glow.addColorStop(0,'rgba(226,250,255,.32)');
      glow.addColorStop(.3,'rgba(104,221,247,.12)');
      glow.addColorStop(1,'rgba(104,221,247,0)');
      c.fillStyle=glow;c.fillRect(x-30,82,60,55);
      c.fillStyle='#d9faff';c.shadowColor='#7ceaff';c.shadowBlur=8;
      c.beginPath();c.roundRect(x-8,96,16,4,2);c.fill();
      c.restore();
    }

    // Fine double-line inlay frames the playing surface like a precision-machined table.
    c.strokeStyle='rgba(210,240,255,.28)';c.lineWidth=1;
    c.strokeRect(25.5,112.5,369,532);
    c.strokeStyle='rgba(69,213,239,.14)';c.lineWidth=2;
    c.strokeRect(29,116,362,525);
    c.setLineDash([3,8]);c.strokeStyle='rgba(218,242,255,.16)';c.lineWidth=.8;
    c.beginPath();c.moveTo(29,474);c.lineTo(29,625);c.moveTo(391,474);c.lineTo(391,625);c.stroke();
    c.setLineDash([]);

    // Tiny engraved lane markers give the outer rails a deliberate, engineered finish.
    for(const side of [0,1]){
      const x=side===0?31:389;
      for(let i=0;i<6;i++){
        const y=178+i*66;
        c.fillStyle='rgba(207,239,250,.34)';
        c.fillRect(x-1,y,2,20);
        c.fillStyle='rgba(82,225,244,.24)';
        c.fillRect(x-1,y+2,2,5);
      }
    }
    c.restore();
  }


  private drawCourtSurface() {
    const c=this.ctx;
    c.save();

    // Deep mahogany side apron and beveled inner playing surface.
    const wood=c.createLinearGradient(28,108,392,654);
    wood.addColorStop(0,'#291a2b');wood.addColorStop(.16,'#70413e');
    wood.addColorStop(.48,'#b87958');wood.addColorStop(.78,'#603847');wood.addColorStop(1,'#21172a');
    c.fillStyle=wood;c.beginPath();c.roundRect(29,108,362,548,13);c.fill();
    const bevel=c.createLinearGradient(31,110,389,650);
    bevel.addColorStop(0,'rgba(255,239,211,.48)');bevel.addColorStop(.12,'rgba(255,255,255,.04)');
    bevel.addColorStop(.82,'rgba(0,0,0,.08)');bevel.addColorStop(1,'rgba(0,0,0,.62)');
    c.strokeStyle=bevel;c.lineWidth=5;c.beginPath();c.roundRect(31.5,110.5,357,543,11);c.stroke();

    // Fine, restrained grain gives the cabinet a crafted material instead of a flat gradient.
    c.save();c.beginPath();c.roundRect(39,116,342,530,8);c.clip();
    for(let i=0;i<42;i++){
      const y=120+i*12.4;
      const wave=Math.sin(i*1.73)*5;
      c.strokeStyle=i%4===0?'rgba(255,221,177,.075)':'rgba(32,13,27,.065)';
      c.lineWidth=i%4===0?1.1:.65;
      c.beginPath();c.moveTo(38,y);c.bezierCurveTo(112,y+wave,274,y-wave,382,y+Math.sin(i)*3);c.stroke();
    }
    c.restore();

    // Double chrome pinstripe and corner fasteners frame the enamel.
    const trim=c.createLinearGradient(0,0,420,720);
    trim.addColorStop(0,'#e9fbff');trim.addColorStop(.22,'#577b9a');trim.addColorStop(.5,'#d9f6ff');
    trim.addColorStop(.78,'#36536f');trim.addColorStop(1,'#effcff');
    c.strokeStyle=trim;c.lineWidth=1.8;c.beginPath();c.roundRect(35,114,350,536,8);c.stroke();
    c.strokeStyle='rgba(255,255,255,.42)';c.lineWidth=.65;c.beginPath();c.roundRect(39,118,342,528,6);c.stroke();
    for(const [x,y] of [[38,117],[382,117],[38,647],[382,647]] as const){
      const metal=c.createRadialGradient(x-1.4,y-1.4,.3,x,y,4);
      metal.addColorStop(0,'#ffffff');metal.addColorStop(.35,'#a9c9d9');metal.addColorStop(1,'#142b45');
      c.fillStyle=metal;c.beginPath();c.arc(x,y,3.3,0,Math.PI*2);c.fill();
      c.strokeStyle='rgba(3,12,28,.8)';c.lineWidth=.7;c.beginPath();c.moveTo(x-1.3,y);c.lineTo(x+1.3,y);c.stroke();
    }

    // Inlaid court boundary and service markings are deliberately low contrast under live play.
    c.strokeStyle='rgba(255,244,225,.28)';c.lineWidth=1.15;
    c.beginPath();c.roundRect(69,174,282,432,2);c.stroke();
    c.strokeStyle='rgba(255,239,220,.18)';c.lineWidth=.8;
    c.beginPath();c.moveTo(69,390);c.lineTo(351,390);c.stroke();
    c.setLineDash([4,8]);c.strokeStyle='rgba(255,255,255,.12)';
    c.beginPath();c.moveTo(82,174);c.lineTo(82,606);c.moveTo(338,174);c.lineTo(338,606);c.stroke();
    c.setLineDash([]);

    // Soft color-coded court lacquer is baked into the surface pass, not into the background image.
    const attack=c.createRadialGradient(210,205,10,210,205,178);
    attack.addColorStop(0,'rgba(255,72,165,.09)');attack.addColorStop(1,'rgba(255,72,165,0)');
    c.fillStyle=attack;c.fillRect(40,112,340,206);
    const defense=c.createRadialGradient(210,520,10,210,520,170);
    defense.addColorStop(0,'rgba(66,211,255,.085)');defense.addColorStop(1,'rgba(66,211,255,0)');
    c.fillStyle=defense;c.fillRect(40,390,340,250);
    c.restore();
  }

  private drawPlayfieldFinish() {
    const c=this.ctx;
    c.save();

    // A restrained lacquer sheen separates the central playfield from the darker cabinet rails.
    const lacquer=c.createLinearGradient(42,112,378,648);
    lacquer.addColorStop(0,'rgba(151,221,238,.055)');
    lacquer.addColorStop(.24,'rgba(18,55,83,.025)');
    lacquer.addColorStop(.72,'rgba(3,14,34,.10)');
    lacquer.addColorStop(1,'rgba(1,8,22,.20)');
    c.fillStyle=lacquer;c.fillRect(42,112,336,536);

    // Court service-zone geometry: thin enamel lines, intentionally low contrast under gameplay.
    c.strokeStyle='rgba(222,246,255,.19)';c.lineWidth=1;
    c.strokeRect(70,174,280,432);
    c.strokeStyle='rgba(98,220,239,.16)';c.lineWidth=1.5;
    c.beginPath();c.moveTo(70,390);c.lineTo(350,390);c.stroke();
    c.strokeStyle='rgba(236,246,255,.12)';c.lineWidth=.8;
    c.setLineDash([5,7]);
    c.beginPath();c.moveTo(82,174);c.lineTo(82,606);c.moveTo(338,174);c.lineTo(338,606);c.stroke();
    c.setLineDash([]);

    // A subtle center-court medallion ties the volleyball identity into the pinball table.
    const medallion=c.createRadialGradient(210,390,12,210,390,94);
    medallion.addColorStop(0,'rgba(74,204,229,.055)');
    medallion.addColorStop(.68,'rgba(29,100,139,.025)');
    medallion.addColorStop(1,'rgba(29,100,139,0)');
    c.fillStyle=medallion;c.beginPath();c.arc(210,390,94,0,Math.PI*2);c.fill();
    c.strokeStyle='rgba(150,225,241,.13)';c.lineWidth=1;
    c.beginPath();c.arc(210,390,76,0,Math.PI*2);c.stroke();
    c.beginPath();c.arc(210,390,69,Math.PI,Math.PI*2);c.stroke();

    // Short luminous lane ticks help read the two outer return channels.
    for(const side of [0,1]){
      const x=side===0?54:366;
      for(let i=0;i<8;i++){
        const y=188+i*51;
        c.fillStyle='rgba(140,224,241,.18)';
        c.fillRect(x-4,y,8,1);
        c.fillStyle='rgba(140,224,241,.10)';
        c.fillRect(x-2,y+2,4,1);
      }
    }

    // Brushed-metal edge highlights frame the central court without obscuring collision art.
    const edge=c.createLinearGradient(40,0,48,0);
    edge.addColorStop(0,'rgba(1,8,20,0)');
    edge.addColorStop(.5,'rgba(190,235,247,.16)');
    edge.addColorStop(1,'rgba(1,8,20,0)');
    c.fillStyle=edge;c.fillRect(40,116,8,520);
    const edgeR=c.createLinearGradient(372,0,380,0);
    edgeR.addColorStop(0,'rgba(1,8,20,0)');
    edgeR.addColorStop(.5,'rgba(190,235,247,.16)');
    edgeR.addColorStop(1,'rgba(1,8,20,0)');
    c.fillStyle=edgeR;c.fillRect(372,116,8,520);
    c.restore();
  }

  private drawBumperFasteners() {
    const c=this.ctx;
    for(const bumper of this.bumpers){
      const radius=bumper.r+12;
      for(let i=0;i<8;i++){
        const angle=(Math.PI*2*i)/8;
        const x=bumper.x+Math.cos(angle)*radius;
        const y=bumper.y+Math.sin(angle)*radius;
        c.save();
        c.shadowColor='rgba(0,0,0,.8)';c.shadowBlur=4;c.shadowOffsetY=1;
        c.fillStyle='#061326';c.beginPath();c.arc(x,y,3.8,0,Math.PI*2);c.fill();
        c.shadowBlur=0;c.shadowOffsetY=0;
        const metal=c.createLinearGradient(x-3,y-3,x+3,y+3);
        metal.addColorStop(0,'#f4fdff');metal.addColorStop(.28,'#a9c5d7');metal.addColorStop(.62,'#45647e');metal.addColorStop(1,'#d9f4ff');
        c.fillStyle=metal;c.beginPath();c.arc(x,y,2.7,0,Math.PI*2);c.fill();
        c.fillStyle='rgba(255,255,255,.92)';c.beginPath();c.arc(x-.8,y-.9,.75,0,Math.PI*2);c.fill();
        c.restore();
      }
    }
  }

  private drawFlipperMounts() {
    const c=this.ctx;
    for(const x of [96,324]){
      const y=620;
      c.save();
      c.shadowColor='#020817';c.shadowBlur=10;c.shadowOffsetY=4;
      const base=c.createRadialGradient(x-5,y-7,2,x,y,31);
      base.addColorStop(0,'#d9f8ff');base.addColorStop(.25,'#718fa8');base.addColorStop(.62,'#263f5e');base.addColorStop(1,'#071329');
      c.fillStyle=base;c.beginPath();c.arc(x,y,29,0,Math.PI*2);c.fill();
      c.shadowBlur=0;c.shadowOffsetY=0;
      c.strokeStyle='#d5f8ff';c.lineWidth=1.5;c.beginPath();c.arc(x,y,23,0,Math.PI*2);c.stroke();
      c.strokeStyle='rgba(255,255,255,.45)';c.lineWidth=1;c.beginPath();c.arc(x,y,17,Math.PI*1.08,Math.PI*1.88);c.stroke();
      for(let i=0;i<4;i++){
        const a=Math.PI*.25+i*Math.PI*.5;
        const bx=x+Math.cos(a)*22,by=y+Math.sin(a)*22;
        c.fillStyle='#071329';c.beginPath();c.arc(bx,by,2.5,0,Math.PI*2);c.fill();
        c.fillStyle='#c9f3ff';c.beginPath();c.arc(bx-.55,by-.6,.75,0,Math.PI*2);c.fill();
      }
      c.restore();
    }
  }

  private drawCabinetHardware() {
    const c=this.ctx;
    c.save();
    // Thin chrome lips reinforce the cabinet's physical depth without covering playfield art.
    const left=c.createLinearGradient(7,0,23,0);
    left.addColorStop(0,'rgba(2,8,20,.96)');left.addColorStop(.38,'rgba(159,205,225,.82)');left.addColorStop(.7,'rgba(35,65,91,.58)');left.addColorStop(1,'rgba(3,12,28,0)');
    const right=c.createLinearGradient(397,0,413,0);
    right.addColorStop(0,'rgba(3,12,28,0)');right.addColorStop(.3,'rgba(35,65,91,.58)');right.addColorStop(.62,'rgba(159,205,225,.82)');right.addColorStop(1,'rgba(2,8,20,.96)');
    c.fillStyle=left;c.fillRect(7,94,16,594);c.fillStyle=right;c.fillRect(397,94,16,594);
    c.strokeStyle='rgba(226,250,255,.5)';c.lineWidth=1;
    c.beginPath();c.moveTo(9,102);c.lineTo(9,678);c.moveTo(411,102);c.lineTo(411,678);c.stroke();
    // Layered cabinet sidewalls: dark recessed channels, machined bevels and team-colour edge lighting.
    // These details stay in the cabinet margins, clear of the ball's playable lanes.
    for(const side of [0,1]){
      const x=side===0?23:397;
      const inward=side===0?1:-1;
      c.save();
      const wall=c.createLinearGradient(x,0,x+inward*9,0);
      wall.addColorStop(0,'rgba(3,10,24,.08)');
      wall.addColorStop(.28,'rgba(8,22,42,.92)');
      wall.addColorStop(.62,'rgba(40,70,96,.86)');
      wall.addColorStop(1,'rgba(4,13,30,.96)');
      c.fillStyle=wall;c.fillRect(Math.min(x,x+inward*9),104,9,566);
      c.strokeStyle='rgba(225,249,255,.62)';c.lineWidth=1;
      c.beginPath();c.moveTo(x+inward*2,108);c.lineTo(x+inward*2,666);c.stroke();
      c.strokeStyle='rgba(3,8,20,.88)';c.lineWidth=2;
      c.beginPath();c.moveTo(x+inward*8,108);c.lineTo(x+inward*8,666);c.stroke();
      // Repeated inset panels create the stepped, manufactured cabinet profile.
      for(let i=0;i<8;i++){
        const y=130+i*67;
        c.fillStyle='rgba(1,7,18,.48)';
        c.beginPath();c.roundRect(x+inward*3-2,y,5,43,2);c.fill();
        c.strokeStyle='rgba(151,207,229,.24)';c.lineWidth=.7;
        c.beginPath();c.moveTo(x+inward*3,y+3);c.lineTo(x+inward*3,y+39);c.stroke();
        c.globalAlpha=.5;
        c.fillStyle=i%2===0?'#62e7f2':'#ff83b7';
        c.fillRect(x+inward*5,y+7,1.4,28);
        c.globalAlpha=1;
      }
      // Reinforced corner caps tie the sidewalls into the top and lower apron.
      for(const y of [106,660]){
        const cap=c.createLinearGradient(x,0,x+inward*10,0);
        cap.addColorStop(0,'#071329');cap.addColorStop(.45,'#c7e9f4');cap.addColorStop(1,'#213d5c');
        c.fillStyle=cap;c.beginPath();c.roundRect(x+inward*9-3,y,10,12,2);c.fill();
        c.strokeStyle='rgba(244,254,255,.75)';c.lineWidth=.8;
        c.strokeRect(x+inward*9-3,y,10,12);
      }
      c.restore();
    }
    // Recessed cabinet screws with a cold steel face and a crisp specular glint.
    for(const x of [15,405]){
      for(const y of [116,226,336,446,556,666]){
        c.save();
        c.fillStyle='rgba(0,0,0,.68)';c.beginPath();c.arc(x,y,5.2,0,Math.PI*2);c.fill();
        const screw=c.createRadialGradient(x-1.5,y-1.7,.3,x,y,4.4);
        screw.addColorStop(0,'#f4ffff');screw.addColorStop(.35,'#9bbbd0');screw.addColorStop(.8,'#385671');screw.addColorStop(1,'#0b1930');
        c.fillStyle=screw;c.beginPath();c.arc(x,y,4.2,0,Math.PI*2);c.fill();
        c.strokeStyle='rgba(231,251,255,.72)';c.lineWidth=.8;c.beginPath();c.moveTo(x-1.8,y);c.lineTo(x+1.8,y);c.stroke();
        c.restore();
      }
    }
    // A soft reflected strip gives the lower apron a glass-and-metal finish.
    const sheen=c.createLinearGradient(0,690,0,718);
    sheen.addColorStop(0,'rgba(111,225,247,0)');sheen.addColorStop(.55,'rgba(111,225,247,.08)');sheen.addColorStop(1,'rgba(220,248,255,.22)');
    c.fillStyle=sheen;c.fillRect(18,690,384,22);
    c.restore();
  }

  private drawShooterLane() {
    const c=this.ctx;
    const rail=this.pinballAssets.shooter;
    c.save();

    // Recessed launch channel with a dark enamel bed and a narrow cyan guide light.
    const bed=c.createLinearGradient(333,0,397,0);
    bed.addColorStop(0,'#061329');bed.addColorStop(.18,'#1b3857');
    bed.addColorStop(.48,'#07152b');bed.addColorStop(.82,'#193b5d');bed.addColorStop(1,'#030b1b');
    c.fillStyle=bed;c.beginPath();c.roundRect(337,104,55,552,12);c.fill();
    if(rail.complete&&rail.naturalWidth>0)c.drawImage(rail,333,98,64,560);

    // Machined side lips and repeated fasteners establish a physical steel channel.
    for(const x of [337,392]){
      const metal=c.createLinearGradient(x-2,0,x+3,0);
      metal.addColorStop(0,'#203c59');metal.addColorStop(.35,'#f1fcff');
      metal.addColorStop(.58,'#6f99b5');metal.addColorStop(1,'#07172d');
      c.fillStyle=metal;c.fillRect(x-1,111,3,535);
      for(let y=132;y<636;y+=42){
        c.fillStyle='#061329';c.beginPath();c.arc(x+.5,y,3.1,0,Math.PI*2);c.fill();
        c.fillStyle='#d9f6ff';c.beginPath();c.arc(x-.25,y-.65,1.35,0,Math.PI*2);c.fill();
      }
    }
    const guide=c.createLinearGradient(0,0,0,1);
    guide.addColorStop(0,'rgba(70,225,255,0)');
    guide.addColorStop(.5,'rgba(70,225,255,.62)');
    guide.addColorStop(1,'rgba(70,225,255,0)');
    c.fillStyle=guide;c.fillRect(382,142,1.3,472);

    // Engraved launch label and a glowing charge scale beside the spring.
    c.fillStyle='rgba(2,10,24,.82)';c.strokeStyle='rgba(135,226,255,.7)';c.lineWidth=.8;
    c.beginPath();c.roundRect(343,525,43,29,4);c.fill();c.stroke();
    c.textAlign='center';c.textBaseline='middle';c.font='900 6px sans-serif';c.fillStyle='#dffaff';
    c.fillText('SERVE',364.5,534);c.fillStyle='#7cecff';c.font='900 7px sans-serif';c.fillText('POWER',364.5,545);
    for(let i=0;i<5;i++){
      const y=504-i*7;
      c.globalAlpha=.35+(this.plungerCharge>(i+1)/5?.65:0);
      c.fillStyle=this.plungerCharge>(i+1)/5?'#75f1ff':'#58718b';
      c.fillRect(385,y,4,4);
    }
    c.restore();
  }

  private drawPlunger() {
    const c=this.ctx;
    const asset=this.pinballAssets.plunger;
    const travel=this.reducedMotion?0:this.plungerCharge*12;
    c.save();

    // Spring well and chrome collar remain visible even if a sprite fails to load.
    c.shadowColor='#49dfff';c.shadowBlur=8;
    const well=c.createLinearGradient(338,0,394,0);
    well.addColorStop(0,'#061329');well.addColorStop(.24,'#41647e');
    well.addColorStop(.5,'#0b1c34');well.addColorStop(.78,'#6f9bb5');well.addColorStop(1,'#061329');
    c.fillStyle=well;c.beginPath();c.roundRect(343,575,44,105,7);c.fill();
    c.shadowBlur=0;

    // Exposed compression spring below the moving plunger head.
    c.strokeStyle='#b9e8f7';c.lineWidth=2;c.lineJoin='round';
    c.shadowColor='#56dfff';c.shadowBlur=5;
    c.beginPath();
    for(let i=0;i<=12;i++){
      const y=624+i*4.1;
      const x=365+(i%2===0?-8:8);
      if(i===0)c.moveTo(x,y);else c.lineTo(x,y);
    }
    c.stroke();c.shadowBlur=0;

    // Sliding polished ram: sprite supplies the authored finish, vector hardware adds depth.
    if(asset.complete&&asset.naturalWidth>0){
      c.save();c.shadowColor='#5ae9f5';c.shadowBlur=9;
      c.drawImage(asset,337,574+travel,56,94);c.restore();
    }else{
      const head=c.createLinearGradient(0,0,0,1);
      head.addColorStop(0,'#f7ffff');head.addColorStop(.28,'#a8c7d9');
      head.addColorStop(.58,'#294766');head.addColorStop(1,'#e4faff');
      c.fillStyle=head;c.strokeStyle='#f0fcff';c.lineWidth=1.2;
      c.beginPath();c.roundRect(345,578+travel,40,25,5);c.fill();c.stroke();
    }
    c.restore();
  }

  private drawBall(x:number,y:number) {
    const c=this.ctx;c.save();c.translate(x,y);c.rotate(this.ballAngle);
    const speed=Math.hypot(this.velocity.x,this.velocity.y);
    const energy=Math.max(0,Math.min(1,speed/900));
    c.shadowColor=this.accent();c.shadowBlur=13+energy*17;
    const halo=c.createRadialGradient(0,0,8,0,0,23+energy*5);
    halo.addColorStop(0,'rgba(255,255,255,0)');
    halo.addColorStop(.58,this.character==='lera'?'rgba(255,82,125,.10)':'rgba(90,233,245,.10)');
    halo.addColorStop(1,'rgba(90,220,245,0)');
    c.fillStyle=halo;c.beginPath();c.arc(0,0,23+energy*5,0,Math.PI*2);c.fill();
    c.fillStyle='rgba(2,8,20,.28)';c.beginPath();c.ellipse(3,13,13+Math.min(5,speed/260),5,0,0,Math.PI*2);c.fill();
    if (this.volleyballImage.complete && this.volleyballImage.naturalWidth > 0) {
      c.drawImage(this.volleyballImage,-21,-21,42,42);
      c.save();
      c.globalAlpha=.28+energy*.22;
      const sheen=c.createRadialGradient(-5,-7,0,-5,-7,12);
      sheen.addColorStop(0,'rgba(255,255,255,.92)');
      sheen.addColorStop(.28,'rgba(255,255,255,.28)');
      sheen.addColorStop(1,'rgba(255,255,255,0)');
      c.fillStyle=sheen;c.beginPath();c.arc(-5,-7,12,0,Math.PI*2);c.fill();
      c.strokeStyle='rgba(255,255,255,.62)';c.lineWidth=.75;
      c.beginPath();c.arc(0,0,19,-2.5,-1.15);c.stroke();
      c.restore();
    } else {
      // Always render a complete volleyball even when its external image is unavailable.
      const shell=c.createRadialGradient(-7,-9,2,0,0,23);
      shell.addColorStop(0,'#ffffff');shell.addColorStop(.68,'#f1f5f7');shell.addColorStop(1,'#78899b');
      c.fillStyle=shell;c.strokeStyle='#263c58';c.lineWidth=1.5;
      c.beginPath();c.arc(0,0,20,0,Math.PI*2);c.fill();c.stroke();
      c.save();c.beginPath();c.arc(0,0,19,0,Math.PI*2);c.clip();
      c.strokeStyle='#1d4268';c.lineWidth=3;
      c.beginPath();c.moveTo(-22,-9);c.bezierCurveTo(-7,-24,8,-14,22,-1);c.stroke();
      c.beginPath();c.moveTo(-22,8);c.bezierCurveTo(-5,-3,7,9,22,17);c.stroke();
      c.beginPath();c.moveTo(-5,-22);c.bezierCurveTo(10,-6,-10,8,4,22);c.stroke();
      c.restore();
      c.fillStyle='rgba(255,255,255,.7)';c.beginPath();c.arc(-7,-9,5,0,Math.PI*2);c.fill();
    }
    c.restore();
  }

  private flipperGeometry(side:'left'|'right', activation:number) {
    const pivot = side === 'left' ? {x:96,y:620} : {x:324,y:620};
    const rest = side === 'left' ? -0.06 : Math.PI + 0.06;
    const raised = side === 'left' ? -0.88 : Math.PI + 0.88;
    const angle = rest + (raised - rest) * activation;
    return {x:pivot.x + Math.cos(angle)*112, y:pivot.y + Math.sin(angle)*112, angle};
  }

  private drawFlipper(x:number,y:number,activation:number,side:'left'|'right') {
    const c=this.ctx;
    const blade=this.flipperGeometry(side,activation);
    const asset=this.pinballAssets.flipper;
    const accent=side==='left'?'#ff55bb':'#43dcff';
    c.save();
    c.translate(x,y);
    c.rotate(blade.angle);

    // Deep cast shadow separates the paddle from the lacquered playfield.
    c.shadowColor='#020714';
    c.shadowBlur=13;
    c.shadowOffsetY=5;
    if(asset.complete&&asset.naturalWidth>0){
      c.drawImage(asset,-18,-29,142,58);
    }else{
      const body=c.createLinearGradient(0,-25,0,25);
      body.addColorStop(0,'#f1fbff');
      body.addColorStop(.18,'#8faec5');
      body.addColorStop(.48,'#253f60');
      body.addColorStop(.78,'#0b1c36');
      body.addColorStop(1,'#d7f4ff');
      c.fillStyle=body;
      c.beginPath();
      c.moveTo(-10,-15);c.quadraticCurveTo(54,-22,113,-9);
      c.quadraticCurveTo(128,0,113,9);c.quadraticCurveTo(54,22,-10,15);
      c.quadraticCurveTo(-20,0,-10,-15);c.closePath();c.fill();
    }
    c.shadowBlur=0;c.shadowOffsetY=0;

    // Polished upper bevel, dark lower chamfer and a narrow team-colour light pipe.
    c.lineCap='round';c.lineJoin='round';
    c.strokeStyle='rgba(245,253,255,.92)';c.lineWidth=2.2;
    c.beginPath();c.moveTo(-5,-17);c.quadraticCurveTo(54,-22,111,-8);c.stroke();
    c.strokeStyle='rgba(1,7,20,.82)';c.lineWidth=2.6;
    c.beginPath();c.moveTo(-7,17);c.quadraticCurveTo(55,23,113,9);c.stroke();
    c.strokeStyle=accent;c.lineWidth=1.35;
    c.shadowColor=accent;c.shadowBlur=8;
    c.beginPath();c.moveTo(13,-19);c.quadraticCurveTo(65,-20,108,-8);c.stroke();
    c.shadowBlur=0;

    // Machined pivot collar and a small specular center cap.
    const collar=c.createRadialGradient(-2,-3,1,0,0,13);
    collar.addColorStop(0,'#f7ffff');collar.addColorStop(.28,'#b7d6e8');
    collar.addColorStop(.62,'#496985');collar.addColorStop(1,'#07152b');
    c.fillStyle=collar;c.strokeStyle='rgba(241,252,255,.9)';c.lineWidth=1.1;
    c.beginPath();c.arc(0,0,10.5,0,Math.PI*2);c.fill();c.stroke();
    c.fillStyle='#061329';c.beginPath();c.arc(0,0,3.2,0,Math.PI*2);c.fill();
    c.fillStyle='rgba(255,255,255,.9)';c.beginPath();c.arc(-1.1,-1.3,1.1,0,Math.PI*2);c.fill();
    c.restore();
  }
}
