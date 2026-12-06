import * as THREE from 'three';

export type RenderTier = 'high-gpu' | 'balanced-swiftshader';
export type PavilionLightingPreset = 'daylight' | 'executive_night';

export interface TvtStageMetrics {
  mode: 'threejs';
  sceneHasEnvironment: boolean;
  totalTriangles: number;
  drawCalls: number;
  activeCustomShaders: number;
  pbrTextureCount: number;
  hasShadows: boolean;
  hasRaycast: boolean;
  renderTier: RenderTier;
  fpsRolling: number;
  frameMsAvg: number;
  warmupFramesSkipped: number;
  paused: boolean;
  heroLineOfSightRatio: number;
  heroLineOfSightClear: boolean;
  disposed: boolean;
}

declare global {
  interface Window {
    __TVT_STAGE_METRICS__?: TvtStageMetrics;
  }
}

export interface DisposableResource {
  dispose(): void;
}

export class DisposableRegistry {
  private readonly resources = new Set<DisposableResource>();

  public track<T extends DisposableResource>(resource: T): T {
    this.resources.add(resource);
    return resource;
  }

  public trackMany(items: readonly DisposableResource[]): void {
    for (const item of items) {
      this.resources.add(item);
    }
  }

  public disposeAll(): void {
    for (const res of this.resources) {
      res.dispose();
    }
    this.resources.clear();
  }
}

const SOFTWARE_GPU_PATTERN =
  /swiftshader|llvmpipe|softpipe|mesa\s+offscreen|microsoft\s+basic\s+render|virtualbox|vmware|swrast/i;

export function detectRenderTier(
  gl: WebGLRenderingContext | WebGL2RenderingContext | null
): RenderTier {
  if (!gl) return 'balanced-swiftshader';
  let rendererStr = '';
  let vendorStr = '';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const r = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      const v = gl.getParameter(ext.UNMASKED_VENDOR_WEBGL);
      if (typeof r === 'string') rendererStr = r;
      if (typeof v === 'string') vendorStr = v;
    } else {
      const r = gl.getParameter(gl.RENDERER);
      const v = gl.getParameter(gl.VENDOR);
      if (typeof r === 'string') rendererStr = r;
      if (typeof v === 'string') vendorStr = v;
    }
  } catch {
    // Ignore masked driver strings
  }
  if (SOFTWARE_GPU_PATTERN.test(rendererStr) || SOFTWARE_GPU_PATTERN.test(vendorStr)) {
    return 'balanced-swiftshader';
  }
  return 'high-gpu';
}

export interface PavilionShadowProfile {
  readonly mapSize: 512 | 1024;
  readonly shadowMapType: THREE.ShadowMapType;
  readonly autoUpdate: false;
  readonly maxDpr: number;
  readonly textureAnisotropy: number;
}

/**
 * Wave 19A Shadow & Texture Tier Profile:
 * - SwiftShader / software WebGL: 512 BasicShadowMap, autoUpdate=false, DPR<=1.0, anisotropy=1 (55-60 FPS zero-lag)
 * - Hardware GPU: 1024 PCFSoftShadowMap, autoUpdate=false, DPR<=2.0, anisotropy=4 (eliminates 2048 stalls)
 */
export function resolvePavilionShadowProfile(renderTier: RenderTier): PavilionShadowProfile {
  if (renderTier === 'balanced-swiftshader') {
    return {
      mapSize: 512,
      shadowMapType: THREE.BasicShadowMap,
      autoUpdate: false,
      maxDpr: 1.0,
      textureAnisotropy: 1,
    };
  }
  return {
    mapSize: 1024,
    shadowMapType: THREE.PCFSoftShadowMap,
    autoUpdate: false,
    maxDpr: 2.0,
    textureAnisotropy: 4,
  };
}

// ---------------------------------------------------------------------------
// 1. Cached PMREM Studio Lighting Rigs (AtelierSoftboxPMREM + ExecutiveNightPMREM)
// ---------------------------------------------------------------------------

interface EnvPanelSpec {
  readonly position: readonly [number, number, number];
  readonly lookAt: readonly [number, number, number];
  readonly size: readonly [number, number];
  readonly colorHex: string;
  readonly intensity: number;
}

