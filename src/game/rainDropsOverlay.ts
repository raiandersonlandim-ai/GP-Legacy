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

const DROP_VARIANT_ROUND = 0;
const DROP_VARIANT_HEAVY = 1;
const DROP_VARIANT_STREAK = 2;
const DROP_VARIANT_MICRO = 3;

interface DropSlot {
  active: boolean;
  variant: number;
  // Normalized screen coordinates (0..1)
  x: number;
  y: number;
  // Velocity in normalized screen units/sec
  vx: number;
  vy: number;
  // Last trail anchor to form continuous rivulet segments
  lastTrailX: number;
  lastTrailY: number;
  // Base radius in half-res px at 720p reference (scaled proportionally to canvas height)
  radius: number;
  // Subtle natural asymmetry factor per drop (0.86..1.16) so drops do not look stamped identically
  aspectJitter: number;
  // Squash/stretch factor (>=1 elongated along travel axis)
  stretch: number;
  // Travel orientation in radians (0 = +Y downward)
  angle: number;
  // Appearance, impact bloom & evaporation lifecycle
  appear: number; // 0 -> 1 (briefly >1 on coalescence/impact)
  appearSpeed: number;
  stickDelay: number; // seconds before overcoming surface tension
  wobblePhase: number;
  wobbleFreq: number;
  life: number;
  maxLife: number;
  opacity: number;
  trailAccum: number;
  burstDrop: boolean;
}

interface TrailSlot {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  beadRadius: number;
  life: number;
  maxLife: number;
  alpha: number;
}

interface DropSpriteAtlas {
  round: HTMLCanvasElement;
  heavy: HTMLCanvasElement;
  streak: HTMLCanvasElement;
  micro: HTMLCanvasElement;
}

const MAX_DROP_POOL = 220;
const MAX_TRAIL_POOL = 360;

function createDropSlot(): DropSlot {
  return {
    active: false,
    variant: DROP_VARIANT_ROUND,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    lastTrailX: 0,
    lastTrailY: 0,
    radius: 2.5,
    aspectJitter: 1,
    stretch: 1,
    angle: 0,
    appear: 0,
    appearSpeed: 4,
    stickDelay: 0.4,
    wobblePhase: 0,
    wobbleFreq: 7,
    life: 0,
    maxLife: 4,
    opacity: 0.55,
    trailAccum: 0,
    burstDrop: false,
  };
}

function createTrailSlot(): TrailSlot {
  return {
    active: false,
    x1: 0,
    y1: 0,
    x2: 0,
    y2: 0,
    width: 1.1,
    beadRadius: 0,
    life: 0,
    maxLife: 1.0,
    alpha: 0.14,
  };
}

function makeOffscreenCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Generates a delicate, transparent water droplet sprite:
 * - Nearly clear center so road/cars remain crisply visible through the water
 * - Hairline refractive meniscus edge (never a thick cartoon black outline)
 * - Soft lower caustic arc + tiny pinpoint specular glint
 */
