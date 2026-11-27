import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { COLOR_GRADE, STORY_FILM_GRADE } from './graphicsProfile';

export const ColorGradeShader = {
  name: 'ColorGradeShader',
  uniforms: {
    tDiffuse: { value: null },
    toneMappingExposure: { value: 1.0 },
    uSaturation: { value: COLOR_GRADE.saturation },
    uContrast: { value: COLOR_GRADE.contrast },
    uExposure: { value: 1.0 },
    uStoryFilm: { value: 0.0 },
    tLensDirt: { value: null as THREE.Texture | null },
    uLensDirtEnabled: { value: 0.0 },
    uTime: { value: 0.0 },
    uAspect: { value: 16 / 9 },
    uBaseAmount: { value: 0.0 },
    uRainAmount: { value: 0.0 },
    uOffRoadDirt: { value: 0.0 },
    uSpeedRatio: { value: 0.0 },
    uSunGlare: { value: 0.0 },
    uDirtTint: { value: new THREE.Color('#56472c') },
  },
  vertexShader: /* glsl */ `
    precision highp float;

    uniform mat4 modelViewMatrix;
    uniform mat4 projectionMatrix;

    attribute vec3 position;
    attribute vec2 uv;

    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D tDiffuse;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uExposure;
    uniform float uStoryFilm;
    uniform sampler2D tLensDirt;
    uniform float uLensDirtEnabled;
    uniform float uTime;
    uniform float uAspect;
    uniform float uBaseAmount;
    uniform float uRainAmount;
    uniform float uOffRoadDirt;
    uniform float uSpeedRatio;
    uniform float uSunGlare;
    uniform vec3 uDirtTint;
    varying vec2 vUv;

    #include <tonemapping_pars_fragment>
    #include <colorspace_pars_fragment>

    vec2 aspectCorrectedLensUv(vec2 uv, float aspect) {
      vec2 centered = uv - 0.5;
      if (aspect > 1.0) {
        centered.x *= min(aspect, 1.85) / 1.45;
      } else {
        centered.y /= max(aspect, 0.55);
      }
      return clamp(centered + 0.5, 0.0, 1.0);
    }

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);

      // Perform saturation and story film color shifts directly in linear HDR light
      vec3 lin = max(texel.rgb * uExposure, vec3(0.0));
      float luma = dot(lin, vec3(0.2126, 0.7152, 0.0722));
      lin = mix(vec3(luma), lin, uSaturation);

      // Subtle neutral balance (removes cool/digital cast)
      lin *= vec3(1.0, 0.996, 0.986);

      // Story Mode vintage 70s-90s archival motorsport film grade
      if (uStoryFilm > 0.001) {
        float f = clamp(uStoryFilm, 0.0, 1.0);
        vec3 shadowTint = vec3(0.95, 0.96, 0.92);
        vec3 highlightTint = vec3(1.06, 0.98, 0.85);
        float hiMix = smoothstep(0.08, 0.72, luma);
        vec3 filmLin = lin * mix(shadowTint, highlightTint, hiMix);

        vec3 sepia = vec3(
          dot(filmLin, vec3(0.393, 0.769, 0.189)),
          dot(filmLin, vec3(0.349, 0.686, 0.168)),
          dot(filmLin, vec3(0.272, 0.534, 0.131))
        );
        filmLin = mix(filmLin, sepia, 0.16 * f);
        filmLin += vec3(0.008, 0.006, 0.003) * f;
        lin = mix(lin, filmLin, f);
      }

      // Single-pass renderer tone mapping + sRGB OETF conversion (replaces separate OutputPass)
      gl_FragColor = vec4(lin, texel.a);
      #ifdef LINEAR_TONE_MAPPING
        gl_FragColor.rgb = LinearToneMapping(gl_FragColor.rgb);
      #elif defined(REINHARD_TONE_MAPPING)
        gl_FragColor.rgb = ReinhardToneMapping(gl_FragColor.rgb);
      #elif defined(CINEON_TONE_MAPPING)
        gl_FragColor.rgb = CineonToneMapping(gl_FragColor.rgb);
      #elif defined(ACES_FILMIC_TONE_MAPPING)
        gl_FragColor.rgb = ACESFilmicToneMapping(gl_FragColor.rgb);
      #elif defined(AGX_TONE_MAPPING)
        gl_FragColor.rgb = AgXToneMapping(gl_FragColor.rgb);
      #elif defined(NEUTRAL_TONE_MAPPING)
        gl_FragColor.rgb = NeutralToneMapping(gl_FragColor.rgb);
      #elif defined(CUSTOM_TONE_MAPPING)
        gl_FragColor.rgb = CustomToneMapping(gl_FragColor.rgb);
      #endif
      #ifdef SRGB_TRANSFER
        gl_FragColor = sRGBTransferOETF(gl_FragColor);
      #endif

      // Mild neutral contrast around sRGB midpoint
      vec3 graded = clamp((gl_FragColor.rgb - 0.5) * uContrast + 0.5, 0.0, 1.0);

      // Subtle optical edge falloff for archival cinema frame in Story Mode
      if (uStoryFilm > 0.001) {
        vec2 centered = vUv - 0.5;
        float r2 = dot(centered, centered);
        float vig = 1.0 - smoothstep(0.2, 0.7, r2) * 0.2 * clamp(uStoryFilm, 0.0, 1.0);
        graded *= vig;
      }

      // Combined Lens Dirt / Rain / Glare stage (single pass, fast-pathed when clean & dry)
      if (uLensDirtEnabled > 0.5) {
        vec2 lensUv = aspectCorrectedLensUv(vUv, uAspect);
        vec4 dirtTex = texture2D(tLensDirt, lensUv);
        float smudge = dirtTex.r;
        float grit = dirtTex.g;
        float microStreak = dirtTex.a;

        float localLuma = dot(graded, vec3(0.299, 0.587, 0.114));
        vec3 blurTap = graded;
        bool needBlur = uSunGlare > 0.04 || uRainAmount > 0.01 || uOffRoadDirt > 0.01;
        if (needBlur) {
          float spread = 0.006 + 0.010 * clamp(uSunGlare + uRainAmount * 0.5, 0.0, 1.0);
          vec3 hdrBlur = (
            texture2D(tDiffuse, clamp(vUv + vec2(spread, spread * 0.5), 0.0, 1.0)).rgb +
            texture2D(tDiffuse, clamp(vUv + vec2(-spread, spread * 0.5), 0.0, 1.0)).rgb +
            texture2D(tDiffuse, clamp(vUv + vec2(spread * 0.5, -spread), 0.0, 1.0)).rgb +
            texture2D(tDiffuse, clamp(vUv + vec2(-spread * 0.5, -spread), 0.0, 1.0)).rgb
          ) * 0.25;
          // Fast filmic compression + gamma approx for scatter tint
          vec3 comp = hdrBlur / (hdrBlur + vec3(0.85));
          blurTap = pow(clamp(comp * 1.15, vec3(0.0), vec3(1.0)), vec3(1.0 / 2.2));
        }
        float blurLuma = dot(blurTap, vec3(0.299, 0.587, 0.114));
        float brightGlare = smoothstep(0.56, 1.0, max(localLuma, blurLuma) + uSunGlare * 0.38);

        float edgeDist = length((vUv - 0.5) * vec2(1.05, 1.0));
        float edgeMask = smoothstep(0.14, 0.78, edgeDist);

        float opticalStrength = uBaseAmount + uRainAmount * 0.32 + uOffRoadDirt * 0.42;
        float smudgeScatter = (smudge * 0.85 + microStreak * 0.65) * brightGlare * opticalStrength;
        vec3 glareColor = mix(blurTap, vec3(1.0, 0.96, 0.88), uSunGlare * 0.45);
        graded += glareColor * smudgeScatter * 0.62;

        if (uRainAmount > 0.01) {
          vec2 rainUvA = clamp(lensUv + vec2(0.0, uTime * (0.015 + uSpeedRatio * 0.025)), 0.0, 1.0);
          rainUvA.y = fract(rainUvA.y * 1.15);
          vec2 rainUvB = clamp(vec2(1.0 - lensUv.x, fract(lensUv.y * 0.92 + uTime * 0.012 + 0.37)), 0.0, 1.0);
          float dropA = texture2D(tLensDirt, rainUvA).b;
          float dropB = texture2D(tLensDirt, rainUvB).b;
          float droplets = clamp(dropA * 0.72 + dropB * 0.52, 0.0, 1.0);
          float dropletRim = smoothstep(0.28, 0.85, droplets) * uRainAmount;
          float mistFilm = uRainAmount * (0.04 + 0.11 * edgeMask) * (0.35 + smudge * 0.65);
          vec3 rainTint = mix(vec3(0.76, 0.85, 0.94), glareColor, 0.45);
          graded = mix(graded, rainTint, clamp(mistFilm, 0.0, 0.22));
          graded += rainTint * dropletRim * (0.16 + 0.28 * localLuma + 0.22 * uSunGlare);
        }

        if (uOffRoadDirt > 0.005) {
          float offRoadMask = smoothstep(0.16, 0.78, grit + smudge * 0.28) * uOffRoadDirt;
          float gritOpacity = clamp(offRoadMask * (0.36 + 0.48 * edgeMask), 0.0, 0.68);
          vec3 litDirt = uDirtTint * (0.42 + 0.58 * localLuma) + glareColor * brightGlare * 0.18;
          graded = mix(graded, litDirt, gritOpacity);
        }
      }

      gl_FragColor = vec4(clamp(graded, 0.0, 1.0), texel.a);
    }
  `,
};

