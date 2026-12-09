import { soundEngine } from './audio';
import { getBiomeVisuals } from './biomes';
import { getTranslations, LanguageCode } from './i18n';
import {
  drawEnemy,
  drawHeroShape,
  drawItem,
  drawPlatform,
  RenderEnemy,
  RenderItem,
  RenderParticle,
  RenderPlatform,
} from './renderer';
import { getRankForHeight, SKIN_DEFS } from './storage';
import {
  FaceMood,
  HudSnapshot,
  PlatformType,
  PlayerProgress,
  PowerUpType,
  RunResult,
} from './types';

const ARENA_WIDTH = 480;
const GRAVITY = 1950;
const BASE_JUMP_VY = -830;
const SPRING_MULTIPLIER = 1.95;
const PIXELS_PER_METER = 12;
const PLAYER_SIZE = 42;

interface BgShape {
  x: number; // normalized 0..1 across full viewport
  y: number; // world y
  size: number;
  kind: 'circle' | 'square' | 'triangle';
  rot: number;
  parallax: number;
}

interface FloatingLabel {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;

  private viewportW = 1280;
  private viewportH = 720;
  private dpr = 1;

  private mode: 'IDLE_DEMO' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'SHOP' | 'STOPPED' = 'IDLE_DEMO';
  private progress: PlayerProgress;

  // Player state (arena-local x: 0..ARENA_WIDTH, world y where negative is UP)
  private px = ARENA_WIDTH / 2;
  private py = 0;
  private vx = 0;
  private vy = 0;
  private scaleX = 1;
  private scaleY = 1;
  private rotation = 0;
  private hitFlash = 0;
  private blinkTimer = 2.5;
  private isBlinking = false;

  // Camera & Feel
  private cameraY = 0;
  private maxHeightPx = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;

  // Active abilities & buffs
  private dashTimer = 0; // remaining cooldown
  private dashMaxCooldown = 9.6;
  private dashActiveTimer = 0;
  private dashBufferTimer = 0;
  private jetpackTimer = 0;
  private jetpackMax = 2.4;
  private jetpackSoundTimer = 0;
  private jetpackCooldownUntilApex = false;
  private magnetTimer = 0;
  private magnetMax = 5;
  private hasShield = false;
  private cosmicWind = 0; // -1 to 1 above 4000m
  private cosmicBannerShown = false;
  private warpFlashTimer = 0;

  // Run stats
  private runCoins = 0;
  private combo = 1;
  private maxCombo = 1;
  private stomps = 0;
  private lastPlatformId = -1;
  private lastMilestone = 0;
  private lastSpawnedPlatformType: PlatformType = 'static';

  // Input state
  private heldLeft = false;
  private heldRight = false;
  private pointerX = 0.5;
  private pointerY = 0.5;
  private touchMoveDir = 0; // -1, 0, 1

  // World entities
  private nextEntityId = 1;
  private platforms: RenderPlatform[] = [];
  private enemies: RenderEnemy[] = [];
  private items: RenderItem[] = [];
  private particles: RenderParticle[] = [];
  private floatingLabels: FloatingLabel[] = [];
  private bgShapes: BgShape[] = [];
  private windStreaks: Array<{ x: number; y: number; len: number; speed: number }> = [];
  private highestSpawnedY = 0;

  // Callbacks
  private onHudUpdate: (hud: HudSnapshot) => void;
  private onGameOver: (result: RunResult) => void;
  private lastHudHash = '';
  private lang: LanguageCode = 'en';

