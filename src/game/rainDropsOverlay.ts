import {
  CameraMode,
  GameState,
  GraphicsQuality,
  RainDropsSetting,
  WeatherMode,
} from '../types/game';

export type RainDropsViewMode =
  | 'off'
  | 'full_visor'
  | 'opening_visor'
  | 'edge_subtle'
  | 'cinematic_subtle';

export interface RainDropsFrameInput {
  weather: WeatherMode;
  rainIntensity: number; // ~1.0 light/normal rain, ~1.5+ heavy rain
  setting: RainDropsSetting;
  cameraMode: CameraMode;
  gameState: GameState;
  isOpeningCinematic: boolean;
  openingFirstPerson?: boolean;
  pitTestPhase?: string;
  speedRatio: number; // 0..1.2
  steerInput: number; // -1..1
  inWaterPuddle: boolean;
  inSlipstream: boolean;
  qualityKey: GraphicsQuality;
  isMobile: boolean;
  fps: number;
}

interface DropSlot {
  active: boolean;
  // Normalized screen coordinates (0..1)
  x: number;
  y: number;
  // Velocity in normalized screen units/sec
  vx: number;
  vy: number;
  // Base radius in half-res px at 720p reference (scaled proportionally to canvas height)
  radius: number;
  // Squash/stretch factor (>=1 vertically elongated when sliding)
  stretch: number;
  // Appearance & evaporation lifecycle
  appear: number; // 0 -> 1
  appearSpeed: number;
  stickDelay: number; // seconds before sliding
  life: number;
  maxLife: number;
  opacity: number;
  trailAccum: number;
  burstDrop: boolean;
}

interface TrailSlot {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  alpha: number;
}

const MAX_DROP_POOL = 220;
const MAX_TRAIL_POOL = 360;

function createDropSlot(): DropSlot {
  return {
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: 3,
    stretch: 1,
    appear: 0,
    appearSpeed: 4,
    stickDelay: 0.4,
    life: 0,
    maxLife: 4,
    opacity: 0.75,
    trailAccum: 0,
    burstDrop: false,
  };
}

function createTrailSlot(): TrailSlot {
  return {
    active: false,
    x: 0,
    y: 0,
    radius: 1.5,
    life: 0,
    maxLife: 1.1,
    alpha: 0.25,
  };
}

function resolveMode(input: RainDropsFrameInput): RainDropsViewMode {
  if (input.setting === 'off' || input.weather !== 'rain') {
    return 'off';
  }
  if (input.isOpeningCinematic) {
    if (input.isMobile || !input.openingFirstPerson) {
      return 'off';
    }
    return 'opening_visor';
  }
  const gs = input.gameState;
  if (
    gs === 'replay' ||
    gs === 'podium' ||
    gs === 'paused' ||
    gs === 'menu' ||
    gs === 'track_select' ||
    gs === 'legendary_select' ||
    gs === 'career_modes' ||
    gs === 'char_select' ||
    gs === 'my_career_creator' ||
    gs === 'my_career_hub' ||
    gs === 'my_career_intro' ||
    gs === 'trophies' ||
    gs === 'how_to_play' ||
    gs === 'settings' ||
    gs === 'championship_final' ||
    gs === 'paddock_hub'
  ) {
    return 'off';
  }
  if (gs === 'pit_test' && input.pitTestPhase === 'garage_prep') {
    return 'off';
  }
  if (
    gs === 'story_cinematic' ||
    gs === 'victory_cinematic' ||
    gs === 'intro' ||
    gs === 'countdown'
  ) {
    return 'cinematic_subtle';
  }
  if (input.cameraMode === 'cockpit' || input.cameraMode === 'tcam') {
    return 'full_visor';
  }
  return 'edge_subtle';
}

function resolveProfileCap(qualityKey: GraphicsQuality, isMobile: boolean): number {
  if (isMobile) return 30;
  switch (qualityKey) {
    case 'ultra':
      return 220;
    case 'high':
      return 120;
    case 'medium':
      return 60;
    case 'low':
    case 'very_low':
      return 30;
    default:
      return 120;
  }
}

export class RainDropsOverlayController {
  private readonly drops: DropSlot[];
  private readonly trails: TrailSlot[];
  private trailCursor = 0;

  private ctx: CanvasRenderingContext2D | null = null;
  private lastCanvasW = 0;
  private lastCanvasH = 0;
  private hasDrawnPixels = false;