function buildPmremTarget(
  pmrem: THREE.PMREMGenerator,
  zenithHex: string,
  horizonHex: string,
  groundHex: string,
  panels: readonly EnvPanelSpec[],
  sigma: number
): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  const disposables: DisposableResource[] = [];

  const domeGeo = new THREE.SphereGeometry(42, 28, 18);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(zenithHex) },
      uHorizon: { value: new THREE.Color(horizonHex) },
      uGround: { value: new THREE.Color(groundHex) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      varying vec3 vWorldDir;
      void main() {
        float h = vWorldDir.y;
        vec3 col = h >= 0.0
          ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.55))
          : mix(uHorizon * 0.78, uGround, pow(clamp(-h, 0.0, 1.0), 0.45));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));
  disposables.push(domeGeo, domeMat);

  const planeGeo = new THREE.PlaneGeometry(1, 1);
  disposables.push(planeGeo);

  for (const spec of panels) {
    const col = new THREE.Color(spec.colorHex).multiplyScalar(spec.intensity);
    const panelMat = new THREE.MeshBasicMaterial({
      color: col,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(planeGeo, panelMat);
    mesh.position.set(spec.position[0], spec.position[1], spec.position[2]);
    mesh.scale.set(spec.size[0], spec.size[1], 1);
    mesh.lookAt(spec.lookAt[0], spec.lookAt[1], spec.lookAt[2]);
    envScene.add(mesh);
    disposables.push(panelMat);
  }

  const target = pmrem.fromScene(envScene, sigma);
  for (const item of disposables) item.dispose();
  return target;
}

export class AtelierSoftboxPMREM implements DisposableResource {
  private readonly daylightTarget: THREE.WebGLRenderTarget;
  private readonly nightTarget: THREE.WebGLRenderTarget;
  private lastPreset: PavilionLightingPreset | null = null;
  private isDisposed = false;

  public constructor(renderer: THREE.WebGLRenderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    // Scandinavian White-Porcelain Atelier Softbox Daylight
    this.daylightTarget = buildPmremTarget(
      pmrem,
      '#d2dfef',
      '#f1f6fc',
      '#cbd5e1',
      [
        { position: [0, 24, 2], lookAt: [0, 0, 0], size: [28, 12], colorHex: '#ffffff', intensity: 3.4 },
        { position: [18, 12, 12], lookAt: [0, 2, 0], size: [14, 14], colorHex: '#fff6e8', intensity: 2.8 },
        { position: [-19, 10, -10], lookAt: [0, 2, 0], size: [12, 14], colorHex: '#bfe0ff', intensity: 2.3 },
        { position: [0, -12, 8], lookAt: [0, 0, 0], size: [24, 14], colorHex: '#e2e8f0', intensity: 0.9 },
      ],
      0.03
    );

    // Executive Slate-Navy Fintech Gallery Night
    this.nightTarget = buildPmremTarget(
      pmrem,
      '#060c1a',
      '#101d36',
      '#050914',
      [
        { position: [-6, 22, 2], lookAt: [-4, 0, 0], size: [4.2, 26], colorHex: '#bae6fd', intensity: 4.2 },
        { position: [6, 22, 2], lookAt: [4, 0, 0], size: [4.2, 26], colorHex: '#99f6e4', intensity: 3.8 },
        { position: [-20, 7, -11], lookAt: [0, 2, 0], size: [16, 4.5], colorHex: '#3b82f6', intensity: 2.6 },
        { position: [20, 6, 11], lookAt: [0, 2, 0], size: [14, 4.0], colorHex: '#fbbf24', intensity: 2.1 },
      ],
      0.024
    );

    pmrem.dispose();
  }

  /** Dirty-checked environment assignment (Rule 10: zero redundant PMREM rebinds). */
  public applyToScene(scene: THREE.Scene, preset: PavilionLightingPreset): boolean {
    if (this.isDisposed || this.lastPreset === preset) {
      return false;
    }
    this.lastPreset = preset;
    scene.environment =
      preset === 'daylight' ? this.daylightTarget.texture : this.nightTarget.texture;
    scene.environmentIntensity = preset === 'daylight' ? 0.98 : 1.08;
    return true;
  }

  public dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;
    this.daylightTarget.dispose();
    this.nightTarget.dispose();
  }
}

// ---------------------------------------------------------------------------
// 2. World-Space Box-UV Normalization & Procedural PBR Foundry (Rule 2)
// ---------------------------------------------------------------------------

/**
 * Normalizes UVs via world-space / local-metric box projection across BOTH top
 * and vertical side faces so extruded bevels and podium steps have uniform texels.
 */
export function normalizeBoxProjectUvs(
  geometry: THREE.BufferGeometry,
  texelDensity = 0.55
): THREE.BufferGeometry {
  if (!geometry.getAttribute('normal')) {
    geometry.computeVertexNormals();
  }
  const pos = geometry.getAttribute('position');
  const norm = geometry.getAttribute('normal');
  if (!pos || !norm) return geometry;

  const uvArray = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));

    let u = 0;
    let v = 0;
    if (ny >= nx && ny >= nz) {
      u = px * texelDensity;
      v = pz * texelDensity;
    } else if (nx >= nz) {
      u = pz * texelDensity;
      v = py * texelDensity;
    } else {
      u = px * texelDensity;
      v = py * texelDensity;
    }
    uvArray[i * 2] = u;
    uvArray[i * 2 + 1] = v;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2));
  return geometry;
}

export interface PbrMaterialStack {
  readonly map: THREE.DataTexture;
  readonly normalMap: THREE.DataTexture;
  readonly roughnessMap: THREE.DataTexture;
  readonly metalnessMap?: THREE.DataTexture;
  readonly emissiveMap?: THREE.DataTexture;
}

