import * as THREE from 'three';
import {
  AdvertisingLevel,
  CustomGraphicsSettings,
  DynamicResolutionMode,
  GraphicsDetailTier,
  GridSizePreference,
  PlayerSettings,
} from '../types/game';
import { PERF_FLAGS } from '../utils/perfFlags';

export interface GpuCapabilities {
  maxTextureSize: number;
  maxRenderbufferSize: number;
  maxViewportWidth: number;
  maxViewportHeight: number;
  maxAnisotropy: number;
  maxSamples: number;
  isWebGL2: boolean;
  isSoftwareGl: boolean;
  isMobile: boolean;
  isTablet: boolean;
  isIntegratedGpu: boolean;
  cpuCores: number;
  deviceMemoryGb: number;
  gpuRendererName: string;
}

export interface ResolvedGraphicsProfile {
  qualityKey: PlayerSettings['graphicsQuality'];
  isUltraActive: boolean;
  isUltraBlockedOnMobile: boolean;
  profileLabel: string;
  shadowQuality: CustomGraphicsSettings['shadowQuality'];
  enableShadows: boolean;
  followCarShadows: boolean;
  shadowMapSize: number;
  shadowFrustumHalf: number;
  shadowRadius: number;
  shadowType: THREE.ShadowMapType;
  reflections: CustomGraphicsSettings['reflections'];
  envIntensity: number;
  envMapSize: number;
  useWetClearcoat: boolean;
  carClearcoat: boolean;
  satinCarbon: boolean;
  contactShadow: boolean;
  particles: CustomGraphicsSettings['particles'];
  particleDensity: number;
  particleFogMist: boolean;
  particleSimpleOnly: boolean;
  drawDistance: CustomGraphicsSettings['drawDistance'];
  cameraFar: number;
  fogDensityScale: number;
  lodDistanceScale: number;
  sceneryDetail: GraphicsDetailTier;
  sceneryDensityRatio: number;
  enableTreeShadows: boolean;
  enableDetailProps: boolean;
  textureQuality: GraphicsDetailTier;
  asphaltTexSize: number;
  propTexSize: number;
  anisotropy: number;
  useNormalMap: boolean;
  bloom: boolean;
  bloomStrength: number;
  bloomThreshold: number;
  bloomRadius: number;
  ssao: boolean;
  ssaoRadius: number;
  ssaoSamples: number;
  ssaoIntensity: number;
  antialias: boolean;
  msaaSamples: number;
  toneMappingCalibrated: boolean;
  fillLightScale: number;
  rimLightScale: number;
  exposure: number;
  enableGlbPilot: boolean;
  isMobile: boolean;
  animateBackgroundCharacters: boolean;
  maxAnimatedCrew: number;
  animateCrowd: boolean;
  characterTriangleBudget: number;
  characterLodHighDist: number;
  characterLodMediumDist: number;
  forceLowCharacterLod: boolean;
  advertisingLevel: AdvertisingLevel;
  advertisingDensityRatio: number;
  advertisingMobilePitOnly: boolean;
}

export interface DynamicResolutionConfig {
  mode: DynamicResolutionMode;
  enabled: boolean;
  floor: number;
  triggerMs: number;
  recoverMs: number;
}

export interface ResolutionPlan {
  baseDpr: number;
  appliedDpr: number;
  targetWidth: number;
  targetHeight: number;
  expectedDrawingWidth: number;
  expectedDrawingHeight: number;
  is4kRequested: boolean;
  is4kAchieved: boolean;
  limitReason?: string;
}

export const COLOR_GRADE = {
  saturation: 0.88, // Vivid yet realistic motorsport chroma with ACES tone mapping
  contrast: 1.05, // Mild neutral contrast without crushing grass or dark liveries
  exposure: 0.98, // Calibrated daylight-balanced exposure
} as const;

export const STORY_FILM_GRADE = {
  saturation: 0.68, // Slightly softer vintage archival film chroma
  contrast: 1.09, // Gentle celluloid print contrast
  exposure: 0.95,
  filmAmount: 1.0,
} as const;

export const DEFAULT_CUSTOM_GRAPHICS: CustomGraphicsSettings = {
  shadowQuality: 'high',
  reflections: 'high',
  particles: 'high',
  drawDistance: 'far',
  sceneryDetail: 'high',
  textureQuality: 'high',
  followCarShadows: true,
  bloom: false,
  ssao: false,
  antialias: true,
  toneMappingCalibrated: true,
  carClearcoat: true,
  satinCarbon: true,
  contactShadow: true,
};

export function normalizeGraphicsQuality(
  raw: unknown,
  fallback: PlayerSettings['graphicsQuality'] = 'auto'
): PlayerSettings['graphicsQuality'] {
  if (raw === 'extreme') return 'ultra';
  if (
    raw === 'auto' ||
    raw === 'very_low' ||
    raw === 'low' ||
    raw === 'medium' ||
    raw === 'high' ||
    raw === 'ultra' ||
    raw === 'custom'
  ) {
    return raw;
  }
  return fallback;
}