function buildRoundBeadSprite(): HTMLCanvasElement | null {
  const size = 96;
  const c = makeOffscreenCanvas(size, size);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.35;

  // 1. Whisper-soft contact shadow just beneath the bead
  const shadowGrad = ctx.createRadialGradient(
    cx + r * 0.06,
    cy + r * 0.14,
    r * 0.62,
    cx + r * 0.06,
    cy + r * 0.14,
    r * 1.16
  );
  shadowGrad.addColorStop(0, 'rgba(6, 12, 22, 0.16)');
  shadowGrad.addColorStop(0.65, 'rgba(6, 12, 22, 0.06)');
  shadowGrad.addColorStop(1, 'rgba(6, 12, 22, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.arc(cx + r * 0.06, cy + r * 0.14, r * 1.16, 0, Math.PI * 2);
  ctx.fill();

  // 2. Slightly organic asymmetrical water contour
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.04, cy - r * 0.94);
  ctx.bezierCurveTo(cx + r * 0.58, cy - r * 0.96, cx + r * 1.02, cy - r * 0.44, cx + r * 0.98, cy + r * 0.12);
  ctx.bezierCurveTo(cx + r * 0.95, cy + r * 0.72, cx + r * 0.54, cy + r * 1.0, cx, cy + r * 1.0);
  ctx.bezierCurveTo(cx - r * 0.56, cy + r * 1.0, cx - r * 0.99, cy + r * 0.68, cx - r * 0.97, cy + r * 0.10);
  ctx.bezierCurveTo(cx - r * 0.95, cy - r * 0.42, cx - r * 0.58, cy - r * 0.92, cx - r * 0.04, cy - r * 0.94);
  ctx.closePath();
  ctx.clip();

  // 3. Crystal-clear water interior (very low opacity in the middle, soft refraction near edges)
  const bodyGrad = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  bodyGrad.addColorStop(0.0, 'rgba(12, 24, 40, 0.24)');
  bodyGrad.addColorStop(0.28, 'rgba(30, 56, 82, 0.08)');
  bodyGrad.addColorStop(0.54, 'rgba(195, 224, 248, 0.02)');
  bodyGrad.addColorStop(0.82, 'rgba(220, 242, 255, 0.18)');
  bodyGrad.addColorStop(0.96, 'rgba(244, 251, 255, 0.36)');
  bodyGrad.addColorStop(1.0, 'rgba(190, 224, 246, 0.12)');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, size, size);

  // 4. Soft lower internal caustic arc
  const causticGrad = ctx.createRadialGradient(
    cx + r * 0.03,
    cy + r * 0.58,
    r * 0.04,
    cx + r * 0.03,
    cy + r * 0.54,
    r * 0.68
  );
  causticGrad.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
  causticGrad.addColorStop(0.5, 'rgba(218, 240, 255, 0.16)');
  causticGrad.addColorStop(1, 'rgba(218, 240, 255, 0)');
  ctx.fillStyle = causticGrad;
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.03, cy + r * 0.56, r * 0.72, r * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  // 5. Hairline Fresnel rim (thin optical boundary, no heavy dark ring)
  const rimGrad = ctx.createRadialGradient(cx - r * 0.05, cy + r * 0.04, r * 0.78, cx, cy, r * 1.01);
  rimGrad.addColorStop(0, 'rgba(12, 24, 40, 0)');
  rimGrad.addColorStop(0.86, 'rgba(14, 28, 46, 0.08)');
  rimGrad.addColorStop(0.96, 'rgba(10, 22, 36, 0.24)');
  rimGrad.addColorStop(1, 'rgba(230, 246, 255, 0.20)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, size, size);

  // Delicate bright lower edge sheen
  ctx.strokeStyle = 'rgba(240, 250, 255, 0.34)';
  ctx.lineWidth = r * 0.055;
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.04, r * 0.91, Math.PI * 0.20, Math.PI * 0.80);
  ctx.stroke();

  // 6. Small crisp pinpoint specular reflection
  const specGrad = ctx.createRadialGradient(
    cx - r * 0.34,
    cy - r * 0.36,
    0.4,
    cx - r * 0.34,
    cy - r * 0.36,
    r * 0.22
  );
  specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.76)');
  specGrad.addColorStop(0.42, 'rgba(244, 250, 255, 0.38)');
  specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = specGrad;
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.34, cy - r * 0.36, r * 0.21, r * 0.14, -0.52, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.36, cy - r * 0.38, r * 0.065, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return c;
}

/**
 * Heavy gravity-sagging natural drop with clear core & subtle meniscus glow.
 */