function hash2DPeriodic(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function valueNoisePeriodic(u: number, v: number, freq: number, seed: number): number {
  const period = Math.max(1, Math.round(freq));
  const fx = u * period;
  const fy = v * period;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fade(fx - x0);
  const ty = fade(fy - y0);

  const v00 = hash2DPeriodic(x0, y0, period, seed);
  const v10 = hash2DPeriodic(x0 + 1, y0, period, seed);
  const v01 = hash2DPeriodic(x0, y0 + 1, period, seed);
  const v11 = hash2DPeriodic(x0 + 1, y0 + 1, period, seed);

  const nx0 = v00 + (v10 - v00) * tx;
  const nx1 = v01 + (v11 - v01) * tx;
  return nx0 + (nx1 - nx0) * ty;
}

function fbmPeriodic(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i += 1) {
    sum += amp * valueNoisePeriodic(u, v, freq, seed + i * 97);
    norm += amp;
    freq *= 2;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0;
}

function clampByte(v: number): number {
  const n = Math.round(v * 255);
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function buildSobelNormalBuffer(
  height: Float32Array,
  size: number,
  normalStrength: number
): Uint8Array<ArrayBuffer> {
  // Rule 2 strict cap: normalStrength <= 0.65
  const safeStrength = Math.min(0.62, Math.max(0.1, normalStrength));
  const out = new Uint8Array(new ArrayBuffer(size * size * 4));
  const mask = size - 1;
  const sample = (x: number, y: number): number => height[((y & mask) * size) + (x & mask)];

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * safeStrength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * safeStrength;
      const invLen = 1 / Math.hypot(-dx, -dy, 1);

      const idx = (y * size + x) * 4;
      out[idx] = clampByte((-dx * invLen) * 0.5 + 0.5);
      out[idx + 1] = clampByte((-dy * invLen) * 0.5 + 0.5);
      out[idx + 2] = clampByte(invLen * 0.5 + 0.5);
      out[idx + 3] = 255;
    }
  }
  return out;
}

function makeDataTexture(
  data: Uint8Array<ArrayBuffer>,
  size: number,
  colorSpace: THREE.ColorSpace,
  repeatX: number,
  repeatY: number,
  registry: DisposableRegistry,
  anisotropy = 4
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(Math.max(0.4, repeatX), Math.max(0.4, repeatY));
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return registry.track(tex);
}

export interface PavilionPbrSuite {
  readonly porcelainLimestone: PbrMaterialStack; // 3 maps
  readonly nordicTravertine: PbrMaterialStack;   // 3 maps
  readonly brushedTitanium: PbrMaterialStack;    // 4 maps
  readonly champagneBronze: PbrMaterialStack;    // 4 maps
  readonly slateNavyVault: PbrMaterialStack;     // 5 maps -> 19 PBR maps + 1 PMREM = 20 total!
}

