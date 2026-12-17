import { readStored, writeStored } from './storage.mjs';
import { closestPointOnSegment, clampVectorMagnitude } from './physics-core.mjs';
type Character = 'lera' | 'nika';
const storedNumber=(key:string,fallback:number)=>{const value=Number(readStored(key,String(fallback)));return Number.isFinite(value)?value:fallback;};
type Vec = { x: number; y: number };
type Bumper = { x: number; y: number; r: number; label: string; type: 'attack'|'save'|'combo'; pulse: number; lock: number };
type Particle = {x:number;y:number;vx:number;vy:number;life:number;max:number;size:number;color:string;ring?:boolean};
type StandupTarget = {x:number;y:number;label:string;down:number;cooldown:number};

export class PinballGame {
  private canvas: HTMLCanvasElement;
  private arenaImage = new Image();
  private volleyballImage = new Image();
  private leraImage = new Image();
  private nikaImage = new Image();
  private poseCurrent: 'idle'|'run'|'receive'|'jump' = 'idle';
  private posePrevious: 'idle'|'run'|'receive'|'jump' = 'idle';
  private poseBlend = 1;
  private poseImages: Record<Character, Record<'idle'|'run'|'receive'|'jump', HTMLImageElement>> = {
    lera: {idle:new Image(),run:new Image(),receive:new Image(),jump:new Image()},
    nika: {idle:new Image(),run:new Image(),receive:new Image(),jump:new Image()}
  };
  private arenaReady = false;
  private ctx: CanvasRenderingContext2D;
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
  private soundEnabled = readStored('vp-sound','on') !== 'off';
  private volume = Math.max(0,Math.min(1,storedNumber('vp-volume',0.65)));
  private reducedMotion = readStored('vp-reduced-motion','off') === 'on';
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
    {x:104,y:420,r:26,label:'ACE',type:'attack',pulse:0,lock:0},
    {x:316,y:420,r:26,label:'DIVE',type:'save',pulse:0,lock:0}
  ];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D is not supported');
    this.ctx = context;
    this.arenaImage.onload = () => { this.arenaReady = true; this.draw(); };
    this.arenaImage.src = './arena-bg.svg';
    this.volleyballImage.src = './volleyball.svg';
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
      this.tone(880,.28,'sawtooth',.055);
      this.toast('POWER SPIKE!');
    } else {
      this.velocity.y = -Math.max(720, Math.abs(this.velocity.y) * 1.3);
      this.velocity.x *= 1.22;
      this.nikaRescueReady = true;
      this.addScore(1500);
      this.burst(this.ball.x, this.ball.y, this.colors.cyan, 54);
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

  private resize = () => {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    this.ctx.setTransform(this.canvas.width / 420, 0, 0, this.canvas.height / 720, 0, 0);
    this.draw();
  };

  private loop = (time: number) => {
    const frameDt = Math.min((time - (this.lastTime || time)) / 1000, 0.05);
    this.lastTime = time;
    if(this.running && !this.active && this.plungerHeld) this.plungerCharge=Math.min(1,this.plungerCharge+frameDt*0.72);
    if (this.running && this.active && !this.paused) {
      // Fixed-step simulation keeps collisions stable across 60/120/144 Hz displays.
      this.accumulator = Math.min(this.accumulator + frameDt, 0.1);
      const step = 1 / 120;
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
      this.addScore(this.character === 'lera' ? 320 : 180);
      this.power = Math.min(100, this.power + (this.character === 'lera' ? 13 : 8));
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
          const specialist = (this.character === 'lera' && b.type === 'attack') || (this.character === 'nika' && b.type === 'save');
          const restitution = specialist ? 1.62 : 1.28;
          this.velocity.x -= (1 + restitution) * dot * nx;
          this.velocity.y -= (1 + restitution) * dot * ny;
          this.velocity.x *= 1.035;
          this.velocity.y *= 1.035;
          if (b.lock <= 0) this.hitBumper(b);
        }
      }
    }

    // Stand-up target bank: rectangular face collision, one scoring event per reset.
    for(const target of this.bankTargets){
      target.cooldown=Math.max(0,target.cooldown-dt);
      target.down=Math.max(0,target.down-dt);
      if(target.cooldown>0)continue;
      const dx=this.ball.x-target.x,dy=this.ball.y-target.y;
      if(Math.abs(dx)<17 && Math.abs(dy)<12){
        if(Math.abs(this.velocity.y)>=Math.abs(this.velocity.x)){
          this.ball.y=target.y+(dy<0?-12:12);this.velocity.y=-this.velocity.y*.9;
        }else{
          this.ball.x=target.x+(dx<0?-17:17);this.velocity.x=-this.velocity.x*.88;
        }
        target.down=.34;target.cooldown=1.1;
        this.addScore(650*this.rally);this.power=Math.min(100,this.power+12);
        this.rally=Math.min(9,this.rally+.22);this.bankProgress++;
        this.burst(target.x,target.y,this.colors.gold,18);this.tone(820,.12,'triangle',.04);
        this.toast(target.label+' TARGET!');
        if(this.bankProgress>=3){this.bankProgress=0;this.careerBanks++;this.addScore(1800);this.power=Math.min(100,this.power+18);this.rally=Math.min(9,this.rally+.5);this.toast('TARGET BANK COMPLETE!');}
      }
    }

    // Flipper collision uses segment distance and only scores on a real impact.
    const leftBlade = this.flipperGeometry('left', this.leftAnim);
    const rightBlade = this.flipperGeometry('right', this.rightAnim);
    this.collideFlipper(126,620,leftBlade.x,leftBlade.y,leftBlade.angle,this.leftAngularVelocity,this.leftHitCooldown,'left');
    this.collideFlipper(294,620,rightBlade.x,rightBlade.y,rightBlade.angle,this.rightAngularVelocity,this.rightHitCooldown,'right');

    // Triangular rubber slingshots use segment collision, not a proximity score trigger.
    this.collideSling(68,520,126,585,'left');
    this.collideSling(352,520,294,585,'right');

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
    if(dist>=radius||dist===0||cooldown>0)return;
    let nx=ox/dist,ny=oy/dist;
    // Orient the normal toward the playfield so the rubber cannot pull the ball outward.
    if(side==='left'&&nx<0){nx=-nx;ny=-ny;}
    if(side==='right'&&nx>0){nx=-nx;ny=-ny;}
    this.ball.x=px+nx*radius;this.ball.y=py+ny*radius;
    const approach=this.velocity.x*nx+this.velocity.y*ny;
    if(approach>=0)return;
    const kick=-(1+1.12)*approach;
    this.velocity.x+=kick*nx;this.velocity.y+=kick*ny;
    this.velocity.x*=1.04;this.velocity.y*=1.04;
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
    if(distance>=contactRadius || distance===0 || cooldown>0) return;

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

    if(side==='left') this.leftHitCooldown=.14; else this.rightHitCooldown=.14;
    this.addScore(pressed?180:90);
    this.power=Math.min(100,this.power+(this.character==='lera'?9:12));
    this.rally=Math.min(9,this.rally+.12);
    this.burst(this.ball.x,this.ball.y,this.accent(),pressed?16:9);
    this.tone(pressed?480:340,.07,'square',.025);
    if(this.character==='lera' && pressed) this.toast('ATTACK FLIP!');
    else if(this.character==='nika' && pressed) this.toast('CONTROL PASS!');
  }

  private hitBumper(b:Bumper) {
    b.pulse=1; b.lock=.34;
    const specialist=(this.character==='lera'&&b.type==='attack')||(this.character==='nika'&&b.type==='save');
    const base=b.type==='combo'?520:280;
    this.addScore(Math.round(base*this.rally*(specialist?1.85:1)));
    this.rally=Math.min(9,this.rally+(specialist ? .28 : .14));
    this.power=Math.min(100,this.power+(specialist?19:10));
    const color=b.type==='attack'?this.colors.pink:b.type==='save'?this.colors.cyan:this.colors.gold;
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
        this.burst(210,310,this.colors.gold,34);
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
      this.particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:.35+Math.random()*.55,max:.9,size:1.5+Math.random()*3.5,color});
    }
    // Expanding impact halo makes hard hits readable without changing collision physics.
    if(!this.reducedMotion){
      this.particles.push({x,y,vx:0,vy:0,life:.34,max:.34,size:7,color,ring:true});
      this.particles.push({x,y,vx:0,vy:0,life:.22,max:.22,size:3,color:'#ffffff',ring:true});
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
      const bg=c.createLinearGradient(0,0,0,this.height);
      bg.addColorStop(0,'#101a37');bg.addColorStop(.55,'#0b1530');bg.addColorStop(1,'#101328');
      c.fillStyle=bg;c.fillRect(0,0,this.width,this.height);
    }
    // Slow stadium light sweep adds depth without obscuring the playable lanes.
    if(!this.reducedMotion){
      const phase=performance.now()*.00016;
      c.save();c.globalCompositeOperation='screen';
      for(let i=0;i<3;i++){
        const x=42+((phase*130+i*151)%500)-40;
        const beam=c.createLinearGradient(x-28,90,x+35,560);
        beam.addColorStop(0,'rgba(100,225,255,0)');
        beam.addColorStop(.45,'rgba(100,225,255,.035)');
        beam.addColorStop(1,'rgba(100,225,255,0)');
        c.fillStyle=beam;c.beginPath();c.moveTo(x-9,90);c.lineTo(x+9,90);c.lineTo(x+72,560);c.lineTo(x-72,560);c.closePath();c.fill();
      }
      c.restore();
    }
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
    c.fillStyle='rgba(4,10,26,.76)';c.strokeStyle='rgba(117,220,245,.5)';c.lineWidth=1;
    c.beginPath();c.roundRect(7,5,406,88,10);c.fill();c.stroke();
    const drawPortrait=(img:HTMLImageElement,x:number,y:number,w:number,h:number)=>{
      if(!img.complete||img.naturalWidth===0)return;
      const scale=Math.min(w/img.naturalWidth,h/img.naturalHeight);
      const dw=img.naturalWidth*scale,dh=img.naturalHeight*scale;
      c.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
    };
    drawPortrait(this.leraImage,13,5,58,68);
    drawPortrait(this.nikaImage,349,5,58,68);
    c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle='#ff9ab7';c.font='900 9px sans-serif';c.fillText('LERA',78,31);
    c.fillStyle='#f6fbff';c.font='900 17px sans-serif';c.fillText('11',78,54);
    c.textAlign='right';c.fillStyle='#83f2f6';c.font='900 9px sans-serif';c.fillText('NIKA',342,31);
    c.fillStyle='#f6fbff';c.font='900 17px sans-serif';c.fillText('14',342,54);
    c.textAlign='center';c.fillStyle='#80eaf4';c.font='900 8px sans-serif';c.fillText('VOLLEYBALL PINBALL',210,27);
    c.fillStyle='#ffffff';c.font='900 13px sans-serif';c.fillText(String(this.score).padStart(6,'0'),210,47);
    c.fillStyle='#a9b9d1';c.font='700 7px sans-serif';c.fillText('BALL '+Math.max(0,4-this.balls)+' / 3',210,62);
    c.restore();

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
    const drawCharacter=(who:Character,x:number)=>{
      const chosen=who===selected;
      const opacity=chosen ? .98 : .58;
      const tint=who==='lera'?'#ff6c9c':'#5ae9f5';
      const poses=this.poseImages[who];
      const px=x+39;
      c.save();
      const glow=c.createRadialGradient(px,466,5,px,466,57);
      glow.addColorStop(0,who==='lera'?'rgba(255,91,151,.22)':'rgba(75,220,245,.22)');
      glow.addColorStop(1,'rgba(3,10,26,0)');
      c.fillStyle=glow;c.beginPath();c.ellipse(px,466,57,23,0,0,Math.PI*2);c.fill();
      c.fillStyle='rgba(4,13,31,.88)';c.strokeStyle=tint;c.lineWidth=1.2;
      c.beginPath();c.roundRect(x+3,454,72,17,5);c.fill();c.stroke();
      c.strokeStyle='rgba(236,251,255,.55)';c.lineWidth=.7;
      c.beginPath();c.moveTo(x+10,458);c.lineTo(x+68,458);c.stroke();
      c.fillStyle=tint;c.font='900 7px sans-serif';c.textAlign='center';c.textBaseline='middle';
      c.fillText(who==='lera'?'LERA  •  #11':'NIKA  •  #14',px,465);
      c.restore();
      if(this.poseBlend<1&&activePose!==previousPose){
        drawAthlete(poses[previousPose],x,304,78,151,opacity*(1-this.poseBlend));
      }
      drawAthlete(poses[activePose],x,304,78,151,opacity*(activePose===previousPose?1:this.poseBlend));
      if(chosen){
        c.save();c.globalAlpha=.35+Math.sin(performance.now()*.003)*.12;
        c.strokeStyle=tint;c.lineWidth=1.2;c.shadowColor=tint;c.shadowBlur=12;
        c.beginPath();c.ellipse(px,449,35,5,0,0,Math.PI*2);c.stroke();c.restore();
      }
    };
    drawCharacter('lera',34);
    drawCharacter('nika',308);

    // Layered cabinet side rails: dark steel chassis, brushed-metal lips and recessed fasteners.
    c.save();
    const rail=(x:number,flip:boolean)=>{
      c.save();c.translate(x,0);if(flip)c.scale(-1,1);
      const body=c.createLinearGradient(-7,0,8,0);
      body.addColorStop(0,'#050b18');body.addColorStop(.24,'#243b55');body.addColorStop(.48,'#a8c5d5');body.addColorStop(.62,'#38536e');body.addColorStop(1,'#080f20');
      c.fillStyle=body;c.strokeStyle='rgba(219,244,255,.62)';c.lineWidth=1;
      c.beginPath();c.moveTo(-7,104);c.lineTo(7,104);c.lineTo(7,598);c.quadraticCurveTo(7,635,39,653);c.lineTo(31,661);c.quadraticCurveTo(-7,641,-7,598);c.closePath();c.fill();c.stroke();
      c.strokeStyle='rgba(255,255,255,.65)';c.lineWidth=1.2;c.beginPath();c.moveTo(-2,111);c.lineTo(-2,594);c.quadraticCurveTo(-2,627,30,649);c.stroke();
      c.strokeStyle=this.accent();c.globalAlpha=.65;c.lineWidth=2;c.shadowBlur=12;c.shadowColor=this.accent();
      c.beginPath();c.moveTo(5,112);c.lineTo(5,592);c.quadraticCurveTo(5,628,34,647);c.stroke();
      c.shadowBlur=0;c.globalAlpha=1;
      for(const y of [125,246,365,486,578]){
        c.fillStyle='#0a1424';c.beginPath();c.arc(0,y,3.2,0,Math.PI*2);c.fill();
        c.strokeStyle='#d5e8f2';c.lineWidth=1;c.beginPath();c.arc(0,y,2,0,Math.PI*2);c.stroke();
        c.strokeStyle='#506b82';c.beginPath();c.moveTo(-1.3,y);c.lineTo(1.3,y);c.stroke();
      }
      c.restore();
    };
    rail(43,false);rail(377,true);c.restore();
    // Playfield inset seams and court-zone markings.
    c.save();c.strokeStyle='rgba(174,222,239,.22)';c.lineWidth=1;
    c.strokeRect(55,125,310,395);
    c.strokeStyle='rgba(220,244,255,.16)';c.setLineDash([3,6]);
    c.beginPath();c.moveTo(61,322);c.lineTo(359,322);c.moveTo(61,430);c.lineTo(359,430);c.stroke();
    c.setLineDash([]);
    c.strokeStyle='rgba(255,255,255,.13)';c.lineWidth=2;
    c.beginPath();c.moveTo(58,128);c.lineTo(362,128);c.moveTo(58,517);c.lineTo(362,517);c.stroke();
    c.restore();

    // Attack and defense court zones.
    c.save();c.setLineDash([5,7]);c.strokeStyle='rgba(255,255,255,.15)';c.lineWidth=1;
    c.beginPath();c.ellipse(210,190,115,44,0,0,Math.PI*2);c.stroke();
    c.beginPath();c.ellipse(210,480,118,48,0,0,Math.PI*2);c.stroke();c.restore();
    c.font='800 10px sans-serif';c.textAlign='center';c.fillStyle='rgba(132,204,226,.48)';
    c.fillText('ATTACK ZONE',210,145);c.fillText('DEFENSE ZONE',210,535);

    this.drawShooterLane();

    // Professional tensioned net: padded posts, braided top tape, woven mesh and floor anchors.
    c.save();
    const post=(x:number)=>{
      const metal=c.createLinearGradient(x-5,0,x+5,0);
      metal.addColorStop(0,'#15283d');metal.addColorStop(.28,'#e5f7ff');metal.addColorStop(.55,'#7898ae');metal.addColorStop(1,'#101c30');
      c.fillStyle=metal;c.strokeStyle='rgba(226,249,255,.8)';c.lineWidth=1;
      c.beginPath();c.roundRect(x-4,267,8,48,3);c.fill();c.stroke();
      c.fillStyle='#c9e8f4';c.beginPath();c.ellipse(x,316,8,3,0,0,Math.PI*2);c.fill();
      c.fillStyle='#314c66';c.fillRect(x-7,318,14,4);
    };
    post(64);post(356);
    c.shadowBlur=18;c.shadowColor='#65d9ed';
    const tape=c.createLinearGradient(0,267,0,281);
    tape.addColorStop(0,'#f4ffff');tape.addColorStop(.35,'#65cfe1');tape.addColorStop(.7,'#1d617c');tape.addColorStop(1,'#d7faff');
    c.fillStyle=tape;c.beginPath();c.roundRect(64,267,292,11,4);c.fill();
    c.shadowBlur=0;c.strokeStyle='rgba(9,30,50,.8)';c.lineWidth=1;c.stroke();
    const shake=this.reducedMotion?0:this.netShake;
    const wave=(x:number)=>Math.sin((x-64)*.035+performance.now()*.012)*shake*3.2;
    c.strokeStyle='rgba(160,239,250,.52)';c.lineWidth=.85;
    for(let x=69;x<356;x+=8){
      c.beginPath();c.moveTo(x,280);c.lineTo(x+7,310+wave(x+7));c.stroke();
      c.beginPath();c.moveTo(x+7,280);c.lineTo(x,310+wave(x));c.stroke();
    }
    c.strokeStyle='rgba(210,249,255,.42)';c.lineWidth=.8;
    for(let y=284;y<310;y+=6){c.beginPath();c.moveTo(68,y);c.quadraticCurveTo(210,y+wave(210)*.45,352,y);c.stroke();}
    c.strokeStyle='rgba(255,255,255,.18)';c.lineWidth=2;
    c.beginPath();c.moveTo(68,311+wave(68));c.quadraticCurveTo(210,316+wave(210),352,311+wave(352));c.stroke();
    c.restore();

    // Twin-rail stainless orbit wireform with cross-braces and illuminated entry switch.
    c.save();
    const ramp=(offset:number)=>{
      c.beginPath();c.moveTo(355+offset,492);
      c.bezierCurveTo(398+offset,430,393+offset,330,348+offset,298);
    };
    c.lineCap='round';c.lineWidth=10;c.strokeStyle='rgba(4,10,23,.82)';ramp(0);c.stroke();
    c.lineWidth=3.4;c.strokeStyle='#d5e5ee';ramp(-5);c.stroke();ramp(5);c.stroke();
    c.lineWidth=1.2;c.strokeStyle='#fff4c9';c.shadowBlur=11;c.shadowColor='#ffd77a';ramp(-5);c.stroke();ramp(5);c.stroke();
    c.shadowBlur=0;
    for(let i=0;i<7;i++){
      const t=i/8,u=1-t;
      const x=u*u*u*355+3*u*u*t*398+3*u*t*t*393+t*t*t*348;
      const y=u*u*u*492+3*u*u*t*430+3*u*t*t*330+t*t*t*298;
      c.strokeStyle='#8198a9';c.lineWidth=2;c.beginPath();c.moveTo(x-5,y);c.lineTo(x+5,y);c.stroke();
      c.fillStyle='#e6f4f8';c.beginPath();c.arc(x-5,y,1.3,0,Math.PI*2);c.fill();c.beginPath();c.arc(x+5,y,1.3,0,Math.PI*2);c.fill();
    }
    c.fillStyle='#ffe5a0';c.font='800 8px sans-serif';c.textAlign='center';c.fillText('ORBIT',365,390);
    c.restore();

    // Three illuminated stand-up targets mounted on a shared metal bank.
    c.save();
    c.fillStyle='#0a1428';c.strokeStyle='#8ca9c4';c.lineWidth=2;
    c.beginPath();c.roundRect(111,91,198,69,8);c.fill();c.stroke();
    for(const t of this.bankTargets){
      const lowered=t.down>0;
      const recoil=lowered?Math.sin((1-t.down/.34)*Math.PI)*5:0;
      const y=t.y+(lowered?8-recoil:0);
      c.shadowColor='#ffd77a';c.shadowBlur=lowered?2:13;
      const face=c.createLinearGradient(t.x-14,y-12,t.x+14,y+12);
      face.addColorStop(0,lowered?'#665c49':'#fff0b7');
      face.addColorStop(.3,lowered?'#8a713e':'#ffd77a');
      face.addColorStop(1,'#533e25');
      // Hinged target face, steel hinge bar, side pins and recessed label window.
      c.fillStyle='#17263b';c.fillRect(t.x-16,y-13,32,26);
      c.fillStyle=face;c.fillRect(t.x-12,y-9,24,18);
      c.shadowBlur=0;c.strokeStyle='#f8e6b2';c.lineWidth=1.5;c.strokeRect(t.x-12,y-9,24,18);
      c.fillStyle='#dceaf2';c.fillRect(t.x-17,y-13,3,26);c.fillRect(t.x+14,y-13,3,26);
      c.fillStyle='#718ba2';for(const sy of [y-10,y+10]){c.beginPath();c.arc(t.x,sy,1.5,0,Math.PI*2);c.fill();}
      c.fillStyle='#10182b';c.font='900 6px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(t.label,t.x,y);
    }
    c.restore();

    // Physical pop-bumper assemblies: metal mounting plate, rubber skirt,
    // illuminated cap, chrome lip and visible mounting screws.
    for(const b of this.bumpers){
      const color=b.type==='attack'?this.colors.pink:b.type==='save'?this.colors.cyan:this.colors.gold;
      const radius=b.r+b.pulse*4;
      c.save();
      c.shadowColor=color;c.shadowBlur=8+b.pulse*24;
      const plate=c.createRadialGradient(b.x-5,b.y-7,2,b.x,b.y,b.r+13);
      plate.addColorStop(0,'#7187a5');plate.addColorStop(.58,'#263650');plate.addColorStop(1,'#080f20');
      c.fillStyle=plate;c.beginPath();c.arc(b.x,b.y,b.r+13,0,Math.PI*2);c.fill();
      c.shadowBlur=0;c.strokeStyle='#d9f6ff';c.lineWidth=2.8;c.stroke();
      // Machined chrome rings, engraved radial grooves and fasteners give each
      // pop bumper a physical, manufactured pinball-part appearance.
      c.strokeStyle='rgba(220,246,255,.58)';c.lineWidth=1.15;
      c.beginPath();c.arc(b.x,b.y,b.r+10,0,Math.PI*2);c.stroke();
      c.strokeStyle='rgba(4,12,29,.72)';c.lineWidth=2;
      c.beginPath();c.arc(b.x,b.y,b.r+5,0,Math.PI*2);c.stroke();
      for(let groove=0;groove<16;groove++){
        const a=groove*Math.PI/8;
        const inner=b.r+5,outer=b.r+11;
        c.strokeStyle=groove%2?'rgba(210,240,255,.65)':'rgba(5,15,34,.9)';
        c.lineWidth=1.3;c.beginPath();
        c.moveTo(b.x+Math.cos(a)*inner,b.y+Math.sin(a)*inner);
        c.lineTo(b.x+Math.cos(a)*outer,b.y+Math.sin(a)*outer);c.stroke();
      }
      c.strokeStyle='rgba(255,255,255,.28)';c.lineWidth=1;
      c.beginPath();c.arc(b.x,b.y,b.r+8,0,Math.PI*2);c.stroke();
      for(let i=0;i<3;i++){
        const a=-Math.PI/2+i*Math.PI*2/3;
        const sx=b.x+Math.cos(a)*(b.r+8),sy=b.y+Math.sin(a)*(b.r+8);
        c.fillStyle='#dceaf2';c.beginPath();c.arc(sx,sy,2.2,0,Math.PI*2);c.fill();
        c.strokeStyle='#52677f';c.lineWidth=1;c.beginPath();c.moveTo(sx-1,sy);c.lineTo(sx+1,sy);c.stroke();
      }
      const skirt=c.createRadialGradient(b.x,b.y,Math.max(1,b.r*.55),b.x,b.y,b.r+2);
      skirt.addColorStop(0,'#17263e');skirt.addColorStop(.72,'#30435d');skirt.addColorStop(1,'#080e1c');
      c.fillStyle=skirt;c.beginPath();c.arc(b.x,b.y,radius+2,0,Math.PI*2);c.fill();
      c.shadowColor=color;c.shadowBlur=14+b.pulse*26;
      const cap=c.createRadialGradient(b.x-radius*.28,b.y-radius*.34,2,b.x,b.y,radius);
      cap.addColorStop(0,'#ffffff');cap.addColorStop(.16,color);cap.addColorStop(.62,b.type==='combo'?'#8b6325':'#17405a');cap.addColorStop(1,'#0a1427');
      c.fillStyle=cap;c.beginPath();c.arc(b.x,b.y,radius-3,0,Math.PI*2);c.fill();
      c.shadowBlur=0;c.strokeStyle='rgba(255,255,255,.92)';c.lineWidth=2;c.stroke();
      // Animated inner lens and specular highlight track the impact compression.
      c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=1;
      c.beginPath();c.arc(b.x,b.y,Math.max(3,radius-7),-.9,2.4);c.stroke();
      c.fillStyle='rgba(255,255,255,.82)';
      c.beginPath();c.ellipse(b.x-radius*.28,b.y-radius*.36,Math.max(2,radius*.18),Math.max(1,radius*.09),-.55,0,Math.PI*2);c.fill();
      c.fillStyle='#f4f8ff';c.font='900 8px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(b.label,b.x,b.y);
      c.restore();
    }

    // Slingshot rubber assemblies and triangular kick plates.
    for(const side of ['left','right'] as const){
      const points=side==='left'?[[54,505],[112,505],[132,590],[54,548]]:[[366,505],[308,505],[288,590],[366,548]];
      c.save();c.shadowColor=this.accent();c.shadowBlur=14;
      const plate=c.createLinearGradient(0,500,0,592);
      plate.addColorStop(0,'#506a83');plate.addColorStop(.18,'#1c2d46');plate.addColorStop(.72,'#0b1428');plate.addColorStop(1,'#344e68');
      c.fillStyle=plate;c.strokeStyle='#c2dce9';c.lineWidth=2;
      c.beginPath();c.moveTo(points[0][0],points[0][1]);c.lineTo(points[1][0],points[1][1]);c.lineTo(points[2][0],points[2][1]);c.lineTo(points[3][0],points[3][1]);c.closePath();c.fill();c.stroke();
      c.shadowBlur=0;c.strokeStyle='rgba(225,246,255,.3)';c.lineWidth=1;
      c.beginPath();c.moveTo(points[0][0]+7,points[0][1]+18);c.lineTo(points[2][0]-12,points[2][1]-18);c.stroke();
      // Replaceable rubber cushion with a layered luminous core and molded ribs.
      c.strokeStyle='#07101d';c.lineWidth=13;c.lineCap='round';
      c.beginPath();c.moveTo(points[0][0]+8,points[0][1]+8);c.lineTo(points[2][0]-5,points[2][1]-8);c.stroke();
      c.strokeStyle=this.accent();c.lineWidth=8;c.shadowBlur=11;c.shadowColor=this.accent();
      c.beginPath();c.moveTo(points[0][0]+8,points[0][1]+8);c.lineTo(points[2][0]-5,points[2][1]-8);c.stroke();
      c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=1.3;c.shadowBlur=0;
      c.beginPath();c.moveTo(points[0][0]+10,points[0][1]+8);c.lineTo(points[2][0]-7,points[2][1]-8);c.stroke();
      c.fillStyle='#dff7ff';c.strokeStyle='#425b72';c.lineWidth=1;
      for(const p of [points[0],points[1],points[2],points[3]]){c.beginPath();c.arc(p[0],p[1],3.2,0,Math.PI*2);c.fill();c.stroke();}
      c.restore();
    }
    // Machined inlane guide rails with polished inner lips and mounting studs.
    c.save();c.lineCap='round';
    c.strokeStyle='rgba(2,8,19,.9)';c.lineWidth=11;
    c.beginPath();c.moveTo(78,520);c.lineTo(146,614);c.moveTo(342,520);c.lineTo(274,614);c.stroke();
    c.strokeStyle='#8fa9bb';c.lineWidth=6;
    c.beginPath();c.moveTo(78,520);c.lineTo(146,614);c.moveTo(342,520);c.lineTo(274,614);c.stroke();
    c.strokeStyle='#e5f7ff';c.lineWidth=1.5;c.shadowBlur=7;c.shadowColor='#9ceeff';
    c.beginPath();c.moveTo(75,520);c.lineTo(143,614);c.moveTo(345,520);c.lineTo(277,614);c.stroke();
    c.shadowBlur=0;c.fillStyle='#d7eaf4';
    for(const [x,y] of [[78,520],[146,614],[342,520],[274,614]]){c.beginPath();c.arc(x,y,3,0,Math.PI*2);c.fill();}
    c.restore();
    this.drawFlipper(126,620,this.leftAnim,'left');
    this.drawFlipper(294,620,this.rightAnim,'right');

    // Drain channel.
    c.fillStyle='rgba(4,8,19,.88)';c.fillRect(170,645,80,30);
    c.strokeStyle='rgba(143,197,225,.42)';c.lineWidth=2;c.strokeRect(170,645,80,30);
    c.fillStyle='rgba(143,197,225,.35)';c.font='700 7px sans-serif';c.textAlign='center';c.fillText('DRAIN',210,663);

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

    // Character-tinted arena light.
    const vignette=c.createRadialGradient(210,330,190,210,330,450);
    vignette.addColorStop(0,'rgba(0,0,0,0)');vignette.addColorStop(1,'rgba(0,0,0,.46)');
    c.fillStyle=vignette;c.fillRect(0,0,this.width,this.height);
  }

  private drawShooterLane() {
    const c=this.ctx;
    c.save();
    const drawRail=(x:number)=>{
      const metal=c.createLinearGradient(x-4,0,x+4,0);
      metal.addColorStop(0,'#071329');metal.addColorStop(.24,'#55758f');
      metal.addColorStop(.48,'#f1ffff');metal.addColorStop(.7,'#52738c');metal.addColorStop(1,'#071329');
      c.strokeStyle=metal;c.lineWidth=5;c.beginPath();c.moveTo(x,124);c.lineTo(x,650);c.stroke();
      c.strokeStyle='rgba(225,251,255,.72)';c.lineWidth=1;c.beginPath();c.moveTo(x-1,128);c.lineTo(x-1,646);c.stroke();
    };
    c.shadowColor='#5ae9f5';c.shadowBlur=8;
    drawRail(345);drawRail(385);
    c.shadowBlur=0;
    c.fillStyle='rgba(4,13,31,.82)';c.strokeStyle='#7edce9';c.lineWidth=1.5;
    c.beginPath();c.roundRect(349,616,32,38,5);c.fill();c.stroke();
    c.fillStyle='rgba(90,233,245,.13)';c.fillRect(351,620,28,25);
    c.restore();
  }

  private drawPlunger() {
    const c=this.ctx;
    const charge=this.plungerCharge;
    c.save();
    c.translate(365,620);
    c.shadowColor='#5ae9f5';c.shadowBlur=9;
    c.fillStyle='#0c1930';c.strokeStyle='#d7faff';c.lineWidth=1.5;
    c.beginPath();c.roundRect(-12,5,24,28,5);c.fill();c.stroke();
    c.shadowBlur=0;
    c.strokeStyle='#b9eefa';c.lineWidth=3;
    c.beginPath();c.moveTo(0,30);c.lineTo(0,3+charge*12);c.stroke();
    const top=3+charge*12;
    c.strokeStyle='#e7fcff';c.lineWidth=2;
    c.beginPath();
    for(let i=0;i<8;i++){const y=top+i*2.1;if(i===0)c.moveTo(-5,y);else c.lineTo(i%2===0?-5:5,y);}
    c.stroke();
    c.fillStyle='#d9fbff';c.shadowColor='#69eaff';c.shadowBlur=12;
    c.fillRect(-9,top-5,18,7);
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
    c.fillStyle='rgba(2,8,20,.28)';c.beginPath();c.ellipse(3,10,10+Math.min(4,speed/260),4,0,0,Math.PI*2);c.fill();
    if (this.volleyballImage.complete && this.volleyballImage.naturalWidth > 0) {
      c.drawImage(this.volleyballImage,-16,-16,32,32);
      c.save();
      c.globalAlpha=.28+energy*.22;
      const sheen=c.createRadialGradient(-5,-7,0,-5,-7,12);
      sheen.addColorStop(0,'rgba(255,255,255,.92)');
      sheen.addColorStop(.28,'rgba(255,255,255,.28)');
      sheen.addColorStop(1,'rgba(255,255,255,0)');
      c.fillStyle=sheen;c.beginPath();c.arc(-5,-7,12,0,Math.PI*2);c.fill();
      c.strokeStyle='rgba(255,255,255,.62)';c.lineWidth=.75;
      c.beginPath();c.arc(0,0,14.4,-2.5,-1.15);c.stroke();
      c.restore();
    } else {
      const shell=c.createRadialGradient(-4,-5,1,0,0,13);
      shell.addColorStop(0,'#fff');shell.addColorStop(.7,'#f4f4ed');shell.addColorStop(1,'#8796a7');
      c.fillStyle=shell;c.beginPath();c.arc(0,0,12,0,Math.PI*2);c.fill();
      c.strokeStyle='#176bb5';c.lineWidth=3;c.beginPath();c.arc(-2,-1,9,-1.2,1.3);c.stroke();
      c.strokeStyle='#f3c52f';c.beginPath();c.arc(2,1,9,1.5,4.2);c.stroke();
    }
    c.restore();
  }

  private flipperGeometry(side:'left'|'right', activation:number) {
    const pivot = side === 'left' ? {x:126,y:620} : {x:294,y:620};
    const rest = side === 'left' ? -0.06 : Math.PI + 0.06;
    const raised = side === 'left' ? -0.88 : Math.PI + 0.88;
    const angle = rest + (raised - rest) * activation;
    return {x:pivot.x + Math.cos(angle)*86, y:pivot.y + Math.sin(angle)*86, angle};
  }

  private drawFlipper(x:number,y:number,activation:number,side:'left'|'right') {
    const c=this.ctx;
    const blade=this.flipperGeometry(side,activation);
    const angle=blade.angle;
    // Metal pivot bracket sits below the bat, with visible mounting screws.
    c.save();c.translate(x,y);c.rotate(angle);
    c.shadowColor='#07101f';c.shadowBlur=8;c.fillStyle='#0b1427';
    c.strokeStyle='#9cb8ca';c.lineWidth=1.6;
    c.beginPath();c.roundRect(-13,-17,27,34,6);c.fill();c.stroke();
    c.shadowBlur=0;
    for(const sy of [-10,10]){
      c.fillStyle='#dceaf4';c.beginPath();c.arc(0,sy,2.4,0,Math.PI*2);c.fill();
      c.strokeStyle='#536a82';c.lineWidth=.8;c.beginPath();c.moveTo(-1.2,sy);c.lineTo(1.2,sy);c.stroke();
    }
    const length=86;
    c.shadowColor=this.accent();c.shadowBlur=activation>0.15?22:10;
    const body=c.createLinearGradient(0,-11,0,11);
    body.addColorStop(0,'#f8fdff');
    body.addColorStop(.16,side==='left'?'#ff9ec3':'#8df7ff');
    body.addColorStop(.42,side==='left'?'#d34a91':'#258ab2');
    body.addColorStop(.78,side==='left'?'#6b285f':'#174b79');
    body.addColorStop(1,'#101a31');
    c.fillStyle=body;
    c.beginPath();
    c.moveTo(-8,-7);c.lineTo(length-15,-10);c.quadraticCurveTo(length+3,-8,length+3,0);
    c.quadraticCurveTo(length+3,8,length-15,10);c.lineTo(-8,7);c.quadraticCurveTo(-13,0,-8,-7);c.closePath();c.fill();
    c.shadowBlur=0;c.strokeStyle='rgba(255,255,255,.92)';c.lineWidth=1.6;c.stroke();
    c.strokeStyle='rgba(255,255,255,.42)';c.lineWidth=2;
    c.beginPath();c.moveTo(4,-3);c.lineTo(length-15,-4);c.stroke();
    c.strokeStyle=side==='left'?'#ffb4d1':'#a4fbff';c.lineWidth=2.2;
    c.beginPath();c.moveTo(10,4);c.lineTo(length-18,4);c.stroke();
    // Visible return spring and solenoid housing react to the flipper stroke.
    c.shadowBlur=0;c.fillStyle='#101b2e';c.strokeStyle='#9bb7ca';c.lineWidth=1;
    c.beginPath();c.roundRect(7,-17,17,34,4);c.fill();c.stroke();
    c.strokeStyle='#d9f4ff';c.lineWidth=1.6;c.beginPath();
    for(let i=0;i<7;i++){const sx=10+i*2.1,sy=(i%2===0?-1:1)*(5+activation*2);if(i===0)c.moveTo(sx,sy);else c.lineTo(sx,sy);}
    c.stroke();c.fillStyle='#718da5';c.fillRect(22,-12,7,24);
    c.restore();
    // Exposed pivot cap and polished central axle.
    c.save();c.shadowColor=this.accent();c.shadowBlur=14;
    c.fillStyle='#101b35';c.strokeStyle='#e3f8ff';c.lineWidth=2.4;
    c.beginPath();c.arc(x,y,13,0,Math.PI*2);c.fill();c.stroke();
    c.fillStyle='#536b84';c.beginPath();c.arc(x,y,8,0,Math.PI*2);c.fill();
    c.fillStyle=side==='left'?'#ff8ab4':'#7ef4ff';
    c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fill();
    c.restore();
  }
}