  constructor(
    canvas: HTMLCanvasElement,
    progress: PlayerProgress,
    lang: LanguageCode,
    onHudUpdate: (hud: HudSnapshot) => void,
    onGameOver: (result: RunResult) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.progress = progress;
    this.lang = lang;
    this.onHudUpdate = onHudUpdate;
    this.onGameOver = onGameOver;

    this.resize();
    this.initBgShapes();
    this.setupDemoScene();
    this.attachEvents();
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public updateProgress(progress: PlayerProgress): void {
    this.progress = progress;
  }

  public setLanguage(lang: LanguageCode): void {
    this.lang = lang;
    this.emitHud(true);
  }

  public setMode(mode: 'IDLE_DEMO' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'SHOP' | 'STOPPED'): void {
    this.mode = mode;
    if (mode === 'IDLE_DEMO') {
      this.setupDemoScene();
    }
  }

  public startNewRun(): void {
    this.heldLeft = false;
    this.heldRight = false;
    this.touchMoveDir = 0;

    this.px = ARENA_WIDTH / 2;
    this.py = -40;
    this.vx = 0;

    const jumpMult = 1 + this.progress.upgrades.jumpPower * 0.06;
    const startLvl = this.progress.upgrades.startBoost;
    this.vy = BASE_JUMP_VY * jumpMult * (startLvl > 0 ? 1.45 + startLvl * 0.25 : 1);

    this.scaleX = 0.8;
    this.scaleY = 1.25;
    this.rotation = 0;
    this.hitFlash = 0;

    this.dashMaxCooldown = Math.max(3.6, 9.6 - this.progress.upgrades.dashCooldown * 1.05);
    this.dashTimer = 0;
    this.dashActiveTimer = 0;
    this.dashBufferTimer = 0;

    this.jetpackMax = 2.4 + this.progress.upgrades.jetpackDuration * 0.45;
    this.jetpackTimer = startLvl >= 2 ? 0.6 + startLvl * 0.35 : 0;
    this.jetpackCooldownUntilApex = this.jetpackTimer > 0;

    this.magnetMax = 5 + this.progress.upgrades.magnetDuration * 2;
    this.magnetTimer = 0;
    this.hasShield = false;

    const virtualH = this.getVirtualHeight();
    this.cameraY = -virtualH * 0.65;
    this.maxHeightPx = 0;
    this.runCoins = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.stomps = 0;
    this.lastPlatformId = -1;
    this.lastMilestone = 0;
    this.lastSpawnedPlatformType = 'static';
    this.cosmicWind = 0;
    this.cosmicBannerShown = false;
    this.warpFlashTimer = 0;
    this.shakeTimer = 0;
    this.hitstopTimer = 0;

    this.platforms = [];
    this.enemies = [];
    this.items = [];
    this.particles = [];
    this.floatingLabels = [];

    // Safe starting floor + initial climb
    this.platforms.push({
      id: this.nextEntityId++,
      x: 40,
      y: 0,
      w: ARENA_WIDTH - 80,
      h: 18,
      type: 'static',
      vx: 0,
      broken: false,
      breakTimer: 0,
      springCompression: 0,
      ghostPhase: 0,
      ghostVisible: true,
      bounceFlash: 0,
    });

    this.highestSpawnedY = 0;
    this.generateWorldUpTo(-virtualH * 2);

    this.mode = 'PLAYING';
    soundEngine.playBounce(1);
    this.emitHud(true);
  }

  private getVirtualHeight(): number {
    const scale = this.viewportW < ARENA_WIDTH ? this.viewportW / ARENA_WIDTH : 1;
    return this.viewportH / scale;
  }

  public triggerDash(): void {
    if (this.mode !== 'PLAYING') return;
    this.dashBufferTimer = 0.12;
  }

  public setTouchMove(dir: -1 | 0 | 1): void {
    this.touchMoveDir = dir;
  }

  public resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewportW = window.innerWidth;
    this.viewportH = window.innerHeight;
    this.canvas.width = Math.floor(this.viewportW * this.dpr);
    this.canvas.height = Math.floor(this.viewportH * this.dpr);
    this.canvas.style.width = `${this.viewportW}px`;
    this.canvas.style.height = `${this.viewportH}px`;
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    this.detachEvents();
  }

  private initBgShapes(): void {
    const kinds: Array<'circle' | 'square' | 'triangle'> = ['circle', 'square', 'triangle'];
    this.bgShapes = [];
    for (let i = 0; i < 24; i++) {
      this.bgShapes.push({
        x: Math.random(),
        y: (Math.random() - 0.5) * 1400,
        size: 16 + Math.random() * 42,
        kind: kinds[i % kinds.length],
        rot: Math.random() * Math.PI * 2,
        parallax: 0.15 + Math.random() * 0.25,
      });
    }
    this.windStreaks = [];
    for (let i = 0; i < 18; i++) {
      this.windStreaks.push({
        x: Math.random(),
        y: Math.random(),
        len: 36 + Math.random() * 68,
        speed: 0.45 + Math.random() * 0.55,
      });
    }
  }