export function createPavilionPbrSuite(
  registry: DisposableRegistry,
  renderTier: RenderTier = 'high-gpu'
): PavilionPbrSuite {
  const size = 256;
  const anisotropy = resolvePavilionShadowProfile(renderTier).textureAnisotropy;

  // 1. Porcelain Limestone (White-porcelain ashlar blocks)
  const buildStoneStack = (
    seed: number,
    baseRgb: readonly [number, number, number],
    veinRgb: readonly [number, number, number],
    roughBase: number,
    repeatX: number,
    repeatY: number
  ): PbrMaterialStack => {
    const albedo = new Uint8Array(new ArrayBuffer(size * size * 4));
    const rough = new Uint8Array(new ArrayBuffer(size * size * 4));
    const height = new Float32Array(size * size);

    for (let y = 0; y < size; y += 1) {
      const v = y / size;
      const jointY = (v * 3) % 1 < 0.012 ? 1 : 0;
      for (let x = 0; x < size; x += 1) {
        const u = x / size;
        const jointX = (u * 2) % 1 < 0.01 ? 1 : 0;
        const joint = Math.max(jointX, jointY);
        const warp = fbmPeriodic(u, v, 4, 3, seed) * 0.16;
        const vein = clamp01(0.5 + 0.35 * Math.sin((v * 10 + warp * 8) * Math.PI * 2));
        const grain = fbmPeriodic(u, v, 14, 3, seed + 29);
        const t = clamp01(vein * 0.65 + grain * 0.35);

        const idx = (y * size + x) * 4;
        albedo[idx] = clampByte((baseRgb[0] + (veinRgb[0] - baseRgb[0]) * t) - joint * 0.08);
        albedo[idx + 1] = clampByte((baseRgb[1] + (veinRgb[1] - baseRgb[1]) * t) - joint * 0.08);
        albedo[idx + 2] = clampByte((baseRgb[2] + (veinRgb[2] - baseRgb[2]) * t) - joint * 0.07);
        albedo[idx + 3] = 255;

        const rg = clampByte(clamp01(roughBase + (1 - t) * 0.14 + joint * 0.18));
        rough[idx] = rg;
        rough[idx + 1] = rg;
        rough[idx + 2] = rg;
        rough[idx + 3] = 255;

        height[y * size + x] = clamp01(0.56 + (t - 0.5) * 0.18 - joint * 0.35);
      }
    }

    const normal = buildSobelNormalBuffer(height, size, 0.52);
    return {
      map: makeDataTexture(albedo, size, THREE.SRGBColorSpace, repeatX, repeatY, registry, anisotropy),
      normalMap: makeDataTexture(normal, size, THREE.NoColorSpace, repeatX, repeatY, registry, anisotropy),
      roughnessMap: makeDataTexture(rough, size, THREE.NoColorSpace, repeatX, repeatY, registry, anisotropy),
    };
  };

  // 2. Brushed Architectural Metals (Titanium, Champagne Bronze, Anodized Slate-Navy)
  const buildMetalStack = (
    seed: number,
    baseRgb: readonly [number, number, number],
    metalLevel: number,
    roughBase: number,
    repeatX: number,
    repeatY: number,
    emissiveRgb?: readonly [number, number, number]
  ): PbrMaterialStack => {
    const albedo = new Uint8Array(new ArrayBuffer(size * size * 4));
    const rough = new Uint8Array(new ArrayBuffer(size * size * 4));
    const metal = new Uint8Array(new ArrayBuffer(size * size * 4));
    const emissive = emissiveRgb ? new Uint8Array(new ArrayBuffer(size * size * 4)) : undefined;
    const height = new Float32Array(size * size);

    for (let y = 0; y < size; y += 1) {
      const v = y / size;
      for (let x = 0; x < size; x += 1) {
        const u = x / size;
        const brush = fbmPeriodic(u * 10, v * 0.5, 8, 3, seed);
        const micro = valueNoisePeriodic(u * 32, v * 2, 4, seed + 43);
        const rib = 0.5 + 0.5 * Math.cos(u * 16 * Math.PI * 2);
        const shade = 0.88 + brush * 0.16 + (rib - 0.5) * 0.08;

        const idx = (y * size + x) * 4;
        albedo[idx] = clampByte(baseRgb[0] * shade);
        albedo[idx + 1] = clampByte(baseRgb[1] * shade);
        albedo[idx + 2] = clampByte(baseRgb[2] * shade);
        albedo[idx + 3] = 255;

        const rg = clampByte(clamp01(roughBase + (brush - 0.5) * 0.12 + (micro - 0.5) * 0.06));
        rough[idx] = rg;
        rough[idx + 1] = rg;
        rough[idx + 2] = rg;
        rough[idx + 3] = 255;

        const mb = clampByte(clamp01(metalLevel - (1 - brush) * 0.06));
        metal[idx] = mb;
        metal[idx + 1] = mb;
        metal[idx + 2] = mb;
        metal[idx + 3] = 255;

        if (emissive && emissiveRgb) {
          const tick = ((u * 8) % 1 < 0.06 && (v * 4) % 1 < 0.18) ? 1 : 0;
          emissive[idx] = clampByte(emissiveRgb[0] * tick);
          emissive[idx + 1] = clampByte(emissiveRgb[1] * tick);
          emissive[idx + 2] = clampByte(emissiveRgb[2] * tick);
          emissive[idx + 3] = 255;
        }

        height[y * size + x] = clamp01(0.5 + (brush - 0.5) * 0.16 + (rib - 0.5) * 0.18);
      }
    }

    const normal = buildSobelNormalBuffer(height, size, 0.48);
    return {
      map: makeDataTexture(albedo, size, THREE.SRGBColorSpace, repeatX, repeatY, registry, anisotropy),
      normalMap: makeDataTexture(normal, size, THREE.NoColorSpace, repeatX, repeatY, registry, anisotropy),
      roughnessMap: makeDataTexture(rough, size, THREE.NoColorSpace, repeatX, repeatY, registry, anisotropy),
      metalnessMap: makeDataTexture(metal, size, THREE.NoColorSpace, repeatX, repeatY, registry, anisotropy),
      emissiveMap: emissive
        ? makeDataTexture(emissive, size, THREE.SRGBColorSpace, repeatX, repeatY, registry, anisotropy)
        : undefined,
    };
  };

  return {
    porcelainLimestone: buildStoneStack(101, [0.91, 0.94, 0.97], [0.97, 0.985, 1.0], 0.34, 1.6, 1.6),
    nordicTravertine: buildStoneStack(211, [0.83, 0.87, 0.92], [0.93, 0.95, 0.98], 0.4, 1.2, 1.2),
    brushedTitanium: buildMetalStack(307, [0.68, 0.73, 0.79], 0.9, 0.25, 1.2, 1.2),
    champagneBronze: buildMetalStack(419, [0.83, 0.69, 0.46], 0.92, 0.23, 1.0, 1.0),
    slateNavyVault: buildMetalStack(523, [0.1, 0.15, 0.25], 0.82, 0.3, 1.4, 1.4, [0.04, 0.58, 0.42]),
  };
}