export function getPresetCustomGraphics(
  quality: PlayerSettings['graphicsQuality'],
  gpuCaps?: GpuCapabilities | null
): CustomGraphicsSettings {
  const effectiveQuality =
    quality === 'auto'
      ? gpuCaps
        ? detectRecommendedGraphicsQuality(gpuCaps)
        : 'high'
      : quality;
  switch (effectiveQuality) {
    case 'very_low':
      return {
        shadowQuality: 'off',
        reflections: 'off',
        particles: 'low',
        drawDistance: 'near',
        sceneryDetail: 'very_low',
        textureQuality: 'very_low',
        followCarShadows: false,
        bloom: false,
        ssao: false,
        antialias: false,
        toneMappingCalibrated: true,
        carClearcoat: false,
        satinCarbon: false,
        contactShadow: true,
      };
    case 'low':
      return {
        shadowQuality: 'low',
        reflections: 'low',
        particles: 'low',
        drawDistance: 'near',
        sceneryDetail: 'low',
        textureQuality: 'low',
        followCarShadows: false,
        bloom: false,
        ssao: false,
        antialias: false,
        toneMappingCalibrated: true,
        carClearcoat: false,
        satinCarbon: false,
        contactShadow: true,
      };
    case 'medium':
      return {
        shadowQuality: 'medium',
        reflections: 'medium',
        particles: 'medium',
        drawDistance: 'medium',
        sceneryDetail: 'medium',
        textureQuality: 'medium',
        followCarShadows: true,
        bloom: false,
        ssao: false,
        antialias: true,
        toneMappingCalibrated: true,
        carClearcoat: false,
        satinCarbon: true,
        contactShadow: true,
      };
    case 'ultra':
      return {
        shadowQuality: 'ultra',
        reflections: 'ultra',
        particles: 'ultra',
        drawDistance: 'ultra',
        sceneryDetail: 'ultra',
        textureQuality: 'ultra',
        followCarShadows: true,
        bloom: true,
        ssao: true,
        antialias: true,
        toneMappingCalibrated: true,
        carClearcoat: true,
        satinCarbon: true,
        contactShadow: true,
      };
    case 'high':
    default:
      return {
        shadowQuality: 'high',
        reflections: 'high',
        particles: 'high',
        drawDistance: 'far',
        sceneryDetail: 'high',
        textureQuality: 'high',
        followCarShadows: true,
        bloom: false,
        ssao: false,
        antialias: true,
        toneMappingCalibrated: true,
        carClearcoat: true,
        satinCarbon: true,
        contactShadow: true,
      };
  }
}

export function detectGpuCapabilities(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): GpuCapabilities {
  const gl = renderer.getContext();
  const caps = renderer.capabilities;
  let gpuRendererName = isSoftwareGl ? 'Software WebGL' : 'WebGL Hardware';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const raw = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      if (typeof raw === 'string' && raw.trim()) {
        gpuRendererName = raw
          .replace(/ANGLE \(|\)|Direct3D.*|vs_.*|ps_.*/g, '')
          .trim()
          .slice(0, 56);
      }
    }
  } catch {
    // ignore debug info restriction
  }

  let maxViewportWidth = 4096;
  let maxViewportHeight = 4096;
  let maxRenderbufferSize = 4096;
  let maxSamples = 0;

  try {
    const vpDims = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    if (vpDims && vpDims.length >= 2) {
      maxViewportWidth = Number(vpDims[0]) || 4096;
      maxViewportHeight = Number(vpDims[1]) || 4096;
    }
    maxRenderbufferSize = Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)) || 4096;
    if (caps.isWebGL2 && 'MAX_SAMPLES' in gl) {
      maxSamples = Number(gl.getParameter((gl as WebGL2RenderingContext).MAX_SAMPLES)) || 0;
    }
  } catch {
    // fallback defaults
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const hasTouch =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0));
  const minViewport =
    typeof window !== 'undefined'
      ? Math.min(window.innerWidth || 1280, window.innerHeight || 720)
      : 720;
  const maxViewport =
    typeof window !== 'undefined'
      ? Math.max(window.innerWidth || 1280, window.innerHeight || 720)
      : 1280;
  const isTablet =
    /iPad|Tablet|PlayBook|Silk/i.test(ua) ||
    (/Macintosh/i.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1) ||
    (/Android/i.test(ua) && !/Mobile/i.test(ua)) ||
    (hasTouch && minViewport >= 600 && maxViewport <= 1380);
  const isPhone =
    /Android.*Mobile|iPhone|iPod|Mobile/i.test(ua) ||
    (hasTouch && minViewport < 600);
  const isMobile = isPhone || isTablet;
  const cpuCores =
    typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
      ? Math.max(2, navigator.hardwareConcurrency)
      : isMobile
      ? 4
      : 8;
  const rawDevMem =
    typeof navigator !== 'undefined'
      ? (navigator as unknown as { deviceMemory?: number }).deviceMemory
      : undefined;
  const deviceMemoryGb = typeof rawDevMem === 'number' && rawDevMem > 0 ? rawDevMem : isMobile ? 4 : 8;
  const isIntegratedGpu =
    !isMobile &&
    !isSoftwareGl &&
    (!STRONG_PC_GPU_RE.test(gpuRendererName) ||
      INTEGRATED_GPU_RE.test(gpuRendererName)) &&
    (INTEGRATED_GPU_RE.test(gpuRendererName) ||
      gpuRendererName === 'WebGL Hardware' && (deviceMemoryGb < 8 || cpuCores < 6 || maxSamples < 4));

  return {
    maxTextureSize: caps.maxTextureSize || 4096,
    maxRenderbufferSize,
    maxViewportWidth,
    maxViewportHeight,
    maxAnisotropy: caps.getMaxAnisotropy ? caps.getMaxAnisotropy() : 4,
    maxSamples,
    isWebGL2: caps.isWebGL2,
    isSoftwareGl,
    isMobile,
    isTablet,
    isIntegratedGpu,
    cpuCores,
    deviceMemoryGb,
    gpuRendererName,
  };
}

