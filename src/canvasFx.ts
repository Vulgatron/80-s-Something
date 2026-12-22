import outrunBackdropUrl from './assets/images/outrun_80s_backdrop_1797975065092.jpg';
import type { HostMood } from './types';

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
  flashPhase: number;
}

interface FloatingSpark {
  x: number;
  y: number;
  size: number;
  speedY: number;
  color: string;
  phase: number;
}

// Authentic 1980s Outrun & Sunset Arcade Palette
const NEON_COLORS = ['#ff2e97', '#20d6ff', '#ffd166', '#ff6b2b', '#2ee6b8'];

export class ArcadeCanvasFx {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private backdropImg: HTMLImageElement;
  private backdropReady = false;

  private width = 1280;
  private height = 720;
  private dpr = 1;
  private time = 0;

  private confetti: ConfettiPiece[] = [];
  private sparks: FloatingSpark[] = [];
  private glitchTimer = 0;
  private flashTimer = 0;
  private flashColor = '#20d6ff';

  private hostCanvas: HTMLCanvasElement | null = null;
  private hostCtx: CanvasRenderingContext2D | null = null;
  private hostMood: HostMood = 'cool';
  private hostBounce = 0;

  constructor(canvas: HTMLCanvasElement, hostCanvas: HTMLCanvasElement | null) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to acquire 2D canvas context');
    this.ctx = ctx;

    this.hostCanvas = hostCanvas;
    this.hostCtx = hostCanvas ? hostCanvas.getContext('2d') : null;

    this.backdropImg = new Image();
    this.backdropImg.onload = () => {
      this.backdropReady = true;
    };
    this.backdropImg.src = outrunBackdropUrl;