function buildHeavyBeadSprite(): HTMLCanvasElement | null {
  const w = 96;
  const h = 112;
  const c = makeOffscreenCanvas(w, h);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const cx = w * 0.5;
  const cy = h * 0.52;
  const rx = w * 0.35;
  const ry = h * 0.38;

  const sh = ctx.createRadialGradient(
    cx + rx * 0.05,
    cy + ry * 0.18,
    rx * 0.52,
    cx + rx * 0.05,
    cy + ry * 0.18,
    rx * 1.18
  );
  sh.addColorStop(0, 'rgba(6, 12, 22, 0.18)');
  sh.addColorStop(0.65, 'rgba(6, 12, 22, 0.06)');
  sh.addColorStop(1, 'rgba(6, 12, 22, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.05, cy + ry * 0.18, rx * 1.16, ry * 1.0, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx + rx * 0.03, cy - ry * 0.96);
  ctx.bezierCurveTo(cx + rx * 0.46, cy - ry * 0.86, cx + rx * 0.95, cy - ry * 0.18, cx + rx * 1.02, cy + ry * 0.28);
  ctx.bezierCurveTo(cx + rx * 1.05, cy + ry * 0.78, cx + rx * 0.60, cy + ry * 1.0, cx, cy + ry * 1.0);
  ctx.bezierCurveTo(cx - rx * 0.60, cy + ry * 1.0, cx - rx * 1.05, cy + ry * 0.78, cx - rx * 1.00, cy + ry * 0.26);
  ctx.bezierCurveTo(cx - rx * 0.94, cy - ry * 0.20, cx - rx * 0.44, cy - ry * 0.86, cx + rx * 0.03, cy - ry * 0.96);
  ctx.closePath();
  ctx.clip();

  const bodyGrad = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
  bodyGrad.addColorStop(0.0, 'rgba(12, 24, 40, 0.22)');
  bodyGrad.addColorStop(0.34, 'rgba(30, 56, 82, 0.07)');
  bodyGrad.addColorStop(0.60, 'rgba(195, 226, 248, 0.03)');
  bodyGrad.addColorStop(0.84, 'rgba(222, 244, 255, 0.22)');
  bodyGrad.addColorStop(0.96, 'rgba(246, 252, 255, 0.40)');
  bodyGrad.addColorStop(1.0, 'rgba(180, 218, 244, 0.14)');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, w, h);

  const caustic = ctx.createRadialGradient(
    cx - rx * 0.02,
    cy + ry * 0.58,
    rx * 0.05,
    cx - rx * 0.02,
    cy + ry * 0.52,
    rx * 0.76
  );
  caustic.addColorStop(0, 'rgba(255, 255, 255, 0.40)');
  caustic.addColorStop(0.48, 'rgba(220, 242, 255, 0.18)');
  caustic.addColorStop(1, 'rgba(220, 242, 255, 0)');
  ctx.fillStyle = caustic;
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.02, cy + ry * 0.54, rx * 0.76, ry * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  const rim = ctx.createRadialGradient(cx, cy + ry * 0.12, rx * 0.78, cx, cy + ry * 0.06, rx * 1.06);
  rim.addColorStop(0, 'rgba(10, 22, 38, 0)');
  rim.addColorStop(0.86, 'rgba(14, 28, 48, 0.09)');
  rim.addColorStop(0.96, 'rgba(10, 22, 38, 0.26)');
  rim.addColorStop(1, 'rgba(232, 246, 255, 0.20)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.66)';
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.34, cy - ry * 0.10, rx * 0.09, ry * 0.16, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.beginPath();
  ctx.arc(cx - rx * 0.16, cy + ry * 0.62, rx * 0.055, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return c;
}

/**
 * Sliding teardrop / wind-driven streak head aligned along +Y (head at +Y, delicate tapered tail at -Y).
 */
function buildStreakBeadSprite(): HTMLCanvasElement | null {
  const w = 88;
  const h = 144;
  const c = makeOffscreenCanvas(w, h);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const cx = w * 0.5;
  const cy = h * 0.58;
  const rx = w * 0.30;
  const ryHead = h * 0.22;
  const tailTop = cy - h * 0.46;

  const sh = ctx.createRadialGradient(
    cx + rx * 0.06,
    cy + ryHead * 0.24,
    rx * 0.45,
    cx + rx * 0.06,
    cy + ryHead * 0.24,
    rx * 1.18
  );
  sh.addColorStop(0, 'rgba(6, 12, 22, 0.15)');
  sh.addColorStop(1, 'rgba(6, 12, 22, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.06, cy + ryHead * 0.24, rx * 1.16, ryHead * 1.08, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, tailTop);
  ctx.bezierCurveTo(cx + rx * 0.11, cy - ryHead * 1.15, cx + rx * 0.96, cy - ryHead * 0.40, cx + rx * 0.98, cy + ryHead * 0.20);
  ctx.bezierCurveTo(cx + rx * 0.98, cy + ryHead * 0.80, cx + rx * 0.54, cy + ryHead * 1.04, cx, cy + ryHead * 1.04);
  ctx.bezierCurveTo(cx - rx * 0.54, cy + ryHead * 1.04, cx - rx * 0.98, cy + ryHead * 0.80, cx - rx * 0.98, cy + ryHead * 0.20);
  ctx.bezierCurveTo(cx - rx * 0.96, cy - ryHead * 0.40, cx - rx * 0.11, cy - ryHead * 1.15, cx, tailTop);
  ctx.closePath();
  ctx.clip();

  const bodyGrad = ctx.createLinearGradient(cx, tailTop, cx, cy + ryHead * 1.04);
  bodyGrad.addColorStop(0.0, 'rgba(200, 228, 250, 0.02)');
  bodyGrad.addColorStop(0.42, 'rgba(18, 38, 62, 0.16)');
  bodyGrad.addColorStop(0.68, 'rgba(190, 224, 248, 0.06)');
  bodyGrad.addColorStop(0.86, 'rgba(225, 245, 255, 0.28)');
  bodyGrad.addColorStop(0.96, 'rgba(248, 253, 255, 0.46)');
  bodyGrad.addColorStop(1.0, 'rgba(180, 220, 246, 0.16)');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(12, 26, 44, 0.22)';
  ctx.lineWidth = rx * 0.09;
  ctx.stroke();

  const caustic = ctx.createRadialGradient(
    cx,
    cy + ryHead * 0.56,
    rx * 0.04,
    cx,
    cy + ryHead * 0.50,
    rx * 0.72
  );
  caustic.addColorStop(0, 'rgba(255, 255, 255, 0.46)');
  caustic.addColorStop(0.5, 'rgba(220, 242, 255, 0.20)');
  caustic.addColorStop(1, 'rgba(220, 242, 255, 0)');
  ctx.fillStyle = caustic;
  ctx.beginPath();
  ctx.ellipse(cx, cy + ryHead * 0.54, rx * 0.70, ryHead * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.64)';
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.32, cy - ryHead * 0.06, rx * 0.08, ryHead * 0.28, -0.22, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return c;
}

/**
 * Tiny crisp rain-mist bead (32x32) for natural fine visor texture.
 */
function buildMicroMistSprite(): HTMLCanvasElement | null {
  const size = 32;
  const c = makeOffscreenCanvas(size, size);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.34;

  const grad = ctx.createRadialGradient(cx, cy + r * 0.22, r * 0.05, cx, cy, r);
  grad.addColorStop(0.0, 'rgba(225, 242, 255, 0.34)');
  grad.addColorStop(0.55, 'rgba(185, 220, 246, 0.10)');
  grad.addColorStop(0.86, 'rgba(14, 28, 46, 0.22)');
  grad.addColorStop(1.0, 'rgba(14, 28, 46, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.30, cy - r * 0.30, r * 0.15, 0, Math.PI * 2);
  ctx.fill();

  return c;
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
  private atlas: DropSpriteAtlas | null = null;
  private atlasInitAttempted = false;
  private lastCanvasW = 0;
  private lastCanvasH = 0;
  private hasDrawnPixels = false;

  private spawnAccumulator = 0;
  private prevPuddle = false;
  private puddleCooldown = 0;
  private slipstreamCooldown = 0;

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

  private ensureAtlas(): DropSpriteAtlas | null {
    if (this.atlas) return this.atlas;
    if (this.atlasInitAttempted) return null;
    this.atlasInitAttempted = true;
    const round = buildRoundBeadSprite();
    const heavy = buildHeavyBeadSprite();
    const streak = buildStreakBeadSprite();
    const micro = buildMicroMistSprite();
    if (round && heavy && streak && micro) {
      this.atlas = { round, heavy, streak, micro };
    }
    return this.atlas;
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
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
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
    speedRatio: number,
    isMobile: boolean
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
    const heavyFactor = Math.min(1.6, Math.max(0.7, rainIntensity));

    // Natural raindrop size distribution: ~40% fine micro-mist, ~48% small/medium beads, ~12% larger drops
    const sizeRoll = this.nextRand();
    const isMicro = !isMobile && !isBurst && isVisorSurface && sizeRoll < 0.40;

    let x = 0.5;
    let y = 0.5;
    if (isVisorSurface) {
      if (isBurst) {
        x = 0.06 + this.nextRand() * 0.88;
        y = 0.14 + this.nextRand() * 0.74;
      } else if (isMicro) {
        const side = this.nextRand();
        if (side < 0.62) {
          x =
            this.nextRand() < 0.5
              ? 0.015 + this.nextRand() * 0.30
              : 0.685 + this.nextRand() * 0.30;
          y = 0.04 + this.nextRand() * 0.88;
        } else {
          x = 0.04 + this.nextRand() * 0.92;
          y = 0.03 + this.nextRand() * 0.88;
        }
      } else {
        // Keep central sightline slightly clearer than peripheral visor edges
        const edgeBias = this.nextRand();
        if (edgeBias < 0.52) {
          x =
            this.nextRand() < 0.5
              ? 0.02 + this.nextRand() * 0.32
              : 0.66 + this.nextRand() * 0.32;
        } else {
          x = 0.04 + this.nextRand() * 0.92;
        }
        y = 0.03 + this.nextRand() * 0.89;
      }
    } else {
      const edgeChoice = this.nextRand();
      if (edgeChoice < 0.38) {
        x = 0.015 + this.nextRand() * 0.14;
        y = 0.05 + this.nextRand() * 0.86;
      } else if (edgeChoice < 0.76) {
        x = 0.845 + this.nextRand() * 0.14;
        y = 0.05 + this.nextRand() * 0.86;
      } else if (edgeChoice < 0.90) {
        x = 0.08 + this.nextRand() * 0.84;
        y = 0.015 + this.nextRand() * 0.11;
      } else {
        x = this.nextRand() < 0.5 ? 0.02 + this.nextRand() * 0.18 : 0.8 + this.nextRand() * 0.18;
        y = 0.78 + this.nextRand() * 0.18;
      }
    }

    let baseRadius: number;
    let variant: number;
    if (isMicro) {
      baseRadius = 0.85 + this.nextRand() * 0.95;
      variant = DROP_VARIANT_MICRO;
    } else if (isVisorSurface) {
      // Exponentially skewed toward natural small-to-medium droplets (1.7..4.6 px half-res)
      baseRadius = isBurst
        ? 3.1 + Math.pow(this.nextRand(), 1.35) * 4.2
        : 1.65 + Math.pow(this.nextRand(), 1.75) * 3.8 * (0.85 + (heavyFactor - 1) * 0.32);
      variant =
        isBurst || baseRadius >= 3.8
          ? DROP_VARIANT_HEAVY
          : this.nextRand() < 0.32
          ? DROP_VARIANT_HEAVY
          : DROP_VARIANT_ROUND;
    } else {
      baseRadius = isBurst ? 2.4 + this.nextRand() * 2.2 : 1.3 + Math.pow(this.nextRand(), 1.5) * 2.0;
      variant = baseRadius >= 2.9 ? DROP_VARIANT_HEAVY : DROP_VARIANT_ROUND;
    }

    const dxC = x - 0.5;
    const initVx = (this.nextRand() - 0.5) * 0.010 + dxC * speedRatio * 0.04;
    const initVy = isBurst ? 0.065 + this.nextRand() * 0.095 : 0.006 + this.nextRand() * 0.014;

    slot.active = true;
    slot.variant = variant;
    slot.x = x;
    slot.y = y;
    slot.vx = initVx;
    slot.vy = initVy;
    slot.lastTrailX = x;
    slot.lastTrailY = y;
    slot.radius = baseRadius;
    slot.aspectJitter = 0.88 + this.nextRand() * 0.26;
    slot.stretch = isBurst ? 1.22 : 1.0 + this.nextRand() * 0.08;
    // Slight organic tilt even while resting on hydrophobic visor
    const baseTilt = (this.nextRand() - 0.5) * 0.34;
    slot.angle = isBurst ? Math.atan2(initVy, initVx) - Math.PI * 0.5 : baseTilt;
    if (!Number.isFinite(slot.angle)) slot.angle = 0;
    slot.appear = isBurst ? 1.12 : 0.06;
    slot.appearSpeed = isBurst ? 4.8 : 2.8 + this.nextRand() * 2.4;
    slot.stickDelay = isBurst
      ? 0.01 + this.nextRand() * 0.04
      : isMicro
      ? 1.1 + this.nextRand() * 1.6
      : isVisorSurface
      ? Math.max(0.08, (0.32 + this.nextRand() * 0.95) * (1.0 - speedRatio * 0.45))
      : 0.48 + this.nextRand() * 0.95;
    slot.wobblePhase = this.nextRand() * Math.PI * 2;
    slot.wobbleFreq = 4.8 + this.nextRand() * 6.0;
    slot.life = 0;
    slot.maxLife = isBurst
      ? 1.4 + this.nextRand() * 1.0
      : isMicro
      ? 2.4 + this.nextRand() * 2.8
      : isVisorSurface
      ? 3.2 + this.nextRand() * 3.8
      : 2.2 + this.nextRand() * 2.4;
    slot.opacity = isMicro
      ? 0.36 + this.nextRand() * 0.24
      : isVisorSurface
      ? 0.48 + this.nextRand() * 0.26
      : mode === 'edge_subtle'
      ? 0.32 + this.nextRand() * 0.20
      : 0.26 + this.nextRand() * 0.18;
    slot.trailAccum = 0;
    slot.burstDrop = isBurst;
  }

  private emitTrailSegment(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    radius: number,
    alpha: number
  ): void {
    const t = this.trails[this.trailCursor];
    this.trailCursor = (this.trailCursor + 1) % MAX_TRAIL_POOL;
    t.active = true;
    t.x1 = x1;
    t.y1 = y1;
    t.x2 = x2;
    t.y2 = y2;
    t.width = Math.max(0.45, radius * 0.22);
    t.beadRadius =
      this.nextRand() < 0.22 ? Math.max(0.45, radius * (0.11 + this.nextRand() * 0.07)) : 0;
    t.life = 0;
    t.maxLife = 0.85 + this.nextRand() * 0.70;
    t.alpha = Math.min(0.24, alpha * 0.28);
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

    const targetW = Math.max(240, Math.round(clientW * 0.5));
    const targetH = Math.max(135, Math.round(clientH * 0.5));
    if (
      canvas.width !== targetW ||
      canvas.height !== targetH ||
      this.lastCanvasW !== targetW ||
      this.lastCanvasH !== targetH
    ) {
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

    const isVisorSurface = mode === 'full_visor' || mode === 'opening_visor';
    const profileCap = resolveProfileCap(input.qualityKey, input.isMobile);
    const settingScale = input.setting === 'low' ? 0.45 : 1.0;
    const modeScale = isVisorSurface
      ? mode === 'opening_visor'
        ? 0.76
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

    let activeCount = 0;
    for (let i = 0; i < MAX_DROP_POOL; i++) {
      if (i >= maxActive) {
        this.drops[i].active = false;
      } else if (this.drops[i].active) {
        activeCount++;
      }
    }

    const baseSpawnPerSec = isVisorSurface
      ? (24 + 26 * (intensity - 0.8)) * settingScale
      : (6 + 5 * (intensity - 0.8)) * settingScale;
    const effectiveSpawnRate =
      input.fps > 0 && input.fps < 30 ? baseSpawnPerSec * 0.5 : baseSpawnPerSec;

    this.spawnAccumulator += dt * effectiveSpawnRate;
    const maxSpawnsThisFrame = 7;
    let spawned = 0;
    while (this.spawnAccumulator >= 1 && activeCount < maxActive && spawned < maxSpawnsThisFrame) {
      this.spawnAccumulator -= 1;
      this.spawnDrop(mode, maxActive, false, intensity, speedRatio, input.isMobile);
      activeCount++;
      spawned++;
    }
    if (this.spawnAccumulator > 3) this.spawnAccumulator = 3;

    this.puddleCooldown = Math.max(0, this.puddleCooldown - dt);
    this.slipstreamCooldown = Math.max(0, this.slipstreamCooldown - dt);

    const puddleEntered = input.inWaterPuddle && !this.prevPuddle;
    this.prevPuddle = input.inWaterPuddle;

    if ((puddleEntered || (input.inWaterPuddle && this.puddleCooldown <= 0)) && mode !== 'cinematic_subtle') {
      const burstCount = mode === 'full_visor' ? (input.isMobile ? 6 : 14) : 4;
      for (let b = 0; b < burstCount && activeCount < maxActive; b++) {
        this.spawnDrop(mode, maxActive, true, intensity, speedRatio, input.isMobile);
        activeCount++;
      }
      this.puddleCooldown = 0.42;
    }

    if (input.inSlipstream && speedRatio > 0.46 && this.slipstreamCooldown <= 0 && mode !== 'cinematic_subtle') {
      const burstCount = mode === 'full_visor' ? (input.isMobile ? 4 : 9) : 3;
      for (let b = 0; b < burstCount && activeCount < maxActive; b++) {
        this.spawnDrop(mode, maxActive, true, intensity, speedRatio, input.isMobile);
        activeCount++;
      }
      this.slipstreamCooldown = 0.28;
    }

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
      } else if (d.appear > 1) {
        d.appear = Math.max(1, d.appear - dt * 2.6);
      }

      if (d.stickDelay > 0) {
        d.stickDelay -= dt;
      }

      const dxCenter = d.x - 0.5;
      const dyCenter = d.y - 0.52;
      const sizeWeight = Math.min(1.8, d.radius / 3.4);
      const isMicro = d.variant === DROP_VARIANT_MICRO;

      if (d.stickDelay <= 0) {
        d.wobblePhase += dt * d.wobbleFreq;
        const microHold = isMicro ? 0.22 : 1.0;
        const gravityDown = (0.036 + sizeWeight * 0.052) * (d.burstDrop ? 1.75 : 1.0) * microHold;
        const windUp = windStrength * (isVisorSurface ? 0.165 : 0.06);
        const windOutX = dxCenter * windStrength * (isVisorSurface ? 0.30 : 0.10);
        const windOutY = dyCenter * windStrength * (isVisorSurface ? 0.13 : 0.04);
        const steerPushX = -lateralWindSign * windStrength * 0.14;
        // Intermittent slip-stick hesitation + natural organic meander
        const rivuletWobble = Math.sin(d.wobblePhase) * (0.011 + speedRatio * 0.013) * microHold;
        const slipPulse = Math.max(0.32, 0.80 + 0.42 * Math.sin(d.wobblePhase * 1.43));

        const targetVy = (gravityDown - windUp + windOutY) * slipPulse;
        const targetVx = (windOutX + steerPushX) * slipPulse + rivuletWobble;

        d.vy += (targetVy - d.vy) * Math.min(1, dt * 4.6);
        d.vx += (targetVx - d.vx) * Math.min(1, dt * 4.4);

        const prevX = d.x;
        const prevY = d.y;
        d.x += d.vx * dt;
        d.y += d.vy * dt;

        const moveDist = Math.hypot(d.x - prevX, d.y - prevY);
        const speedMag = moveDist / dt;

        if (speedMag > 0.014) {
          const desiredAngle = Math.atan2(d.vy, d.vx) - Math.PI * 0.5;
          let diff = desiredAngle - d.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          d.angle += diff * Math.min(1, dt * 9.5);
        }

        d.stretch = isMicro
          ? Math.min(1.22, 1.0 + speedMag * 0.8)
          : Math.min(2.25, 1.0 + speedMag * 2.35);

        if (!input.isMobile && !isMicro && d.radius >= 1.9 && speedMag > 0.022) {
          d.trailAccum += moveDist;
          if (d.trailAccum >= 0.0075) {
            d.trailAccum = 0;
            const fadeOut = 1 - Math.max(0, (d.life - d.maxLife * 0.62) / (d.maxLife * 0.38));
            this.emitTrailSegment(
              d.lastTrailX,
              d.lastTrailY,
              d.x,
              d.y,
              d.radius,
              d.opacity * Math.min(1, d.appear) * fadeOut
            );
            d.lastTrailX = d.x;
            d.lastTrailY = d.y;
          }
        } else {
          d.lastTrailX = d.x;
          d.lastTrailY = d.y;
        }
      } else {
        const quiver = Math.sin(d.life * 24 + d.wobblePhase) * windStrength * 0.0035;
        d.x += (dxCenter * windStrength * 0.012 + quiver) * dt;
        d.lastTrailX = d.x;
        d.lastTrailY = d.y;
      }

      if (d.x < -0.05 || d.x > 1.05 || d.y < -0.06 || d.y > 1.06) {
        d.active = false;
      }
    }

    // Coalescence pass: close droplets merge naturally into slightly larger drops (capped cleanly)
    const mergeNormSq = 0.00024;
    for (let i = 0; i < maxActive; i++) {
      const a = this.drops[i];
      if (!a.active || a.radius >= 7.6) continue;
      for (let j = i + 1; j < maxActive; j++) {
        const b = this.drops[j];
        if (!b.active) continue;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        if (dx * dx + dy * dy < mergeNormSq) {
          const areaSum = a.radius * a.radius + b.radius * b.radius;
          a.radius = Math.min(8.2, Math.sqrt(areaSum));
          if (a.variant === DROP_VARIANT_MICRO && a.radius >= 1.8) {
            a.variant = DROP_VARIANT_ROUND;
          } else if (a.radius >= 3.6) {
            a.variant = DROP_VARIANT_HEAVY;
          }
          a.stickDelay = 0;
          a.appear = 1.12;
          a.vy = Math.max(a.vy, b.vy) + 0.036;
          a.life = Math.min(a.life, b.life * 0.85);
          a.opacity = Math.min(0.76, Math.max(a.opacity, b.opacity) + 0.05);
          b.active = false;
          break;
        }
      }
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, targetW, targetH);
    const heightScale = targetH / 360;

    if (input.isMobile) {
      ctx.fillStyle = '#d8eeff';
      for (let i = 0; i < maxActive; i++) {
        const d = this.drops[i];
        if (!d.active) continue;
        const evap =
          d.life > d.maxLife * 0.65
            ? Math.max(0, 1 - (d.life - d.maxLife * 0.65) / (d.maxLife * 0.35))
            : 1;
        const alpha = d.opacity * Math.min(1, d.appear) * evap * 0.38;
        if (alpha <= 0.02) continue;

        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(d.x * targetW, d.y * targetH, Math.max(1.0, d.radius * heightScale), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else {
      const atlas = this.ensureAtlas();

      // 1. Subtle shimmering water rivulet trails (no dark stripe behind them)
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#e2f2ff';
      ctx.fillStyle = '#edf7ff';
      for (let t = 0; t < MAX_TRAIL_POOL; t++) {
        const tr = this.trails[t];
        if (!tr.active) continue;
        const fade = 1 - tr.life / tr.maxLife;
        const a = tr.alpha * fade * 0.56;
        if (a <= 0.008) continue;
        const x1 = tr.x1 * targetW;
        const y1 = tr.y1 * targetH;
        const x2 = tr.x2 * targetW;
        const y2 = tr.y2 * targetH;
        ctx.globalAlpha = a;
        ctx.lineWidth = Math.max(0.45, tr.width * heightScale * 0.55);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        if (tr.beadRadius > 0) {
          ctx.globalAlpha = Math.min(0.42, a * 1.45);
          ctx.beginPath();
          ctx.arc(x2, y2, Math.max(0.55, tr.beadRadius * heightScale), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Delicate, clear refractive water beads
      if (atlas) {
        for (let i = 0; i < maxActive; i++) {
          const d = this.drops[i];
          if (!d.active) continue;
          const evap =
            d.life > d.maxLife * 0.62
              ? Math.max(0, 1 - (d.life - d.maxLife * 0.62) / (d.maxLife * 0.38))
              : 1;
          const appearOpacity = d.appear > 1 ? 1 : d.appear;
          const alpha = d.opacity * appearOpacity * evap;
          if (alpha <= 0.015) continue;

          const px = d.x * targetW;
          const py = d.y * targetH;
          const bloomScale = d.appear > 1 ? 1 + (d.appear - 1) * 0.45 : 1;
          const rx = Math.max(0.95, d.radius * heightScale * bloomScale);

          let sprite: HTMLCanvasElement;
          let drawW: number;
          let drawH: number;
          let anchorY = -0.5;

          if (d.variant === DROP_VARIANT_MICRO) {
            sprite = atlas.micro;
            drawW = rx * 2.8 * d.aspectJitter;
            drawH = rx * 2.8 * (1 + (d.stretch - 1) * 0.4);
          } else if (d.stretch >= 1.24) {
            sprite = atlas.streak;
            drawW = rx * 3.0 * d.aspectJitter;
            drawH = rx * 3.0 * (1.30 + (d.stretch - 1.24) * 0.90);
            anchorY = -0.58;
          } else if (d.variant === DROP_VARIANT_HEAVY) {
            sprite = atlas.heavy;
            drawW = rx * 2.8 * d.aspectJitter;
            drawH = rx * 3.0 * (0.95 + (d.stretch - 1) * 0.65);
            anchorY = -0.52;
          } else {
            sprite = atlas.round;
            drawW = rx * 2.8 * d.aspectJitter;
            drawH = rx * 2.8 * (0.95 + (d.stretch - 1) * 0.72);
          }

          const cos = Math.cos(d.angle);
          const sin = Math.sin(d.angle);
          ctx.setTransform(cos, sin, -sin, cos, px, py);
          ctx.globalAlpha = alpha;
          ctx.drawImage(sprite, -drawW * 0.5, drawH * anchorY, drawW, drawH);
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      } else {
        ctx.fillStyle = '#d8eeff';
        for (let i = 0; i < maxActive; i++) {
          const d = this.drops[i];
          if (!d.active) continue;
          const evap =
            d.life > d.maxLife * 0.62
              ? Math.max(0, 1 - (d.life - d.maxLife * 0.62) / (d.maxLife * 0.38))
              : 1;
          const alpha = d.opacity * Math.min(1, d.appear) * evap * 0.42;
          if (alpha <= 0.02) continue;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(d.x * targetW, d.y * targetH, Math.max(1.0, d.radius * heightScale), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    this.hasDrawnPixels = true;
  }
}