  private spawnAccumulator = 0;
  private prevPuddle = false;
  private puddleCooldown = 0;
  private slipstreamCooldown = 0;

  // Deterministic lightweight LCG to avoid heavy allocation/entropy overhead if needed
  private randState = 133791;

  constructor() {
    this.drops = new Array<DropSlot>(MAX_DROP_POOL);
    for (let i = 0; i < MAX_DROP_POOL; i++) {
      this.drops[i] = createDropSlot();
    }
    this.trails = new Array<TrailSlot>(MAX_TRAIL_POOL);
    for (let i = 0; i < MAX_TRAIL_POOL; i++) {
      this.trails[i] = createTrailSlot();
    }
  }

  private nextRand(): number {
    this.randState = (this.randState * 1664525 + 1013904223) >>> 0;
    return this.randState / 4294967296;
  }

  public reset(): void {
    for (let i = 0; i < MAX_DROP_POOL; i++) {
      this.drops[i].active = false;
    }
    for (let i = 0; i < MAX_TRAIL_POOL; i++) {
      this.trails[i].active = false;
    }
    this.spawnAccumulator = 0;
    this.prevPuddle = false;
    this.puddleCooldown = 0;
    this.slipstreamCooldown = 0;
  }

  private clearCanvasOnce(canvas: HTMLCanvasElement): void {
    if (!this.hasDrawnPixels) return;
    if (!this.ctx || this.ctx.canvas !== canvas) {
      this.ctx = canvas.getContext('2d');
    }
    if (this.ctx) {
      this.ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    this.hasDrawnPixels = false;
    this.reset();
  }

  private spawnDrop(
    mode: RainDropsViewMode,
    maxSlots: number,
    isBurst: boolean,
    rainIntensity: number,
    speedRatio: number
  ): void {
    let slot: DropSlot | null = null;
    for (let i = 0; i < maxSlots; i++) {
      if (!this.drops[i].active) {
        slot = this.drops[i];
        break;
      }
    }
    if (!slot) return;

    const isVisorSurface = mode === 'full_visor' || mode === 'opening_visor';
    let x = 0.5;
    let y = 0.5;
    if (isVisorSurface) {
      if (isBurst) {
        x = 0.08 + this.nextRand() * 0.84;
        y = 0.14 + this.nextRand() * 0.72;
      } else {
        x = 0.03 + this.nextRand() * 0.94;
        y = 0.03 + this.nextRand() * 0.9;
      }
    } else {
      // Strictly along outer edges for chase / far / cinematic subtle
      const edgeChoice = this.nextRand();
      if (edgeChoice < 0.38) {
        // Left margin
        x = 0.015 + this.nextRand() * 0.145;
        y = 0.05 + this.nextRand() * 0.86;
      } else if (edgeChoice < 0.76) {
        // Right margin
        x = 0.84 + this.nextRand() * 0.145;
        y = 0.05 + this.nextRand() * 0.86;
      } else if (edgeChoice < 0.9) {
        // Top margin
        x = 0.08 + this.nextRand() * 0.84;
        y = 0.015 + this.nextRand() * 0.115;
      } else {
        // Bottom-outer corner edges
        x = this.nextRand() < 0.5 ? 0.02 + this.nextRand() * 0.18 : 0.8 + this.nextRand() * 0.18;
        y = 0.78 + this.nextRand() * 0.18;
      }
    }

    const heavyFactor = Math.min(1.6, Math.max(0.7, rainIntensity));
    const baseRadius =
      isVisorSurface
        ? isBurst
          ? 5.2 + this.nextRand() * 6.2
          : 2.2 + this.nextRand() * 4.9 * (0.85 + (heavyFactor - 1) * 0.35)
        : isBurst
        ? 3.4 + this.nextRand() * 3.4
        : 1.8 + this.nextRand() * 2.5;

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = (this.nextRand() - 0.5) * 0.012;
    slot.vy = isBurst ? 0.085 + this.nextRand() * 0.11 : 0.008 + this.nextRand() * 0.016;
    slot.radius = baseRadius;
    slot.stretch = isBurst ? 1.35 : 1.0 + this.nextRand() * 0.14;
    slot.appear = isBurst ? 0.45 : 0.04;
    slot.appearSpeed = isBurst ? 8.0 : 2.6 + this.nextRand() * 2.4;
    slot.stickDelay = isBurst
      ? 0.02 + this.nextRand() * 0.06
      : isVisorSurface
      ? Math.max(0.08, (0.28 + this.nextRand() * 0.75) * (1.0 - speedRatio * 0.42))
      : 0.45 + this.nextRand() * 0.95;
    slot.life = 0;
    slot.maxLife = isBurst
      ? 1.55 + this.nextRand() * 1.15
      : isVisorSurface
      ? 2.8 + this.nextRand() * 3.6
      : 2.2 + this.nextRand() * 2.4;
    slot.opacity =
      isVisorSurface
        ? 0.62 + this.nextRand() * 0.32
        : mode === 'edge_subtle'
        ? 0.36 + this.nextRand() * 0.24
        : 0.32 + this.nextRand() * 0.22;
    slot.trailAccum = 0;
    slot.burstDrop = isBurst;
  }

  private emitTrail(x: number, y: number, radius: number, alpha: number): void {
    const t = this.trails[this.trailCursor];
    this.trailCursor = (this.trailCursor + 1) % MAX_TRAIL_POOL;
    t.active = true;
    t.x = x;
    t.y = y;
    t.radius = Math.max(0.75, radius * 0.34);
    t.life = 0;
    t.maxLife = 0.85 + this.nextRand() * 0.65;
    t.alpha = Math.min(0.28, alpha * 0.36);
  }

  public update(delta: number, canvas: HTMLCanvasElement | null, input: RainDropsFrameInput): void {
    if (!canvas) return;
    const mode = resolveMode(input);
    if (mode === 'off') {
      this.clearCanvasOnce(canvas);
      return;
    }

    const clientW = canvas.clientWidth;
    const clientH = canvas.clientHeight;
    if (clientW <= 0 || clientH <= 0) return;

    // Half-resolution sizing (only resize buffer when dimensions actually change)
    const targetW = Math.max(240, Math.round(clientW * 0.5));
    const targetH = Math.max(135, Math.round(clientH * 0.5));
    if (canvas.width !== targetW || canvas.height !== targetH || this.lastCanvasW !== targetW || this.lastCanvasH !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      this.lastCanvasW = targetW;
      this.lastCanvasH = targetH;
    }

    if (!this.ctx || this.ctx.canvas !== canvas) {
      this.ctx = canvas.getContext('2d');
    }
    const ctx = this.ctx;
    if (!ctx) return;

    const dt = Math.min(0.05, Math.max(0.001, delta));
    const intensity = Math.max(0.65, Math.min(2.0, input.rainIntensity || 1.0));
    const speedRatio = Math.max(0, Math.min(1.2, input.speedRatio || 0));

    // Calculate active budget respecting profile caps, setting ('low' vs 'high'), mode, and <30 FPS safeguard
    const isVisorSurface = mode === 'full_visor' || mode === 'opening_visor';
    const profileCap = resolveProfileCap(input.qualityKey, input.isMobile);
    const settingScale = input.setting === 'low' ? 0.45 : 1.0;
    const modeScale =
      isVisorSurface
        ? mode === 'opening_visor'
          ? 0.78
          : 1.0
        : mode === 'edge_subtle'
        ? 0.24
        : 0.22;
    const intensityScale = Math.min(1.0, 0.62 + (intensity - 0.8) * 0.48);
    let maxActive = Math.max(
      4,
      Math.round(profileCap * settingScale * modeScale * intensityScale)
    );
    if (input.fps > 0 && input.fps < 30) {
      maxActive = Math.max(3, Math.floor(maxActive * 0.5));
    }
    maxActive = Math.min(MAX_DROP_POOL, maxActive);

    // Count currently active drops & deactivate excess if cap dropped
    let activeCount = 0;
    for (let i = 0; i < MAX_DROP_POOL; i++) {
      if (i >= maxActive) {
        this.drops[i].active = false;
      } else if (this.drops[i].active) {
        activeCount++;
      }
    }

    // Continuous natural spawn rate
    const baseSpawnPerSec =
      isVisorSurface
        ? (22 + 24 * (intensity - 0.8)) * settingScale
        : (6 + 5 * (intensity - 0.8)) * settingScale;
    const effectiveSpawnRate =
      input.fps > 0 && input.fps < 30 ? baseSpawnPerSec * 0.5 : baseSpawnPerSec;

    this.spawnAccumulator += dt * effectiveSpawnRate;
    const maxSpawnsThisFrame = 6;
    let spawned = 0;
    while (this.spawnAccumulator >= 1 && activeCount < maxActive && spawned < maxSpawnsThisFrame) {
      this.spawnAccumulator -= 1;
      this.spawnDrop(mode, maxActive, false, intensity, speedRatio);
      activeCount++;
      spawned++;
    }
    if (this.spawnAccumulator > 3) this.spawnAccumulator = 3;

    // Event bursts: puddle splash & high-speed slipstream spray behind another car
    this.puddleCooldown = Math.max(0, this.puddleCooldown - dt);
    this.slipstreamCooldown = Math.max(0, this.slipstreamCooldown - dt);

    const puddleEntered = input.inWaterPuddle && !this.prevPuddle;
    this.prevPuddle = input.inWaterPuddle;

    if ((puddleEntered || (input.inWaterPuddle && this.puddleCooldown <= 0)) && mode !== 'cinematic_subtle') {
      const burstCount = mode === 'full_visor' ? (input.isMobile ? 6 : 14) : 4;
      for (let b = 0; b < burstCount && activeCount < maxActive; b++) {
        this.spawnDrop(mode, maxActive, true, intensity, speedRatio);
        activeCount++;
      }
      this.puddleCooldown = 0.42;
    }

    if (input.inSlipstream && speedRatio > 0.46 && this.slipstreamCooldown <= 0 && mode !== 'cinematic_subtle') {
      const burstCount = mode === 'full_visor' ? (input.isMobile ? 4 : 9) : 3;
      for (let b = 0; b < burstCount && activeCount < maxActive; b++) {
        this.spawnDrop(mode, maxActive, true, intensity, speedRatio);
        activeCount++;
      }
      this.slipstreamCooldown = 0.28;
    }

    // Update trails (desktop only)
    if (!input.isMobile) {
      for (let t = 0; t < MAX_TRAIL_POOL; t++) {
        const tr = this.trails[t];
        if (!tr.active) continue;
        tr.life += dt;
        if (tr.life >= tr.maxLife) {
          tr.active = false;
        }
      }
    }

    // Update droplets physics-like lens motion + coalescence
    const lateralWindSign = input.steerInput || 0;
    const windStrength = speedRatio * speedRatio;
    for (let i = 0; i < maxActive; i++) {
      const d = this.drops[i];
      if (!d.active) continue;

      d.life += dt;
      if (d.life >= d.maxLife) {
        d.active = false;
        continue;
      }

      if (d.appear < 1) {
        d.appear = Math.min(1, d.appear + dt * d.appearSpeed);
      }

      if (d.stickDelay > 0) {
        d.stickDelay -= dt;
      }

      // Gravity downward vs airflow pushing upward & outward
      const dxCenter = d.x - 0.5;
      const dyCenter = d.y - 0.52;
      const sizeWeight = Math.min(1.8, d.radius / 4.2);

      if (d.stickDelay <= 0) {
        const gravityDown = (0.042 + sizeWeight * 0.055) * (d.burstDrop ? 1.85 : 1.0);
        const windUp = windStrength * (isVisorSurface ? 0.145 : 0.055);
        const windOutX = dxCenter * windStrength * (isVisorSurface ? 0.26 : 0.09);
        const windOutY = dyCenter * windStrength * (isVisorSurface ? 0.11 : 0.035);
        const steerPushX = -lateralWindSign * windStrength * 0.14;

        d.vy += (gravityDown - windUp + windOutY - d.vy) * Math.min(1, dt * 4.5);
        d.vx += (windOutX + steerPushX - d.vx) * Math.min(1, dt * 4.2);

        const prevX = d.x;
        const prevY = d.y;
        d.x += d.vx * dt;
        d.y += d.vy * dt;

        const moveDist = Math.hypot(d.x - prevX, d.y - prevY);
        const speedMag = moveDist / dt;
        d.stretch = Math.min(2.15, 1.0 + speedMag * 2.2);

        // Emit water trail behind moving droplets (desktop only)
        if (!input.isMobile && d.radius >= 2.4 && speedMag > 0.028) {
          d.trailAccum += moveDist;
          if (d.trailAccum >= 0.0085) {
            d.trailAccum = 0;
            const fadeOut = 1 - Math.max(0, (d.life - d.maxLife * 0.6) / (d.maxLife * 0.4));
            this.emitTrail(prevX, prevY, d.radius, d.opacity * d.appear * fadeOut);
          }
        }
      } else {
        // Gentle wind quiver even while sticking at very high speeds
        d.x += dxCenter * windStrength * 0.015 * dt;
      }

      if (d.x < -0.05 || d.x > 1.05 || d.y < -0.06 || d.y > 1.06) {
        d.active = false;
      }
    }

    // Coalescence pass: merge close droplets into a slightly larger drop (zero allocations)
    const mergeNormSq = 0.00032; // ~1.8% screen radius squared
    for (let i = 0; i < maxActive; i++) {
      const a = this.drops[i];
      if (!a.active || a.radius >= 11.5) continue;
      for (let j = i + 1; j < maxActive; j++) {
        const b = this.drops[j];
        if (!b.active) continue;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        if (dx * dx + dy * dy < mergeNormSq) {
          // Area-conserving merge capped cleanly
          const areaSum = a.radius * a.radius + b.radius * b.radius;
          a.radius = Math.min(12.2, Math.sqrt(areaSum));
          a.stickDelay = 0; // merged heavier drop starts sliding
          a.vy = Math.max(a.vy, b.vy) + 0.035;
          a.life = Math.min(a.life, b.life * 0.85);
          a.opacity = Math.min(0.95, Math.max(a.opacity, b.opacity) + 0.08);
          b.active = false;
          break;
        }
      }
    }

    // Render 2D Canvas at half resolution
    ctx.clearRect(0, 0, targetW, targetH);
    const heightScale = targetH / 360;

    if (input.isMobile) {
      // Mobile / low-end safeguard: simple translucent circles only (zero refraction/trails)
      for (let i = 0; i < maxActive; i++) {
        const d = this.drops[i];
        if (!d.active) continue;
        const evap =
          d.life > d.maxLife * 0.65
            ? Math.max(0, 1 - (d.life - d.maxLife * 0.65) / (d.maxLife * 0.35))
            : 1;
        const alpha = d.opacity * d.appear * evap * 0.55;
        if (alpha <= 0.02) continue;

        const px = d.x * targetW;
        const py = d.y * targetH;
        const pr = Math.max(1.2, d.radius * heightScale);

        ctx.fillStyle = `rgba(214, 236, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Desktop: water trails + refracted droplet bodies with dark rim & bright specular glint
      ctx.fillStyle = 'rgba(205, 230, 252, 0.16)';
      for (let t = 0; t < MAX_TRAIL_POOL; t++) {
        const tr = this.trails[t];
        if (!tr.active) continue;
        const fade = 1 - tr.life / tr.maxLife;
        const a = tr.alpha * fade;
        if (a <= 0.01) continue;
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(tr.x * targetW, tr.y * targetH, Math.max(0.7, tr.radius * heightScale), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (let i = 0; i < maxActive; i++) {
        const d = this.drops[i];
        if (!d.active) continue;
        const evap =
          d.life > d.maxLife * 0.64
            ? Math.max(0, 1 - (d.life - d.maxLife * 0.64) / (d.maxLife * 0.36))
            : 1;
        const alpha = d.opacity * d.appear * evap;
        if (alpha <= 0.02) continue;

        const px = d.x * targetW;
        const py = d.y * targetH;
        const rx = Math.max(1.3, d.radius * heightScale);
        const ry = rx * d.stretch;

        // 1. Subtle outer darker shadow / border refraction rim
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(186, 214, 240, ${(alpha * 0.18).toFixed(3)})`;
        ctx.fill();
        ctx.lineWidth = Math.max(0.75, rx * 0.18);
        ctx.strokeStyle = `rgba(15, 28, 46, ${(alpha * 0.56).toFixed(3)})`;
        ctx.stroke();

        // 2. Inverted lens refraction arc (bright sky-refraction lower lobe + dark upper rim)
        if (rx >= 2.0) {
          ctx.beginPath();
          ctx.ellipse(px, py + ry * 0.36, rx * 0.62, ry * 0.34, 0, 0, Math.PI);
          ctx.fillStyle = `rgba(224, 242, 254, ${(alpha * 0.36).toFixed(3)})`;
          ctx.fill();

          ctx.beginPath();
          ctx.ellipse(px, py - ry * 0.28, rx * 0.58, ry * 0.28, 0, Math.PI, Math.PI * 2);
          ctx.fillStyle = `rgba(30, 52, 78, ${(alpha * 0.24).toFixed(3)})`;
          ctx.fill();
        }

        // 3. Crisp specular glint on top-left
        const glintR = Math.max(0.7, rx * 0.26);
        ctx.beginPath();
        ctx.arc(px - rx * 0.3, py - ry * 0.32, glintR, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.85).toFixed(3)})`;
        ctx.fill();
      }
    }

    this.hasDrawnPixels = true;
  }
}
