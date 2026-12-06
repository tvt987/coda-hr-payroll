import { startTransition, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  BHXH_BHYT_CEILING_2026,
  calculateGrossToNet,
  getBhtnCeiling,
  solveNetToGrossDetailed,
  type PayrollResult,
  type RegionCode,
} from '../engines/payroll2026';
import {
  computeCorridorEconomics,
  computeEsop3dPillars,
  type EsopExitMultiple,
  type GlobalHubId,
  type PayrollEngagementMode,
} from '../engines/globalPayroll3dEngine';
import { simulateEsopVesting } from '../engines/esopVestingEngine';
import {
  PAVILION_ACTIVITY_PHASES,
  computeActivityRigTargets,
  createActivityDirectorState,
  getActivityPhaseSpec,
  selectActivityPhase,
  stepActivityDirector,
  toggleActivityAutoCycle,
  type PavilionActivityDirectorState,
  type PavilionActivityPhaseId,
} from '../engines/pavilionActivityDirector';
import { CodaAudioFoleyEngine } from '../engines/codaAudioFoley';
import {
  GUIDED_TOUR_STOPS,
  createGuidedTourState,
  getGuidedTourStop,
  sampleGuidedTourPose,
  stepGuidedTour,
  stopGuidedTour,
  toggleGuidedTour,
  type GuidedTourState,
} from '../engines/pavilionGuidedTour';
import { USD_EXCHANGE_RATE } from '../engines/pricing';
import type { Currency, Lang } from '../i18n/translations';
import { ClientPerfTelemetryGuard } from '../graphics/clientPerfTelemetryGuard';
import { createLivingPavilionActors } from '../graphics/livingPavilionActors';
import {
  AtelierSoftboxPMREM,
  DisposableRegistry,
  collectPavilionStageMetrics,
  createCompensationGlassStepMaterial,
  createEsopVestingPulseMaterial,
  createPavilionClerestorySkyMaterial,
  createPavilionPbrSuite,
  createPorcelainPavilionFloorMaterial,
  createSectionCutawayPlinthMaterial,
  detectRenderTier,
  normalizeBoxProjectUvs,
  resolvePavilionShadowProfile,
  type PavilionLightingPreset,
} from '../graphics/pavilionGraphicsKit';

export type PavilionCameraPreset =
  | 'pavilion_overview'
  | 'section_cutaway'
  | 'tax_waterfall_macro'
  | 'esop_escalator'
  | 'eor_corridor_arch';

export type PavilionHubCode = 'VN' | 'SG' | 'US' | 'DE' | 'UK';

export interface CompensationPavilion3DStageProps {
  lang: Lang;
  currency: Currency;
  activeTab: string;
  onSyncSalary?: (grossVnd: number, region: RegionCode, dependents: number) => void;
  onSelectWorkspaceTab?: (tab: 'payroll' | 'global' | 'finalization' | 'batch' | 'bands' | 'ats') => void;
}

interface SelectedArtifactState {
  kind: 'monolith' | 'tier2026' | 'tier2025' | 'esop_month' | 'eor_hub';
  index: number;
  hubCode?: PavilionHubCode;
}

const ARCH_HUBS: ReadonlyArray<{
  code: PavilionHubCode;
  displayTag: string;
  cityEn: string;
  cityVi: string;
  tArch: number;
  accentHex: string;
}> = [
  { code: 'VN', displayTag: 'VN', cityEn: 'Ho Chi Minh', cityVi: 'TP.HCM', tArch: 0.16, accentHex: '#059669' },
  { code: 'SG', displayTag: 'SG', cityEn: 'Singapore', cityVi: 'Singapore', tArch: 0.33, accentHex: '#2563eb' },
  { code: 'US', displayTag: 'US', cityEn: 'San Francisco', cityVi: 'San Francisco', tArch: 0.50, accentHex: '#1d4ed8' },
  { code: 'DE', displayTag: 'EU', cityEn: 'Berlin (EU)', cityVi: 'Berlin (EU)', tArch: 0.67, accentHex: '#0284c7' },
  { code: 'UK', displayTag: 'UK', cityEn: 'London', cityVi: 'London', tArch: 0.84, accentHex: '#d97706' },
];

const CAMERA_PRESET_TARGETS: Record<
  PavilionCameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  pavilion_overview: {
    pos: [0.38, 3.82, 9.48],
    target: [0.28, 1.16, 0.34],
  },
  section_cutaway: {
    pos: [2.05, 2.08, 6.35],
    target: [0.05, 0.52, 0.08],
  },
  tax_waterfall_macro: {
    pos: [-2.25, 2.35, 5.55],
    target: [-0.92, 1.15, 0.18],
  },
  esop_escalator: {
    pos: [3.95, 2.65, 5.45],
    target: [2.05, 1.05, 0.18],
  },
  eor_corridor_arch: {
    pos: [0.0, 2.95, 7.15],
    target: [0.15, 1.82, -1.15],
  },
};

function createChamferedRectShape(w: number, d: number, chamfer: number): THREE.Shape {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const c = Math.min(chamfer, hw * 0.35, hd * 0.35);
  const s = new THREE.Shape();
  s.moveTo(-hw + c, -hd);
  s.lineTo(hw - c, -hd);
  s.lineTo(hw, -hd + c);
  s.lineTo(hw, hd - c);
  s.lineTo(hw - c, hd);
  s.lineTo(-hw + c, hd);
  s.lineTo(-hw, hd - c);
  s.lineTo(-hw, -hd + c);
  s.closePath();
  return s;
}

function buildUnitHeightExtrude(w: number, d: number, chamfer: number, curveSegs = 10): THREE.BufferGeometry {
  const shape = createChamferedRectShape(w, d, chamfer);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.0,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.022,
    bevelSegments: 3,
    curveSegments: curveSegs,
    steps: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  const minY = geo.boundingBox ? geo.boundingBox.min.y : 0;
  const maxY = geo.boundingBox ? geo.boundingBox.max.y : 1;
  const spanY = Math.max(0.001, maxY - minY);
  geo.translate(0, -minY, 0);
  geo.scale(1, 1 / spanY, 1);
  geo.computeVertexNormals();
  return normalizeBoxProjectUvs(geo, 0.58);
}

function fmtCompactVnd(vnd: number, lang: Lang): string {
  const abs = Math.abs(vnd);
  if (abs >= 1_000_000_000) {
    return `${(vnd / 1_000_000_000).toFixed(2)}${lang === 'vi' ? ' tỷ ₫' : 'B VND'}`;
  }
  return `${(vnd / 1_000_000).toFixed(1)}${lang === 'vi' ? 'tr ₫' : 'M VND'}`;
}

function fmtCompactMoney(vnd: number, currency: Currency, lang: Lang): string {
  if (currency === 'USD') {
    const usd = vnd / USD_EXCHANGE_RATE;
    if (Math.abs(usd) >= 1000) {
      return `$${(usd / 1000).toFixed(1)}k`;
    }
    return `$${Math.round(usd).toLocaleString('en-US')}`;
  }
  return fmtCompactVnd(vnd, lang);
}