const STRONG_PC_GPU_RE =
  /RTX|GeForce (GTX|RTX)|Radeon RX|RX\s?[456789]\d{2,3}|Radeon PRO|Arc [AB]\d{3}|Apple M\d|Quadro|TITAN|RADV|NVK/i;
const INTEGRATED_GPU_RE =
  /Intel|UHD|Iris|HD Graphics|Mesa Intel|Radeon\(TM\) Graphics|Radeon Graphics|Vega|610M|660M|680M|740M|760M|780M|860M|880M|890M|Mali|Adreno|PowerVR/i;
const MODERN_IGPU_RE = /Iris.*Xe|Radeon (680M|760M|780M|880M|890M|Graphics)|Arc Graphics|Mesa Intel|Vega/i;
const WEAK_IGPU_RE = /Intel.*(UHD|HD Graphics [2-6]\d{2})|Mali|Adreno|PowerVR|SwiftShader|llvmpipe/i;

export function isStrongDesktopGpu(gpuCaps: GpuCapabilities): boolean {
  if (gpuCaps.isMobile || gpuCaps.isTablet || gpuCaps.isSoftwareGl || gpuCaps.isIntegratedGpu) {
    return false;
  }
  const gpu = gpuCaps.gpuRendererName || '';
  return (
    gpuCaps.maxTextureSize >= 4096 &&
    (STRONG_PC_GPU_RE.test(gpu) || (gpuCaps.maxSamples >= 4 && gpuCaps.deviceMemoryGb >= 8 && gpuCaps.cpuCores >= 6))
  );
}

export function detectRecommendedGraphicsQuality(
  gpuCaps: GpuCapabilities
): PlayerSettings['graphicsQuality'] {
  if (gpuCaps.isSoftwareGl) return 'very_low';
  if (gpuCaps.isMobile || gpuCaps.isTablet) {
    if (
      gpuCaps.maxTextureSize >= 4096 &&
      gpuCaps.deviceMemoryGb >= 6 &&
      gpuCaps.cpuCores >= 6 &&
      !WEAK_IGPU_RE.test(gpuCaps.gpuRendererName || '')
    ) {
      return 'medium';
    }
    return 'low';
  }
  if (isStrongDesktopGpu(gpuCaps)) return 'high';
  const gpu = gpuCaps.gpuRendererName || '';
  if (
    gpuCaps.maxTextureSize >= 4096 &&
    gpuCaps.deviceMemoryGb >= 8 &&
    gpuCaps.cpuCores >= 4 &&
    (!WEAK_IGPU_RE.test(gpu) || MODERN_IGPU_RE.test(gpu))
  ) {
    return 'medium';
  }
  return 'low';
}

export function detectRecommendedGridSize(gpuCaps: GpuCapabilities): 8 | 12 | 16 | 20 {
  if (gpuCaps.isSoftwareGl) return 8;
  if (gpuCaps.isMobile) {
    if (gpuCaps.maxTextureSize >= 4096 && gpuCaps.cpuCores >= 6 && gpuCaps.deviceMemoryGb >= 4) {
      return 12;
    }
    return 8;
  }
  const gpu = gpuCaps.gpuRendererName || '';
  const isStrongDesktop =
    !gpuCaps.isIntegratedGpu &&
    gpuCaps.maxTextureSize >= 8192 &&
    gpuCaps.maxSamples >= 4 &&
    gpuCaps.cpuCores >= 6 &&
    (STRONG_PC_GPU_RE.test(gpu) || gpuCaps.deviceMemoryGb >= 8);
  if (isStrongDesktop) return 20;
  if (
    gpuCaps.maxTextureSize >= 4096 &&
    gpuCaps.cpuCores >= 4 &&
    (!WEAK_IGPU_RE.test(gpu) || MODERN_IGPU_RE.test(gpu))
  ) {
    return 16;
  }
  return 12;
}

export function resolveEffectiveGridSize(
  preference: GridSizePreference | undefined,
  gpuCaps: GpuCapabilities | null
): 8 | 12 | 16 | 20 {
  if (preference === 8 || preference === 12 || preference === 16 || preference === 20) {
    return preference;
  }
  if (gpuCaps) return detectRecommendedGridSize(gpuCaps);
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const mobileHint =
    /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ||
    (typeof window !== 'undefined' && window.innerWidth < 820 && 'ontouchstart' in window);
  return mobileHint ? 12 : 16;
}