  private setupDemoScene(): void {
    this.px = ARENA_WIDTH / 2;
    this.py = -60;
    this.vx = 0;
    this.vy = -520;
    this.cameraY = -this.getVirtualHeight() * 0.78;
    this.platforms = [
      {
        id: this.nextEntityId++,
        x: ARENA_WIDTH / 2 - 70,
        y: 0,
        w: 140,
        h: 18,
        type: 'spring',
        vx: 0,
        broken: false,
        breakTimer: 0,
        springCompression: 0,
        ghostPhase: 0,
        ghostVisible: true,
        bounceFlash: 0,
      },
      {
        id: this.nextEntityId++,
        x: 50,
        y: -140,
        w: 95,
        h: 18,
        type: 'moving',
        vx: 75,
        broken: false,
        breakTimer: 0,
        springCompression: 0,
        ghostPhase: 0,
        ghostVisible: true,
        bounceFlash: 0,
      },
      {
        id: this.nextEntityId++,
        x: ARENA_WIDTH - 145,
        y: -270,
        w: 95,
        h: 18,
        type: 'static',
        vx: 0,
        broken: false,
        breakTimer: 0,
        springCompression: 0,
        ghostPhase: 0,
        ghostVisible: true,
        bounceFlash: 0,
      },
    ];
    this.enemies = [];
    this.items = [];
    this.particles = [];
    this.floatingLabels = [];
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      this.heldLeft = true;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      this.heldRight = true;
    } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      if (this.mode === 'PLAYING') {
        e.preventDefault();
        this.triggerDash();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      this.heldLeft = false;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      this.heldRight = false;
    }
  };

  private handleBlur = (): void => {
    this.heldLeft = false;
    this.heldRight = false;
    this.touchMoveDir = 0;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    this.pointerX = e.clientX / Math.max(1, this.viewportW);
    this.pointerY = e.clientY / Math.max(1, this.viewportH);
  };

  private handleResize = (): void => {
    this.resize();
  };

  private attachEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('resize', this.handleResize);
  }

  private detachEvents(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('resize', this.handleResize);
  }

  private loop = (now: number): void => {
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    if (this.mode === 'IDLE_DEMO') {
      this.updateDemo(dt);
      this.render();
    } else if (this.mode === 'PLAYING') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.updatePlaying(dt);
      }
      this.render();
    } else if (this.mode === 'PAUSED' || this.mode === 'GAME_OVER' || this.mode === 'SHOP') {
      this.render();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateDemo(dt: number): void {
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.isBlinking = !this.isBlinking;
      this.blinkTimer = this.isBlinking ? 0.14 : 2.2 + Math.random() * 2;
    }

    this.vy += GRAVITY * 0.72 * dt;
    this.py += this.vy * dt;
    this.scaleX += (1 - this.scaleX) * Math.min(1, dt * 12);
    this.scaleY += (1 - this.scaleY) * Math.min(1, dt * 12);

    if (this.py >= -PLAYER_SIZE / 2 && this.vy > 0) {
      this.py = -PLAYER_SIZE / 2;
      this.vy = -580;
      this.scaleX = 1.3;
      this.scaleY = 0.72;
      this.platforms[0].springCompression = 1;
      this.spawnBurst(this.px, 0, '#FACC15', 8);
    }

    for (const p of this.platforms) {
      p.springCompression = Math.max(0, p.springCompression - dt * 4);
      if (p.type === 'moving') {
        p.x += p.vx * dt;
        if (p.x < 30 || p.x + p.w > ARENA_WIDTH - 30) {
          p.vx *= -1;
        }
      }
    }

    this.updateParticles(dt);
  }

  private updatePlaying(dt: number): void {
    // Blinking
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.isBlinking = !this.isBlinking;
      this.blinkTimer = this.isBlinking ? 0.12 : 2 + Math.random() * 2.5;
    }

    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    // Cooldowns & buffs
    const wasChargingDash = this.dashTimer > 0;
    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
    if (wasChargingDash && this.dashTimer <= 0) {
      soundEngine.playDashReady();
    }
    if (this.dashActiveTimer > 0) this.dashActiveTimer = Math.max(0, this.dashActiveTimer - dt);
    if (this.dashBufferTimer > 0) this.dashBufferTimer = Math.max(0, this.dashBufferTimer - dt);

    // Execute buffered Air-Dash
    if (this.dashBufferTimer > 0 && this.dashTimer <= 0 && this.jetpackTimer <= 0) {
      this.dashBufferTimer = 0;
      this.dashTimer = this.dashMaxCooldown;
      this.dashActiveTimer = 0.22;
      this.vy = Math.min(this.vy, -820);
      if (this.heldLeft || this.touchMoveDir < 0) this.vx = -540;
      else if (this.heldRight || this.touchMoveDir > 0) this.vx = 540;
      this.scaleX = 0.72;
      this.scaleY = 1.35;
      this.shakeTimer = 0.1;
      this.shakeIntensity = 5;
      soundEngine.playDash();
      this.spawnBurst(this.px, this.py, '#38BDF8', 14);
    }

    if (this.warpFlashTimer > 0) {
      this.warpFlashTimer = Math.max(0, this.warpFlashTimer - dt);
    }

    const activeMetersBefore = Math.floor(this.maxHeightPx / PIXELS_PER_METER);
    const cosmicActive = activeMetersBefore >= 4000;

    if (cosmicActive) {
      const cycleLen = 7.5;
      const cycleIdx = Math.floor(this.elapsed / cycleLen);
      const cyclePos = this.elapsed % cycleLen;
      if (cyclePos < 5.0) {
        const dir = cycleIdx % 2 === 0 ? 1 : -1;
        this.cosmicWind = dir * Math.sin((cyclePos / 5.0) * Math.PI);
      } else {
        this.cosmicWind = 0;
      }
      for (const ws of this.windStreaks) {
        ws.x = (ws.x + this.cosmicWind * ws.speed * dt + 1) % 1;
      }
    } else {
      this.cosmicWind = 0;
    }

    // Horizontal movement
    const moveDir =
      this.touchMoveDir !== 0
        ? this.touchMoveDir
        : (this.heldRight ? 1 : 0) - (this.heldLeft ? 1 : 0);
    const targetVx = moveDir * 440;
    const accel = moveDir !== 0 ? 16 : 11;
    this.vx += (targetVx - this.vx) * Math.min(1, dt * accel);
    if (cosmicActive && Math.abs(this.cosmicWind) > 0.05) {
      this.vx += this.cosmicWind * 210 * dt;
    }
    this.px += this.vx * dt;

    // Horizontal wrap-around
    if (this.px < -PLAYER_SIZE * 0.4) {
      this.px = ARENA_WIDTH + PLAYER_SIZE * 0.4;
    } else if (this.px > ARENA_WIDTH + PLAYER_SIZE * 0.4) {
      this.px = -PLAYER_SIZE * 0.4;
    }

    // Vertical physics (Low-G kicks in past 4000m)
    const effectiveGravity = cosmicActive ? GRAVITY * 0.82 : GRAVITY;
    if (this.jetpackTimer > 0) {
      this.jetpackTimer = Math.max(0, this.jetpackTimer - dt);
      this.jetpackCooldownUntilApex = true;
      this.jetpackSoundTimer -= dt;
      if (this.jetpackSoundTimer <= 0) {
        this.jetpackSoundTimer = 0.09;
        soundEngine.playJetpackTick();
      }
      this.vy = -1080;
      if (Math.random() < 0.75) {
        this.particles.push({
          x: this.px + (Math.random() - 0.5) * 26,
          y: this.py + 22,
          vx: (Math.random() - 0.5) * 60,
          vy: 180 + Math.random() * 140,
          size: 5 + Math.random() * 4,
          color: Math.random() < 0.5 ? '#FB7185' : '#FACC15',
          alpha: 1,
          life: 0,
          maxLife: 0.32,
          shape: 'circle',
          rotation: 0,
          vRot: 0,
        });
      }
    } else {
      this.vy += effectiveGravity * dt;
      if (this.jetpackCooldownUntilApex && this.vy >= 0) {
        this.jetpackCooldownUntilApex = false;
      }
    }

    const prevBottom = this.py + PLAYER_SIZE / 2;
    this.py += this.vy * dt;
    const currBottom = this.py + PLAYER_SIZE / 2;

    // Recover squash & stretch smoothly
    this.scaleX += (1 - this.scaleX) * Math.min(1, dt * 13);
    this.scaleY += (1 - this.scaleY) * Math.min(1, dt * 13);
    const targetRot = Math.max(-0.26, Math.min(0.26, this.vx / 1400));
    this.rotation += (targetRot - this.rotation) * Math.min(1, dt * 12);

    // Update height record
    if (-this.py > this.maxHeightPx) {
      this.maxHeightPx = -this.py;
    }
    const heightMeters = Math.floor(this.maxHeightPx / PIXELS_PER_METER);

    // 4000m New Mechanic Unlock Banner OR regular 500m milestone banner
    if (heightMeters >= 4000 && !this.cosmicBannerShown) {
      this.cosmicBannerShown = true;
      this.lastMilestone = Math.max(this.lastMilestone, 4000);
      soundEngine.playCosmicUnlock();
      const t = getTranslations(this.lang);
      this.shakeTimer = 0.18;
      this.shakeIntensity = 6;
      this.floatingLabels.push({
        x: ARENA_WIDTH / 2,
        y: this.py - 125,
        text: t.cosmicModeBanner,
        color: '#22D3EE',
        life: 0,
        maxLife: 2.2,
      });
    } else {
      const milestoneStep = Math.floor(heightMeters / 500) * 500;
      if (milestoneStep >= 500 && milestoneStep > this.lastMilestone) {
        this.lastMilestone = milestoneStep;
        soundEngine.playMilestone();
        const biome = getBiomeVisuals(heightMeters, this.lang);
        const t = getTranslations(this.lang);
        this.floatingLabels.push({
          x: ARENA_WIDTH / 2,
          y: this.py - 120,
          text: `${milestoneStep} ${t.unitMeter} — ${biome.name}!`,
          color: '#F59E0B',
          life: 0,
          maxLife: 1.6,
        });
      }
    }

    const virtualH = this.getVirtualHeight();

    // Camera follows upward smoothly (strictly in world coordinates)
    const targetCameraY = this.py - virtualH * 0.44;
    if (targetCameraY < this.cameraY) {
      this.cameraY = targetCameraY;
    }

    // Generate platforms well ahead of camera
    this.generateWorldUpTo(this.cameraY - virtualH * 1.4);

    // Platform updates & landing collisions
    const jumpMult = 1 + this.progress.upgrades.jumpPower * 0.06;

    for (const p of this.platforms) {
      if (p.bounceFlash > 0) p.bounceFlash = Math.max(0, p.bounceFlash - dt * 5);
      if (p.springCompression > 0) p.springCompression = Math.max(0, p.springCompression - dt * 4);

      if (p.type === 'moving' && !p.broken) {
        p.x += p.vx * dt;
        if (p.x < 16) {
          p.x = 16;
          p.vx = Math.abs(p.vx);
        } else if (p.x + p.w > ARENA_WIDTH - 16) {
          p.x = ARENA_WIDTH - 16 - p.w;
          p.vx = -Math.abs(p.vx);
        }
      }

      if (p.type === 'ghost' && !p.broken) {
        p.ghostPhase += dt;
        const cycle = p.ghostPhase % 3.2;
        p.ghostVisible = cycle < 2.2;
      }

      if (p.broken) {
        p.breakTimer += dt;
        p.y += 140 * dt;
        continue;
      }

      // Check landing when falling
      if (this.vy > 0 && !(p.type === 'ghost' && !p.ghostVisible)) {
        const horizOverlap =
          this.px + PLAYER_SIZE * 0.38 > p.x && this.px - PLAYER_SIZE * 0.38 < p.x + p.w;
        const crossedTop = prevBottom <= p.y + 10 && currBottom >= p.y;

        if (horizOverlap && crossedTop) {
          this.py = p.y - PLAYER_SIZE / 2;
          p.bounceFlash = 1;

          // Combo tracking (climbing to higher platforms builds combo)
          if (p.id !== this.lastPlatformId && p.y < -this.maxHeightPx + 180) {
            const prevCombo = this.combo;
            this.combo = Math.min(5, this.combo + 1);
            this.maxCombo = Math.max(this.maxCombo, this.combo);
            if (this.combo > prevCombo && this.combo >= 3) {
              soundEngine.playComboUp(this.combo);
            }
          }
          this.lastPlatformId = p.id;

          if (p.type === 'crumbly') {
            p.broken = true;
            this.vy = BASE_JUMP_VY * jumpMult * 0.92;
            soundEngine.playCrack();
            this.spawnBurst(this.px, p.y, '#FDBA74', 10);
          } else if (p.type === 'spring') {
            this.vy = BASE_JUMP_VY * jumpMult * SPRING_MULTIPLIER;
            p.springCompression = 1;
            soundEngine.playSpring();
            this.shakeTimer = 0.1;
            this.shakeIntensity = 4;
            this.spawnBurst(this.px, p.y, '#10B981', 16);
          } else if (p.type === 'portal') {
            const t = getTranslations(this.lang);
            this.vy = BASE_JUMP_VY * jumpMult * 1.45;
            this.py -= 110;
            this.warpFlashTimer = 0.35;
            const warpBonus = 5 * this.combo;
            this.runCoins += warpBonus;
            soundEngine.playWarp();
            this.shakeTimer = 0.14;
            this.shakeIntensity = 6;
            this.spawnBurst(this.px, p.y, '#22D3EE', 20);
            this.floatingLabels.push({
              x: this.px,
              y: p.y - 40,
              text: t.warpBoostLabel,
              color: '#22D3EE',
              life: 0,
              maxLife: 1.0,
            });
          } else {
            this.vy = BASE_JUMP_VY * jumpMult;
            soundEngine.playBounce(this.combo);
            this.spawnBurst(this.px, p.y, '#FFFFFF', 6);
          }

          this.scaleX = 1.32;
          this.scaleY = 0.7;
          break;
        }
      }
    }

    // Update enemies & check stomps / hits
    for (const e of this.enemies) {
      if (e.squished) {
        e.squishTimer += dt;
        continue;
      }

      e.x += e.vx * dt;
      if (e.x < e.r + 18) {
        e.x = e.r + 18;
        e.vx = Math.abs(e.vx);
      } else if (e.x > ARENA_WIDTH - e.r - 18) {
        e.x = ARENA_WIDTH - e.r - 18;
        e.vx = -Math.abs(e.vx);
      }
      e.y = e.baseY + Math.sin(this.elapsed * 3.5 + e.phase) * 8;

      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const dist = Math.hypot(dx, dy);
      const hitRadius = PLAYER_SIZE * 0.44 + e.r;

      if (dist < hitRadius) {
        const isStomp =
          (this.vy > 0 && this.py < e.y - e.r * 0.15) ||
          this.jetpackTimer > 0 ||
          this.dashActiveTimer > 0;

        if (isStomp) {
          e.squished = true;
          this.stomps += 1;
          this.combo = Math.min(5, this.combo + 1);
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          const bonusCoins = 3 * this.combo;
          this.runCoins += bonusCoins;

          if (this.jetpackTimer <= 0) {
            this.vy = BASE_JUMP_VY * jumpMult * 1.25;
          }
          this.scaleX = 1.35;
          this.scaleY = 0.65;
          this.hitstopTimer = 0.045; // Crisp 45ms hitstop!
          this.shakeTimer = 0.16;
          this.shakeIntensity = 7;
          soundEngine.playStomp();
          this.spawnBurst(e.x, e.y, '#EF4444', 18);
          this.floatingLabels.push({
            x: e.x,
            y: e.y - 20,
            text: `+${bonusCoins}`,
            color: '#FACC15',
            life: 0,
            maxLife: 0.9,
          });
        } else if (this.hasShield) {
          this.hasShield = false;
          e.squished = true;
          this.vy = BASE_JUMP_VY * jumpMult * 0.9;
          this.hitFlash = 0.25;
          this.hitstopTimer = 0.045;
          this.shakeTimer = 0.18;
          this.shakeIntensity = 8;
          soundEngine.playShieldBreak();
          this.spawnBurst(this.px, this.py, '#10B981', 18);
        } else {
          // Bonk! Knock down & reset combo
          this.vy = 280;
          this.vx = (dx >= 0 ? 1 : -1) * 260;
          this.combo = 1;
          this.hitFlash = 0.35;
          this.shakeTimer = 0.22;
          this.shakeIntensity = 9;
          soundEngine.playBonk();
          this.spawnBurst(this.px, this.py, '#EF4444', 14);
        }
      }
    }

    // Magnet & item pickups
    if (this.magnetTimer > 0) {
      this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    }

    const magnetRadius = 150 + this.progress.upgrades.magnetDuration * 25;
    for (const item of this.items) {
      if (item.collected) continue;

      if (item.type === 'coin' && this.magnetTimer > 0) {
        const dx = this.px - item.x;
        const dy = this.py - item.y;
        const dist = Math.hypot(dx, dy);
        if (dist < magnetRadius && dist > 1) {
          const pull = 460 * dt;
          item.x += (dx / dist) * pull;
          item.y += (dy / dist) * pull;
        }
      }

      const dist = Math.hypot(this.px - item.x, this.py - item.y);
      if (dist < PLAYER_SIZE * 0.55 + 14) {
        if (item.type === 'jetpack' && (this.jetpackTimer > 0 || this.jetpackCooldownUntilApex)) {
          continue;
        }
        item.collected = true;
        if (item.type === 'coin') {
          const gained = this.combo;
          this.runCoins += gained;
          soundEngine.playCoin(this.combo);
          this.spawnBurst(item.x, item.y, '#FACC15', 8);
          if (gained > 1) {
            this.floatingLabels.push({
              x: item.x,
              y: item.y - 14,
              text: `+${gained}`,
              color: '#FACC15',
              life: 0,
              maxLife: 0.7,
            });
          }
        } else if (item.type === 'jetpack') {
          const t = getTranslations(this.lang);
          this.jetpackTimer = this.jetpackMax;
          this.jetpackCooldownUntilApex = true;
          soundEngine.playPowerUp('jetpack');
          this.spawnBurst(item.x, item.y, '#EF4444', 14);
          this.floatingLabels.push({
            x: item.x,
            y: item.y - 18,
            text: t.powerJetpack,
            color: '#EF4444',
            life: 0,
            maxLife: 1.0,
          });
        } else if (item.type === 'shield') {
          const t = getTranslations(this.lang);
          this.hasShield = true;
          soundEngine.playPowerUp('shield');
          this.spawnBurst(item.x, item.y, '#10B981', 14);
          this.floatingLabels.push({
            x: item.x,
            y: item.y - 18,
            text: t.powerShield,
            color: '#10B981',
            life: 0,
            maxLife: 1.0,
          });
        } else if (item.type === 'magnet') {
          const t = getTranslations(this.lang);
          this.magnetTimer = this.magnetMax;
          soundEngine.playPowerUp('magnet');
          this.spawnBurst(item.x, item.y, '#38BDF8', 14);
          this.floatingLabels.push({
            x: item.x,
            y: item.y - 18,
            text: t.powerMagnet,
            color: '#38BDF8',
            life: 0,
            maxLife: 1.0,
          });
        }
      }
    }

    // Particles & floating labels
    this.updateParticles(dt);
    for (let i = this.floatingLabels.length - 1; i >= 0; i--) {
      const lbl = this.floatingLabels[i];
      lbl.life += dt;
      lbl.y -= 42 * dt;
      if (lbl.life >= lbl.maxLife) {
        this.floatingLabels.splice(i, 1);
      }
    }

    // Prune offscreen entities below camera
    const pruneY = this.cameraY + virtualH + 140;
    this.platforms = this.platforms.filter((p) => p.y < pruneY && (!p.broken || p.breakTimer < 0.6));
    this.enemies = this.enemies.filter((e) => e.y < pruneY && (!e.squished || e.squishTimer < 0.4));
    this.items = this.items.filter((it) => !it.collected && it.y < pruneY);

    // Check fall game over
    if (this.py - PLAYER_SIZE > this.cameraY + virtualH + 30) {
      this.finishRun();
      return;
    }

    this.emitHud(false);
  }

  private finishRun(): void {
    this.mode = 'GAME_OVER';
    soundEngine.playGameOver();
    const finalHeight = Math.floor(this.maxHeightPx / PIXELS_PER_METER);
    const biome = getBiomeVisuals(finalHeight, this.lang);
    const rank = getRankForHeight(finalHeight, this.lang);
    const isNewRecord = finalHeight > this.progress.bestHeight && finalHeight > 0;

    this.onGameOver({
      height: finalHeight,
      isNewRecord,
      runCoins: this.runCoins,
      stomps: this.stomps,
      maxCombo: this.maxCombo,
      biomeName: biome.name,
      rankTitle: rank.title,
      rankComment: rank.comment,
    });
  }

  private generateWorldUpTo(targetY: number): void {
    while (this.highestSpawnedY > targetY) {
      const currentMeters = Math.max(0, -this.highestSpawnedY / PIXELS_PER_METER);
      const difficulty = Math.min(1, currentMeters / 3000);

      // Guaranteed reachable gap <= 130px (max jump apex at lvl0 is ~172px)
      const minGap = 54 + difficulty * 30;
      const maxGap = 92 + difficulty * 38;
      const gap = minGap + Math.random() * (maxGap - minGap);
      const nextY = this.highestSpawnedY - gap;
      this.highestSpawnedY = nextY;

      const platW = Math.round(96 - difficulty * 28);
      const platX = 20 + Math.random() * (ARENA_WIDTH - platW - 40);

      // Choose primary solid/reachable platform type (never two ghost platforms in a row)
      let type: PlatformType = 'static';
      const roll = Math.random();
      if (currentMeters >= 4000 && roll < 0.15) {
        type = 'portal';
      } else if (roll < (currentMeters >= 4000 ? 0.23 : 0.09)) {
        type = 'spring';
      } else if (currentMeters > 180 && roll < 0.09 + 0.16 + difficulty * 0.24) {
        type = 'moving';
      } else if (
        currentMeters > 550 &&
        this.lastSpawnedPlatformType !== 'ghost' &&
        roll < 0.45 + difficulty * 0.14
      ) {
        type = 'ghost';
      }
      this.lastSpawnedPlatformType = type;

      const speed = (65 + difficulty * 110) * (Math.random() < 0.5 ? 1 : -1);

      this.platforms.push({
        id: this.nextEntityId++,
        x: platX,
        y: nextY,
        w: platW,
        h: 18,
        type,
        vx: type === 'moving' ? speed : 0,
        broken: false,
        breakTimer: 0,
        springCompression: 0,
        ghostPhase: Math.random() * 2.5,
        ghostVisible: true,
        bounceFlash: 0,
      });

      // Occasionally add an extra crumbly decoy/helper platform nearby
      if (Math.random() < 0.28 + difficulty * 0.15) {
        const extraX =
          platX > ARENA_WIDTH / 2
            ? 24 + Math.random() * (ARENA_WIDTH / 2 - platW - 30)
            : ARENA_WIDTH / 2 + 12 + Math.random() * (ARENA_WIDTH / 2 - platW - 36);
        this.platforms.push({
          id: this.nextEntityId++,
          x: Math.max(16, Math.min(ARENA_WIDTH - platW - 16, extraX)),
          y: nextY + (Math.random() - 0.5) * 26,
          w: platW - 6,
          h: 17,
          type: 'crumbly',
          vx: 0,
          broken: false,
          breakTimer: 0,
          springCompression: 0,
          ghostPhase: 0,
          ghostVisible: true,
          bounceFlash: 0,
        });
      }

      // Spawn coins or power-ups above platform
      const itemRoll = Math.random();
      if (itemRoll < 0.34) {
        this.items.push({
          id: this.nextEntityId++,
          x: platX + platW / 2,
          y: nextY - 26,
          type: 'coin',
          collected: false,
          bobPhase: Math.random() * Math.PI * 2,
        });
      } else if (itemRoll > 0.935 && type !== 'spring' && type !== 'portal') {
        const powerRoll = Math.random();
        const pType: PowerUpType =
          powerRoll < 0.34 ? 'jetpack' : powerRoll < 0.67 ? 'shield' : 'magnet';
        this.items.push({
          id: this.nextEntityId++,
          x: platX + platW / 2,
          y: nextY - 28,
          type: pType,
          collected: false,
          bobPhase: Math.random() * Math.PI * 2,
        });
      }

      // Spawn enemies safely starting after 220m
      if (currentMeters > 220 && Math.random() < 0.08 + difficulty * 0.11) {
        const enemyX = 60 + Math.random() * (ARENA_WIDTH - 120);
        this.enemies.push({
          id: this.nextEntityId++,
          x: enemyX,
          y: nextY - 46,
          baseY: nextY - 46,
          r: 18,
          type: Math.random() < 0.5 ? 'spiky' : 'blob',
          vx: (55 + difficulty * 90) * (Math.random() < 0.5 ? 1 : -1),
          phase: Math.random() * Math.PI * 2,
          squished: false,
          squishTimer: 0,
        });
      }
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    const shapes: Array<'circle' | 'square' | 'star'> = ['circle', 'square', 'star'];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 210;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        size: 3.5 + Math.random() * 4.5,
        color,
        alpha: 1,
        life: 0,
        maxLife: 0.32 + Math.random() * 0.25,
        shape: shapes[i % shapes.length],
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 10,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      p.rotation += p.vRot * dt;
      p.alpha = 1 - p.life / p.maxLife;
    }
  }

  private getCurrentMood(): FaceMood {
    if (this.hitFlash > 0.15) return 'dizzy';
    if (this.jetpackTimer > 0 || this.combo >= 4) return 'cool';
    if (this.vy < -900) return 'excited';
    if (this.vy > 520) return 'panic';
    if (this.vy < -250) return 'focused';
    return 'happy';
  }

  private emitHud(force: boolean): void {
    const height = Math.floor(this.maxHeightPx / PIXELS_PER_METER);
    const biome = getBiomeVisuals(height, this.lang);
    const dashCharge = this.dashMaxCooldown > 0 ? Math.max(0, 1 - this.dashTimer / this.dashMaxCooldown) : 1;
    const dashQuantized = Math.round(dashCharge * 20);
    const jetQuantized = Math.round((this.jetpackTimer / Math.max(1, this.jetpackMax)) * 20);
    const magQuantized = Math.round((this.magnetTimer / Math.max(1, this.magnetMax)) * 20);
    const lowGravityActive = height >= 4000;
    const windDir = Math.abs(this.cosmicWind) > 0.15 ? (this.cosmicWind > 0 ? 1 : -1) : 0;

    const hash = `${this.lang}|${height}|${this.runCoins}|${this.combo}|${dashQuantized}|${this.hasShield}|${jetQuantized}|${magQuantized}|${biome.name}|${lowGravityActive}|${windDir}`;
    if (!force && hash === this.lastHudHash) return;
    this.lastHudHash = hash;

    this.onHudUpdate({
      height,
      bestHeight: Math.max(this.progress.bestHeight, height),
      runCoins: this.runCoins,
      combo: this.combo,
      dashCharge,
      activeShield: this.hasShield,
      jetpackRatio: this.jetpackTimer > 0 ? this.jetpackTimer / this.jetpackMax : 0,
      magnetRatio: this.magnetTimer > 0 ? this.magnetTimer / this.magnetMax : 0,
      biomeName: biome.name,
      isDarkBiome: biome.isDark,
      cosmicWind: this.cosmicWind,
      lowGravityActive,
    });
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    const currentHeight =
      this.mode === 'IDLE_DEMO' ? 0 : Math.floor(this.maxHeightPx / PIXELS_PER_METER);
    const biome = getBiomeVisuals(currentHeight);

    // 1. Full-viewport scenic sky gradient
    const grad = ctx.createLinearGradient(0, 0, 0, this.viewportH);
    grad.addColorStop(0, biome.bgTop);
    grad.addColorStop(1, biome.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.viewportW, this.viewportH);

    // 2. Subtle geometric background grid + parallax shapes across entire viewport
    const gridSpacing = 64;
    const gridOffsetY = ((-this.cameraY * 0.4) % gridSpacing + gridSpacing) % gridSpacing;
    ctx.strokeStyle = biome.gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < this.viewportW; x += gridSpacing) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.viewportH);
    }
    for (let y = gridOffsetY; y < this.viewportH; y += gridSpacing) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.viewportW, y);
    }
    ctx.stroke();

    ctx.fillStyle = biome.shapeColor;
    for (const s of this.bgShapes) {
      const sy =
        (((s.y - this.cameraY * s.parallax) % (this.viewportH + 200)) + (this.viewportH + 200)) %
          (this.viewportH + 200) -
        100;
      const sx = s.x * this.viewportW;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(s.rot + this.elapsed * 0.12);
      if (s.kind === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, s.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (s.kind === 'square') {
        ctx.fillRect(-s.size / 2, -s.size / 2, s.size, s.size);
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -s.size / 2);
        ctx.lineTo(s.size / 2, s.size / 2);
        ctx.lineTo(-s.size / 2, s.size / 2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 2b. Solar Wind Streaks above 4000m
    if (this.mode === 'PLAYING' && currentHeight >= 4000 && Math.abs(this.cosmicWind) > 0.08) {
      ctx.save();
      ctx.strokeStyle = `rgba(34, 211, 238, ${Math.min(0.45, Math.abs(this.cosmicWind) * 0.42)})`;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (const ws of this.windStreaks) {
        const sx = ws.x * this.viewportW;
        const sy = ws.y * this.viewportH;
        const dir = this.cosmicWind >= 0 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + dir * ws.len, sy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Playfield Transform (centered 480px arena, scaled down neatly on narrow mobile)
    const scale = this.viewportW < ARENA_WIDTH ? this.viewportW / ARENA_WIDTH : 1;
    const arenaScreenW = ARENA_WIDTH * scale;
    const offsetX = (this.viewportW - arenaScreenW) / 2;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity * 2;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity * 2;
    }

    // Subtle side rails on wide screens
    if (this.viewportW > ARENA_WIDTH + 24) {
      ctx.save();
      ctx.strokeStyle = biome.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(24,24,27,0.1)';
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(offsetX, 0);
      ctx.lineTo(offsetX, this.viewportH);
      ctx.moveTo(offsetX + arenaScreenW, 0);
      ctx.lineTo(offsetX + arenaScreenW, this.viewportH);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(offsetX + shakeX, shakeY);
    ctx.scale(scale, scale);
    ctx.translate(0, -this.cameraY);

    const virtualH = this.getVirtualHeight();

    // Best record sky line!
    if (this.mode === 'PLAYING' && this.progress.bestHeight > 20) {
      const recordWorldY = -this.progress.bestHeight * PIXELS_PER_METER;
      if (recordWorldY > this.cameraY - 40 && recordWorldY < this.cameraY + virtualH + 40) {
        const t = getTranslations(this.lang);
        ctx.save();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(12, recordWorldY);
        ctx.lineTo(ARENA_WIDTH - 12, recordWorldY);
        ctx.stroke();
        ctx.fillStyle = '#F59E0B';
        ctx.font = '700 12px "Manrope", system-ui, sans-serif';
        ctx.fillText(`${t.recordSkyPrefix}: ${this.progress.bestHeight} ${t.unitMeter}`, 18, recordWorldY - 7);
        ctx.restore();
      }
    }

    // Platforms
    for (const p of this.platforms) {
      drawPlatform(ctx, p, this.elapsed);
    }

    // Items (dim jetpack pickups while jetpack ascent is still active)
    const jetpackLocked = this.jetpackTimer > 0 || this.jetpackCooldownUntilApex;
    for (const item of this.items) {
      if (item.type === 'jetpack' && jetpackLocked) {
        ctx.save();
        ctx.globalAlpha = 0.32;
        drawItem(ctx, item, this.elapsed);
        ctx.restore();
      } else {
        drawItem(ctx, item, this.elapsed);
      }
    }

    // Enemies
    for (const e of this.enemies) {
      drawEnemy(ctx, e, this.elapsed);
    }

    // Dash or Warp trail silhouette
    if (this.dashActiveTimer > 0 || this.warpFlashTimer > 0) {
      const skinDef = SKIN_DEFS.find((s) => s.id === this.progress.activeSkin) || SKIN_DEFS[0];
      ctx.save();
      ctx.globalAlpha = this.warpFlashTimer > 0 ? 0.5 : 0.35;
      ctx.fillStyle = this.warpFlashTimer > 0 ? '#22D3EE' : skinDef.trail;
      ctx.beginPath();
      ctx.arc(this.px - this.vx * 0.03, this.py - this.vy * 0.03, PLAYER_SIZE * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Player Hero
    let lookX = Math.max(-1, Math.min(1, this.vx / 260));
    let lookY = Math.max(-1, Math.min(1, this.vy / 700));
    if (this.mode === 'IDLE_DEMO') {
      lookX = (this.pointerX - 0.5) * 2;
      lookY = (this.pointerY - 0.5) * 2;
    }

    const heroDrawY = this.py;

    drawHeroShape(ctx, {
      x: this.px,
      y: heroDrawY,
      size: PLAYER_SIZE,
      skin: this.progress.activeSkin,
      scaleX: this.scaleX,
      scaleY: this.scaleY,
      rotation: this.rotation,
      mood: this.mode === 'IDLE_DEMO' ? 'happy' : this.getCurrentMood(),
      lookX,
      lookY,
      blink: this.isBlinking,
      hasShield: this.hasShield,
      hasJetpack: this.jetpackTimer > 0,
      hitFlash: this.hitFlash,
      time: this.elapsed,
    });

    // Particles
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = pt.alpha;
      ctx.fillStyle = pt.color;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rotation);
      if (pt.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size);
      }
      ctx.restore();
    }

    // Floating labels
    for (const lbl of this.floatingLabels) {
      const alpha = 1 - lbl.life / lbl.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 16px "Unbounded", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 4;
      ctx.strokeText(lbl.text, lbl.x, lbl.y);
      ctx.fillStyle = lbl.color;
      ctx.fillText(lbl.text, lbl.x, lbl.y);
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }
}