    this.resize();
    this.initSparks();
    this.renderHostSprite();
  }

  public resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, window.innerWidth);
    this.height = Math.max(240, window.innerHeight);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private initSparks(): void {
    this.sparks = [];
    for (let i = 0; i < 34; i++) {
      this.sparks.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height * 0.72,
        size: 2 + Math.floor(Math.random() * 3),
        speedY: 7 + Math.random() * 14,
        color: NEON_COLORS[i % NEON_COLORS.length],
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  public setHostMood(mood: HostMood): void {
    this.hostMood = mood;
    this.hostBounce = 1;
    this.renderHostSprite();
  }

  public triggerConfetti(intensity = 1): void {
    const count = Math.min(110, Math.floor(55 * intensity));
    const origins = [
      { x: this.width * 0.25, y: this.height * 0.45 },
      { x: this.width * 0.75, y: this.height * 0.45 },
      { x: this.width * 0.5, y: this.height * 0.35 },
    ];
    for (let i = 0; i < count; i++) {
      const origin = origins[i % origins.length];
      const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.35;
      const speed = 220 + Math.random() * 440;
      this.confetti.push({
        x: origin.x + (Math.random() - 0.5) * 80,
        y: origin.y + (Math.random() - 0.5) * 40,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 120,
        w: 7 + Math.random() * 8,
        h: 5 + Math.random() * 6,
        color: NEON_COLORS[Math.floor(Math.random() * NEON_COLORS.length)],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        life: 0,
        maxLife: 1.3 + Math.random() * 0.9,
        flashPhase: Math.random() * Math.PI * 2,
      });
    }
    this.flashColor = '#2ee6b8';
    this.flashTimer = 0.22;
  }

  public triggerGlitch(): void {
    this.glitchTimer = 0.48;
    this.flashColor = '#ff2e97';
    this.flashTimer = 0.24;
  }

  public triggerFlash(color: string, duration = 0.22): void {
    this.flashColor = color;
    this.flashTimer = Math.max(this.flashTimer, duration);
  }

  public step(dt: number): void {
    const clamped = Math.min(0.1, Math.max(0, dt));
    this.time += clamped;

    if (this.glitchTimer > 0) this.glitchTimer = Math.max(0, this.glitchTimer - clamped);
    if (this.flashTimer > 0) this.flashTimer = Math.max(0, this.flashTimer - clamped);
    if (this.hostBounce > 0) this.hostBounce = Math.max(0, this.hostBounce - clamped * 3.2);

    // Ambient twinkling synthwave sky stars & rising horizon embers
    for (const s of this.sparks) {
      s.y -= s.speedY * clamped;
      if (s.y < -12) {
        s.y = this.height * 0.72 + Math.random() * 20;
        s.x = Math.random() * this.width;
      }
    }

    // Update confetti
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const p = this.confetti[i];
      p.life += clamped;
      if (p.life >= p.maxLife) {
        this.confetti.splice(i, 1);
        continue;
      }
      p.vy += 680 * clamped;
      p.vx *= 0.985;
      p.x += p.vx * clamped;
      p.y += p.vy * clamped;
      p.rot += p.vrot * clamped;
    }

    this.render();
    this.renderHostSprite();
  }

  /**
   * Draws an iconic 1980s Walnut Woodgrain & Brushed-Chrome Rabbit-Ear CRT TV Mascot
   * on the title badge canvas with reactive expressions.
   */
  private renderHostSprite(): void {
    if (!this.hostCanvas || !this.hostCtx) return;
    const ctx = this.hostCtx;
    const w = this.hostCanvas.width;
    const h = this.hostCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const bob = Math.sin(this.time * 3.8) * 2.5;
    const jump = Math.sin(this.hostBounce * Math.PI) * -8;
    const shakeX = this.hostMood === 'shocked' && this.hostBounce > 0 ? Math.sin(this.time * 55) * 4 : 0;

    ctx.save();
    ctx.translate(shakeX, bob + jump);

    const tvX = 12;
    const tvY = 30;
    const tvW = w - 24;
    const tvH = h - 40;

    // 1. Chrome rabbit-ear antennas with subtle sway
    const sway = Math.sin(this.time * 2.6) * 2;
    ctx.strokeStyle = '#d4e2f7';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    // Left antenna
    ctx.beginPath();
    ctx.moveTo(w * 0.44, tvY + 2);
    ctx.lineTo(w * 0.22 + sway, 9);
    ctx.stroke();
    // Right antenna
    ctx.beginPath();
    ctx.moveTo(w * 0.56, tvY + 2);
    ctx.lineTo(w * 0.78 + sway, 11);
    ctx.stroke();
    // Antenna silver tips
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(w * 0.22 + sway, 9, 3.2, 0, Math.PI * 2);
    ctx.arc(w * 0.78 + sway, 11, 3.2, 0, Math.PI * 2);
    ctx.fill();
    // Antenna chrome base dome
    ctx.fillStyle = '#8b99b3';
    ctx.beginPath();
    ctx.arc(w * 0.5, tvY + 2, 9, Math.PI, 0);
    ctx.fill();

    // 2. Classic 1980s Walnut Woodgrain outer TV housing
    const woodGrad = ctx.createLinearGradient(tvX, tvY, tvX, tvY + tvH);
    woodGrad.addColorStop(0, '#804521');
    woodGrad.addColorStop(0.5, '#592c14');
    woodGrad.addColorStop(1, '#331708');
    this.roundRect(ctx, tvX, tvY, tvW, tvH, 11);
    ctx.fillStyle = woodGrad;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffd166';
    ctx.stroke();

    // Subtle woodgrain lines
    ctx.save();
    this.roundRect(ctx, tvX + 2, tvY + 2, tvW - 4, tvH - 4, 9);
    ctx.clip();
    ctx.strokeStyle = 'rgba(26, 10, 2, 0.35)';
    ctx.lineWidth = 1.5;
    for (let gy = tvY + 6; gy < tvY + tvH; gy += 7) {
      ctx.beginPath();
      ctx.moveTo(tvX, gy);
      ctx.lineTo(tvX + tvW, gy);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Brushed silver-chrome front faceplate
    const plateX = tvX + 6;
    const plateY = tvY + 6;
    const plateW = tvW - 12;
    const plateH = tvH - 12;
    const chromeGrad = ctx.createLinearGradient(plateX, plateY, plateX + plateW, plateY + plateH);
    chromeGrad.addColorStop(0, '#c8d6eb');
    chromeGrad.addColorStop(0.5, '#7e8ba3');
    chromeGrad.addColorStop(1, '#485266');
    this.roundRect(ctx, plateX, plateY, plateW, plateH, 7);
    ctx.fillStyle = chromeGrad;
    ctx.fill();

    // 4. Curved glowing 1980s CRT Screen (left 74% of faceplate)
    const scrX = plateX + 4;
    const scrY = plateY + 4;
    const scrW = Math.round(plateW * 0.72);
    const scrH = plateH - 8;
    const scrGrad = ctx.createLinearGradient(scrX, scrY, scrX, scrY + scrH);
    if (this.hostMood === 'shocked') {
      scrGrad.addColorStop(0, '#2a0829');
      scrGrad.addColorStop(1, '#ff2e97');
    } else if (this.hostMood === 'happy') {
      scrGrad.addColorStop(0, '#10244a');
      scrGrad.addColorStop(0.55, '#20d6ff');
      scrGrad.addColorStop(1, '#2ee6b8');
    } else {
      scrGrad.addColorStop(0, '#14154a');
      scrGrad.addColorStop(0.45, '#ff2e97');
      scrGrad.addColorStop(0.75, '#ff6b2b');
      scrGrad.addColorStop(1, '#ffd166');
    }
    this.roundRect(ctx, scrX, scrY, scrW, scrH, 8);
    ctx.fillStyle = scrGrad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#09081e';
    ctx.stroke();

    // Glass highlight arc on top-left of CRT tube
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(scrX + 6, scrY + 11);
    ctx.quadraticCurveTo(scrX + 8, scrY + 5, scrX + 18, scrY + 5);
    ctx.stroke();

    // 5. Reactive 1980s Face inside CRT screen
    const cx = scrX + scrW * 0.5;
    const cy = scrY + scrH * 0.5;

    if (this.hostMood === 'happy') {
      // Flashing golden arcade star eyes + big grin
      ctx.fillStyle = '#09081e';
      this.drawMiniStar(ctx, cx - 12, cy - 5, 6);
      this.drawMiniStar(ctx, cx + 12, cy - 5, 6);
      ctx.fillStyle = '#ffd166';
      this.drawMiniStar(ctx, cx - 12, cy - 5, 4);
      this.drawMiniStar(ctx, cx + 12, cy - 5, 4);
      ctx.strokeStyle = '#09081e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 9, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (this.hostMood === 'shocked') {
      // VHS static X-eyes + wavy mouth
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      [cx - 11, cx + 11].forEach((ex) => {
        ctx.beginPath();
        ctx.moveTo(ex - 4, cy - 9);
        ctx.lineTo(ex + 4, cy - 1);
        ctx.moveTo(ex + 4, cy - 9);
        ctx.lineTo(ex - 4, cy - 1);
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy + 10);
      ctx.quadraticCurveTo(cx - 5, cy + 5, cx, cy + 10);
      ctx.quadraticCurveTo(cx + 5, cy + 15, cx + 10, cy + 10);
      ctx.stroke();
    } else {
      // Iconic 1980s Cool Aviator / Wayfarer Shades + sunset visor glints + confident grin
      ctx.fillStyle = '#09081e';
      // Bridge & frames
      ctx.fillRect(cx - 21, cy - 11, 42, 3);
      this.roundRect(ctx, cx - 20, cy - 10, 17, 12, 3);
      ctx.fill();
      this.roundRect(ctx, cx + 3, cy - 10, 17, 12, 3);
      ctx.fill();
      // Diagonal electric blue/white lens shine
      ctx.strokeStyle = '#20d6ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 16, cy - 2);
      ctx.lineTo(cx - 10, cy - 8);
      ctx.moveTo(cx + 7, cy - 2);
      ctx.lineTo(cx + 13, cy - 8);
      ctx.stroke();
      // Smile
      ctx.strokeStyle = '#09081e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cx, cy + 5, 8, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    }

    // 6. Right-side 1980s VHF/UHF Rotary Dials, Speaker Grille & Red Power LED
    const ctrlX = scrX + scrW + 4;
    const ctrlW = plateX + plateW - ctrlX - 3;
    const dialCx = ctrlX + ctrlW * 0.5;

    // Two rotary channel dials
    [plateY + 14, plateY + 30].forEach((dy, idx) => {
      ctx.fillStyle = '#181a24';
      ctx.beginPath();
      ctx.arc(dialCx, dy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e2eafc';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(dialCx, dy);
      ctx.lineTo(dialCx + (idx === 0 ? 3.5 : -3.5), dy - 3.5);
      ctx.stroke();
    });

    // Speaker grille slats
    ctx.fillStyle = '#1f2330';
    for (let sy = plateY + 41; sy <= plateY + plateH - 13; sy += 4) {
      ctx.fillRect(ctrlX + 1, sy, ctrlW - 2, 2);
    }

    // Glowing red 1980s Power LED
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.arc(dialCx, plateY + plateH - 6, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Rubber TV feet
    ctx.fillStyle = '#151621';
    ctx.fillRect(tvX + 12, tvY + tvH, 12, 4);
    ctx.fillRect(tvX + tvW - 24, tvY + tvH, 12, 4);

    ctx.restore();
  }

  private drawMiniStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rad = i % 2 === 0 ? r : r * 0.42;
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  private render(): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    // Base deep 1980s midnight indigo fill
    ctx.fillStyle = '#07061a';
    ctx.fillRect(0, 0, w, h);

    // Draw generated 1980s Outrun synthwave horizon backdrop covering viewport
    if (this.backdropReady) {
      const imgRatio = this.backdropImg.width / this.backdropImg.height;
      const viewRatio = w / h;
      let dw = w;
      let dh = h;
      let dx = 0;
      let dy = 0;
      if (viewRatio > imgRatio) {
        dh = w / imgRatio;
        dy = (h - dh) * 0.5;
      } else {
        dw = h * imgRatio;
        dx = (w - dw) * 0.5;
      }
      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.drawImage(this.backdropImg, dx, dy, dw, dh);
      ctx.restore();
    }

    // Subtle animated 1980s laser scan pulse gliding forward on the lower Outrun grid
    const horizonY = h * 0.74;
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const prog = (this.time * 0.28 + i * 0.25) % 1;
      const eased = prog * prog;
      const lineY = horizonY + eased * (h - horizonY);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(32, 214, 255, 0.26)' : 'rgba(255, 46, 151, 0.24)';
      ctx.lineWidth = 1 + eased * 1.5;
      ctx.beginPath();
      ctx.moveTo(0, lineY);
      ctx.lineTo(w, lineY);
      ctx.stroke();
    }
    ctx.restore();

    // Subtle animated 1980s starfield glints in upper sky
    for (const s of this.sparks) {
      const twinkle = 0.28 + 0.65 * Math.abs(Math.sin(this.time * 2.5 + s.phase));
      ctx.fillStyle = s.color;
      ctx.globalAlpha = twinkle * 0.65;
      const sx = Math.round(s.x);
      const sy = Math.round(s.y);
      ctx.fillRect(sx, sy, s.size, s.size);
      if (s.size >= 4) {
        ctx.globalAlpha = twinkle * 0.35;
        ctx.fillRect(sx - 2, sy + 1, s.size + 4, 1);
        ctx.fillRect(sx + 1, sy - 2, 1, s.size + 4);
      }
    }
    ctx.globalAlpha = 1;

    // Subtle neon screen flash on correct/wrong
    if (this.flashTimer > 0) {
      ctx.save();
      ctx.fillStyle = this.flashColor;
      ctx.globalAlpha = (this.flashTimer / 0.24) * 0.16;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // Flashing 80s sunset & laser confetti bursts
    for (const p of this.confetti) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      const strobe = Math.sin(this.time * 28 + p.flashPhase) > 0 ? 1 : 0.45;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = alpha * strobe;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = alpha * strobe * 0.4;
      ctx.fillRect(-p.w * 0.25, -p.h * 0.25, p.w * 0.5, p.h * 0.5);
      ctx.restore();
    }

    // CRT static & VHS tracking tear glitch on wrong answer / timeout
    if (this.glitchTimer > 0) {
      const strength = this.glitchTimer / 0.48;
      ctx.save();
      const slices = 14;
      for (let i = 0; i < slices; i++) {
        const sy = Math.random() * h;
        const sh = 3 + Math.random() * 14;
        ctx.fillStyle = i % 3 === 0 ? '#ff2e97' : i % 3 === 1 ? '#20d6ff' : '#ffd166';
        ctx.globalAlpha = (0.12 + Math.random() * 0.28) * strength;
        ctx.fillRect(0, sy, w, sh);
      }
      // VHS tracking snow speckles
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 90; i++) {
        ctx.globalAlpha = Math.random() * 0.55 * strength;
        ctx.fillRect(Math.random() * w, Math.random() * h, 4, 3);
      }
      ctx.restore();
    }
  }
}