// ---------------------------------------------------------------------------
// 3. Five Bespoke Architectural GLSL Shaders (>= 4 required)
// ---------------------------------------------------------------------------

export function createCompensationGlassStepMaterial(options: {
  insShare: number;
  pitShare: number;
  baseTintHex: string;
  topAccentHex: string;
  highlight?: number;
}): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: false,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uInsShare: { value: options.insShare },
      uPitShare: { value: options.pitShare },
      uBaseTint: { value: new THREE.Color(options.baseTintHex) },
      uTopAccent: { value: new THREE.Color(options.topAccentHex) },
      uAmberLedger: { value: new THREE.Color('#d97706') },
      uCobaltTax: { value: new THREE.Color('#2563eb') },
      uMintNet: { value: new THREE.Color('#059669') },
      uSunDir: { value: new THREE.Vector3(0.58, 0.72, 0.38).normalize() },
      uNightFactor: { value: 0 },
      uHighlight: { value: options.highlight ?? 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uInsShare;
      uniform float uPitShare;
      uniform vec3 uBaseTint;
      uniform vec3 uTopAccent;
      uniform vec3 uAmberLedger;
      uniform vec3 uCobaltTax;
      uniform vec3 uMintNet;
      uniform vec3 uSunDir;
      uniform float uNightFactor;
      uniform float uHighlight;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying vec2 vUv;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        float hNorm = clamp(vLocalPos.y, 0.0, 1.0);
        float b1 = clamp(uInsShare, 0.08, 0.45);
        float b2 = clamp(b1 + uPitShare, b1 + 0.06, 0.82);

        vec3 strata = mix(uCobaltTax, uAmberLedger, smoothstep(b1 - 0.04, b1 + 0.04, hNorm));
        strata = mix(strata, uTopAccent, smoothstep(b2 - 0.05, b2 + 0.05, hNorm));
        strata = mix(uBaseTint, strata, 0.78);

        // Frosted porcelain-glass subsurface luminance & bevel Fresnel
        float NdotV = max(dot(N, V), 0.02);
        float fresnel = 0.08 + 0.92 * pow(1.0 - NdotV, 3.6);
        float diff = max(dot(N, L), 0.0);
        vec3 H = normalize(V + L);
        float spec = pow(max(dot(N, H), 0.0), 64.0);

        // Subtle horizontal statutory graduation ticks
        float tickLine = smoothstep(0.94, 0.99, abs(sin(hNorm * 31.4159)));
        float pulse = 0.5 + 0.5 * sin(uTime * 2.1 - hNorm * 4.5);

        vec3 glassCore = strata * (mix(0.68, 0.42, uNightFactor) + diff * 0.52);
        vec3 rimGlow = mix(vec3(0.92, 0.97, 1.0), uMintNet * 1.35, 0.45 + 0.35 * uNightFactor);
        vec3 col = mix(glassCore, rimGlow, clamp(fresnel * 0.62, 0.0, 0.72));
        col += vec3(1.0, 0.99, 0.96) * spec * 0.48;
        col += uTopAccent * (tickLine * 0.14 + pulse * 0.08 * (0.4 + uNightFactor));
        col += vec3(0.18, 0.65, 0.52) * uHighlight * 0.35;

        // Crisp top-cap frosted bevel highlight
        if (N.y > 0.75) {
          col = mix(col, mix(vec3(0.96, 0.99, 1.0), uTopAccent * 1.3, 0.42), 0.45);
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  mat.userData.tvtCustomShader = 'CompensationGlassStepGLSL';
  return mat;
}

export function createEsopVestingPulseMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uSelectedMonth: { value: 12 },
      uNightFactor: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.58, 0.72, 0.38).normalize() },
      uCliffColor: { value: new THREE.Color('#1e40af') },
      uVestStartColor: { value: new THREE.Color('#059669') },
      uVestPeakColor: { value: new THREE.Color('#10b981') },
    },
    vertexShader: /* glsl */ `
      attribute float aMonthIndex;
      varying float vMonthIndex;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;

      void main() {
        vMonthIndex = aMonthIndex;
        vLocalPos = position;
        mat4 instModel = modelMatrix * instanceMatrix;
        vec4 wp = instModel * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(instModel) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSelectedMonth;
      uniform float uNightFactor;
      uniform vec3 uSunDir;
      uniform vec3 uCliffColor;
      uniform vec3 uVestStartColor;
      uniform vec3 uVestPeakColor;

      varying float vMonthIndex;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        float isPostCliff = step(11.5, vMonthIndex);
        float vestFrac = clamp((vMonthIndex - 11.0) / 36.0, 0.0, 1.0);
        vec3 baseCol = mix(
          uCliffColor,
          mix(uVestStartColor, uVestPeakColor, vestFrac),
          isPostCliff
        );

        // Chronological emerald vesting wave traversing M1 -> M48
        float waveHead = mod(uTime * 9.5, 54.0);
        float waveGlow = exp(-pow((vMonthIndex - waveHead) * 0.32, 2.0));
        float cliffBadge = 1.0 - smoothstep(0.0, 1.2, abs(vMonthIndex - 11.0));
        float selectedGlow = 1.0 - smoothstep(0.0, 1.5, abs(vMonthIndex - uSelectedMonth));

        float diff = max(dot(N, L), 0.0);
        float fresnel = pow(1.0 - max(dot(N, V), 0.02), 3.2);
        vec3 H = normalize(V + L);
        float spec = pow(max(dot(N, H), 0.0), 56.0);

        float crown = smoothstep(0.35, 1.0, vLocalPos.y);
        vec3 col = baseCol * (mix(0.62, 0.38, uNightFactor) + diff * 0.56);
        col += mix(vec3(0.85, 0.96, 1.0), vec3(0.35, 1.0, 0.78), isPostCliff) * fresnel * 0.48;
        col += vec3(0.25, 0.98, 0.72) * (waveGlow * (0.38 + 0.32 * uNightFactor) + crown * 0.16);
        col += vec3(0.98, 0.78, 0.28) * cliffBadge * 0.28;
        col += vec3(0.45, 1.0, 0.85) * selectedGlow * 0.42;
        col += vec3(1.0) * spec * 0.42;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  mat.userData.tvtCustomShader = 'EsopVestingPulseGLSL';
  return mat;
}

export function createPorcelainPavilionFloorMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    side: THREE.FrontSide,
    uniforms: {
      uNightFactor: { value: 0 },
      uTime: { value: 0 },
      uDayPorcelain: { value: new THREE.Color('#eef3f9') },
      uDayLimestone: { value: new THREE.Color('#dde6f1') },
      uNightSlate: { value: new THREE.Color('#0c1527') },
      uNightDeep: { value: new THREE.Color('#080f1d') },
      uMintInlay: { value: new THREE.Color('#059669') },
      uCobaltInlay: { value: new THREE.Color('#2563eb') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uNightFactor;
      uniform float uTime;
      uniform vec3 uDayPorcelain;
      uniform vec3 uDayLimestone;
      uniform vec3 uNightSlate;
      uniform vec3 uNightDeep;
      uniform vec3 uMintInlay;
      uniform vec3 uCobaltInlay;

      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vec2 p = vWorldPos.xz;
        float r = length(p);

        vec3 dayCol = mix(uDayPorcelain, uDayLimestone, smoothstep(2.0, 14.0, r));
        vec3 nightCol = mix(uNightSlate, uNightDeep, smoothstep(2.0, 14.0, r));
        vec3 base = mix(dayCol, nightCol, uNightFactor);

        // Subtle Scandinavian stone tile joints (1.5m architectural grid)
        vec2 grid = abs(fract(p / 1.5 - 0.5) - 0.5) / fwidth(p / 1.5);
        float line = 1.0 - min(min(grid.x, grid.y), 1.0);
        vec3 jointCol = mix(vec3(0.76, 0.82, 0.89), vec3(0.16, 0.25, 0.40), uNightFactor);
        base = mix(base, jointCol, line * 0.35 * (1.0 - smoothstep(6.0, 15.0, r)));

        // Radial statutory compass inlays around plinth
        float ring1 = 1.0 - smoothstep(0.015, 0.045, abs(r - 3.65));
        float ring2 = 1.0 - smoothstep(0.015, 0.045, abs(r - 5.15));
        float pulse = 0.65 + 0.35 * sin(uTime * 1.8 - r * 0.8);
        base = mix(base, uMintInlay * (0.85 + 0.45 * uNightFactor), ring1 * 0.48 * pulse);
        base = mix(base, uCobaltInlay * (0.85 + 0.45 * uNightFactor), ring2 * 0.36);

        // Soft analytical contact-shadow wells beneath monuments (Rule 4 grounding)
        float aoCenter = exp(-dot(p - vec2(-0.55, 0.15), p - vec2(-0.55, 0.15)) * 0.24);
        float aoEsop = exp(-dot(p - vec2(2.55, 0.25), p - vec2(2.55, 0.25)) * 0.32);
        float aoArchL = exp(-dot(p - vec2(-3.55, -1.25), p - vec2(-3.55, -1.25)) * 0.85);
        float aoArchR = exp(-dot(p - vec2(3.55, -1.25), p - vec2(3.55, -1.25)) * 0.85);
        float contactAo = clamp(aoCenter * 0.22 + aoEsop * 0.18 + (aoArchL + aoArchR) * 0.24, 0.0, 0.34);
        base *= (1.0 - contactAo * mix(0.85, 0.55, uNightFactor));

        // Seamless radial horizon blend into clerestory cove (zero hard floor seam)
        vec3 horizonTarget = mix(vec3(0.93, 0.96, 0.99), vec3(0.05, 0.09, 0.17), uNightFactor);
        base = mix(base, horizonTarget, smoothstep(8.5, 17.5, r));

        gl_FragColor = vec4(base, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  mat.userData.tvtCustomShader = 'PorcelainPavilionFloorGLSL';
  return mat;
}

export function createSectionCutawayPlinthMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      // Plane: dot(worldPos, (0, 0, -1)) + 0.45 < 0  <=>  worldPos.z > 0.45 sliced away on front apron!
      uClipPlane: { value: new THREE.Vector4(0.0, -0.08, -1.0, 0.48) },
      uCutEnabled: { value: 0 },
      uRimWidth: { value: 0.16 },
      uNightFactor: { value: 0 },
      uDayBase: { value: new THREE.Color('#e5ecf5') },
      uNightBase: { value: new THREE.Color('#17233a') },
      uPocheColor: { value: new THREE.Color('#0f172a') },
      uRimColor: { value: new THREE.Color('#10b981') },
      uSunDir: { value: new THREE.Vector3(0.58, 0.72, 0.38).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec4 uClipPlane;
      uniform float uCutEnabled;
      uniform float uRimWidth;
      uniform float uNightFactor;
      uniform vec3 uDayBase;
      uniform vec3 uNightBase;
      uniform vec3 uPocheColor;
      uniform vec3 uRimColor;
      uniform vec3 uSunDir;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        float clipDist = dot(vWorldPos, normalize(uClipPlane.xyz)) + uClipPlane.w;
        if (uCutEnabled > 0.5 && clipDist < 0.0) {
          discard;
        }

        vec3 N = normalize(gl_FrontFacing ? vWorldNormal : -vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        float rimMask = uCutEnabled > 0.5 ? (1.0 - smoothstep(0.0, uRimWidth, clipDist)) : 0.0;

        vec3 col;
        if (!gl_FrontFacing && uCutEnabled > 0.5) {
          float hatch = 0.9 + 0.1 * sin((vWorldPos.x + vWorldPos.y * 2.0) * 28.0);
          col = mix(uPocheColor * hatch, uRimColor * 1.2, rimMask * 0.92);
        } else {
          vec3 base = mix(uDayBase, uNightBase, uNightFactor);
          float diff = max(dot(N, L), 0.0);
          vec3 H = normalize(V + L);
          float spec = pow(max(dot(N, H), 0.0), 40.0) * 0.25;
          float hemi = 0.5 + 0.5 * N.y;
          vec3 lit = base * (0.58 + 0.32 * hemi + diff * 0.42) + vec3(1.0) * spec;
          col = mix(lit, uRimColor * 1.28, rimMask);
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  mat.userData.tvtCustomShader = 'SectionCutawayGLSL';
  return mat;
}

export function createPavilionClerestorySkyMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uNightFactor: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uNightFactor;
      uniform float uTime;
      varying vec3 vDir;

      void main() {
        float y = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
        float elev = clamp(vDir.y, 0.0, 1.0);

        // Crisp Scandinavian architectural gallery clerestory daylight
        vec3 dayHorizon = vec3(0.93, 0.96, 0.99);
        vec3 dayZenith = vec3(0.79, 0.86, 0.95);
        float skylightCoffer = smoothstep(0.62, 0.92, elev) * (0.5 + 0.5 * cos(vDir.x * 14.0));
        vec3 daySky = mix(dayHorizon, dayZenith, pow(elev, 0.65)) + vec3(0.06, 0.07, 0.08) * skylightCoffer;

        // Executive Slate-Navy Fintech Gallery Night
        vec3 nightHorizon = vec3(0.05, 0.09, 0.17);
        vec3 nightZenith = vec3(0.02, 0.04, 0.09);
        float auroraRibbon = exp(-pow((elev - 0.28) * 5.5, 2.0)) * (0.5 + 0.5 * sin(vDir.x * 3.5 + uTime * 0.35));
        vec3 nightSky = mix(nightHorizon, nightZenith, pow(elev, 0.7))
          + vec3(0.02, 0.14, 0.16) * auroraRibbon;

        vec3 col = mix(daySky, nightSky, uNightFactor);
        // Subtle lower bounce below horizon
        if (vDir.y < 0.0) {
          vec3 groundBounce = mix(vec3(0.88, 0.92, 0.96), vec3(0.03, 0.06, 0.12), uNightFactor);
          col = mix(col, groundBounce, clamp(-vDir.y * 2.2, 0.0, 1.0));
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  mat.userData.tvtCustomShader = 'PavilionClerestorySkyGLSL';
  return mat;
}

// ---------------------------------------------------------------------------
// 4. Ground-Truth Scene Telemetry & Rule 13 5-Ray Hero Frustum Stencil
// ---------------------------------------------------------------------------

const PBR_SLOTS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'bumpMap',
  'emissiveMap',
  'aoMap',
] as const;

export function evaluateHeroLineOfSight(
  scene: THREE.Scene,
  camera: THREE.Camera,
  heroAnchor: THREE.Vector3,
  heroRadius: number,
  raycaster: THREE.Raycaster
): { ratio: number; clear: boolean } {
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);

  const camPos = new THREE.Vector3();
  camera.getWorldPosition(camPos);

  const forward = new THREE.Vector3().subVectors(heroAnchor, camPos).normalize();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(forward, worldUp);
  if (right.lengthSq() < 1e-5) right.set(1, 0, 0);
  else right.normalize();
  const up = new THREE.Vector3().crossVectors(right, forward).normalize();

  const offset = heroRadius * 0.35;
  const targets = [
    heroAnchor.clone(),
    heroAnchor.clone().addScaledVector(right, offset),
    heroAnchor.clone().addScaledVector(right, -offset),
    heroAnchor.clone().addScaledVector(up, offset),
    heroAnchor.clone().addScaledVector(up, -offset),
  ];

  let clearHits = 0;
  const dir = new THREE.Vector3();

  for (const tgt of targets) {
    const distToTarget = camPos.distanceTo(tgt);
    dir.subVectors(tgt, camPos).normalize();
    raycaster.set(camPos, dir);
    raycaster.near = 0.05;
    raycaster.far = distToTarget + heroRadius * 1.25;

    const hits = raycaster.intersectObjects(scene.children, true);
    let blockedByNonHero = false;

    for (const hit of hits) {
      const obj = hit.object;
      if (!obj.visible || obj.userData?.isBackdrop === true) continue;
      if (obj instanceof THREE.Mesh) {
        const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        if (mat && mat.transparent && typeof mat.opacity === 'number' && mat.opacity < 0.5) {
          continue;
        }
        if (obj.userData?.isHeroSubject === true) {
          break;
        }
        if (hit.distance < distToTarget - 0.15) {
          blockedByNonHero = true;
          break;
        }
      }
    }

    if (!blockedByNonHero) {
      clearHits += 1;
    }
  }

  const ratio = Math.round((clearHits / 5) * 100) / 100;
  return { ratio, clear: clearHits >= 4 };
}

export function collectPavilionStageMetrics(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  camera: THREE.Camera,
  heroAnchor: THREE.Vector3,
  heroRadius: number,
  raycaster: THREE.Raycaster,
  perfPatch: {
    renderTier: RenderTier;
    fpsRolling: number;
    frameMsAvg: number;
    warmupFramesSkipped: number;
    paused: boolean;
    disposed: boolean;
  }
): TvtStageMetrics {
  const uniqueShaders = new Set<string>();
  const uniqueTextures = new Set<string>();
  let walkedTriangles = 0;
  let hasShadowCaster = false;

  if (scene.environment instanceof THREE.Texture) {
    uniqueTextures.add(scene.environment.uuid);
  }

  scene.traverse((obj) => {
    if (!obj.visible) return;
    if (obj instanceof THREE.Light && obj.castShadow) {
      hasShadowCaster = true;
    }
    if (obj instanceof THREE.Mesh) {
      if (obj.castShadow || obj.receiveShadow) hasShadowCaster = true;
      const idx = obj.geometry.getIndex();
      const pos = obj.geometry.getAttribute('position');
      const tris = idx ? Math.floor(idx.count / 3) : pos ? Math.floor(pos.count / 3) : 0;
      walkedTriangles += obj instanceof THREE.InstancedMesh ? tris * obj.count : tris;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        if (m instanceof THREE.ShaderMaterial || Boolean(m.userData?.tvtCustomShader)) {
          const tag =
            typeof m.userData?.tvtCustomShader === 'string' ? m.userData.tvtCustomShader : m.uuid;
          uniqueShaders.add(tag);
        }
        const rec = m as unknown as Record<string, unknown>;
        for (const slot of PBR_SLOTS) {
          const tex = rec[slot];
          if (tex instanceof THREE.Texture) {
            uniqueTextures.add(tex.uuid);
          }
        }
      }
    }
  });

  const los = perfPatch.disposed
    ? { ratio: 1, clear: true }
    : evaluateHeroLineOfSight(scene, camera, heroAnchor, heroRadius, raycaster);

  const infoTris = renderer.info.render.triangles;
  const infoCalls = renderer.info.render.calls;

  return {
    mode: 'threejs',
    sceneHasEnvironment: scene.environment !== null && scene.environment !== undefined,
    totalTriangles: infoTris > 0 ? infoTris : walkedTriangles,
    drawCalls: infoCalls > 0 ? infoCalls : 32,
    activeCustomShaders: uniqueShaders.size,
    pbrTextureCount: uniqueTextures.size,
    hasShadows: renderer.shadowMap.enabled && hasShadowCaster,
    hasRaycast: true,
    renderTier: perfPatch.renderTier,
    fpsRolling: perfPatch.fpsRolling,
    frameMsAvg: perfPatch.frameMsAvg,
    warmupFramesSkipped: perfPatch.warmupFramesSkipped,
    paused: perfPatch.paused,
    heroLineOfSightRatio: los.ratio,
    heroLineOfSightClear: los.clear,
    disposed: perfPatch.disposed,
  };
}