export class ColorGradeOutputPass extends ShaderPass {
  private _outputColorSpace: string | null = null;
  private _toneMapping: THREE.ToneMapping | null = null;

  constructor() {
    super(
      new THREE.RawShaderMaterial({
        name: ColorGradeShader.name,
        uniforms: THREE.UniformsUtils.clone(ColorGradeShader.uniforms),
        vertexShader: ColorGradeShader.vertexShader,
        fragmentShader: ColorGradeShader.fragmentShader,
      })
    );
  }

  render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
    deltaTime?: number,
    maskActive?: boolean
  ): void {
    this.uniforms.toneMappingExposure.value = renderer.toneMappingExposure;

    if (
      this._outputColorSpace !== renderer.outputColorSpace ||
      this._toneMapping !== renderer.toneMapping
    ) {
      this._outputColorSpace = renderer.outputColorSpace;
      this._toneMapping = renderer.toneMapping;

      const defines: Record<string, string> = {};
      if (
        THREE.ColorManagement.getTransfer(this._outputColorSpace as THREE.ColorSpace) ===
        THREE.SRGBTransfer
      ) {
        defines.SRGB_TRANSFER = '';
      }

      if (this._toneMapping === THREE.LinearToneMapping) defines.LINEAR_TONE_MAPPING = '';
      else if (this._toneMapping === THREE.ReinhardToneMapping) defines.REINHARD_TONE_MAPPING = '';
      else if (this._toneMapping === THREE.CineonToneMapping) defines.CINEON_TONE_MAPPING = '';
      else if (this._toneMapping === THREE.ACESFilmicToneMapping) defines.ACES_FILMIC_TONE_MAPPING = '';
      else if (this._toneMapping === THREE.AgXToneMapping) defines.AGX_TONE_MAPPING = '';
      else if (this._toneMapping === THREE.NeutralToneMapping) defines.NEUTRAL_TONE_MAPPING = '';
      else if (this._toneMapping === THREE.CustomToneMapping) defines.CUSTOM_TONE_MAPPING = '';

      this.material.defines = defines;
      this.material.needsUpdate = true;
    }

    super.render(renderer, writeBuffer, readBuffer, deltaTime!, maskActive!);
  }
}

export function createColorGradePass(): ShaderPass {
  return new ColorGradeOutputPass();
}

export function applyColorGradeMode(
  pass: ShaderPass | null,
  storyFilmActive: boolean,
  toneMappingCalibrated = true
) {
  if (!pass) return;
  const u = pass.uniforms;
  const nextSat =
    !toneMappingCalibrated && !storyFilmActive
      ? 1.0
      : storyFilmActive
      ? STORY_FILM_GRADE.saturation
      : COLOR_GRADE.saturation;
  const nextCon =
    !toneMappingCalibrated && !storyFilmActive
      ? 1.0
      : storyFilmActive
      ? STORY_FILM_GRADE.contrast
      : COLOR_GRADE.contrast;
  const nextFilm =
    !toneMappingCalibrated && !storyFilmActive
      ? 0.0
      : storyFilmActive
      ? STORY_FILM_GRADE.filmAmount
      : 0.0;

  if (u.uSaturation.value !== nextSat) u.uSaturation.value = nextSat;
  if (u.uContrast.value !== nextCon) u.uContrast.value = nextCon;
  if (u.uExposure.value !== 1.0) u.uExposure.value = 1.0;
  if (u.uStoryFilm.value !== nextFilm) u.uStoryFilm.value = nextFilm;
}