export function resolveGraphicsProfile(
  settings: PlayerSettings,
  gpuCaps: GpuCapabilities
): ResolvedGraphicsProfile {
  const normalizedQuality = normalizeGraphicsQuality(settings.graphicsQuality, 'auto');
  const mobile = gpuCaps.isMobile || gpuCaps.isTablet;
  const softGl = gpuCaps.isSoftwareGl;
  const autoResolvedTier =
    normalizedQuality === 'auto' ? detectRecommendedGraphicsQuality(gpuCaps) : null;
  const isUltraBlockedOnMobile = (mobile || softGl) && normalizedQuality === 'ultra';
  const effectiveQuality: PlayerSettings['graphicsQuality'] = autoResolvedTier
    ? autoResolvedTier
    : isUltraBlockedOnMobile
    ? softGl
      ? 'very_low'
      : 'high'
    : normalizedQuality;

  const custom: CustomGraphicsSettings = {
    ...DEFAULT_CUSTOM_GRAPHICS,
    ...(settings.customGraphics || {}),
  };

  let shadowQuality: CustomGraphicsSettings['shadowQuality'];
  let reflections: CustomGraphicsSettings['reflections'];
  let particles: CustomGraphicsSettings['particles'];
  let drawDistance: CustomGraphicsSettings['drawDistance'];
  let sceneryDetail: GraphicsDetailTier;
  let textureQuality: GraphicsDetailTier;
  let followCarShadows: boolean;
  let bloom: boolean;
  let ssao: boolean;
  let antialias: boolean;
  let toneMappingCalibrated: boolean;
  let carClearcoat: boolean;
  let satinCarbon: boolean;
  let contactShadow: boolean;
  let profileLabel: string;

  switch (effectiveQuality) {
    case 'very_low':
      shadowQuality = 'off';
      reflections = 'off';
      particles = 'low';
      drawDistance = 'near';
      sceneryDetail = 'very_low';
      textureQuality = 'very_low';
      followCarShadows = false;
      bloom = false;
      ssao = false;
      antialias = false;
      toneMappingCalibrated = true;
      carClearcoat = false;
      satinCarbon = false;
      contactShadow = true;
      profileLabel = softGl ? 'Software WebGL (Leve)' : 'Muito Baixo (Máximo FPS)';
      break;
    case 'low':
      shadowQuality = 'low';
      reflections = 'low';
      particles = 'low';
      drawDistance = 'near';
      sceneryDetail = 'low';
      textureQuality = 'low';
      followCarShadows = false;
      bloom = false;
      ssao = false;
      antialias = false;
      toneMappingCalibrated = true;
      carClearcoat = false;
      satinCarbon = false;
      contactShadow = true;
      profileLabel = 'Baixo (Desempenho)';
      break;
    case 'medium':
      shadowQuality = 'medium';
      reflections = 'medium';
      particles = 'medium';
      drawDistance = 'medium';
      sceneryDetail = 'medium';
      textureQuality = 'medium';
      followCarShadows = true;
      bloom = false;
      ssao = false;
      antialias = true;
      toneMappingCalibrated = true;
      carClearcoat = false;
      satinCarbon = true;
      contactShadow = true;
      profileLabel = 'Médio (Equilibrado)';
      break;
    case 'ultra':
      shadowQuality = 'ultra';
      reflections = 'ultra';
      particles = 'ultra';
      drawDistance = 'ultra';
      sceneryDetail = 'ultra';
      textureQuality = 'ultra';
      followCarShadows = true;
      bloom = true;
      ssao = true;
      antialias = true;
      toneMappingCalibrated = true;
      carClearcoat = true;
      satinCarbon = true;
      contactShadow = true;
      profileLabel = 'Ultra (PC)';
      break;
    case 'custom':
      shadowQuality = custom.shadowQuality === 'extreme' ? 'ultra' : custom.shadowQuality;
      reflections = custom.reflections === 'extreme' ? 'ultra' : custom.reflections;
      particles = custom.particles === 'extreme' ? 'ultra' : custom.particles;
      drawDistance = custom.drawDistance === 'extreme' ? 'ultra' : custom.drawDistance;
      sceneryDetail =
        custom.sceneryDetail ??
        (drawDistance === 'ultra'
          ? 'ultra'
          : drawDistance === 'far'
          ? 'high'
          : drawDistance === 'medium'
          ? 'medium'
          : 'low');
      textureQuality =
        custom.textureQuality ??
        (reflections === 'ultra'
          ? 'ultra'
          : reflections === 'high'
          ? 'high'
          : reflections === 'medium'
          ? 'medium'
          : reflections === 'low'
          ? 'low'
          : 'very_low');
      followCarShadows = custom.followCarShadows ?? true;
      bloom = custom.bloom ?? (reflections === 'ultra' && !mobile);
      ssao = custom.ssao ?? false;
      antialias = custom.antialias;
      toneMappingCalibrated = custom.toneMappingCalibrated ?? true;
      carClearcoat =
        custom.carClearcoat ?? (reflections === 'ultra' || reflections === 'high');
      satinCarbon =
        custom.satinCarbon ?? (reflections !== 'off' && reflections !== 'low');
      contactShadow = custom.contactShadow ?? true;
      profileLabel = mobile ? 'Personalizado (Mobile)' : 'Personalizado (PC)';
      break;
    case 'high':
    default:
      shadowQuality = 'high';
      reflections = 'high';
      particles = 'high';
      drawDistance = 'far';
      sceneryDetail = 'high';
      textureQuality = 'high';
      followCarShadows = true;
      bloom = false;
      ssao = false;
      antialias = true;
      toneMappingCalibrated = true;
      carClearcoat = true;
      satinCarbon = true;
      contactShadow = true;
      profileLabel = isUltraBlockedOnMobile
        ? 'Alto Mobile (Ultra é exclusivo PC)'
        : mobile
        ? 'Alto (Adaptado Mobile)'
        : 'Alto (GT7 Studio)';
      break;
  }

  const isUltraActive = !mobile && !softGl && effectiveQuality === 'ultra';
  const maxTex = gpuCaps.maxTextureSize;
  const maxAniso = Math.max(1, gpuCaps.maxAnisotropy);
  if (autoResolvedTier) {
    profileLabel = `Auto (${profileLabel.split(' (')[0]})`;
  }

  // Mobile/tablet and software WebGL disable dynamic shadow maps for high FPS
  const enableShadows =
    !PERF_FLAGS.noShadows &&
    !softGl &&
    !mobile &&
    shadowQuality !== 'off';
  const effectiveFollowCarShadows = enableShadows && followCarShadows;

  const rawShadowSize =
    shadowQuality === 'ultra'
      ? 2048
      : shadowQuality === 'high'
      ? 1024
      : shadowQuality === 'medium'
      ? 1024
      : 512;
  const shadowMapSize = Math.min(maxTex, rawShadowSize);

  const shadowFrustumHalf = !effectiveFollowCarShadows
    ? 80
    : shadowQuality === 'ultra'
    ? 28
    : shadowQuality === 'high'
    ? 32
    : shadowQuality === 'medium'
    ? 38
    : 42;

  const shadowRadius =
    shadowQuality === 'ultra'
      ? 1.65
      : shadowQuality === 'high'
      ? 1.5
      : shadowQuality === 'medium'
      ? 1.2
      : 1.0;

  const shadowType: THREE.ShadowMapType =
    shadowQuality === 'ultra' || shadowQuality === 'high'
      ? THREE.PCFSoftShadowMap
      : THREE.PCFShadowMap;

  // Calibrated IBL intensities — eliminates mirror/over-bright reflections while preserving rich GT7 specular contours
  const envIntensity =
    reflections === 'ultra'
      ? mobile
        ? 0.72
        : 0.78
      : reflections === 'high'
      ? 0.68
      : reflections === 'medium'
      ? 0.54
      : reflections === 'low'
      ? 0.40
      : 0.24;

  const envMapSize =
    reflections === 'ultra'
      ? mobile
        ? 256
        : 512
      : reflections === 'high'
      ? mobile
        ? 128
        : 256
      : reflections === 'medium'
      ? 128
      : 64;

  const useWetClearcoat =
    reflections === 'ultra' || (reflections === 'high' && !mobile);
  const effectiveCarClearcoat = !mobile && !softGl && carClearcoat;
  const effectiveSatinCarbon = !softGl && satinCarbon;
  const effectiveContactShadow = contactShadow;

  const particleDensity = PERF_FLAGS.noParticles
    ? 0
    : particles === 'off'
    ? 0
    : particles === 'ultra'
    ? mobile
      ? 0.60
      : 1.0
    : particles === 'high'
    ? 0.60
    : particles === 'medium'
    ? 0.30
    : effectiveQuality === 'very_low'
    ? 0.15
    : 0.20;

  // Medium (30%) disables fog/mist particles; Mobile & Low use simple smoke + simple sparks only
  const particleFogMist =
    !PERF_FLAGS.noParticles &&
    !mobile &&
    !softGl &&
    (particles === 'high' || particles === 'ultra');
  const particleSimpleOnly = mobile || softGl || particles === 'low';

  const cameraFar =
    drawDistance === 'ultra'
      ? mobile
        ? 2600
        : 3800
      : drawDistance === 'far'
      ? mobile
        ? 2100
        : 2900
      : drawDistance === 'medium'
      ? 1850
      : 1200;

  const fogDensityScale =
    drawDistance === 'ultra'
      ? 0.72
      : drawDistance === 'far'
      ? 0.88
      : drawDistance === 'medium'
      ? 1.04
      : 1.28;

  const lodDistanceScale =
    drawDistance === 'ultra'
      ? mobile
        ? 1.0
        : 1.35
      : drawDistance === 'far'
      ? mobile
        ? 0.85
        : 1.05
      : drawDistance === 'medium'
      ? 0.75
      : effectiveQuality === 'very_low'
      ? 0.42
      : 0.54;

  const sceneryDensityRatio =
    sceneryDetail === 'extreme' || sceneryDetail === 'ultra'
      ? mobile
        ? 0.74
        : 1.05
      : sceneryDetail === 'high'
      ? mobile
        ? 0.64
        : 0.86
      : sceneryDetail === 'medium'
      ? 0.55
      : sceneryDetail === 'very_low'
      ? 0.24
      : 0.38;

  // Trackside trees sit outside circuit barriers and span the entire track spline as single instanced meshes;
  // disabling tree shadow casting avoids shading hundreds of animated canopies every frame with zero loss on asphalt.
  const enableTreeShadows = false;

  const enableDetailProps = sceneryDetail !== 'very_low' && sceneryDetail !== 'low';

  const asphaltTexSize =
    textureQuality === 'extreme' || textureQuality === 'ultra' || textureQuality === 'high'
      ? Math.min(maxTex, 1024)
      : 512;

  const propTexSize =
    textureQuality === 'extreme' || textureQuality === 'ultra'
      ? mobile
        ? 512
        : 1024
      : textureQuality === 'high'
      ? 512
      : 256;

  const anisotropy =
    textureQuality === 'extreme' || textureQuality === 'ultra'
      ? Math.min(mobile ? 4 : 8, maxAniso)
      : textureQuality === 'high'
      ? Math.min(mobile ? 4 : 8, maxAniso)
      : textureQuality === 'medium'
      ? Math.min(4, maxAniso)
      : 1;

  const useNormalMap = textureQuality !== 'very_low' && textureQuality !== 'low';

  // Keep HalfFloat Bloom & GTAO SSAO strictly off on mobile and software WebGL so mobile stays lightweight
  const enableBloom = !PERF_FLAGS.noPost && !PERF_FLAGS.noBloom && !softGl && !mobile && bloom;
  const bloomStrength = 0.16;
  const bloomThreshold = 1.38;
  const bloomRadius = 0.36;

  const enableSsao = !PERF_FLAGS.noPost && !PERF_FLAGS.noSSAO && !softGl && !mobile && ssao;
  const ssaoRadius = 0.52;
  const ssaoSamples = 4;
  const ssaoIntensity = 0.56;

  const effectiveAA = !softGl && antialias;
  // On mobile tile GPUs, offscreen EffectComposer HalfFloat MSAA is bandwidth-heavy; use FXAA there instead.
  const msaaSamples =
    effectiveAA && !mobile && gpuCaps.isWebGL2 && gpuCaps.maxSamples >= 2
      ? Math.min(2, gpuCaps.maxSamples)
      : 0;

  const fillLightScale =
    reflections === 'ultra'
      ? 0.44
      : reflections === 'high'
      ? 0.34
      : reflections === 'medium'
      ? 0.22
      : 0.08;

  const rimLightScale =
    reflections === 'ultra'
      ? 0.32
      : reflections === 'high'
      ? 0.22
      : 0.0;

  // Calibrated ACES toneMapping exposure (0.96 - 1.02) avoids blown-out white asphalt and car paint
  const effectiveToneMappingCalibrated = toneMappingCalibrated;
  const exposure = !effectiveToneMappingCalibrated
    ? 1.0
    : reflections === 'ultra'
    ? 1.02
    : reflections === 'high'
    ? 1.0
    : reflections === 'medium'
    ? 0.98
    : 0.96;

  const enableGlbPilot = true;

  const isLowOrMobile =
    mobile ||
    softGl ||
    effectiveQuality === 'very_low' ||
    effectiveQuality === 'low' ||
    sceneryDetail === 'very_low' ||
    sceneryDetail === 'low';

  const animateBackgroundCharacters = !isLowOrMobile;
  const maxAnimatedCrew =
    softGl || effectiveQuality === 'very_low'
      ? 2
      : effectiveQuality === 'low' || mobile
      ? 4
      : effectiveQuality === 'medium'
      ? 6
      : 12;
  const animateCrowd =
    !softGl &&
    effectiveQuality !== 'very_low' &&
    !(mobile && effectiveQuality === 'low');

  const forceLowCharacterLod =
    mobile ||
    softGl ||
    effectiveQuality === 'very_low' ||
    effectiveQuality === 'low';

  const characterTriangleBudget = forceLowCharacterLod
    ? 12_000
    : effectiveQuality === 'ultra'
    ? 150_000
    : effectiveQuality === 'high'
    ? 80_000
    : effectiveQuality === 'medium'
    ? 30_000
    : sceneryDetail === 'ultra'
    ? 150_000
    : sceneryDetail === 'high'
    ? 80_000
    : sceneryDetail === 'medium'
    ? 30_000
    : 12_000;

  const advertisingLevel: AdvertisingLevel =
    settings.advertisingLevel === 'off' ||
    settings.advertisingLevel === 'low' ||
    settings.advertisingLevel === 'high'
      ? settings.advertisingLevel
      : 'high';

  const qualityAdRatio =
    mobile || sceneryDetail === 'very_low' || sceneryDetail === 'low'
      ? 0.2
      : sceneryDetail === 'medium'
      ? 0.3
      : sceneryDetail === 'high'
      ? 0.6
      : 1.0;

  const advertisingDensityRatio =
    advertisingLevel === 'off'
      ? 0
      : advertisingLevel === 'low'
      ? Math.min(0.3, qualityAdRatio)
      : qualityAdRatio;

  const advertisingMobilePitOnly =
    advertisingLevel !== 'off' &&
    (mobile || sceneryDetail === 'very_low' || sceneryDetail === 'low');

  return {
    qualityKey: effectiveQuality,
    isUltraActive,
    isUltraBlockedOnMobile,
    profileLabel,
    shadowQuality,
    enableShadows,
    followCarShadows: effectiveFollowCarShadows,
    shadowMapSize,
    shadowFrustumHalf,
    shadowRadius,
    shadowType,
    reflections,
    envIntensity,
    envMapSize,
    useWetClearcoat,
    carClearcoat: effectiveCarClearcoat,
    satinCarbon: effectiveSatinCarbon,
    contactShadow: effectiveContactShadow,
    particles,
    particleDensity,
    particleFogMist,
    particleSimpleOnly,
    drawDistance,
    cameraFar,
    fogDensityScale,
    lodDistanceScale,
    sceneryDetail,
    sceneryDensityRatio,
    enableTreeShadows,
    enableDetailProps,
    textureQuality,
    asphaltTexSize,
    propTexSize,
    anisotropy,
    useNormalMap,
    bloom: enableBloom,
    bloomStrength,
    bloomThreshold,
    bloomRadius,
    ssao: enableSsao,
    ssaoRadius,
    ssaoSamples,
    ssaoIntensity,
    antialias: effectiveAA,
    msaaSamples,
    toneMappingCalibrated: effectiveToneMappingCalibrated,
    fillLightScale,
    rimLightScale,
    exposure,
    enableGlbPilot,
    isMobile: mobile,
    animateBackgroundCharacters,
    maxAnimatedCrew,
    animateCrowd,
    characterTriangleBudget,
    characterLodHighDist: 15,
    characterLodMediumDist: 40,
    forceLowCharacterLod,
    advertisingLevel,
    advertisingDensityRatio,
    advertisingMobilePitOnly,
  };
}