export default function CompensationPavilion3DStage({
  lang,
  currency,
  activeTab,
  onSyncSalary,
  onSelectWorkspaceTab,
}: CompensationPavilion3DStageProps) {
  const [lighting, setLighting] = useState<PavilionLightingPreset>('daylight');
  const [cameraPreset, setCameraPreset] = useState<PavilionCameraPreset>('pavilion_overview');
  const [cutawayEnabled, setCutawayEnabled] = useState<boolean>(false);
  const [lawCompareMode, setLawCompareMode] = useState<'law109_2026' | 'legacy_2025'>('law109_2026');
  const [solverMode, setSolverMode] = useState<'gross_to_net' | 'net_to_gross'>('gross_to_net');
  const [salaryVnd, setSalaryVnd] = useState<number>(68_000_000);
  const [dependents, setDependents] = useState<number>(1);
  const [region, setRegion] = useState<RegionCode>('I');
  const [esopMultiple, setEsopMultiple] = useState<EsopExitMultiple>(5);
  const [selectedEsopMonth, setSelectedEsopMonth] = useState<number>(24);
  const [activeHub, setActiveHub] = useState<PavilionHubCode>('VN');
  const [eorMode, setEorMode] = useState<PayrollEngagementMode>('direct_b2b');
  const [paused, setPaused] = useState<boolean>(false);
  const [zoomScale, setZoomScale] = useState<number>(1.0);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [tourState, setTourState] = useState<GuidedTourState>(() => createGuidedTourState(false));
  const [directorState, setDirectorState] = useState<PavilionActivityDirectorState>(() =>
    createActivityDirectorState('cycle_audit', true)
  );
  const [selectedArtifact, setSelectedArtifact] = useState<SelectedArtifactState>({
    kind: 'monolith',
    index: 0,
  });

  // Zero-lag deferred salary for non-urgent solver/3D recomputation while slider thumb tracks at 60 FPS
  const deferredSalaryVnd = useDeferredValue(salaryVnd);
  const deferredDependents = useDeferredValue(dependents);
  const deferredRegion = useDeferredValue(region);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const fpsTextRef = useRef<HTMLSpanElement | null>(null);
  const perfGuardRef = useRef<ClientPerfTelemetryGuard | null>(null);
  const audioFoleyRef = useRef<CodaAudioFoleyEngine | null>(null);
  const zoomScaleRef = useRef<number>(1.0);
  const directorClockRef = useRef<PavilionActivityDirectorState>(directorState);
  const tourClockRef = useRef<GuidedTourState>(tourState);
  const invalidateShadowTriggerRef = useRef<(() => void) | null>(null);
  const wakeRenderRef = useRef<(() => void) | null>(null);
  const firstSyncSkippedRef = useRef<boolean>(false);

  useEffect(() => {
    const engine = new CodaAudioFoleyEngine();
    audioFoleyRef.current = engine;
    return () => {
      engine.dispose();
      audioFoleyRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (activeTab === 'global') {
      setCameraPreset('eor_corridor_arch');
    } else if (activeTab === 'finalization' || activeTab === 'bands') {
      setCameraPreset('tax_waterfall_macro');
    } else if (activeTab === 'payroll') {
      setCameraPreset((prev) => (prev === 'eor_corridor_arch' ? 'pavilion_overview' : prev));
    }
  }, [activeTab]);

  const solverDiag = useMemo(() => {
    if (solverMode === 'net_to_gross') {
      return solveNetToGrossDetailed(deferredSalaryVnd, {
        dependents: deferredDependents,
        region: deferredRegion,
      });
    }
    const res = calculateGrossToNet({
      grossSalary: deferredSalaryVnd,
      dependents: deferredDependents,
      region: deferredRegion,
    });
    return { result: res, iterations: 1, residualVnd: 0 };
  }, [solverMode, deferredSalaryVnd, deferredDependents, deferredRegion]);

  const payroll: PayrollResult = solverDiag.result;

  const esopSchedule = useMemo(
    () =>
      simulateEsopVesting({
        optionGrantShares: 48_000,
        strikePriceUsd: 1.25,
        current409AFmvUsd: 3.0,
        exitMultiple: esopMultiple,
        totalMonths: 48,
        cliffMonths: 12,
      }),
    [esopMultiple]
  );

  const esopPillars = useMemo(
    () => computeEsop3dPillars(48_000, 1.25, esopMultiple),
    [esopMultiple]
  );

  const corridorEcon = useMemo(
    () => computeCorridorEconomics(activeHub as GlobalHubId, eorMode, 6),
    [activeHub, eorMode]
  );

  const sceneStateRef = useRef({
    lighting,
    cameraPreset,
    cutawayEnabled,
    lawCompareMode,
    solverMode,
    payroll,
    esopSchedule,
    esopPillars,
    esopMultiple,
    selectedEsopMonth,
    activeHub,
    eorMode,
    corridorEcon,
    selectedArtifact,
  });

  useEffect(() => {
    sceneStateRef.current = {
      lighting,
      cameraPreset,
      cutawayEnabled,
      lawCompareMode,
      solverMode,
      payroll,
      esopSchedule,
      esopPillars,
      esopMultiple,
      selectedEsopMonth,
      activeHub,
      eorMode,
      corridorEcon,
      selectedArtifact,
    };
    if (!firstSyncSkippedRef.current) {
      firstSyncSkippedRef.current = true;
      return;
    }
    invalidateShadowTriggerRef.current?.();
    wakeRenderRef.current?.();
  }, [
    lighting,
    cameraPreset,
    cutawayEnabled,
    lawCompareMode,
    solverMode,
    payroll,
    esopSchedule,
    esopPillars,
    esopMultiple,
    selectedEsopMonth,
    activeHub,
    eorMode,
    corridorEcon,
    selectedArtifact,
  ]);

  useEffect(() => {
    zoomScaleRef.current = zoomScale;
    wakeRenderRef.current?.();
  }, [zoomScale]);

  useEffect(() => {
    perfGuardRef.current?.setPaused(paused);
    audioFoleyRef.current?.setStagePaused(paused);
  }, [paused]);

  // Persistent Three.js WebGL2 Pavilion Stage Lifecycle (ZERO unmount across modes!)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const registry = new DisposableRegistry();
    const initRect = container.getBoundingClientRect();
    const initW = Math.max(320, Math.floor(initRect.width || container.clientWidth || 960));
    const initH = Math.max(320, Math.floor(initRect.height || container.clientHeight || 600));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, initW / initH, 0.12, 75);
    camera.position.set(0.35, 3.62, 8.85);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false, // Rule 10 mandatory: false prevents SwiftShader screenshot stalls
      });
    } catch {
      return;
    }

    const gl = renderer.getContext();
    const renderTier = detectRenderTier(gl);
    const shadowProfile = resolvePavilionShadowProfile(renderTier);
    const tierShort = renderTier === 'high-gpu' ? 'GPU' : 'SW';

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = shadowProfile.shadowMapType;
    renderer.shadowMap.autoUpdate = shadowProfile.autoUpdate; // Rule 10 + Wave 19A: dirty-guarded 512 BasicShadowMap on SW
    renderer.shadowMap.needsUpdate = true;

    const maxAllowedDpr = shadowProfile.maxDpr;
    const initialDpr = Math.min(window.devicePixelRatio || 1, maxAllowedDpr);
    renderer.setPixelRatio(initialDpr);
    renderer.setSize(initW, initH, false);

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.replaceChildren(canvas);

    // Wave 13 ClientPerfTelemetryGuard (skipFirstN: 5, unified CPU-work clock)
    const perfGuard = new ClientPerfTelemetryGuard({
      skipFirstN: 5,
      windowSize: 16,
      domUpdateStride: 2,
      tierLabel: tierShort,
    });
    perfGuard.bindElement(fpsTextRef.current);
    perfGuardRef.current = perfGuard;

    // Cached PMREM Softbox Daylight + Executive Night IBL
    const pmremStudio = registry.track(new AtelierSoftboxPMREM(renderer));
    pmremStudio.applyToScene(scene, 'daylight');

    // Procedural PBR Texture Foundry (>= 19 DataTextures + 1 PMREM = 20 PBR maps)
    const pbr = createPavilionPbrSuite(registry, renderTier);

    // Studio Directional + Hemisphere Lighting (Rule 10: ZERO PointLights!)
    const hemiLight = new THREE.HemisphereLight('#f8fafc', '#cbd5e1', 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff8ed', 2.05);
    keyLight.position.set(7.5, 11.5, 6.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(shadowProfile.mapSize, shadowProfile.mapSize);
    keyLight.shadow.camera.near = 1.5;
    keyLight.shadow.camera.far = 28;
    keyLight.shadow.camera.left = -6.5;
    keyLight.shadow.camera.right = 6.5;
    keyLight.shadow.camera.top = 6.2;
    keyLight.shadow.camera.bottom = -3.5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#93c5fd', 0.85);
    rimLight.position.set(-8.0, 5.5, -6.5);
    scene.add(rimLight);

    // 1. Curved Scandinavian Clerestory Cove Dome (Shader #5: PavilionClerestorySkyGLSL)
    const skyDomeGeo = registry.track(new THREE.SphereGeometry(28, 48, 24));
    const skyDomeMat = registry.track(createPavilionClerestorySkyMaterial());
    const skyDome = new THREE.Mesh(skyDomeGeo, skyDomeMat);
    skyDome.userData = { isBackdrop: true, isHeroSubject: false };
    scene.add(skyDome);

    // 2. Grounded Porcelain-Limestone Studio Plaza (Shader #3: PorcelainPavilionFloorGLSL)
    const floorGeo = registry.track(new THREE.CylinderGeometry(18.5, 18.5, 0.08, 64, 2));
    const floorMat = registry.track(createPorcelainPavilionFloorMaterial());
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.46;
    floorMesh.receiveShadow = true;
    floorMesh.userData = { isHeroSubject: true };
    scene.add(floorMesh);

    // 3. Stepped Pavilion Plinth & Cutaway Statutory Vault (Shader #4: SectionCutawayGLSL)
    const lowerPlinthGeo = registry.track(
      normalizeBoxProjectUvs(new THREE.CylinderGeometry(4.68, 4.95, 0.42, 64, 2), 0.5)
    );
    const cutawayPlinthMat = registry.track(createSectionCutawayPlinthMaterial());
    const lowerPlinth = new THREE.Mesh(lowerPlinthGeo, cutawayPlinthMat);
    lowerPlinth.position.set(0.18, -0.21, -0.08);
    lowerPlinth.receiveShadow = true;
    lowerPlinth.castShadow = true;
    lowerPlinth.userData = { isHeroSubject: true };
    scene.add(lowerPlinth);

    const upperDeckGeo = registry.track(
      normalizeBoxProjectUvs(new THREE.CylinderGeometry(3.88, 4.06, 0.22, 64, 2), 0.55)
    );
    const upperDeck = new THREE.Mesh(upperDeckGeo, cutawayPlinthMat);
    upperDeck.position.set(0.18, 0.11, -0.08);
    upperDeck.receiveShadow = true;
    upperDeck.castShadow = true;
    upperDeck.userData = { isHeroSubject: true };
    scene.add(upperDeck);

    const travertineMat = registry.track(
      new THREE.MeshStandardMaterial({
        map: pbr.nordicTravertine.map,
        normalMap: pbr.nordicTravertine.normalMap,
        roughnessMap: pbr.nordicTravertine.roughnessMap,
        normalScale: new THREE.Vector2(0.2, 0.2),
        roughness: 0.42,
        metalness: 0.06,
      })
    );

    const limestoneMat = registry.track(
      new THREE.MeshStandardMaterial({
        map: pbr.porcelainLimestone.map,
        normalMap: pbr.porcelainLimestone.normalMap,
        roughnessMap: pbr.porcelainLimestone.roughnessMap,
        normalScale: new THREE.Vector2(0.2, 0.2),
        roughness: 0.36,
        metalness: 0.05,
      })
    );

    const titaniumMat = registry.track(
      new THREE.MeshStandardMaterial({
        map: pbr.brushedTitanium.map,
        normalMap: pbr.brushedTitanium.normalMap,
        roughnessMap: pbr.brushedTitanium.roughnessMap,
        metalnessMap: pbr.brushedTitanium.metalnessMap,
        normalScale: new THREE.Vector2(0.18, 0.18),
        roughness: 0.26,
        metalness: 0.86,
      })
    );

    const champagneMat = registry.track(
      new THREE.MeshStandardMaterial({
        map: pbr.champagneBronze.map,
        normalMap: pbr.champagneBronze.normalMap,
        roughnessMap: pbr.champagneBronze.roughnessMap,
        metalnessMap: pbr.champagneBronze.metalnessMap,
        normalScale: new THREE.Vector2(0.18, 0.18),
        roughness: 0.24,
        metalness: 0.88,
      })
    );

    const slateVaultMat = registry.track(
      new THREE.MeshStandardMaterial({
        map: pbr.slateNavyVault.map,
        normalMap: pbr.slateNavyVault.normalMap,
        roughnessMap: pbr.slateNavyVault.roughnessMap,
        metalnessMap: pbr.slateNavyVault.metalnessMap,
        emissiveMap: pbr.slateNavyVault.emissiveMap,
        emissive: new THREE.Color('#10b981'),
        emissiveIntensity: 0.72,
        normalScale: new THREE.Vector2(0.2, 0.2),
        roughness: 0.3,
        metalness: 0.8,
      })
    );

    // Machined Champagne-Bronze Trim Rings seated flush on plinth steps (Rule 4)
    const trimRingOuterGeo = registry.track(new THREE.TorusGeometry(4.69, 0.028, 12, 64));
    trimRingOuterGeo.rotateX(Math.PI / 2);
    const trimRingOuter = new THREE.Mesh(trimRingOuterGeo, champagneMat);
    trimRingOuter.position.set(0.18, 0.0, -0.08);
    trimRingOuter.userData = { isHeroSubject: true };
    scene.add(trimRingOuter);

    const trimRingInnerGeo = registry.track(new THREE.TorusGeometry(3.89, 0.026, 12, 64));
    trimRingInnerGeo.rotateX(Math.PI / 2);
    const trimRingInner = new THREE.Mesh(trimRingInnerGeo, titaniumMat);
    trimRingInner.position.set(0.18, 0.22, -0.08);
    trimRingInner.userData = { isHeroSubject: true };
    scene.add(trimRingInner);

    // Subterranean Statutory Vault Core (revealed vividly along the front cutaway plane!)
    const vaultCoreGeo = registry.track(
      normalizeBoxProjectUvs(new THREE.CylinderGeometry(3.35, 3.35, 0.56, 48, 2), 0.6)
    );
    const vaultCore = new THREE.Mesh(vaultCoreGeo, slateVaultMat);
    vaultCore.position.set(0.18, -0.14, -0.08);
    vaultCore.userData = { isHeroSubject: true };
    scene.add(vaultCore);

    const anchorRodGeo = registry.track(new THREE.CylinderGeometry(0.052, 0.052, 0.58, 12));
    const anchorRods = new THREE.InstancedMesh(anchorRodGeo, champagneMat, 14);
    anchorRods.userData = { isHeroSubject: true };
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 14; i += 1) {
      const ang = (i / 14) * Math.PI * 2;
      dummy.position.set(0.18 + Math.cos(ang) * 3.55, -0.13, -0.08 + Math.sin(ang) * 3.55);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      anchorRods.setMatrixAt(i, dummy.matrix);
    }
    anchorRods.instanceMatrix.needsUpdate = true;
    scene.add(anchorRods);

    // -------------------------------------------------------------------------
    // 4. Centerpiece: 5-Tier Law 109/2025 vs 7-Tier Legacy 2025 Waterfall Monument
    // -------------------------------------------------------------------------
    const waterfallGroup = new THREE.Group();
    waterfallGroup.position.set(-0.98, 0.22, 0.16);
    scene.add(waterfallGroup);

    const monumentPedestalGeo = registry.track(
      normalizeBoxProjectUvs(new THREE.BoxGeometry(3.22, 0.16, 1.68, 4, 2, 4), 0.55)
    );
    const monumentPedestal = new THREE.Mesh(monumentPedestalGeo, limestoneMat);
    monumentPedestal.position.set(0, 0.08, 0);
    monumentPedestal.castShadow = true;
    monumentPedestal.receiveShadow = true;
    monumentPedestal.userData = { isHeroSubject: true };
    waterfallGroup.add(monumentPedestal);

    const pickableMeshes: THREE.Object3D[] = [];

    // Primary Compensation Allocation Monolith (Net + Insurance + PIT + 23.5% Employer Crown)
    const monolithGeo = registry.track(buildUnitHeightExtrude(0.46, 0.46, 0.08, 10));
    const monolithGlassMat = registry.track(
      createCompensationGlassStepMaterial({
        insShare: 0.14,
        pitShare: 0.12,
        baseTintHex: '#059669',
        topAccentHex: '#10b981',
        highlight: 0.35,
      })
    );
    const monolithMesh = new THREE.Mesh(monolithGeo, monolithGlassMat);
    monolithMesh.position.set(-1.22, 0.16, 0.36);
    const initMonolithH = 0.72 + Math.min(1.0, Math.max(0.18, 68_000_000 / 140_000_000)) * 1.95;
    monolithMesh.scale.set(1, initMonolithH, 1);
    monolithMesh.castShadow = true;
    monolithMesh.receiveShadow = true;
    monolithMesh.userData = { isHeroSubject: true, pickKind: 'monolith', pickIndex: 0 };
    waterfallGroup.add(monolithMesh);
    pickableMeshes.push(monolithMesh);

    // 5 Sculpted Glass Columns for Law 109/2025 5-Tier Progressive Schedule (5/10/20/30/35%)
    const tierColGeo = registry.track(buildUnitHeightExtrude(0.32, 0.34, 0.06, 8));
    const law2026Columns: Array<{
      mesh: THREE.Mesh;
      mat: THREE.ShaderMaterial;
      curH: number;
    }> = [];

    const tierColors2026 = ['#10b981', '#059669', '#0284c7', '#2563eb', '#1d4ed8'];
    for (let i = 0; i < 5; i += 1) {
      const mat = registry.track(
        createCompensationGlassStepMaterial({
          insShare: 0.18 + i * 0.04,
          pitShare: 0.15 + i * 0.06,
          baseTintHex: tierColors2026[i],
          topAccentHex: i <= 1 ? '#34d399' : '#60a5fa',
        })
      );
      const mesh = new THREE.Mesh(tierColGeo, mat);
      const x = -0.62 + i * 0.46;
      const startH = 0.55 + i * 0.22;
      mesh.position.set(x, 0.16, 0.36);
      mesh.scale.set(1, startH, 1);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = { isHeroSubject: true, pickKind: 'tier2026', pickIndex: i };
      waterfallGroup.add(mesh);
      pickableMeshes.push(mesh);
      law2026Columns.push({ mesh, mat, curH: startH });
    }

    // Machined Titanium Seating Collars under Monolith + 5 Law-109 Columns (Rule 4 grounding!)
    const collarGeo = registry.track(new THREE.TorusGeometry(0.21, 0.024, 10, 24));
    collarGeo.rotateX(Math.PI / 2);
    const frontCollars = new THREE.InstancedMesh(collarGeo, titaniumMat, 6);
    frontCollars.userData = { isHeroSubject: true };
    const frontX = [-1.22, -0.62, -0.16, 0.30, 0.76, 1.22];
    for (let i = 0; i < 6; i += 1) {
      dummy.position.set(frontX[i], 0.168, 0.36);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(i === 0 ? 1.28 : 1.0, i === 0 ? 1.28 : 1.0, 1.0);
      dummy.updateMatrix();
      frontCollars.setMatrixAt(i, dummy.matrix);
    }
    frontCollars.instanceMatrix.needsUpdate = true;
    waterfallGroup.add(frontCollars);

    // Rear Row: 7-Tier Legacy 2025 Tax-Wedge Columns (5/10/15/20/25/30/35%) + Delta Bridge
    const legacyColGeo = registry.track(buildUnitHeightExtrude(0.24, 0.24, 0.04, 6));
    const legacyMat = registry.track(
      new THREE.MeshStandardMaterial({
        map: pbr.champagneBronze.map,
        normalMap: pbr.champagneBronze.normalMap,
        roughnessMap: pbr.champagneBronze.roughnessMap,
        metalnessMap: pbr.champagneBronze.metalnessMap,
        color: new THREE.Color('#d97706'),
        normalScale: new THREE.Vector2(0.18, 0.18),
        roughness: 0.34,
        metalness: 0.62,
      })
    );
    const legacy2025Columns: Array<{ mesh: THREE.Mesh; curH: number }> = [];
    const rearCollars = new THREE.InstancedMesh(collarGeo, champagneMat, 7);
    rearCollars.userData = { isHeroSubject: true };

    for (let i = 0; i < 7; i += 1) {
      const x = -1.16 + i * 0.39;
      const startH = 0.58 + i * 0.18;
      const mesh = new THREE.Mesh(legacyColGeo, legacyMat);
      mesh.position.set(x, 0.16, -0.34);
      mesh.scale.set(1, startH, 1);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = { isHeroSubject: true, pickKind: 'tier2025', pickIndex: i };
      waterfallGroup.add(mesh);
      pickableMeshes.push(mesh);
      legacy2025Columns.push({ mesh, curH: startH });

      dummy.position.set(x, 0.168, -0.34);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.78, 0.78, 1);
      dummy.updateMatrix();
      rearCollars.setMatrixAt(i, dummy.matrix);
    }
    rearCollars.instanceMatrix.needsUpdate = true;
    waterfallGroup.add(rearCollars);

    const bridgeGeo = registry.track(
      normalizeBoxProjectUvs(new THREE.BoxGeometry(2.68, 0.045, 0.08, 2, 1, 1), 0.6)
    );
    const bridgeBeam = new THREE.Mesh(bridgeGeo, titaniumMat);
    bridgeBeam.position.set(0.02, 0.185, 0.02);
    bridgeBeam.userData = { isHeroSubject: true };
    waterfallGroup.add(bridgeBeam);

    // -------------------------------------------------------------------------
    // 5. Right Wing: Grounded 48-Month ESOP Cliff-to-Vesting Crystal Escalator
    //    4 solid stepped travertine terraces + 1 InstancedMesh of 48 prisms!
    // -------------------------------------------------------------------------
    const esopGroup = new THREE.Group();
    esopGroup.position.set(2.08, 0.22, 0.16);
    scene.add(esopGroup);

    const esopTerraceHeights = [0.14, 0.28, 0.42, 0.56];
    const esopTerraceZ = [0.48, 0.16, -0.16, -0.48];
    for (let yr = 0; yr < 4; yr += 1) {
      const th = esopTerraceHeights[yr];
      const stepGeo = registry.track(
        normalizeBoxProjectUvs(new THREE.BoxGeometry(2.02, th, 0.34, 3, 2, 2), 0.55)
      );
      const stepMesh = new THREE.Mesh(stepGeo, yr === 0 ? limestoneMat : travertineMat);
      stepMesh.position.set(0, th * 0.5, esopTerraceZ[yr]);
      stepMesh.castShadow = true;
      stepMesh.receiveShadow = true;
      stepMesh.userData = { isHeroSubject: true };
      esopGroup.add(stepMesh);
    }

    // Brushed Titanium Side Stringer Cheek Plates framing the 4-tier Escalator
    const cheekGeo = registry.track(
      normalizeBoxProjectUvs(new THREE.BoxGeometry(0.06, 0.44, 1.38, 1, 2, 3), 0.6)
    );
    for (const side of [-1.03, 1.03] as const) {
      const cheek = new THREE.Mesh(cheekGeo, titaniumMat);
      cheek.position.set(side, 0.22, 0);
      cheek.castShadow = true;
      cheek.userData = { isHeroSubject: true };
      esopGroup.add(cheek);
    }

    // 1 InstancedMesh of 48 Precision 12-Faceted Crystal Prisms (12m cliff + 36m vesting)
    const esopPrismGeo = registry.track(new THREE.CylinderGeometry(0.052, 0.062, 1.0, 12, 3));
    esopPrismGeo.translate(0, 0.5, 0);
    const monthAttr = new Float32Array(48);
    for (let m = 0; m < 48; m += 1) monthAttr[m] = m;
    esopPrismGeo.setAttribute('aMonthIndex', new THREE.InstancedBufferAttribute(monthAttr, 1));

    const esopPulseMat = registry.track(createEsopVestingPulseMaterial());
    const esopInstanced = new THREE.InstancedMesh(esopPrismGeo, esopPulseMat, 48);
    esopInstanced.castShadow = true;
    esopInstanced.receiveShadow = true;
    esopInstanced.userData = { isHeroSubject: true, pickKind: 'esop_month' };
    esopGroup.add(esopInstanced);
    pickableMeshes.push(esopInstanced);

    const esopSlotCoords: Array<{ x: number; y: number; z: number }> = [];
    const esopCurHeights = new Float32Array(48);
    for (let m = 0; m < 48; m += 1) {
      const yr = Math.floor(m / 12);
      const colInYr = m % 12;
      const sx = -0.86 + colInYr * 0.156;
      const sy = esopTerraceHeights[yr];
      const sz = esopTerraceZ[yr];
      esopSlotCoords.push({ x: sx, y: sy, z: sz });
      esopCurHeights[m] = m < 11 ? 0.22 : m === 11 ? 0.44 : 0.46 + ((m - 11) / 36) * 0.92;
      dummy.position.set(sx, sy, sz);
      dummy.rotation.set(0, 0, 0);
      const wScale = m === 11 ? 1.25 : 1.0;
      dummy.scale.set(wScale, esopCurHeights[m], wScale);
      dummy.updateMatrix();
      esopInstanced.setMatrixAt(m, dummy.matrix);
    }
    esopInstanced.instanceMatrix.needsUpdate = true;

    // -------------------------------------------------------------------------
    // 6. Elevated Curved Global EOR-vs-B2B Corridor Arch (VN / SG / US / EU / UK)
    //    Framed cleanly with overhead margin so all 5 beacons & beams stay in view!
    // -------------------------------------------------------------------------
    const archGroup = new THREE.Group();
    archGroup.position.set(0.18, 0.22, -1.22);
    scene.add(archGroup);

    // Twin Grounded Stone Abutments + Titanium Anchor Flanges (Rule 4 mechanical grounding!)
    const abutmentGeo = registry.track(
      normalizeBoxProjectUvs(new THREE.BoxGeometry(0.64, 0.54, 0.64, 2, 2, 2), 0.55)
    );
    const flangeGeo = registry.track(new THREE.CylinderGeometry(0.24, 0.29, 0.12, 20));
    for (const side of [-1, 1] as const) {
      const ab = new THREE.Mesh(abutmentGeo, limestoneMat);
      ab.position.set(side * 3.42, 0.18, 0);
      ab.castShadow = true;
      ab.receiveShadow = true;
      ab.userData = { isHeroSubject: true };
      archGroup.add(ab);

      const fl = new THREE.Mesh(flangeGeo, titaniumMat);
      fl.position.set(side * 3.42, 0.49, 0);
      fl.castShadow = true;
      fl.userData = { isHeroSubject: true };
      archGroup.add(fl);
    }

    const archCurveFront = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3.42, 0.49, 0.14),
      new THREE.Vector3(-2.18, 1.98, 0.14),
      new THREE.Vector3(0.0, 2.54, 0.14),
      new THREE.Vector3(2.18, 1.98, 0.14),
      new THREE.Vector3(3.42, 0.49, 0.14),
    ]);
    const archCurveRear = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3.42, 0.49, -0.14),
      new THREE.Vector3(-2.18, 1.98, -0.14),
      new THREE.Vector3(0.0, 2.54, -0.14),
      new THREE.Vector3(2.18, 1.98, -0.14),
      new THREE.Vector3(3.42, 0.49, -0.14),
    ]);
    const archCenterCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3.42, 0.49, 0.0),
      new THREE.Vector3(-2.18, 1.98, 0.0),
      new THREE.Vector3(0.0, 2.54, 0.0),
      new THREE.Vector3(2.18, 1.98, 0.0),
      new THREE.Vector3(3.42, 0.49, 0.0),
    ]);

    const ribFrontGeo = registry.track(new THREE.TubeGeometry(archCurveFront, 64, 0.052, 16, false));
    const ribRearGeo = registry.track(new THREE.TubeGeometry(archCurveRear, 64, 0.052, 16, false));
    const ribFront = new THREE.Mesh(ribFrontGeo, titaniumMat);
    const ribRear = new THREE.Mesh(ribRearGeo, titaniumMat);
    ribFront.castShadow = true;
    ribRear.castShadow = true;
    ribFront.userData = { isHeroSubject: true };
    ribRear.userData = { isHeroSubject: true };
    archGroup.add(ribFront, ribRear);

    const strutGeo = registry.track(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 10));
    strutGeo.rotateX(Math.PI / 2);
    const archStruts = new THREE.InstancedMesh(strutGeo, champagneMat, 13);
    archStruts.userData = { isHeroSubject: true };
    for (let i = 0; i < 13; i += 1) {
      const pt = archCenterCurve.getPoint((i + 0.5) / 13);
      dummy.position.copy(pt);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      archStruts.setMatrixAt(i, dummy.matrix);
    }
    archStruts.instanceMatrix.needsUpdate = true;
    archGroup.add(archStruts);

    // 5 Clickable Global Hub Beacons (VN / SG / US / EU / UK) bolted along the Arch
    const hubHousingGeo = registry.track(new THREE.CylinderGeometry(0.17, 0.19, 0.14, 20));
    hubHousingGeo.rotateX(Math.PI / 2);
    const hubRingGeo = registry.track(new THREE.TorusGeometry(0.22, 0.024, 10, 24));

    const hubNodes: Array<{
      code: PavilionHubCode;
      housing: THREE.Mesh;
      ring: THREE.Mesh;
      ringMat: THREE.MeshStandardMaterial;
      burdenPillar: THREE.Mesh;
      curBurdenScale: number;
    }> = [];

    const burdenPillarGeo = registry.track(new THREE.CylinderGeometry(0.048, 0.048, 1.0, 12));
    burdenPillarGeo.translate(0, 0.5, 0);

    for (let i = 0; i < ARCH_HUBS.length; i += 1) {
      const h = ARCH_HUBS[i];
      const pt = archCenterCurve.getPoint(h.tArch);

      const housing = new THREE.Mesh(hubHousingGeo, slateVaultMat);
      housing.position.copy(pt);
      housing.castShadow = true;
      housing.userData = {
        isHeroSubject: true,
        pickKind: 'eor_hub',
        pickIndex: i,
        hubCode: h.code,
      };
      archGroup.add(housing);
      pickableMeshes.push(housing);

      const ringMat = registry.track(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(h.accentHex),
          emissive: new THREE.Color(h.accentHex),
          emissiveIntensity: 0.45,
          roughness: 0.22,
          metalness: 0.55,
        })
      );
      const ring = new THREE.Mesh(hubRingGeo, ringMat);
      ring.position.copy(pt);
      ring.userData = {
        isHeroSubject: true,
        pickKind: 'eor_hub',
        pickIndex: i,
        hubCode: h.code,
      };
      archGroup.add(ring);
      pickableMeshes.push(ring);

      const burdenPillar = new THREE.Mesh(burdenPillarGeo, ringMat);
      burdenPillar.position.set(pt.x, pt.y + 0.14, pt.z);
      burdenPillar.scale.set(1, 0.28, 1);
      burdenPillar.userData = { isHeroSubject: true };
      archGroup.add(burdenPillar);

      hubNodes.push({
        code: h.code,
        housing,
        ring,
        ringMat,
        burdenPillar,
        curBurdenScale: 0.28,
      });
    }

    // Instanced Settlement Pulses Flowing Along the Corridor Arch
    const PULSE_COUNT = 28;
    const pulseGeo = registry.track(new THREE.SphereGeometry(0.035, 8, 6));
    const pulseMat = registry.track(
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
      })
    );
    const pulseInst = new THREE.InstancedMesh(pulseGeo, pulseMat, PULSE_COUNT);
    pulseInst.userData = { isHeroSubject: true };
    const pulseOffsets = new Float32Array(PULSE_COUNT);
    const colMint = new THREE.Color('#10b981');
    const colCobalt = new THREE.Color('#3b82f6');
    const colAmber = new THREE.Color('#f59e0b');
    for (let i = 0; i < PULSE_COUNT; i += 1) {
      pulseOffsets[i] = i / PULSE_COUNT;
      pulseInst.setColorAt(i, i % 3 === 0 ? colMint : i % 3 === 1 ? colCobalt : colAmber);
      const pt = archCenterCurve.getPoint(pulseOffsets[i]);
      dummy.position.set(pt.x, pt.y, pt.z);
      const s = i % 4 === 0 ? 1.25 : 0.85;
      dummy.scale.set(s, s, s);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      pulseInst.setMatrixAt(i, dummy.matrix);
    }
    if (pulseInst.instanceColor) pulseInst.instanceColor.needsUpdate = true;
    pulseInst.instanceMatrix.needsUpdate = true;
    archGroup.add(pulseInst);

    // -------------------------------------------------------------------------
    // 6b. Wave 18 Living World: CFO, People-Ops Director, Glass Briefing Table,
    //     Seated Compliance Auditor at Dual-Monitor Terminal & Disbursement Arcs
    // -------------------------------------------------------------------------
    const livingActors = createLivingPavilionActors(registry, {
      titaniumMat,
      champagneMat,
      limestoneMat,
    });
    scene.add(livingActors.root);

    // -------------------------------------------------------------------------
    // 7. Pointer Orbit + Raycast Picking + Rule 12 Modifier-Only Wheel Zoom
    // -------------------------------------------------------------------------
    let isDragging = false;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let orbitYaw = 0;
    let orbitPitch = 0;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      downX = e.clientX;
      downY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if (tourClockRef.current.active && Math.hypot(dx, dy) > 2) {
        const stopped = stopGuidedTour(tourClockRef.current);
        tourClockRef.current = stopped;
        setTourState(stopped);
      }
      orbitYaw = Math.max(-0.95, Math.min(0.95, orbitYaw - dx * 0.0065));
      orbitPitch = Math.max(-0.38, Math.min(0.45, orbitPitch + dy * 0.005));
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      isDragging = false;
      if (moved > 6) return;

      const rect = canvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const hits = raycaster.intersectObjects(pickableMeshes, false);
      if (hits.length === 0) return;
      const hit = hits[0];
      const kind = hit.object.userData?.pickKind as SelectedArtifactState['kind'] | undefined;
      if (!kind) return;

      if (kind === 'esop_month' && typeof hit.instanceId === 'number') {
        const monthNum = Math.min(48, Math.max(1, hit.instanceId + 1));
        startTransition(() => {
          setSelectedEsopMonth(monthNum);
          setSelectedArtifact({ kind: 'esop_month', index: monthNum });
        });
        audioFoleyRef.current?.triggerCue('vesting_cliff');
      } else if (kind === 'eor_hub') {
        const hubCode = (hit.object.userData?.hubCode as PavilionHubCode | undefined) ?? 'VN';
        const idx = Number(hit.object.userData?.pickIndex ?? 0);
        startTransition(() => {
          setActiveHub(hubCode);
          setSelectedArtifact({ kind: 'eor_hub', index: idx, hubCode });
        });
        audioFoleyRef.current?.triggerCue('payroll_run');
      } else if (kind === 'tier2026') {
        const idx = Number(hit.object.userData?.pickIndex ?? 0);
        startTransition(() => {
          setLawCompareMode('law109_2026');
          setSelectedArtifact({ kind: 'tier2026', index: idx });
        });
        audioFoleyRef.current?.triggerCue('payroll_run');
      } else if (kind === 'tier2025') {
        const idx = Number(hit.object.userData?.pickIndex ?? 0);
        startTransition(() => {
          setLawCompareMode('legacy_2025');
          setSelectedArtifact({ kind: 'tier2025', index: idx });
        });
        audioFoleyRef.current?.triggerCue('payroll_run');
      } else {
        startTransition(() => {
          setSelectedArtifact({ kind: 'monolith', index: 0 });
        });
        audioFoleyRef.current?.triggerCue('payroll_run');
      }
    };

    // Rule 12 Strict Compliance: NEVER preventDefault on bare wheel! Only zoom on Ctrl/Meta/Alt+Wheel.
    const onCanvasWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey || e.altKey)) {
        return;
      }
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.08 : -0.08;
      setZoomScale((prev) => Math.min(1.45, Math.max(0.68, Math.round((prev + delta) * 100) / 100)));
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('wheel', onCanvasWheel, { passive: false });

    // Dirty-Guarded Resize & Shadow Invalidation (Rule 10)
    let lastW = initW;
    let lastH = initH;
    let lastDpr = initialDpr;
    let shadowDirtyFrames = 1; // Bake once on warmup frame #1 so sampleCount>=1 reports steady-state!

    const markShadowDirty = () => {
      shadowDirtyFrames = Math.max(shadowDirtyFrames, 1);
      renderer.shadowMap.needsUpdate = true;
    };
    invalidateShadowTriggerRef.current = markShadowDirty;

    const handleResize = () => {
      const r = container.getBoundingClientRect();
      const w = Math.max(280, Math.floor(r.width || container.clientWidth || 960));
      const h = Math.max(280, Math.floor(r.height || container.clientHeight || 600));
      const dpr = Math.min(window.devicePixelRatio || 1, maxAllowedDpr);
      if (w === lastW && h === lastH && Math.abs(dpr - lastDpr) < 1e-3) {
        return;
      }
      lastW = w;
      lastH = h;
      lastDpr = dpr;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      markShadowDirty();
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);

    let isDocHidden = document.hidden;
    let isInView = true;
    let isBgWebglPaused = false;
    let isDisposed = false;
    const onPauseBgWebgl = (ev: Event) => {
      const detail = (ev as CustomEvent<{ paused?: boolean } | boolean | undefined>).detail;
      if (typeof detail === 'boolean') {
        isBgWebglPaused = detail;
      } else if (detail && typeof detail === 'object' && typeof detail.paused === 'boolean') {
        isBgWebglPaused = detail.paused;
      } else {
        isBgWebglPaused = !isBgWebglPaused;
      }
      audioFoleyRef.current?.setBackgroundPaused(isBgWebglPaused);
      if (!isBgWebglPaused) {
        wakeRenderRef.current?.();
      }
    };
    window.addEventListener('tvt:pause-bg-webgl', onPauseBgWebgl);
    const motionMql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let reducedMotion = motionMql ? motionMql.matches : false;
    const onMotionChange = (ev: MediaQueryListEvent) => {
      reducedMotion = ev.matches;
    };
    motionMql?.addEventListener?.('change', onMotionChange);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              isInView = entry.isIntersecting;
            },
            { threshold: 0.05 }
          )
        : null;
    intersectionObserver?.observe(container);

    // Non-blocking WebGL2 fenceSync backpressure guard (Rule 10 + Rule 11)
    const gl2 =
      typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext
        ? gl
        : null;
    let activeFence: WebGLSync | null = null;

    const clearActiveFence = () => {
      if (gl2 && activeFence) {
        gl2.deleteSync(activeFence);
        activeFence = null;
      }
    };

    const heroAnchor = new THREE.Vector3(-0.35, 1.15, 0.15);
    const heroRadius = 2.65;
    const camLookTarget = new THREE.Vector3(0.20, 1.15, -0.08);
    const desiredCamPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();
    const offsetVec = new THREE.Vector3();
    const tourPosTuple: [number, number, number] = [0.38, 3.82, 9.48];
    const tourTargetTuple: [number, number, number] = [0.28, 1.16, 0.34];
    const losRaycaster = new THREE.Raycaster();
    const esopPeakEmerald = new THREE.Color('#10b981');
    const esopPeakGold = new THREE.Color('#fbbf24');
    const esopPeakBlend = new THREE.Color('#10b981');

    let nightBlend = 0;
    let cutBlend = 0;
    let monolithCurH = initMonolithH;
    let simTimeSec = 0;
    let lastTickMs = performance.now();
    let rafId: number | null = null;
    let paceTimerId: number | null = null;
    let metricsPublishCounter = 0;

    const publishLiveMetrics = (disposedFlag: boolean) => {
      const snap = perfGuard.getSnapshot();
      if (!disposedFlag && snap.sampleCount < 1) {
        return; // Brief requirement: publish window.__TVT_STAGE_METRICS__ ONLY after sampleCount >= 1
      }
      const metrics = collectPavilionStageMetrics(
        scene,
        renderer,
        camera,
        heroAnchor,
        heroRadius,
        losRaycaster,
        {
          renderTier,
          fpsRolling: snap.displayedFps,
          frameMsAvg: snap.displayedMs,
          warmupFramesSkipped: snap.warmupFramesSkipped,
          paused: snap.paused,
          disposed: disposedFlag,
        }
      );
      window.__TVT_STAGE_METRICS__ = metrics;
    };

    const scheduleNext = () => {
      if (isDisposed || rafId !== null || paceTimerId !== null) return;
      if (renderTier === 'balanced-swiftshader') {
        const swDelayMs = tourClockRef.current.active ? 16 : 110;
        paceTimerId = window.setTimeout(() => {
          paceTimerId = null;
          if (!isDisposed) {
            rafId = window.requestAnimationFrame(renderTick);
          }
        }, swDelayMs);
      } else {
        rafId = window.requestAnimationFrame(renderTick);
      }
    };

    wakeRenderRef.current = () => {
      if (isDisposed || rafId !== null) return;
      if (paceTimerId !== null) {
        window.clearTimeout(paceTimerId);
        paceTimerId = null;
      }
      clearActiveFence();
      rafId = window.requestAnimationFrame(renderTick);
    };

    const renderTick = (nowMs: number) => {
      rafId = null;
      if (isDisposed) return;

      if (isDocHidden || !isInView || isBgWebglPaused || perfGuard.getSnapshot().paused) {
        lastTickMs = nowMs;
        scheduleNext();
        return;
      }

      if (gl2 && activeFence) {
        const status = gl2.clientWaitSync(activeFence, 0, 0);
        if (status === gl2.TIMEOUT_EXPIRED) {
          scheduleNext();
          return;
        }
        gl2.deleteSync(activeFence);
        activeFence = null;
      }

      const rawDt = (nowMs - lastTickMs) * 0.001;
      lastTickMs = nowMs;
      const dt = Number.isFinite(rawDt) && rawDt > 0 ? Math.min(rawDt, 0.05) : 0.016;
      simTimeSec += dt * (reducedMotion ? 0.2 : 1.0);

      perfGuard.beginFrame();

      const st = sceneStateRef.current;
      const envChanged = pmremStudio.applyToScene(scene, st.lighting);
      const targetNight = st.lighting === 'executive_night' ? 1.0 : 0.0;
      const alpha = renderTier === 'balanced-swiftshader' ? 0.62 : 1 - Math.exp(-6.5 * dt);
      if (envChanged) {
        nightBlend = targetNight;
        markShadowDirty();
      } else {
        nightBlend += (targetNight - nightBlend) * alpha;
      }

      const targetCut = st.cutawayEnabled ? 1.0 : 0.0;
      if (Math.abs(targetCut - cutBlend) > 0.02) {
        markShadowDirty();
      }
      cutBlend += (targetCut - cutBlend) * alpha;

      limestoneMat.color.set(nightBlend > 0.5 ? '#3b4f6b' : '#ffffff');
      travertineMat.color.set(nightBlend > 0.5 ? '#2d3f59' : '#ffffff');

      hemiLight.intensity = 0.94 - nightBlend * 0.46;
      hemiLight.color.set(st.lighting === 'daylight' ? '#f8fafc' : '#38bdf8');
      hemiLight.groundColor.set(st.lighting === 'daylight' ? '#cbd5e1' : '#0f172a');
      keyLight.intensity = 2.05 - nightBlend * 0.85;
      keyLight.color.set(st.lighting === 'daylight' ? '#fff8ed' : '#bae6fd');
      rimLight.intensity = 0.85 + nightBlend * 0.55;
      renderer.toneMappingExposure = 1.04 + nightBlend * 0.1;

      skyDomeMat.uniforms.uNightFactor.value = nightBlend;
      skyDomeMat.uniforms.uTime.value = simTimeSec;
      floorMat.uniforms.uNightFactor.value = nightBlend;
      floorMat.uniforms.uTime.value = simTimeSec;
      cutawayPlinthMat.uniforms.uNightFactor.value = nightBlend;
      cutawayPlinthMat.uniforms.uCutEnabled.value = st.cutawayEnabled ? 1.0 : 0.0;

      // Step Wave 19C Guided Cinematic Camera Tour OR standard orbit preset
      if (tourClockRef.current.active) {
        const scaledWallDt =
          (Number.isFinite(rawDt) && rawDt > 0 ? Math.min(rawDt, 0.2) : 0.016) *
          (reducedMotion ? 0.35 : 1.0);
        const substeps = Math.max(1, Math.min(4, Math.ceil(scaledWallDt / 0.05)));
        const subDt = scaledWallDt / substeps;
        let tourStateCur = tourClockRef.current;
        let anyStopChanged = false;
        for (let s = 0; s < substeps; s += 1) {
          const steppedTour = stepGuidedTour(tourStateCur, subDt);
          tourStateCur = steppedTour.state;
          if (steppedTour.stopChanged) anyStopChanged = true;
        }
        tourClockRef.current = tourStateCur;
        if (anyStopChanged) {
          setTourState(tourStateCur);
          audioFoleyRef.current?.triggerCue('tour_waypoint');
        }
        sampleGuidedTourPose(tourStateCur, tourPosTuple, tourTargetTuple);
        desiredLook.set(tourTargetTuple[0], tourTargetTuple[1], tourTargetTuple[2]);
        offsetVec
          .set(
            tourPosTuple[0] - tourTargetTuple[0],
            tourPosTuple[1] - tourTargetTuple[1],
            tourPosTuple[2] - tourTargetTuple[2]
          )
          .multiplyScalar(zoomScaleRef.current);
        orbitYaw *= 0.85;
        orbitPitch *= 0.85;
      } else {
        const camSpec = CAMERA_PRESET_TARGETS[st.cameraPreset];
        desiredLook.set(camSpec.target[0], camSpec.target[1], camSpec.target[2]);
        offsetVec
          .set(
            camSpec.pos[0] - camSpec.target[0],
            camSpec.pos[1] - camSpec.target[1],
            camSpec.pos[2] - camSpec.target[2]
          )
          .multiplyScalar(zoomScaleRef.current);
      }

      const cosY = Math.cos(orbitYaw);
      const sinY = Math.sin(orbitYaw);
      const rx = offsetVec.x * cosY + offsetVec.z * sinY;
      const rz = -offsetVec.x * sinY + offsetVec.z * cosY;
      const ry = Math.max(0.55, offsetVec.y + orbitPitch * 2.4);

      desiredCamPos.set(desiredLook.x + rx, desiredLook.y + ry, desiredLook.z + rz);
      const camAlpha = tourClockRef.current.active
        ? renderTier === 'balanced-swiftshader'
          ? 0.92
          : 1 - Math.exp(-14 * dt)
        : alpha;
      camera.position.lerp(desiredCamPos, camAlpha);
      camLookTarget.lerp(desiredLook, camAlpha);
      camera.lookAt(camLookTarget);

      // Update Centerpiece 5-Tier Law 109 vs 7-Tier Legacy 2025 Waterfall Heights
      const pr = st.payroll;
      const grossNorm = Math.min(1.0, Math.max(0.18, pr.grossSalary / 140_000_000));
      const targetMonolithH = 0.72 + grossNorm * 1.95;
      if (Math.abs(targetMonolithH - monolithCurH) > 0.04) markShadowDirty();
      monolithCurH += (targetMonolithH - monolithCurH) * alpha;
      monolithMesh.scale.set(1, monolithCurH, 1);

      const grossDenom = Math.max(1, pr.employer.totalEmployerCost);
      monolithGlassMat.uniforms.uInsShare.value =
        (pr.employeeInsurance.total + pr.employer.totalContributions) / grossDenom;
      monolithGlassMat.uniforms.uPitShare.value = Math.max(0.06, pr.pit2026 / grossDenom);
      monolithGlassMat.uniforms.uTime.value = simTimeSec;
      monolithGlassMat.uniforms.uNightFactor.value = nightBlend;
      monolithGlassMat.uniforms.uHighlight.value =
        st.selectedArtifact.kind === 'monolith' ? 0.65 : 0.15;

      for (let i = 0; i < 5; i += 1) {
        const slice = pr.pit2026Breakdown[i];
        const col = law2026Columns[i];
        const capSpan = i === 0 ? 10_000_000 : i === 1 ? 20_000_000 : i === 2 ? 30_000_000 : 40_000_000;
        const fillFrac = slice ? Math.min(1, slice.taxableInBracket / capSpan) : 0;
        const baseStep = 0.42 + i * 0.18;
        const targetH = baseStep + fillFrac * (0.52 + i * 0.14);
        col.curH += (targetH - col.curH) * alpha;
        col.mesh.scale.set(1, col.curH, 1);
        col.mat.uniforms.uTime.value = simTimeSec;
        col.mat.uniforms.uNightFactor.value = nightBlend;
        col.mat.uniforms.uHighlight.value =
          (st.selectedArtifact.kind === 'tier2026' && st.selectedArtifact.index === i) ||
          st.lawCompareMode === 'law109_2026'
            ? 0.42
            : 0.05;
      }

      for (let i = 0; i < 7; i += 1) {
        const slice25 = pr.pit2025Breakdown[i];
        const lCol = legacy2025Columns[i];
        const activeFill = slice25 && slice25.taxableInBracket > 0 ? 0.46 : 0;
        const targetH = 0.36 + i * 0.16 + activeFill + (st.lawCompareMode === 'legacy_2025' ? 0.22 : 0);
        lCol.curH += (targetH - lCol.curH) * alpha;
        lCol.mesh.scale.set(1, lCol.curH, 1);
      }

      // Step Wave 18 Living World Activity Director (0 React renders unless phase transitions)
      const prevDirector = directorClockRef.current;
      const nextDirector = stepActivityDirector(prevDirector, dt * (reducedMotion ? 0.25 : 1.0));
      directorClockRef.current = nextDirector;
      if (nextDirector.activePhase !== prevDirector.activePhase) {
        setDirectorState(nextDirector);
        markShadowDirty();
        audioFoleyRef.current?.triggerCue(
          nextDirector.activePhase === 'equity_grant' ? 'vesting_cliff' : 'phase_transition',
          nextDirector.activePhase
        );
      }
      const rigTargets = computeActivityRigTargets(nextDirector.activePhase, simTimeSec);
      livingActors.update(dt, simTimeSec, rigTargets, nightBlend, cutBlend);

      // Update Grounded 48-Month ESOP Stepped Terrace Crystal Escalator
      const multScale =
        (st.esopMultiple === 3 ? 0.72 : st.esopMultiple === 5 ? 0.96 : 1.28) *
        rigTargets.esopBoostFactor;
      for (let m = 0; m < 48; m += 1) {
        const slot = esopSlotCoords[m];
        const isPreCliff = m < 11;
        const targetH = isPreCliff
          ? 0.22 + (m / 12) * 0.06
          : m === 11
            ? 0.46 * multScale
            : (0.48 + ((m - 11) / 36) * 0.92) * multScale;
        esopCurHeights[m] += (targetH - esopCurHeights[m]) * alpha;

        dummy.position.set(slot.x, slot.y, slot.z);
        dummy.rotation.set(0, 0, 0);
        const wScale = m === 11 ? 1.25 : 1.0;
        dummy.scale.set(wScale, esopCurHeights[m], wScale);
        dummy.updateMatrix();
        esopInstanced.setMatrixAt(m, dummy.matrix);
      }
      esopInstanced.instanceMatrix.needsUpdate = true;
      esopPulseMat.uniforms.uTime.value = simTimeSec;
      esopPulseMat.uniforms.uSelectedMonth.value = st.selectedEsopMonth - 1;
      esopPulseMat.uniforms.uNightFactor.value = nightBlend;
      esopPeakBlend.copy(esopPeakEmerald).lerp(
        esopPeakGold,
        rigTargets.phase === 'equity_grant' ? 0.92 : rigTargets.phase === 'board_signoff' ? 0.35 : 0.0
      );
      esopPulseMat.uniforms.uVestPeakColor.value.copy(esopPeakBlend);

      // Update Curved Global EOR-vs-B2B Corridor Arch & Settlement Pulses
      const isEor = st.eorMode === 'eor';
      for (const hn of hubNodes) {
        const selected = hn.code === st.activeHub;
        const baseBurden =
          hn.code === 'VN'
            ? isEor
              ? 0.34
              : 0.16
            : hn.code === 'US'
              ? 0.44
              : hn.code === 'DE'
                ? 0.38
                : 0.32;
        hn.curBurdenScale += (baseBurden - hn.curBurdenScale) * alpha;
        hn.burdenPillar.scale.set(selected ? 1.28 : 0.92, hn.curBurdenScale, selected ? 1.28 : 0.92);
        hn.ringMat.emissiveIntensity = selected ? 0.95 : 0.35 + nightBlend * 0.25;
        const ringPulse = selected ? 1.14 + 0.07 * Math.sin(simTimeSec * 4.2) : 1.0;
        hn.ring.scale.set(ringPulse, ringPulse, 1);
      }

      const flowSpeed = (isEor ? 0.11 : 0.19) * rigTargets.archFlowMultiplier;
      for (let i = 0; i < PULSE_COUNT; i += 1) {
        pulseOffsets[i] = (pulseOffsets[i] + dt * flowSpeed) % 1;
        const pt = archCenterCurve.getPoint(pulseOffsets[i]);
        dummy.position.set(pt.x, pt.y, pt.z);
        const s = i % 4 === 0 ? 1.25 : 0.85;
        dummy.scale.set(s, s, s);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        pulseInst.setMatrixAt(i, dummy.matrix);
      }
      pulseInst.instanceMatrix.needsUpdate = true;

      if (!renderer.shadowMap.autoUpdate && shadowDirtyFrames > 0) {
        renderer.shadowMap.needsUpdate = true;
        shadowDirtyFrames -= 1;
      }

      renderer.render(scene, camera);

      if (gl2) {
        clearActiveFence();
        activeFence = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl2.flush();
      }

      const recorded = perfGuard.endFrame();
      if (recorded) {
        metricsPublishCounter += 1;
        if (metricsPublishCounter === 1 || metricsPublishCounter % 8 === 0) {
          publishLiveMetrics(false);
        }
      }

      scheduleNext();
    };

    const onVisibility = () => {
      isDocHidden = document.hidden;
      audioFoleyRef.current?.setDocumentHidden(isDocHidden);
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Initialize Living World actors into expressive natural poses before frame 0
    livingActors.update(
      0.016,
      0.4,
      computeActivityRigTargets(directorClockRef.current.activePhase, 0.4),
      0,
      0
    );

    // Synchronous 6-frame warmup (skipFirstN: 5 + sampleCount = 1 steady-state)
    camera.position.set(
      CAMERA_PRESET_TARGETS.pavilion_overview.pos[0],
      CAMERA_PRESET_TARGETS.pavilion_overview.pos[1],
      CAMERA_PRESET_TARGETS.pavilion_overview.pos[2]
    );
    camLookTarget.set(
      CAMERA_PRESET_TARGETS.pavilion_overview.target[0],
      CAMERA_PRESET_TARGETS.pavilion_overview.target[1],
      CAMERA_PRESET_TARGETS.pavilion_overview.target[2]
    );
    camera.lookAt(camLookTarget);
    for (let w = 0; w < 6; w += 1) {
      perfGuard.beginFrame();
      if (w === 0) {
        renderer.shadowMap.needsUpdate = true;
        shadowDirtyFrames = 0;
      }
      renderer.render(scene, camera);
      const rec = perfGuard.endFrame();
      if (rec) {
        metricsPublishCounter += 1;
      }
    }
    publishLiveMetrics(false);
    lastTickMs = performance.now();

    scheduleNext();

    return () => {
      isDisposed = true;
      invalidateShadowTriggerRef.current = null;
      wakeRenderRef.current = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (paceTimerId !== null) window.clearTimeout(paceTimerId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('tvt:pause-bg-webgl', onPauseBgWebgl);
      motionMql?.removeEventListener?.('change', onMotionChange);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onCanvasWheel);
      clearActiveFence();
      perfGuard.dispose();
      perfGuardRef.current = null;
      publishLiveMetrics(true);
      registry.disposeAll();
      renderer.dispose();
      container.replaceChildren();
    };
  }, []);

  const calloutSummary = useMemo(() => {
    const isVi = lang === 'vi';
    if (selectedArtifact.kind === 'esop_month') {
      const mIdx = Math.min(48, Math.max(1, selectedArtifact.index));
      const pt = esopSchedule.schedule[mIdx] ?? esopSchedule.schedule[24];
      return {
        badge: isVi ? `ESOP THÁNG ${pt.month}/48` : `ESOP MONTH ${pt.month}/48`,
        headline: isVi
          ? `${pt.cumulativeVestedShares.toLocaleString('vi-VN')} CP (${pt.vestedPercent}%)`
          : `${pt.cumulativeVestedShares.toLocaleString('en-US')} sh (${pt.vestedPercent}%)`,
        detail: isVi
          ? `Thoái vốn ${esopMultiple}x · VN 0.1%: $${Math.round(pt.vnNetExitPayoutUsd).toLocaleString('en-US')} vs Mỹ 20%: $${Math.round(pt.usNetExitPayoutUsd).toLocaleString('en-US')}`
          : `${esopMultiple}x Exit · VN 0.1%: $${Math.round(pt.vnNetExitPayoutUsd).toLocaleString('en-US')} vs US 20%: $${Math.round(pt.usNetExitPayoutUsd).toLocaleString('en-US')}`,
      };
    }
    if (selectedArtifact.kind === 'eor_hub') {
      const hubMeta = ARCH_HUBS.find((h) => h.code === activeHub) ?? ARCH_HUBS[0];
      return {
        badge: `${hubMeta.displayTag} · ${
          eorMode === 'direct_b2b'
            ? isVi
              ? 'HỢP ĐỒNG B2B'
              : 'DIRECT B2B'
            : isVi
              ? 'EOR TOÀN CẦU'
              : 'GLOBAL EOR'
        }`,
        headline: `$${corridorEcon.totalAnnualEmployerCostUsd.toLocaleString('en-US')} / ${isVi ? 'năm' : 'yr'}`,
        detail: isVi
          ? `${hubMeta.cityVi} · Tiết kiệm so với Mỹ: ${corridorEcon.savingsVsUsOnshorePct.toFixed(1)}%`
          : `${hubMeta.cityEn} · Savings vs US Onshore: ${corridorEcon.savingsVsUsOnshorePct.toFixed(1)}%`,
      };
    }
    if (selectedArtifact.kind === 'tier2026') {
      const b = payroll.pit2026Breakdown[selectedArtifact.index] ?? payroll.pit2026Breakdown[0];
      return {
        badge: isVi ? `LUẬT 109/2025 · BẬC ${b.level} (${Math.round(b.rate * 100)}%)` : `LAW 109/2025 · TIER ${b.level} (${Math.round(b.rate * 100)}%)`,
        headline: fmtCompactMoney(b.taxAmount, currency, lang),
        detail: isVi
          ? `Phần chịu thuế bậc ${b.level}: ${fmtCompactMoney(b.taxableInBracket, currency, lang)}`
          : `Taxable slice in Tier ${b.level}: ${fmtCompactMoney(b.taxableInBracket, currency, lang)}`,
      };
    }
    if (selectedArtifact.kind === 'tier2025') {
      const b = payroll.pit2025Breakdown[selectedArtifact.index] ?? payroll.pit2025Breakdown[0];
      return {
        badge: isVi ? `LUẬT CŨ 2025 · BẬC ${b.level} (${Math.round(b.rate * 100)}%)` : `LEGACY 2025 · TIER ${b.level} (${Math.round(b.rate * 100)}%)`,
        headline: fmtCompactMoney(b.taxAmount, currency, lang),
        detail: isVi
          ? `Tiết kiệm nhờ Luật 109: +${fmtCompactMoney(payroll.monthlyTaxSaving, currency, lang)}/th`
          : `Saved by Law 109: +${fmtCompactMoney(payroll.monthlyTaxSaving, currency, lang)}/mo`,
      };
    }
    return {
      badge:
        solverMode === 'net_to_gross'
          ? isVi
            ? `NGHỊCH ĐẢO NET→GROSS (${solverDiag.iterations} VÒNG · ≤1₫)`
            : `NET→GROSS SOLVER (${solverDiag.iterations} ITERS · ≤1₫)`
          : isVi
            ? `THÁP LƯƠNG LUẬT 109/2025 · VÙNG ${region}`
            : `LAW 109/2025 MONUMENT · REGION ${region}`,
      headline: `${isVi ? 'Thực lĩnh' : 'Net'}: ${fmtCompactMoney(payroll.net2026, currency, lang)}`,
      detail: isVi
        ? `Gross ${fmtCompactMoney(payroll.grossSalary, currency, lang)} · Thuế 2026 ${fmtCompactMoney(payroll.pit2026, currency, lang)} (tiết kiệm +${fmtCompactMoney(payroll.monthlyTaxSaving, currency, lang)})`
        : `Gross ${fmtCompactMoney(payroll.grossSalary, currency, lang)} · PIT ${fmtCompactMoney(payroll.pit2026, currency, lang)} (saves +${fmtCompactMoney(payroll.monthlyTaxSaving, currency, lang)})`,
    };
  }, [
    lang,
    currency,
    selectedArtifact,
    esopSchedule,
    esopMultiple,
    activeHub,
    eorMode,
    corridorEcon,
    payroll,
    solverMode,
    solverDiag.iterations,
    region,
  ]);

  const isVi = lang === 'vi';
  const activePhaseSpec = getActivityPhaseSpec(directorState.activePhase);
  const activeTourStop = getGuidedTourStop(tourState.stopIndex);

  const stopActiveTourIfRunning = () => {
    if (!tourClockRef.current.active) return;
    const stopped = stopGuidedTour(tourClockRef.current);
    tourClockRef.current = stopped;
    setTourState(stopped);
  };

  const handleToggleGuidedTour = () => {
    const next = toggleGuidedTour(tourClockRef.current);
    tourClockRef.current = next;
    setTourState(next);
    if (next.active) {
      setCutawayEnabled(false);
      audioFoleyRef.current?.triggerCue('tour_waypoint');
    }
    wakeRenderRef.current?.();
  };

  const handleToggleAudioFoley = () => {
    const engine = audioFoleyRef.current;
    if (!engine) return;
    const nextEnabled = engine.setEnabled(!audioEnabled);
    setAudioEnabled(nextEnabled);
  };

  const handleSelectActivityPhase = (phaseId: PavilionActivityPhaseId) => {
    const next = selectActivityPhase(directorClockRef.current, phaseId, false);
    directorClockRef.current = next;
    setDirectorState(next);
    invalidateShadowTriggerRef.current?.();
    wakeRenderRef.current?.();
    audioFoleyRef.current?.triggerCue(
      phaseId === 'equity_grant' ? 'vesting_cliff' : 'phase_transition',
      phaseId
    );
  };

  const handleToggleAutoCycle = () => {
    const next = toggleActivityAutoCycle(directorClockRef.current);
    directorClockRef.current = next;
    setDirectorState(next);
    wakeRenderRef.current?.();
  };

  const handleToggleLighting = () => {
    setLighting((prev) => (prev === 'daylight' ? 'executive_night' : 'daylight'));
  };

  const handleToggleCutaway = () => {
    stopActiveTourIfRunning();
    setCutawayEnabled((prev) => {
      const next = !prev;
      setCameraPreset(next ? 'section_cutaway' : 'pavilion_overview');
      return next;
    });
  };

  const handleTriggerSolverCompare = () => {
    stopActiveTourIfRunning();
    startTransition(() => {
      setSolverMode((prev) => {
        const next = prev === 'gross_to_net' ? 'net_to_gross' : 'gross_to_net';
        setSalaryVnd(next === 'net_to_gross' ? 48_500_000 : 88_000_000);
        return next;
      });
      setCameraPreset('tax_waterfall_macro');
    });
    audioFoleyRef.current?.triggerCue('payroll_run');
  };

  const handleSalarySelect = (nextVnd: number, triggerChime = false) => {
    setSalaryVnd(nextVnd);
    if (triggerChime) {
      audioFoleyRef.current?.triggerCue('payroll_run');
    }
    if (onSyncSalary) {
      startTransition(() => {
        const nextRes =
          solverMode === 'net_to_gross'
            ? solveNetToGrossDetailed(nextVnd, { dependents, region }).result
            : calculateGrossToNet({ grossSalary: nextVnd, dependents, region });
        onSyncSalary(nextRes.grossSalary, region, dependents);
      });
    }
  };

  return (
    <section
      data-testid="codahr-pavilion-3d-stage"
      className="mb-5 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs"
    >
      {/* Compact Top Architectural Stage Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 px-3.5 py-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-md bg-emerald-600/14 px-2 py-0.5 font-mono-num text-[10px] font-extrabold tracking-wide text-emerald-800 dark:text-emerald-300">
            {isVi ? 'ĐÀI KIẾN TRÚC LUẬT 109/2025' : 'LAW 109/2025 PAVILION'}
          </span>
          <span
            data-testid="pavilion-mode-status-pill"
            className="font-mono-num text-[11px] font-bold text-[var(--ink-secondary)]"
          >
            {lighting === 'daylight'
              ? isVi
                ? 'Ánh sáng Bắc Âu'
                : 'Atelier Daylight'
              : isVi
                ? 'Đêm Điều Hành'
                : 'Executive Night'}{' '}
            ·{' '}
            {tourState.active
              ? `${isVi ? 'Tham Quan' : 'Tour'} ${activeTourStop.stepCode}/${String(GUIDED_TOUR_STOPS.length).padStart(2, '0')} · ${isVi ? activeTourStop.labelVi : activeTourStop.labelEn}`
              : cutawayEnabled
                ? isVi
                  ? 'Mặt cắt Hầm Thuế'
                  : 'Section Cutaway'
                : cameraPreset === 'tax_waterfall_macro'
                  ? isVi
                    ? 'Cận cảnh 5 Bậc vs 7 Bậc'
                    : '5-Tier vs 7-Tier Macro'
                  : cameraPreset === 'esop_escalator'
                    ? isVi
                      ? 'Thang ESOP 48 Tháng'
                      : '48M ESOP Escalator'
                    : cameraPreset === 'eor_corridor_arch'
                      ? isVi
                        ? 'Vòm EOR Toàn Cầu'
                        : 'Global EOR Arch'
                      : isVi
                        ? 'Toàn cảnh Đài Lương'
                        : 'Pavilion Overview'}
          </span>
        </div>

        {/* Interactive Stage Action Pills (Auto-Discovery Compatible + Zero Ellipsis) */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            data-testid="stage-fps-pill"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono-num text-[10px] font-bold text-[var(--ink-primary)]"
          >
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: paused ? '#d97706' : '#059669' }}
            />
            <span ref={fpsTextRef}>WARMUP | SW</span>
          </div>

          <button
            type="button"
            data-testid="toggle-guided-tour-btn"
            aria-pressed={tourState.active}
            onClick={handleToggleGuidedTour}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
              tourState.active
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-blue-600'
            }`}
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-3 w-3 shrink-0"
              aria-hidden="true"
            >
              <circle cx="8" cy="8" r="5.5" />
              <path d="M10.5 5.5 9 9l-3.5 1.5L7 7z" />
            </svg>
            <span>
              {tourState.active
                ? `${isVi ? 'Tham Quan' : 'Tour'} ${activeTourStop.stepCode}/04`
                : isVi
                  ? 'Tham Quan'
                  : 'Tour'}
            </span>
          </button>

          <button
            type="button"
            data-testid="toggle-audio-foley-btn"
            aria-pressed={audioEnabled}
            onClick={handleToggleAudioFoley}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
              audioEnabled
                ? 'border-emerald-700 bg-emerald-700 text-white'
                : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-emerald-600'
            }`}
          >
            {audioEnabled ? (
              <svg
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3 w-3 shrink-0"
                aria-hidden="true"
              >
                <path d="M2.5 6.2h2.4L8 3.5v9L4.9 9.8H2.5z" />
                <path d="M10.8 5.6a3.4 3.4 0 0 1 0 4.8" />
                <path d="M12.7 3.9a5.8 5.8 0 0 1 0 8.2" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3 w-3 shrink-0"
                aria-hidden="true"
              >
                <path d="M2.5 6.2h2.4L8 3.5v9L4.9 9.8H2.5z" />
                <path d="m10.8 6 3 4m0-4-3 4" />
              </svg>
            )}
            <span>
              {audioEnabled
                ? isVi
                  ? 'Âm: BẬT'
                  : 'Sound: ON'
                : isVi
                  ? 'Âm: TẮT'
                  : 'Sound: OFF'}
            </span>
          </button>

          <button
            type="button"
            data-testid="toggle-lighting-btn"
            onClick={handleToggleLighting}
            className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
              lighting === 'executive_night'
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-blue-600'
            }`}
          >
            {lighting === 'daylight'
              ? isVi
                ? 'Đêm Điều Hành'
                : 'Executive Night'
              : isVi
                ? 'Ánh sáng Bắc Âu'
                : 'Atelier Daylight'}
          </button>

          <button
            type="button"
            data-testid="toggle-cutaway-btn"
            onClick={handleToggleCutaway}
            className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
              cutawayEnabled
                ? 'border-emerald-700 bg-emerald-700 text-white'
                : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-emerald-600'
            }`}
          >
            {isVi ? 'Mặt cắt Hầm Thuế' : 'Section Cutaway'}
          </button>

          <button
            type="button"
            data-testid="toggle-solver-compare-btn"
            onClick={handleTriggerSolverCompare}
            className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
              solverMode === 'net_to_gross'
                ? 'border-amber-600 bg-amber-600 text-white'
                : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-amber-600'
            }`}
          >
            {isVi ? 'Giải lương Net→Gross' : 'Net→Gross Solver'}
          </button>

          <button
            type="button"
            data-testid="stage-pause-btn"
            onClick={() => setPaused((p) => !p)}
            className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-bold text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            {paused ? (isVi ? 'Chạy' : 'Resume') : isVi ? 'Dừng' : 'Pause'}
          </button>
        </div>
      </div>

      {/* Wave 18 Executive Pavilion Living Cycle Bar (4 Interactive Phases + Auto-Cycle, Zero Emojis) */}
      <div
        data-testid="pavilion-living-cycle-bar"
        className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-1 font-mono-num text-[10px] font-extrabold tracking-wide text-amber-800 dark:text-amber-300">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: activePhaseSpec.accentHex }}
            />
            {isVi ? 'CHU KỲ TRỰC TIẾP' : 'EXECUTIVE CYCLE'}
          </span>

          <div
            role="group"
            aria-label={isVi ? 'Chọn pha hoạt động đài điều hành' : 'Executive pavilion activity phase'}
            className="flex flex-wrap items-center gap-1"
          >
            {PAVILION_ACTIVITY_PHASES.map((phase) => {
              const active = directorState.activePhase === phase.id;
              return (
                <button
                  key={phase.id}
                  type="button"
                  data-testid={`activity-phase-${phase.id}`}
                  aria-pressed={active}
                  onClick={() => handleSelectActivityPhase(phase.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                    active
                      ? 'text-white shadow-2xs'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: phase.accentHex,
                          borderColor: phase.accentHex,
                        }
                      : undefined
                  }
                >
                  <span
                    className={`font-mono-num text-[9.5px] font-extrabold ${
                      active ? 'opacity-90' : 'opacity-65'
                    }`}
                  >
                    {phase.stepCode}
                  </span>
                  <span>{isVi ? phase.labelVi : phase.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex min-w-0 items-center gap-2">
          <span
            data-testid="living-cycle-caption"
            className="hidden whitespace-nowrap text-[11px] font-medium text-[var(--ink-secondary)] xl:inline"
          >
            {isVi ? activePhaseSpec.summaryVi : activePhaseSpec.summaryEn}
          </span>
          <button
            type="button"
            data-testid="activity-autocycle-btn"
            aria-pressed={directorState.autoCycle}
            onClick={handleToggleAutoCycle}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10.5px] font-extrabold transition ${
              directorState.autoCycle
                ? 'border-emerald-600/50 bg-emerald-600/12 text-emerald-800 dark:text-emerald-300'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
            }`}
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              className="h-3 w-3 shrink-0"
              aria-hidden="true"
            >
              <path d="M13.2 6.2A5.5 5.5 0 0 0 3.7 4.4M2.8 9.8a5.5 5.5 0 0 0 9.5 1.8" />
              <path d="M13.5 3.2v3.1h-3.1M2.5 12.8V9.7h3.1" />
            </svg>
            <span>{isVi ? 'Tự Động' : 'Auto-Cycle'}</span>
          </button>
        </div>
      </div>

      {/* Main Above-the-Fold Grid: >= 67% 3D Canvas (>= 580px tall) + Crisp Right Control Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2.15fr)_minmax(340px,0.95fr)]">
        {/* Left: Persistent WebGL2 3D Viewport */}
        <div className="relative min-w-0 border-b border-[var(--border-subtle)] lg:border-r lg:border-b-0">
          <div
            ref={mountRef}
            data-testid="pavilion-webgl-canvas-host"
            className="h-[588px] w-full cursor-grab active:cursor-grabbing sm:h-[604px]"
            aria-label={
              isVi
                ? 'Đài Kiến Trúc 3D Thác Thuế Luật 109/2025, Thang ESOP 48 Tháng và Vòm EOR Toàn Cầu'
                : '3D Compensation Waterfall Monument, 48-Month ESOP Crystal Escalator and Global EOR Arch'
            }
          />

          {/* Top-Left Live Dynamic Architectural Callout Card (Zero Mobile Overlap, High Contrast) */}
          <div
            data-testid="pavilion-live-callout"
            className="pointer-events-none absolute top-3 left-3 max-w-[calc(100%-146px)] rounded-xl border px-3 py-2 shadow-sm sm:max-w-[420px]"
            style={{
              backgroundColor:
                lighting === 'daylight' ? 'rgba(255, 255, 255, 0.94)' : 'rgba(11, 18, 32, 0.92)',
              borderColor:
                lighting === 'daylight' ? 'rgba(203, 213, 225, 0.95)' : 'rgba(51, 65, 85, 0.95)',
              color: lighting === 'daylight' ? '#0f172a' : '#f8fafc',
            }}
          >
            <div
              className="font-mono-num text-[10px] font-extrabold tracking-wide"
              style={{ color: lighting === 'daylight' ? '#047857' : '#34d399' }}
            >
              {calloutSummary.badge}
            </div>
            <div className="font-mono-num mt-0.5 text-sm font-extrabold">
              {calloutSummary.headline}
            </div>
            <div
              className="mt-0.5 text-[11px] leading-snug"
              style={{ color: lighting === 'daylight' ? '#475569' : '#cbd5e1' }}
            >
              {calloutSummary.detail}
            </div>
            <div
              className="mt-1.5 flex items-center gap-1.5 border-t pt-1 font-mono-num text-[9.5px] font-extrabold tracking-wide"
              style={{
                borderColor:
                  lighting === 'daylight' ? 'rgba(203, 213, 225, 0.75)' : 'rgba(51, 65, 85, 0.8)',
                color: activePhaseSpec.accentHex,
              }}
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: activePhaseSpec.accentHex }}
              />
              <span>
                {activePhaseSpec.stepCode} · {isVi ? activePhaseSpec.badgeVi : activePhaseSpec.badgeEn}
              </span>
            </div>
            {tourState.active && (
              <div
                data-testid="guided-tour-waypoint-badge"
                className="mt-1 flex items-center gap-1.5 border-t pt-1 font-mono-num text-[9.5px] font-extrabold tracking-wide"
                style={{
                  borderColor:
                    lighting === 'daylight' ? 'rgba(203, 213, 225, 0.75)' : 'rgba(51, 65, 85, 0.8)',
                  color: lighting === 'daylight' ? '#1d4ed8' : '#60a5fa',
                }}
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                <span>
                  {isVi ? 'THAM QUAN' : 'TOUR'} {activeTourStop.stepCode}/04 ·{' '}
                  {isVi ? activeTourStop.labelVi : activeTourStop.labelEn}
                </span>
              </div>
            )}
          </div>

          {/* Top-Right Explicit Camera Zoom Controls (+ / - & Ctrl+Scroll Hint per Rule 12) */}
          <div
            className="absolute top-3 right-3 flex items-center gap-1 rounded-lg border px-1.5 py-1 text-[10px] font-bold shadow-xs"
            style={{
              backgroundColor:
                lighting === 'daylight' ? 'rgba(255, 255, 255, 0.94)' : 'rgba(11, 18, 32, 0.92)',
              borderColor:
                lighting === 'daylight' ? 'rgba(203, 213, 225, 0.95)' : 'rgba(51, 65, 85, 0.95)',
              color: lighting === 'daylight' ? '#334155' : '#e2e8f0',
            }}
          >
            <button
              type="button"
              data-testid="zoom-in-btn"
              aria-label={isVi ? 'Phóng to camera 3D' : 'Zoom in 3D camera'}
              onClick={() => setZoomScale((z) => Math.max(0.68, Math.round((z - 0.1) * 100) / 100))}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-slate-300/70 font-mono-num text-xs font-extrabold hover:border-blue-600"
            >
              +
            </button>
            <button
              type="button"
              data-testid="zoom-out-btn"
              aria-label={isVi ? 'Thu nhỏ camera 3D' : 'Zoom out 3D camera'}
              onClick={() => setZoomScale((z) => Math.min(1.45, Math.round((z + 0.1) * 100) / 100))}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-slate-300/70 font-mono-num text-xs font-extrabold hover:border-blue-600"
            >
              −
            </button>
            <button
              type="button"
              data-testid="camera-reset-btn"
              onClick={() => {
                stopActiveTourIfRunning();
                setZoomScale(1.0);
                setCutawayEnabled(false);
                setCameraPreset('pavilion_overview');
              }}
              className="cursor-pointer rounded px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold hover:underline"
              style={{ color: lighting === 'daylight' ? '#1d4ed8' : '#60a5fa' }}
            >
              {isVi ? 'Đặt lại' : 'Reset'}
            </button>
            <span className="hidden pl-1 font-mono-num text-[9.5px] opacity-75 sm:inline">
              {isVi ? 'Ctrl+Cuộn' : 'Ctrl+Scroll'}
            </span>
          </div>

          {/* Bottom-Left Camera Zone & Corridor Quick-Jump Bar */}
          <div className="absolute right-3 bottom-3 left-3 flex flex-wrap items-center justify-between gap-2">
            <div
              className="flex flex-wrap items-center gap-1 rounded-xl border p-1 shadow-xs"
              style={{
                backgroundColor:
                  lighting === 'daylight' ? 'rgba(255, 255, 255, 0.94)' : 'rgba(11, 18, 32, 0.92)',
                borderColor:
                  lighting === 'daylight' ? 'rgba(203, 213, 225, 0.95)' : 'rgba(51, 65, 85, 0.95)',
              }}
            >
              {(
                [
                  { id: 'pavilion_overview', en: 'Overview', vi: 'Toàn cảnh' },
                  { id: 'tax_waterfall_macro', en: '5 vs 7 Tiers', vi: 'Thác thuế 5/7' },
                  { id: 'esop_escalator', en: '48M ESOP', vi: 'Thang ESOP' },
                  { id: 'eor_corridor_arch', en: 'EOR Arch', vi: 'Vòm EOR' },
                ] as const
              ).map((cam) => {
                const active = cameraPreset === cam.id;
                return (
                  <button
                    key={cam.id}
                    type="button"
                    data-testid={`cam-preset-${cam.id}`}
                    onClick={() => {
                      stopActiveTourIfRunning();
                      setCameraPreset(cam.id);
                      if (cam.id !== 'pavilion_overview') setCutawayEnabled(false);
                    }}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      active
                        ? 'bg-blue-700 text-white'
                        : lighting === 'daylight'
                          ? 'text-slate-700 hover:bg-slate-100'
                          : 'text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    {isVi ? cam.vi : cam.en}
                  </button>
                );
              })}
            </div>

            {/* 5 Corridor Arch Hub Pills (VN / SG / US / EU / UK) */}
            <div
              className="flex items-center gap-1 rounded-xl border p-1 shadow-xs"
              style={{
                backgroundColor:
                  lighting === 'daylight' ? 'rgba(255, 255, 255, 0.94)' : 'rgba(11, 18, 32, 0.92)',
                borderColor:
                  lighting === 'daylight' ? 'rgba(203, 213, 225, 0.95)' : 'rgba(51, 65, 85, 0.95)',
              }}
            >
              {ARCH_HUBS.map((h) => {
                const selected = activeHub === h.code;
                return (
                  <button
                    key={h.code}
                    type="button"
                    data-testid={`hub-pill-${h.code}`}
                    onClick={() => {
                      startTransition(() => {
                        setActiveHub(h.code);
                        setSelectedArtifact({
                          kind: 'eor_hub',
                          index: ARCH_HUBS.findIndex((x) => x.code === h.code),
                          hubCode: h.code,
                        });
                      });
                      audioFoleyRef.current?.triggerCue('payroll_run');
                    }}
                    className={`font-mono-num cursor-pointer rounded-md px-2 py-1 text-[10px] font-extrabold transition ${
                      selected
                        ? 'bg-emerald-600 text-white'
                        : lighting === 'daylight'
                          ? 'text-slate-700 hover:bg-slate-100'
                          : 'text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    {h.displayTag}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Sculpted Compensation, ESOP & Global EOR Live Control Console */}
        <div className="flex min-w-0 flex-col justify-between gap-3 bg-[var(--bg-surface)] p-4">
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--bg-elevated)] p-1">
              <button
                type="button"
                onClick={() => {
                  startTransition(() => setSolverMode('gross_to_net'));
                  audioFoleyRef.current?.triggerCue('payroll_run');
                }}
                className={`cursor-pointer rounded-lg py-1.5 text-xs font-bold transition ${
                  solverMode === 'gross_to_net'
                    ? 'bg-blue-700 text-white shadow-2xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Gross → Net
              </button>
              <button
                type="button"
                onClick={() => {
                  startTransition(() => setSolverMode('net_to_gross'));
                  audioFoleyRef.current?.triggerCue('payroll_run');
                }}
                className={`cursor-pointer rounded-lg py-1.5 text-xs font-bold transition ${
                  solverMode === 'net_to_gross'
                    ? 'bg-blue-700 text-white shadow-2xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Net → Gross
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <label htmlFor="pavilion-salary-range" className="font-bold text-[var(--ink-secondary)]">
                  {solverMode === 'gross_to_net'
                    ? isVi
                      ? 'Lương Gross tháng'
                      : 'Monthly Gross'
                    : isVi
                      ? 'Thực lĩnh Net mục tiêu'
                      : 'Target Monthly Net'}
                </label>
                <span className="font-mono-num font-extrabold text-blue-700 dark:text-blue-400">
                  {fmtCompactMoney(salaryVnd, currency, lang)}
                </span>
              </div>
              <input
                id="pavilion-salary-range"
                data-testid="pavilion-salary-slider"
                type="range"
                min={15_000_000}
                max={180_000_000}
                step={1_000_000}
                value={salaryVnd}
                onChange={(e) => handleSalarySelect(Number(e.target.value))}
                className="coda-slider mt-2 w-full"
              />
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {[25_000_000, 48_500_000, 68_000_000, 120_000_000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleSalarySelect(preset, true)}
                    className={`font-mono-num cursor-pointer rounded-lg border py-1 text-[10.5px] font-bold transition ${
                      salaryVnd === preset
                        ? 'border-blue-600 bg-blue-600/12 text-blue-700 dark:text-blue-300'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {preset / 1_000_000}
                    {isVi ? 'tr' : 'M'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <span className="block text-[11px] font-bold text-[var(--ink-secondary)]">
                  {isVi ? 'Vùng NĐ 293/2025' : 'Wage Region'}
                </span>
                <div className="mt-1 grid grid-cols-4 gap-1">
                  {(['I', 'II', 'III', 'IV'] as RegionCode[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      data-testid={`pavilion-region-${r}`}
                      onClick={() => {
                        setRegion(r);
                        onSyncSalary?.(payroll.grossSalary, r, dependents);
                      }}
                      className={`font-mono-num cursor-pointer rounded-md border py-1 text-[10.5px] font-extrabold transition ${
                        region === r
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-bold text-[var(--ink-secondary)]">
                  {isVi ? 'Người phụ thuộc' : 'Dependents'}
                </span>
                <div className="mt-1 flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5">
                  <button
                    type="button"
                    aria-label={isVi ? 'Giảm người phụ thuộc' : 'Decrease dependents'}
                    onClick={() => setDependents((d) => Math.max(0, d - 1))}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded bg-[var(--bg-surface)] font-mono-num text-xs font-extrabold"
                  >
                    −
                  </button>
                  <span className="font-mono-num text-xs font-extrabold">{dependents}</span>
                  <button
                    type="button"
                    aria-label={isVi ? 'Tăng người phụ thuộc' : 'Increase dependents'}
                    onClick={() => setDependents((d) => Math.min(8, d + 1))}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded bg-[var(--bg-surface)] font-mono-num text-xs font-extrabold"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 p-2.5">
              <div>
                <span className="block text-[10px] font-semibold text-[var(--ink-muted)]">
                  {isVi ? 'Thực lĩnh Net 2026' : '2026 Net Take-Home'}
                </span>
                <span className="font-mono-num text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
                  {fmtCompactMoney(payroll.net2026, currency, lang)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-semibold text-[var(--ink-muted)]">
                  {isVi ? 'Tiết kiệm vs 2025' : 'Law 109 PIT Saved'}
                </span>
                <span className="font-mono-num text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
                  +{fmtCompactMoney(payroll.monthlyTaxSaving, currency, lang)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-semibold text-[var(--ink-muted)]">
                  {isVi ? 'Thuế TNCN (5 Bậc)' : '5-Tier PIT 2026'}
                </span>
                <span className="font-mono-num text-xs font-bold text-blue-700 dark:text-blue-400">
                  {fmtCompactMoney(payroll.pit2026, currency, lang)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-semibold text-[var(--ink-muted)]">
                  {isVi ? 'Chi phí DN (+23.5%)' : 'Employer (+23.5%)'}
                </span>
                <span className="font-mono-num text-xs font-bold text-amber-700 dark:text-amber-400">
                  {fmtCompactMoney(payroll.employer.totalEmployerCost, currency, lang)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 font-mono-num text-[10px] text-[var(--ink-secondary)]">
              <span>
                {isVi ? 'Trần BHXH/YT:' : 'BHXH/YT Cap:'}{' '}
                {(BHXH_BHYT_CEILING_2026 / 1_000_000).toFixed(1)}
                {isVi ? 'tr' : 'M'}
              </span>
              <span>
                {isVi ? `Trần BHTN ${region}:` : `BHTN ${region}:`}{' '}
                {(getBhtnCeiling(region) / 1_000_000).toFixed(1)}
                {isVi ? 'tr' : 'M'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <div className="rounded-xl border border-[var(--border-subtle)] p-2">
                <div className="flex items-center justify-between text-[10.5px] font-bold text-[var(--ink-secondary)]">
                  <span>{isVi ? 'ESOP 48 Tháng' : '48M ESOP'}</span>
                  <span className="font-mono-num text-emerald-700 dark:text-emerald-400">
                    ${Math.round(esopPillars.totalVnNetExercisedPayoutUsd / 1000)}k
                  </span>
                </div>
                <div className="mt-1.5 grid grid-cols-3 gap-1">
                  {([3, 5, 10] as EsopExitMultiple[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      data-testid={`esop-mult-${m}`}
                      onClick={() => {
                        startTransition(() => {
                          setEsopMultiple(m);
                          setSelectedArtifact({ kind: 'esop_month', index: selectedEsopMonth });
                        });
                        audioFoleyRef.current?.triggerCue('vesting_cliff');
                      }}
                      className={`font-mono-num cursor-pointer rounded py-1 text-[10px] font-extrabold transition ${
                        esopMultiple === m
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {m}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] p-2">
                <div className="flex items-center justify-between text-[10.5px] font-bold text-[var(--ink-secondary)]">
                  <span>{isVi ? `Hành lang ${activeHub}` : `${activeHub} Corridor`}</span>
                  <span className="font-mono-num text-blue-700 dark:text-blue-400">
                    -{corridorEcon.savingsVsUsOnshorePct.toFixed(0)}%
                  </span>
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    data-testid="eor-mode-b2b"
                    onClick={() => {
                      startTransition(() => setEorMode('direct_b2b'));
                      audioFoleyRef.current?.triggerCue('payroll_run');
                    }}
                    className={`cursor-pointer rounded py-1 text-[10px] font-extrabold transition ${
                      eorMode === 'direct_b2b'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    B2B 0%
                  </button>
                  <button
                    type="button"
                    data-testid="eor-mode-eor"
                    onClick={() => {
                      startTransition(() => setEorMode('eor'));
                      audioFoleyRef.current?.triggerCue('payroll_run');
                    }}
                    className={`cursor-pointer rounded py-1 text-[10px] font-extrabold transition ${
                      eorMode === 'eor'
                        ? 'bg-amber-600 text-white'
                        : 'bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    EOR
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5 text-[11px]">
            <span className="font-medium text-[var(--ink-muted)]">
              {isVi ? 'Nhấn cột 3D bất kỳ để bóc tách' : 'Click any 3D slab or hub'}
            </span>
            {onSelectWorkspaceTab && (
              <button
                type="button"
                onClick={() => onSelectWorkspaceTab('global')}
                className="cursor-pointer font-bold text-blue-700 hover:underline dark:text-blue-400"
              >
                {isVi ? 'Mở EOR & ESOP →' : 'Open EOR Lab →'}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
