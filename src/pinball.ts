type Character = 'lera' | 'nika';
type Vec = { x: number; y: number };

type Bumper = { x: number; y: number; r: number; label: string; type: 'attack'|'save'|'combo'; pulse: number };

export class PinballGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 420;
  private height = 720;
  private dpr = 1;
  private ball: Vec = { x: 350, y: 565 };
  private velocity: Vec = { x: 0, y: 0 };
  private active = false;
  private running = false;
  private character: Character = 'lera';
  private left = false;
  private right = false;
  private leftAnim = 0;
  private rightAnim = 0;
  private score = 0;
  private power = 0;
  private rally = 1;
  private balls = 3;
  private launchReady = true;
  private lastTime = 0;
  private raf = 0;
  private particles: Array<{x:number;y:number;vx:number;vy:number;life:number;max:number;size:number}> = [];
  private bumpers: Bumper[] = [
    {x:116,y:200,r:39,label:'SPIKE',type:'attack',pulse:0},
    {x:304,y:200,r:39,label:'SAVE',type:'save',pulse:0},
    {x:210,y:310,r:46,label:'RALLY',type:'combo',pulse:0},
    {x:104,y:405,r:27,label:'ACE',type:'attack',pulse:0},
    {x:316,y:405,r:27,label:'DIVE',type:'save',pulse:0}
  ];
  private readonly colors = { pink:'#ff527d', cyan:'#5ae9f5', gold:'#ffd77a' };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D is not supported');
    this.ctx = context;
    this.resize();
    window.addEventListener('resize', this.resize);
    this.draw();
    this.raf = requestAnimationFrame(this.loop);
  }

  setCharacter(character: Character) {
    this.character = character;
    this.power = Math.max(0, this.power - 8);
    this.updateHud();
    this.draw();
  }

  start() {
    this.running = true;
    if (!this.active) this.launch();
  }

  launch() {
    if (!this.running) {
      this.running = true;
      document.querySelector('#game-overlay')?.classList.add('hidden');
    }
    if (this.active) return;
    this.active = true;
    this.launchReady = false;
    this.ball = { x: this.width - 42, y: this.height - 118 };
    const angle = -Math.PI * (0.62 + Math.random() * 0.14);
    const speed = this.character === 'lera' ? 590 : 535;
    this.velocity = { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed };
    this.burst(this.ball.x, this.ball.y, this.character === 'lera' ? this.colors.pink : this.colors.cyan, 16);
    this.showHint(false);
  }

  setFlipper(side: 'left'|'right', down: boolean) {
    if (side === 'left') this.left = down;
    else this.right = down;
  }

  private resize = () => {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(rect.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * this.dpr));
    this.width = 420;
    this.height = 720;
    this.ctx.setTransform(this.canvas.width / this.width, 0, 0, this.canvas.height / this.height, 0, 0);
    this.draw();
  };

  private loop = (time: number) => {
    const dt = Math.min((time - (this.lastTime || time)) / 1000, 0.025);
    this.lastTime = time;
    if (this.running && this.active) this.update(dt);
    this.draw();
    this.raf = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    const gravity = 900;
    this.velocity.y += gravity * dt;
    this.ball.x += this.velocity.x * dt;
    this.ball.y += this.velocity.y * dt;

    this.leftAnim += ((this.left ? 1 : 0) - this.leftAnim) * Math.min(1, dt * 18);
    this.rightAnim += ((this.right ? 1 : 0) - this.rightAnim) * Math.min(1, dt * 18);
    if (this.left && this.ball.y > 580 && this.ball.x < 220) this.kickBall(172, 601);
    if (this.right && this.ball.y > 580 && this.ball.x > 205) this.kickBall(250, 601);

    if (this.ball.x < 43) { this.ball.x = 43; this.velocity.x = Math.abs(this.velocity.x) * .82; }
    if (this.ball.x > this.width - 43) { this.ball.x = this.width - 43; this.velocity.x = -Math.abs(this.velocity.x) * .82; }
    if (this.ball.y < 85) { this.ball.y = 85; this.velocity.y = Math.abs(this.velocity.y) * .82; }

    for (const b of this.bumpers) {
      b.pulse = Math.max(0, b.pulse - dt * 2.8);
      const dx = this.ball.x - b.x, dy = this.ball.y - b.y;
      const distance = Math.hypot(dx, dy);
      const min = b.r + 10;
      if (distance < min && distance > 0) {
        const nx = dx / distance, ny = dy / distance;
        this.ball.x = b.x + nx * min;
        this.ball.y = b.y + ny * min;
        const dot = this.velocity.x * nx + this.velocity.y * ny;
        if (dot < 0) {
          const bounce = b.type === 'attack' && this.character === 'lera' ? 1.65 : b.type === 'save' && this.character === 'nika' ? 1.48 : 1.28;
          this.velocity.x -= (1 + bounce) * dot * nx;
          this.velocity.y -= (1 + bounce) * dot * ny;
          this.velocity.x *= 1.045;
          this.velocity.y *= 1.045;
          this.hitBumper(b);
        }
      }
    }

    // Slingshots: angled cushions feed the ball back into the playfield.
    if (this.ball.y > 500 && this.ball.y < 610) {
      if (this.ball.x < 92 && this.velocity.x < 0) this.velocity.x = Math.abs(this.velocity.x) * 1.1;
      if (this.ball.x > 328 && this.velocity.x > 0) this.velocity.x = -Math.abs(this.velocity.x) * 1.1;
    }

    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; p.life -= dt;
    }
    this.particles = this.particles.filter(p => p.life > 0);

    if (this.ball.y > this.height - 50) this.loseBall();
    this.updateHud();
  }

  private kickBall(x: number, y: number) {
    const dx = this.ball.x - x;
    const dy = this.ball.y - y;
    const length = Math.max(1, Math.hypot(dx, dy));
    this.velocity.x = dx / length * 390;
    this.velocity.y = -Math.max(390, Math.abs(dy) * 2.5);
    this.addScore(80);
    this.power = Math.min(100, this.power + (this.character === 'lera' ? 8 : 10));
    this.burst(this.ball.x, this.ball.y, this.character === 'lera' ? this.colors.pink : this.colors.cyan, 8);
  }

  private hitBumper(b: Bumper) {
    b.pulse = 1;
    const base = b.type === 'combo' ? 500 : 250;
    const roleBonus = (this.character === 'lera' && b.type === 'attack') || (this.character === 'nika' && b.type === 'save');
    this.addScore(Math.round(base * this.rally * (roleBonus ? 1.8 : 1)));
    this.rally = Math.min(8, this.rally + 0.15);
    this.power = Math.min(100, this.power + (roleBonus ? 15 : 8));
    this.burst(b.x, b.y, b.type === 'attack' ? this.colors.pink : b.type === 'save' ? this.colors.cyan : this.colors.gold, 18);
    if (this.power >= 100) this.activateUltimate();
  }

  private activateUltimate() {
    this.power = 0;
    this.rally = Math.min(8, this.rally + 1);
    if (this.character === 'lera') {
      this.velocity.x *= 1.35; this.velocity.y *= 1.35;
      this.burst(this.ball.x, this.ball.y, this.colors.pink, 42);
      this.addScore(2500);
      this.toast('POWER SPIKE!');
    } else {
      this.velocity.y = Math.min(this.velocity.y, -680);
      this.velocity.x *= 1.12;
      this.burst(this.ball.x, this.ball.y, this.colors.cyan, 42);
      this.addScore(2000);
      this.toast('LIBERO SAVE!');
    }
  }

  private loseBall() {
    this.active = false;
    this.balls--;
    this.rally = 1;
    if (this.balls <= 0) {
      this.running = false;
      this.balls = 3;
      this.score = Math.max(0, this.score);
      this.toast('MATCH OVER');
      document.querySelector('#game-overlay')?.classList.remove('hidden');
      document.querySelector('#start-game')!.textContent = 'PLAY AGAIN →';
    } else {
      this.toast('BALL SAVED? NEXT RALLY!');
      this.showHint(true);
    }
    this.updateHud();
  }

  private addScore(value: number) { this.score += value; }

  private updateHud() {
    const score = document.querySelector('#score');
    const rally = document.querySelector('#rally');
    const balls = document.querySelector('#balls');
    const powerValue = document.querySelector('#power-value');
    const powerFill = document.querySelector<HTMLElement>('#power-fill');
    if (score) score.textContent = String(this.score).padStart(6, '0');
    if (rally) rally.textContent = '×' + this.rally.toFixed(1);
    if (balls) balls.textContent = String(this.balls).padStart(2, '0');
    if (powerValue) powerValue.textContent = Math.floor(this.power) + '%';
    if (powerFill) powerFill.style.width = this.power + '%';
  }

  private showHint(show: boolean) {
    document.querySelector('#launch-hint')?.classList.toggle('visible', show);
  }

  private toast(message: string) {
    const el = document.querySelector<HTMLDivElement>('#launch-hint');
    if (!el) return;
    el.innerHTML = message + ' <span>✦</span>';
    el.classList.add('visible');
    window.setTimeout(() => el.classList.remove('visible'), 1150);
  }

  private burst(x: number, y: number, color: string, count: number) {
    for (let i=0;i<count;i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 65 + Math.random() * 220;
      this.particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:.35+Math.random()*.55,max:.9,size:1.5+Math.random()*3.5});
    }
  }

  private draw() {
    const c = this.ctx;
    c.clearRect(0, 0, this.width, this.height);
    const bg = c.createLinearGradient(0,0,0,this.height);
    bg.addColorStop(0,'#101a37'); bg.addColorStop(.55,'#0b1530'); bg.addColorStop(1,'#101328');
    c.fillStyle = bg; c.fillRect(0,0,this.width,this.height);

    // Court rails and lane markings.
    c.save();
    c.shadowBlur = 18; c.shadowColor = this.character === 'lera' ? this.colors.pink : this.colors.cyan;
    c.strokeStyle = this.character === 'lera' ? '#9d4b8a' : '#3a9aa9';
    c.lineWidth = 3;
    c.beginPath(); c.moveTo(32,82); c.lineTo(32,560); c.quadraticCurveTo(32,670,120,670); c.lineTo(300,670); c.quadraticCurveTo(388,670,388,560); c.lineTo(388,82); c.stroke();
    c.restore();

    c.strokeStyle = 'rgba(125,190,224,.18)'; c.lineWidth=1;
    c.strokeRect(54,125,312,395);
    c.beginPath(); c.moveTo(54,322); c.lineTo(366,322); c.stroke();
    c.beginPath(); c.moveTo(54,430); c.lineTo(366,430); c.stroke();

    // Net with luminous tape and mesh.
    c.save();
    c.shadowBlur=14; c.shadowColor='#65d9ed';
    c.strokeStyle='#75cfe1'; c.lineWidth=5;
    c.beginPath(); c.moveTo(64,274); c.lineTo(356,274); c.stroke();
    c.shadowBlur=0; c.strokeStyle='rgba(120,214,231,.25)'; c.lineWidth=1;
    for(let x=72;x<356;x+=13){c.beginPath();c.moveTo(x,278);c.lineTo(x,310);c.stroke();}
    for(let y=284;y<310;y+=8){c.beginPath();c.moveTo(64,y);c.lineTo(356,y);c.stroke();}
    c.restore();

    // Tactical court emblems.
    c.font='700 10px sans-serif'; c.textAlign='center'; c.fillStyle='rgba(132,204,226,.42)';
    c.fillText('ATTACK ZONE',210,157); c.fillText('DEFENSE ZONE',210,486);

    // Bumpers.
    for(const b of this.bumpers) {
      const color = b.type === 'attack' ? this.colors.pink : b.type === 'save' ? this.colors.cyan : this.colors.gold;
      const radius = b.r + b.pulse * 5;
      c.save();
      c.shadowBlur=16+b.pulse*28; c.shadowColor=color;
      const grad=c.createRadialGradient(b.x-radius*.25,b.y-radius*.3,2,b.x,b.y,radius);
      grad.addColorStop(0,'#ffffff'); grad.addColorStop(.22,color); grad.addColorStop(1,'#18243f');
      c.fillStyle=grad; c.beginPath(); c.arc(b.x,b.y,radius,0,Math.PI*2); c.fill();
      c.shadowBlur=0; c.strokeStyle='rgba(255,255,255,.82)'; c.lineWidth=2; c.stroke();
      c.fillStyle='#10152a'; c.font='900 9px sans-serif'; c.textAlign='center'; c.textBaseline='middle'; c.fillText(b.label,b.x,b.y);
      c.restore();
    }

    // Lower playfield ramps and inlanes.
    c.save(); c.lineWidth=8; c.lineCap='round';
    c.strokeStyle='rgba(255,255,255,.1)';
    c.beginPath(); c.moveTo(78,520); c.lineTo(158,614); c.moveTo(342,520); c.lineTo(262,614); c.stroke();
    c.strokeStyle=this.character==='lera'?'#ff648a':'#5cecff'; c.lineWidth=3;
    c.beginPath(); c.moveTo(78,520); c.lineTo(158,614); c.moveTo(342,520); c.lineTo(262,614); c.stroke();
    c.restore();

    // Flippers with responsive visual angle.
    this.drawFlipper(151,619,215,606,this.leftAnim,'left');
    this.drawFlipper(269,619,205,606,this.rightAnim,'right');

    // Drain and ball guide.
    c.fillStyle='rgba(4,8,19,.8)'; c.fillRect(170,645,80,30);
    c.strokeStyle='rgba(143,197,225,.42)'; c.lineWidth=2; c.strokeRect(170,645,80,30);

    // Trail and volleyball.
    if(this.active) {
      c.save(); c.globalAlpha=.22; c.strokeStyle=this.character==='lera'?this.colors.pink:this.colors.cyan; c.lineWidth=7; c.lineCap='round';
      c.beginPath(); c.moveTo(this.ball.x-this.velocity.x*.045,this.ball.y-this.velocity.y*.045); c.lineTo(this.ball.x,this.ball.y); c.stroke(); c.restore();
      c.save(); c.translate(this.ball.x,this.ball.y); c.rotate(performance.now()*.004);
      c.shadowBlur=18; c.shadowColor='#ffffff';
      c.fillStyle='#f7f5ea'; c.beginPath(); c.arc(0,0,10,0,Math.PI*2); c.fill();
      c.shadowBlur=0; c.strokeStyle='#e87562'; c.lineWidth=2;
      c.beginPath(); c.arc(0,0,10,-1.1,1.1); c.stroke();
      c.beginPath(); c.arc(0,0,10,1.0,3.3); c.stroke();
      c.beginPath(); c.arc(0,0,10,3.1,5.2); c.stroke();
      c.restore();
    } else {
      this.drawBall(this.width-42,this.height-118);
    }

    // Particle system.
    for(const p of this.particles) {
      c.save(); c.globalAlpha=Math.max(0,p.life/p.max); c.fillStyle=this.character==='lera'?this.colors.pink:this.colors.cyan;
      c.shadowBlur=8; c.shadowColor=c.fillStyle; c.beginPath(); c.arc(p.x,p.y,p.size,0,Math.PI*2); c.fill(); c.restore();
    }

    // Arena lighting.
    const vignette=c.createRadialGradient(210,330,200,210,330,440);
    vignette.addColorStop(0,'rgba(0,0,0,0)'); vignette.addColorStop(1,'rgba(0,0,0,.43)');
    c.fillStyle=vignette; c.fillRect(0,0,this.width,this.height);
  }

  private drawBall(x:number,y:number) {
    const c=this.ctx;
    c.save(); c.translate(x,y);
    c.shadowBlur=15; c.shadowColor='#fff'; c.fillStyle='#f4f1e7'; c.beginPath(); c.arc(0,0,10,0,Math.PI*2); c.fill();
    c.shadowBlur=0; c.strokeStyle='#e87562'; c.lineWidth=2;
    c.beginPath(); c.arc(0,0,10,-1.1,1.1); c.stroke();
    c.beginPath(); c.arc(0,0,10,1,3.3); c.stroke();
    c.beginPath(); c.arc(0,0,10,3.1,5.2); c.stroke();
    c.restore();
  }

  private drawFlipper(x1:number,y1:number,x2:number,y2:number,activation:number,side:string) {
    const c=this.ctx;
    const sign=side==='left'?1:-1;
    const angle=activation*.48*sign;
    c.save(); c.translate(x1,y1); c.rotate(angle);
    c.shadowBlur=16; c.shadowColor=this.character==='lera'?this.colors.pink:this.colors.cyan;
    const grad=c.createLinearGradient(0,-8,x2-x1,8);
    grad.addColorStop(0,'#fff'); grad.addColorStop(.2,this.character==='lera'?'#ff7296':'#73f2f7'); grad.addColorStop(1,'#34466f');
    c.fillStyle=grad; c.beginPath(); c.roundRect(-5,-8,Math.hypot(x2-x1,y2-y1),16,8); c.fill();
    c.restore();
  }
}