export function resolveDynamicResolutionConfig(
  settings: PlayerSettings
): DynamicResolutionConfig {
  if (settings.dynamicResolution === false || settings.dynamicResolutionMode === 'off') {
    return { mode: 'off', enabled: false, floor: 1.0, triggerMs: 999, recoverMs: 0 };
  }
  const mode: DynamicResolutionMode = settings.dynamicResolutionMode ?? 'balanced';
  if (mode === 'performance') {
    return {
      mode: 'performance',
      enabled: true,
      floor: 0.6,
      triggerMs: 22.2,
      recoverMs: 17.24,
    };
  }
  return {
    mode: 'balanced',
    enabled: true,
    floor: 0.6,
    triggerMs: 25.0,
    recoverMs: 17.24,
  };
}

export function resolveTargetResolution(
  settings: PlayerSettings,
  cssWidth: number,
  cssHeight: number,
  gpuCaps: GpuCapabilities,
  dynScale: number
): ResolutionPlan {
  const safeW = Math.max(320, Math.round(cssWidth || window.innerWidth || 1280));
  const safeH = Math.max(240, Math.round(cssHeight || window.innerHeight || 720));
  const nativeDpr = Math.max(1, window.devicePixelRatio || 1);
  const preset = settings.resolutionPreset ?? 'auto';
  const is4kRequested = preset === '4k';

  if (gpuCaps.isSoftwareGl) {
    const swDpr = 0.9;
    const drawW = Math.max(1, Math.floor(safeW * swDpr));
    const drawH = Math.max(1, Math.floor(safeH * swDpr));
    return {
      baseDpr: swDpr,
      appliedDpr: swDpr,
      targetWidth: drawW,
      targetHeight: drawH,
      expectedDrawingWidth: drawW,
      expectedDrawingHeight: drawH,
      is4kRequested,
      is4kAchieved: false,
      limitReason: is4kRequested ? 'Modo WebGL por software limita a escala em 0.9x' : undefined,
    };
  }

  const maxSafeDim = Math.max(
    1024,
    Math.min(gpuCaps.maxRenderbufferSize, gpuCaps.maxViewportWidth, gpuCaps.maxViewportHeight)
  );
  const isMobileOrTablet = gpuCaps.isMobile || gpuCaps.isTablet;
  const maxDeviceDpr = isMobileOrTablet ? 1.0 : 1.5;
  const maxDprByHw = Math.min(maxSafeDim / safeW, maxSafeDim / safeH);
  const maxSafetyDpr = Math.min(maxDeviceDpr, maxDprByHw);

  const isLandscape = safeW >= safeH;
  const longCss = isLandscape ? safeW : safeH;
  const shortCss = isLandscape ? safeH : safeW;

  let desiredBaseDpr = Math.min(nativeDpr, maxSafetyDpr);
  let desiredTargetW = Math.floor(safeW * desiredBaseDpr);
  let desiredTargetH = Math.floor(safeH * desiredBaseDpr);

  if (preset === '720p') {
    const scale = 720 / shortCss;
    desiredBaseDpr = THREE.MathUtils.clamp(scale, 0.5, Math.min(maxSafetyDpr, nativeDpr));
    desiredTargetW = Math.floor(safeW * desiredBaseDpr);
    desiredTargetH = Math.floor(safeH * desiredBaseDpr);
  } else if (preset === '1080p') {
    const scale = Math.max(1080 / shortCss, 1920 / longCss);
    desiredBaseDpr = THREE.MathUtils.clamp(scale, 0.65, maxSafetyDpr);
    desiredTargetW = Math.floor(safeW * desiredBaseDpr);
    desiredTargetH = Math.floor(safeH * desiredBaseDpr);
  } else if (preset === '1440p') {
    const scale = Math.max(1440 / shortCss, 2560 / longCss);
    desiredBaseDpr = THREE.MathUtils.clamp(scale, 0.85, maxSafetyDpr);
    desiredTargetW = Math.floor(safeW * desiredBaseDpr);
    desiredTargetH = Math.floor(safeH * desiredBaseDpr);
  } else if (preset === '4k') {
    const scaleForShort = 2160 / shortCss;
    const scaleForLong = 3840 / longCss;
    const needed4kScale = Math.max(scaleForShort, scaleForLong);
    desiredBaseDpr = Math.min(needed4kScale, maxSafetyDpr);
    desiredTargetW = Math.floor(safeW * desiredBaseDpr);
    desiredTargetH = Math.floor(safeH * desiredBaseDpr);
  } else {
    const rawQ = normalizeGraphicsQuality(settings.graphicsQuality, 'auto');
    const resolvedQ = rawQ === 'auto' ? detectRecommendedGraphicsQuality(gpuCaps) : rawQ;
    const q = isMobileOrTablet && resolvedQ === 'ultra' ? 'high' : resolvedQ;
    const cssPixels = safeW * safeH;

    if (isMobileOrTablet) {
      const mobileCfg =
        q === 'very_low'
          ? { targetShortPx: 480, maxPixels: 500_000, minDpr: 0.65, maxDpr: 0.85 }
          : q === 'low'
          ? { targetShortPx: 540, maxPixels: 700_000, minDpr: 0.72, maxDpr: 1.0 }
          : q === 'medium'
          ? { targetShortPx: 660, maxPixels: 1_050_000, minDpr: 0.8, maxDpr: 1.0 }
          : { targetShortPx: 720, maxPixels: 1_400_000, minDpr: 0.85, maxDpr: 1.0 };

      const idealShortDpr = mobileCfg.targetShortPx / shortCss;
      const budgetMaxDpr = Math.sqrt(mobileCfg.maxPixels / Math.max(1, cssPixels));
      const dprUpper = Math.min(nativeDpr, mobileCfg.maxDpr, maxSafetyDpr, budgetMaxDpr);
      const dprLower = Math.min(mobileCfg.minDpr, dprUpper);
      desiredBaseDpr = THREE.MathUtils.clamp(idealShortDpr, dprLower, dprUpper);
    } else {
      const strongGpu = isStrongDesktopGpu(gpuCaps);
      const desktopCfg =
        q === 'very_low'
          ? { maxPixels: 950_000, maxDpr: 1.0 }
          : q === 'low'
          ? { maxPixels: 1_450_000, maxDpr: 1.0 }
          : q === 'medium'
          ? { maxPixels: 2_120_000, maxDpr: 1.25 }
          : q === 'ultra'
          ? { maxPixels: strongGpu ? 4_200_000 : 2_800_000, maxDpr: 1.5 }
          : { maxPixels: strongGpu ? 3_200_000 : 2_350_000, maxDpr: 1.5 };

      const budgetMaxDpr = Math.sqrt(desktopCfg.maxPixels / Math.max(1, cssPixels));
      const rawDesktopDpr = Math.min(nativeDpr, desktopCfg.maxDpr, maxSafetyDpr, budgetMaxDpr);
      desiredBaseDpr = Math.max(0.55, rawDesktopDpr);
    }

    desiredBaseDpr = Number(desiredBaseDpr.toFixed(4));
    desiredTargetW = Math.floor(safeW * desiredBaseDpr);
    desiredTargetH = Math.floor(safeH * desiredBaseDpr);
  }

  desiredBaseDpr = Number(desiredBaseDpr.toFixed(4));
  const dynCfg = resolveDynamicResolutionConfig(settings);
  const effectiveDynScale = dynCfg.enabled ? THREE.MathUtils.clamp(dynScale, dynCfg.floor, 1.0) : 1.0;
  const appliedDpr = Number(
    Math.max(0.5, Math.min(maxSafetyDpr, desiredBaseDpr * effectiveDynScale)).toFixed(4)
  );

  // Match THREE.WebGLRenderer.setSize() exact Math.floor(css * pixelRatio) backbuffer dimensions
  const expectedDrawingWidth = Math.max(1, Math.floor(safeW * appliedDpr));
  const expectedDrawingHeight = Math.max(1, Math.floor(safeH * appliedDpr));
  const longDraw = Math.max(expectedDrawingWidth, expectedDrawingHeight);
  const shortDraw = Math.min(expectedDrawingWidth, expectedDrawingHeight);

  const is4kAchieved = longDraw >= 3600 && shortDraw >= 2050;
  let limitReason: string | undefined;
  if (is4kRequested && !is4kAchieved) {
    if (maxSafeDim < 3840) {
      limitReason = `GPU limita renderbuffer em ${maxSafeDim}px (abaixo de 3840px)`;
    } else if (effectiveDynScale < 0.99) {
      limitReason = `Resolução Dinâmica em ${Math.round(effectiveDynScale * 100)}% reduziu para ${expectedDrawingWidth}×${expectedDrawingHeight}`;
    } else {
      limitReason = `Limite de pixel ratio (${maxDeviceDpr.toFixed(1)}x DPR) atingido (${expectedDrawingWidth}×${expectedDrawingHeight})`;
    }
  }

  return {
    baseDpr: desiredBaseDpr,
    appliedDpr,
    targetWidth: desiredTargetW,
    targetHeight: desiredTargetH,
    expectedDrawingWidth,
    expectedDrawingHeight,
    is4kRequested,
    is4kAchieved,
    limitReason,
  };
}
