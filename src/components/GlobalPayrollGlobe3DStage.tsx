import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  buildAllHqCorridors,
  computeCorridorEconomics,
  computeEsop3dPillars,
  computeGlobeTargetRotation,
  DEFAULT_GLOBE_RADIUS,
  getGlobalHubNodes,
  GLOBAL_ENGINEERING_HUBS,
  HUB_ORDER,
  sampleCorridorPoint,
  type EsopExitMultiple,
  type GlobalHubId,
  type GlobeCameraMode,
  type PayrollEngagementMode,
} from '../engines/globalPayroll3dEngine';
import {
  STUDIO_EVENTS,
  clampFrameDelta,
  createFpsTelemetryTracker,
  createRafLifecycleController,
  resolveMotionScale,
  smoothExpAlpha,
} from '../engines/studioRuntime';
import type { Currency, Lang } from '../i18n/translations';
import { Cube3dIcon, GlobeIcon, ShieldCheckIcon } from './Icons';

interface GlobalPayrollGlobe3DStageProps {
  lang: Lang;
  currency: Currency;
  onJumpToGlobalLab?: () => void;
}

const CAMERA_PRESETS: Record<
  GlobeCameraMode,
  { pos: [number, number, number]; target: [number, number, number]; labelEn: string; labelVi: string }
> = {
  global_corridors: {
    pos: [0.4, 1.35, 5.2],
    target: [0.35, -0.05, 0],
    labelEn: 'GLOBAL CORRIDORS',
    labelVi: 'HÀNH LANG TOÀN CẦU',
  },
  vietnam_law_2026: {
    pos: [-0.85, 0.9, 3.85],
    target: [-0.45, 0.05, 0],
    labelEn: 'VIETNAM LAW 2026',
    labelVi: 'LUẬT VN 109/2025',
  },
  esop_48m_monolith: {
    pos: [3.2, 1.85, 4.15],
    target: [2.2, 0.45, 0],
    labelEn: 'ESOP 48M MONOLITH',
    labelVi: 'THÁP ESOP 48 THÁNG',
  },
};

function fmtUsd(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

function fmtVndShort(amount: number): string {
  if (Math.abs(amount) >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toFixed(2)}B ₫`;
  }
  return `${Math.round(amount / 1_000_000).toLocaleString('en-US')}M ₫`;
}

export default function GlobalPayrollGlobe3DStage({
  lang,
  currency,
  onJumpToGlobalLab,
}: GlobalPayrollGlobe3DStageProps) {
  const [activeHub, setActiveHub] = useState<GlobalHubId>('VN');
  const [mode, setMode] = useState<PayrollEngagementMode>('direct_b2b');
  const [headcount, setHeadcount] = useState<number>(8);
  const [exitMultiple, setExitMultiple] = useState<EsopExitMultiple>(5);
  const [cameraMode, setCameraMode] = useState<GlobeCameraMode>('global_corridors');
  const [simPaused, setSimPaused] = useState(false);

  const stageRootRef = useRef<HTMLElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const simPausedRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const fpsTextRef = useRef<HTMLSpanElement | null>(null);
  const fpsDotRef = useRef<HTMLSpanElement | null>(null);
  const resetOrbitRef = useRef<(() => void) | null>(null);
  const stateRef = useRef({
    activeHub,
    mode,
    exitMultiple,
    cameraMode,
    esopPillars: computeEsop3dPillars(40_000, 1.5, 5),
    corridorEconomics: computeCorridorEconomics('VN', 'direct_b2b', 8),
  });

  const economics = useMemo(
    () => computeCorridorEconomics(activeHub, mode, headcount),
    [activeHub, mode, headcount]
  );

  const esop = useMemo(
    () => computeEsop3dPillars(40_000, 1.5, exitMultiple),
    [exitMultiple]
  );

  useEffect(() => {
    stateRef.current = {
      activeHub,
      mode,
      exitMultiple,
      cameraMode,
      esopPillars: esop,
      corridorEconomics: economics,
    };
  }, [activeHub, mode, exitMultiple, cameraMode, esop, economics]);

  useEffect(() => {
    simPausedRef.current = simPaused;
    if (fpsTextRef.current && simPaused) {
      fpsTextRef.current.textContent = lang === 'vi' ? 'TẠM DỪNG' : 'PAUSED';
    }
    if (fpsDotRef.current) {
      fpsDotRef.current.style.backgroundColor = simPaused ? '#f59e0b' : '#10b981';
    }
  }, [simPaused, lang]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(320, container.clientWidth || 720);
    const height = Math.max(320, container.clientHeight || 420);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f4f7fc');
    scene.fog = new THREE.Fog('#f4f7fc', 11, 24);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
    camera.position.set(0.4, 1.35, 5.2);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.replaceChildren();
    container.appendChild(renderer.domElement);

    // Architectural daylight studio lighting
    const hemiLight = new THREE.HemisphereLight('#ffffff', '#cbd5e1', 1.35);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff8eb', 1.55);
    keyLight.position.set(6, 9, 7);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#93c5fd', 0.9);
    rimLight.position.set(-7, 4, -5);
    scene.add(rimLight);

    // Subtle studio architectural grid floor
    const grid = new THREE.GridHelper(18, 36, '#cbd5e1', '#e2e8f0');
    grid.position.y = -1.68;
    scene.add(grid);

    // Left-of-center Globe Assembly
    const globePivot = new THREE.Group();
    globePivot.position.set(-0.75, 0.02, 0);
    scene.add(globePivot);

    // Frosted porcelain-glass globe sphere
    const globeGeo = new THREE.SphereGeometry(DEFAULT_GLOBE_RADIUS, 48, 36);
    const globeMat = new THREE.MeshPhysicalMaterial({
      color: '#e8eff9',
      roughness: 0.24,
      metalness: 0.08,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    });
    const globeMesh = new THREE.Mesh(globeGeo, globeMat);
    globePivot.add(globeMesh);

    // Architectural latitude/longitude wireframe overlay
    const wireGeo = new THREE.SphereGeometry(DEFAULT_GLOBE_RADIUS * 1.006, 24, 16);
    const wireMat = new THREE.MeshBasicMaterial({
      color: '#94a3b8',
      wireframe: true,
      transparent: true,
      opacity: 0.22,
    });
    globePivot.add(new THREE.Mesh(wireGeo, wireMat));

    // Equatorial telemetry ring
    const eqRingGeo = new THREE.TorusGeometry(DEFAULT_GLOBE_RADIUS * 1.15, 0.008, 12, 96);
    const eqRingMat = new THREE.MeshBasicMaterial({
      color: '#2563eb',
      transparent: true,
      opacity: 0.25,
    });
    const eqRing = new THREE.Mesh(eqRingGeo, eqRingMat);
    eqRing.rotation.x = Math.PI / 2;
    globePivot.add(eqRing);

    // 6 Clickable Global Hub Pins
    const hubNodes = getGlobalHubNodes(DEFAULT_GLOBE_RADIUS);
    const hubPinMeshes: THREE.Mesh[] = [];
    const hubRingMap = new Map<GlobalHubId, THREE.Mesh>();

    const pinGeo = new THREE.SphereGeometry(0.068, 18, 18);
    const haloGeo = new THREE.RingGeometry(0.085, 0.125, 24);

    for (const node of hubNodes) {
      const pinMat = new THREE.MeshStandardMaterial({
        color: node.accentHex,
        emissive: node.accentHex,
        emissiveIntensity: node.id === 'VN' ? 0.65 : 0.25,
        roughness: 0.22,
        metalness: 0.35,
      });
      const pin = new THREE.Mesh(pinGeo, pinMat);
      pin.position.set(node.position3D.x, node.position3D.y, node.position3D.z);
      pin.userData = { hubId: node.id };
      globePivot.add(pin);
      hubPinMeshes.push(pin);

      const haloMat = new THREE.MeshBasicMaterial({
        color: node.accentHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      const nVec = new THREE.Vector3(node.normal3D.x, node.normal3D.y, node.normal3D.z);
      halo.position.copy(nVec.clone().multiplyScalar(DEFAULT_GLOBE_RADIUS + 0.02));
      halo.lookAt(nVec.clone().multiplyScalar(DEFAULT_GLOBE_RADIUS + 1));
      globePivot.add(halo);
      hubRingMap.set(node.id, halo);
    }

    // 5 Great-Circle Corridors from US HQ to VN, SG, DE, UK, JP
    const corridors = buildAllHqCorridors(DEFAULT_GLOBE_RADIUS, 44);
    const corridorMaterials = new Map<
      GlobalHubId,
      { coreMat: THREE.MeshStandardMaterial; sheathMat: THREE.MeshBasicMaterial; sheathMesh: THREE.Mesh }
    >();

    for (const c of corridors) {
      const curvePts = c.points.map((p) => new THREE.Vector3(p.x, p.y, p.z));
      const curve = new THREE.CatmullRomCurve3(curvePts);

      const coreGeo = new THREE.TubeGeometry(curve, 44, 0.016, 8, false);
      const coreMat = new THREE.MeshStandardMaterial({
        color: GLOBAL_ENGINEERING_HUBS[c.toHubId].accentHex,
        emissive: GLOBAL_ENGINEERING_HUBS[c.toHubId].accentHex,
        emissiveIntensity: 0.35,
        roughness: 0.3,
      });
      globePivot.add(new THREE.Mesh(coreGeo, coreMat));

      const sheathGeo = new THREE.TubeGeometry(curve, 44, 0.036, 8, false);
      const sheathMat = new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sheathMesh = new THREE.Mesh(sheathGeo, sheathMat);
      globePivot.add(sheathMesh);

      corridorMaterials.set(c.toHubId, { coreMat, sheathMat, sheathMesh });
    }

    // Instanced Payroll Packets streaming along all 5 corridors (240 packets!)
    const PACKETS_PER_CORRIDOR = 48;
    const TOTAL_PACKETS = corridors.length * PACKETS_PER_CORRIDOR;
    const packetGeo = new THREE.SphereGeometry(0.022, 8, 8);
    const packetMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const packetMesh = new THREE.InstancedMesh(packetGeo, packetMat, TOTAL_PACKETS);
    globePivot.add(packetMesh);

    const packetOffsets = new Float32Array(TOTAL_PACKETS);
    for (let i = 0; i < TOTAL_PACKETS; i += 1) {
      packetOffsets[i] = (i % PACKETS_PER_CORRIDOR) / PACKETS_PER_CORRIDOR;
    }

    // Right-hand 48-Month ESOP Crystal Monolith Pedestal
    const esopGroup = new THREE.Group();
    esopGroup.position.set(2.15, -1.35, 0.15);
    scene.add(esopGroup);

    const plinthGeo = new THREE.BoxGeometry(2.1, 0.14, 0.92);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.35,
      metalness: 0.4,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.07;
    esopGroup.add(plinth);

    const pillarMeshes: Array<{
      strike: THREE.Mesh;
      tax: THREE.Mesh;
      net: THREE.Mesh;
      currentStrikeH: number;
      currentTaxH: number;
      currentNetH: number;
    }> = [];

    const unitBox = new THREE.BoxGeometry(0.36, 1, 0.36);
    const strikeMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.4, metalness: 0.2 });
    const taxMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.25, metalness: 0.35 });
    const netMat = new THREE.MeshPhysicalMaterial({
      color: '#059669',
      emissive: '#059669',
      emissiveIntensity: 0.22,
      roughness: 0.15,
      metalness: 0.12,
      clearcoat: 0.85,
    });

    for (let idx = 0; idx < 4; idx += 1) {
      const x = -0.69 + idx * 0.46;
      const strikeMesh = new THREE.Mesh(unitBox, strikeMat);
      const taxMesh = new THREE.Mesh(unitBox, taxMat);
      const netMesh = new THREE.Mesh(unitBox, netMat);
      strikeMesh.position.x = x;
      taxMesh.position.x = x;
      netMesh.position.x = x;
      esopGroup.add(strikeMesh, taxMesh, netMesh);
      pillarMeshes.push({
        strike: strikeMesh,
        tax: taxMesh,
        net: netMesh,
        currentStrikeH: 0.12,
        currentTaxH: 0.12,
        currentNetH: 0.3,
      });
    }

    // Drag-to-orbit + click raycast on hubs
    let isDragging = false;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let userDragRotY = 0;
    let userDragRotX = 0;
    let lastX = 0;
    let lastY = 0;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      userDragRotY += dx * 0.008;
      userDragRotX = Math.max(-0.85, Math.min(0.85, userDragRotX + dy * 0.006));
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      isDragging = false;
      if (dist < 6) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(hubPinMeshes, false);
        if (hits.length > 0) {
          const hitHub = hits[0].object.userData?.hubId as GlobalHubId | undefined;
          if (hitHub) {
            userDragRotX = 0;
            userDragRotY = 0;
            setActiveHub(hitHub);
          }
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(300, Math.floor(entry.contentRect.width));
        const h = Math.max(300, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    const dummy = new THREE.Object3D();
    const colorEmerald = new THREE.Color('#10b981');
    const colorAmber = new THREE.Color('#f59e0b');
    const colorBlue = new THREE.Color('#2563eb');
    const camTarget = new THREE.Vector3(0.35, -0.05, 0);
    const desiredCamPos = new THREE.Vector3();
    const desiredCamTarget = new THREE.Vector3();

    let rafId = 0;
    let lastTime = performance.now();
    let simElapsedSec = 0;
    const lifecycle = createRafLifecycleController(!document.hidden, true);
    const fpsTracker = createFpsTelemetryTracker(500);

    // Respect OS prefers-reduced-motion dynamically
    const motionMql =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    reducedMotionRef.current = motionMql ? motionMql.matches : false;
    const handleReducedMotionChange = (ev: MediaQueryListEvent) => {
      reducedMotionRef.current = ev.matches;
    };
    motionMql?.addEventListener?.('change', handleReducedMotionChange);

    // Wire VIP Pro Studio Play/Pause (Space) & Reset Camera (R) hotkeys
    resetOrbitRef.current = () => {
      userDragRotX = 0;
      userDragRotY = 0;
      setCameraMode('global_corridors');
    };
    const handleStudioToggleSim = () => {
      setSimPaused((prev) => !prev);
    };
    const handleStudioResetCam = () => {
      resetOrbitRef.current?.();
    };
    window.addEventListener(STUDIO_EVENTS.toggleSim, handleStudioToggleSim);
    window.addEventListener(STUDIO_EVENTS.resetCamera, handleStudioResetCam);

    const animate = (now: number) => {
      if (!lifecycle.shouldRun()) {
        rafId = 0;
        return;
      }
      rafId = window.requestAnimationFrame(animate);
      const rawFrameMs = now - lastTime;
      const dt = clampFrameDelta(now, lastTime, 0.05);
      lastTime = now;
      const motionScale = resolveMotionScale(reducedMotionRef.current, simPausedRef.current);
      const simDt = dt * motionScale;
      simElapsedSec += simDt;

      // Throttled 500ms Live FPS / Frame-Time update via DOM ref (zero 60Hz React re-renders)
      const fpsSnap = fpsTracker.recordFrame(rawFrameMs, now);
      if (fpsSnap && fpsTextRef.current && !simPausedRef.current) {
        fpsTextRef.current.textContent = reducedMotionRef.current
          ? `${fpsSnap.label} · RM`
          : fpsSnap.label;
      }

      const cur = stateRef.current;
      const hubMeta = GLOBAL_ENGINEERING_HUBS[cur.activeHub];
      const baseRot = computeGlobeTargetRotation(hubMeta.lat, hubMeta.lon);

      const rotAlpha = smoothExpAlpha(4.8, dt);
      const camAlpha = smoothExpAlpha(4.6, dt);
      const pillarAlpha = smoothExpAlpha(6.2, dt);

      const targetRotY = baseRot.rotY + userDragRotY;
      const targetRotX = Math.max(-0.9, Math.min(0.9, baseRot.rotX * 0.65 + userDragRotX));
      globePivot.rotation.y += (targetRotY - globePivot.rotation.y) * rotAlpha;
      globePivot.rotation.x += (targetRotX - globePivot.rotation.x) * rotAlpha;

      // Update camera preset smoothly (frame-rate-independent exponential lerp)
      const preset = CAMERA_PRESETS[cur.cameraMode];
      desiredCamPos.set(...preset.pos);
      desiredCamTarget.set(...preset.target);
      camera.position.lerp(desiredCamPos, camAlpha);
      camTarget.lerp(desiredCamTarget, camAlpha);
      camera.lookAt(camTarget);

      // Pulse hub halos
      const pulse = 1 + Math.sin(simElapsedSec * 5) * (reducedMotionRef.current ? 0.04 : 0.16);
      for (const [id, halo] of hubRingMap.entries()) {
        const isSelected = id === cur.activeHub;
        const scale = isSelected ? pulse * 1.45 : 0.92;
        halo.scale.set(scale, scale, 1);
      }

      // Update corridor sheaths for EOR vs Direct B2B
      const isEor = cur.mode === 'eor';
      for (const [hubId, mats] of corridorMaterials.entries()) {
        const isSelected = hubId === cur.activeHub;
        mats.coreMat.emissiveIntensity = isSelected ? 0.85 : 0.2;
        mats.sheathMat.opacity = isEor ? (isSelected ? 0.45 : 0.16) : 0;
      }

      // Animate 240 instanced payroll packets
      const speed = cur.corridorEconomics.visuals.packetVelocity * 0.26;
      let idx = 0;
      for (let ci = 0; ci < corridors.length; ci += 1) {
        const corridor = corridors[ci];
        const isSelected = corridor.toHubId === cur.activeHub;
        for (let pi = 0; pi < PACKETS_PER_CORRIDOR; pi += 1) {
          packetOffsets[idx] = (packetOffsets[idx] + simDt * speed * (isSelected ? 1.25 : 0.72)) % 1;
          const pt = sampleCorridorPoint(corridor.points, packetOffsets[idx]);
          dummy.position.set(pt.x, pt.y, pt.z);
          const sc = isSelected ? 1.25 : 0.68;
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          packetMesh.setMatrixAt(idx, dummy.matrix);

          const ratio = pi / PACKETS_PER_CORRIDOR;
          if (isEor && ratio < cur.corridorEconomics.visuals.eorOverheadRatio) {
            packetMesh.setColorAt(idx, colorAmber);
          } else if (ratio < cur.corridorEconomics.visuals.eorOverheadRatio + cur.corridorEconomics.visuals.statutoryTaxRatio) {
            packetMesh.setColorAt(idx, colorBlue);
          } else {
            packetMesh.setColorAt(idx, colorEmerald);
          }
          idx += 1;
        }
      }
      packetMesh.instanceMatrix.needsUpdate = true;
      if (packetMesh.instanceColor) packetMesh.instanceColor.needsUpdate = true;

      // Animate 4 ESOP Crystal Pillars
      const pillars = cur.esopPillars.pillars;
      for (let i = 0; i < 4; i += 1) {
        const target = pillars[i];
        const pm = pillarMeshes[i];
        pm.currentStrikeH += (target.strikeSegmentHeight3D - pm.currentStrikeH) * pillarAlpha;
        pm.currentTaxH += (target.taxSegmentHeight3D - pm.currentTaxH) * pillarAlpha;
        pm.currentNetH += (target.netSegmentHeight3D - pm.currentNetH) * pillarAlpha;

        pm.strike.scale.y = Math.max(0.02, pm.currentStrikeH);
        pm.strike.position.y = pm.strike.scale.y / 2;

        pm.tax.scale.y = Math.max(0.02, pm.currentTaxH);
        pm.tax.position.y = pm.strike.scale.y + pm.tax.scale.y / 2;

        pm.net.scale.y = Math.max(0.02, pm.currentNetH);
        pm.net.position.y = pm.strike.scale.y + pm.tax.scale.y + pm.net.scale.y / 2;
      }

      renderer.render(scene, camera);
    };

    const startLoop = () => {
      if (!lifecycle.shouldRun() || rafId !== 0) return;
      lastTime = performance.now();
      fpsTracker.reset(lastTime);
      rafId = window.requestAnimationFrame(animate);
    };

    const stopLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (fpsTextRef.current && !lifecycle.shouldRun()) {
        fpsTextRef.current.textContent = 'IDLE · 0% GPU';
      }
    };

    const syncLoopState = () => {
      if (lifecycle.shouldRun()) {
        startLoop();
      } else {
        stopLoop();
      }
    };

    const handleVisibilityChange = () => {
      lifecycle.setTabVisible(!document.hidden);
      syncLoopState();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          lifecycle.setInViewport(entry.isIntersecting);
          syncLoopState();
        },
        { threshold: 0.05 }
      );
      intersectionObserver.observe(stageRootRef.current ?? container);
    }

    syncLoopState();

    return () => {
      lifecycle.markDisposed();
      stopLoop();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      intersectionObserver?.disconnect();
      motionMql?.removeEventListener?.('change', handleReducedMotionChange);
      window.removeEventListener(STUDIO_EVENTS.toggleSim, handleStudioToggleSim);
      window.removeEventListener(STUDIO_EVENTS.resetCamera, handleStudioResetCam);
      resetOrbitRef.current = null;
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      scene.traverse((obj) => {
        if (
          obj instanceof THREE.Mesh ||
          obj instanceof THREE.Line ||
          obj instanceof THREE.Points
        ) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      globeGeo.dispose();
      globeMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      eqRingGeo.dispose();
      eqRingMat.dispose();
      pinGeo.dispose();
      haloGeo.dispose();
      packetGeo.dispose();
      packetMat.dispose();
      plinthGeo.dispose();
      plinthMat.dispose();
      unitBox.dispose();
      strikeMat.dispose();
      taxMat.dispose();
      netMat.dispose();
      renderer.dispose();
    };
  }, []);

  const formatMoney = (usd: number, vnd: number) =>
    currency === 'USD' ? fmtUsd(usd) : fmtVndShort(vnd);

  return (
    <section
      ref={stageRootRef}
      data-testid="codahr-3d-globe-stage"
      className="mb-6 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm"
    >
      {/* Stage Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-700/10 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
            <GlobeIcon className="h-4 w-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-base">
                {lang === 'vi'
                  ? '3D Global Payroll Globe & Tháp ESOP 48 Tháng'
                  : '3D Global Payroll Globe & 48M ESOP Monolith'}
              </h2>
              <span className="rounded bg-emerald-600/12 px-2 py-0.5 font-mono-num text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                THREE.JS 60FPS · v5.0
              </span>

              {/* Wave 9 Throttled 500ms Live FPS / Frame-Time Telemetry Pill (Zero 60Hz Re-renders) */}
              <div
                data-testid="stage-fps-pill"
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono-num text-[9.5px] font-bold text-[var(--ink-secondary)]"
                title={lang === 'vi' ? 'Space: Dừng/Chạy · R: Đặt lại Camera' : 'Space: Pause/Play · R: Reset Camera'}
              >
                <span
                  ref={fpsDotRef}
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: simPaused ? '#f59e0b' : '#10b981' }}
                />
                <span ref={fpsTextRef}>60 FPS · 16.7ms</span>
                <button
                  type="button"
                  data-testid="stage-toggle-sim"
                  onClick={() => setSimPaused((p) => !p)}
                  aria-label={simPaused ? 'Resume 3D globe' : 'Pause 3D globe'}
                  className="ml-0.5 cursor-pointer rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1 text-[8.5px] font-extrabold uppercase text-[var(--ink-primary)] transition hover:border-blue-600"
                >
                  {simPaused ? (lang === 'vi' ? 'Chạy' : 'Play') : (lang === 'vi' ? 'Dừng' : 'Pause')}
                </button>
                <button
                  type="button"
                  data-testid="stage-reset-camera"
                  onClick={() => resetOrbitRef.current?.()}
                  aria-label={lang === 'vi' ? 'Đặt lại camera 3D (R)' : 'Reset 3D camera (R)'}
                  className="cursor-pointer rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1 text-[8.5px] font-extrabold uppercase text-blue-700 transition hover:border-blue-600 dark:text-blue-300"
                >
                  R
                </button>
              </div>
            </div>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {lang === 'vi'
                ? 'Kéo xoay địa cầu, nhấn chọn hub (VN/SG/US/DE/UK/JP), so sánh EOR vs Direct B2B & thử bội số Exit ESOP 3x–10x'
                : 'Drag to orbit globe, click hubs (VN/SG/US/DE/UK/JP), toggle EOR vs Direct B2B & test 3x–10x ESOP exits'}
            </p>
          </div>
        </div>

        {/* Camera Preset Switcher */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(['global_corridors', 'vietnam_law_2026', 'esop_48m_monolith'] as GlobeCameraMode[]).map(
            (presetId) => {
              const p = CAMERA_PRESETS[presetId];
              const active = cameraMode === presetId;
              return (
                <button
                  key={presetId}
                  type="button"
                  data-testid={`globe-cam-${presetId}`}
                  onClick={() => {
                    setCameraMode(presetId);
                    if (presetId === 'vietnam_law_2026') setActiveHub('VN');
                  }}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1 font-mono-num text-[10px] font-bold transition ${
                    active
                      ? 'border-blue-700 bg-blue-700 text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:border-blue-500'
                  }`}
                >
                  {lang === 'vi' ? p.labelVi : p.labelEn}
                </button>
              );
            }
          )}
        </div>
      </div>

      {/* Main 3D Viewport + Direct Control Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Three.js Canvas */}
        <div className="relative lg:col-span-8">
          <div
            ref={mountRef}
            className="h-[340px] w-full cursor-grab active:cursor-grabbing sm:h-[400px]"
            aria-label="Interactive 3D Global Payroll Corridor Globe and ESOP Pillars"
          />

          {/* Top-Left Live Corridor Pill */}
          <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-lg border border-slate-300/80 bg-white/92 px-2.5 py-1 font-mono-num text-[10px] font-bold text-slate-900 shadow-xs backdrop-blur-sm">
              <span>HQ US</span>
              <svg
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3 w-3 shrink-0 text-blue-700"
                aria-hidden="true"
              >
                <path d="M3 8h10" />
                <path d="m9 4 4 4-4 4" />
              </svg>
              <span>
                {GLOBAL_ENGINEERING_HUBS[activeHub].shortTag} ·{' '}
                {mode === 'eor' ? 'EOR ($599 + 14%)' : 'DIRECT B2B (0% FEE)'}
              </span>
            </span>
            <span className="rounded-lg border border-emerald-500/35 bg-emerald-50/92 px-2.5 py-1 font-mono-num text-[10px] font-bold text-emerald-800 shadow-xs">
              ESOP {exitMultiple}x: {fmtUsd(esop.totalVnNetExercisedPayoutUsd)} (VN 0.1%)
            </span>
          </div>

          {/* Bottom-Left Hub Quick Selector */}
          <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-300/80 bg-white/92 p-1 shadow-xs backdrop-blur-sm">
              {HUB_ORDER.map((id) => {
                const selected = id === activeHub;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`globe-hub-${id}`}
                    onClick={() => setActiveHub(id)}
                    className={`cursor-pointer rounded-lg px-2 py-1 font-mono-num text-[10px] font-extrabold transition ${
                      selected
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {id}
                  </button>
                );
              })}
            </div>
            <div className="hidden items-center gap-3 rounded-xl border border-slate-300/80 bg-white/92 px-3 py-1.5 font-mono-num text-[10px] font-semibold text-slate-700 shadow-xs sm:flex">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Net Pay
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-blue-600" />
                Statutory
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                EOR Overhead
              </span>
            </div>
          </div>
        </div>

        {/* Right Telemetry & Direct Manipulation Panel */}
        <div className="flex flex-col justify-between gap-4 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 p-4 lg:col-span-4 lg:border-l lg:border-t-0">
          <div className="space-y-3.5">
            {/* Engagement Mode Toggle */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                <span>{lang === 'vi' ? 'Mô Hình Tuyển Dụng' : 'Engagement Model'}</span>
                <span className="font-mono-num text-emerald-700 dark:text-emerald-400">
                  {economics.savingsVsUsOnshorePct > 0
                    ? `-${economics.savingsVsUsOnshorePct}% vs US`
                    : 'US HQ Baseline'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
                <button
                  type="button"
                  data-testid="globe-mode-eor"
                  onClick={() => setMode('eor')}
                  className={`cursor-pointer rounded-lg px-2.5 py-2 text-xs font-extrabold transition ${
                    mode === 'eor'
                      ? 'bg-amber-500 text-slate-950 shadow-xs'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  EOR ($599/mo)
                </button>
                <button
                  type="button"
                  data-testid="globe-mode-b2b"
                  onClick={() => setMode('direct_b2b')}
                  className={`cursor-pointer rounded-lg px-2.5 py-2 text-xs font-extrabold transition ${
                    mode === 'direct_b2b'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  DIRECT B2B (0%)
                </button>
              </div>
            </div>

            {/* Team Headcount Scrubber */}
            <div>
              <div className="mb-1 flex items-center justify-between text-xs font-bold">
                <span className="text-[var(--ink-secondary)]">
                  {lang === 'vi' ? 'Quy mô đội ngũ kỹ sư' : 'Engineering Headcount'}
                </span>
                <span className="font-mono-num text-blue-700 dark:text-blue-400">
                  {headcount} {lang === 'vi' ? 'kỹ sư' : 'engineers'}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={50}
                step={1}
                value={headcount}
                onChange={(e) => setHeadcount(Number(e.target.value))}
                aria-label="Engineering headcount"
                className="h-2 w-full cursor-pointer accent-blue-700"
              />
            </div>

            {/* ESOP Exit Multiple Toggle */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                <span>{lang === 'vi' ? 'Tháp ESOP 48 Tháng (40K Options)' : '48M ESOP Exit Multiple'}</span>
                <span className="font-mono-num text-emerald-700 dark:text-emerald-400">
                  {exitMultiple}x Exit
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {([3, 5, 10] as EsopExitMultiple[]).map((mult) => (
                  <button
                    key={mult}
                    type="button"
                    data-testid={`globe-esop-${mult}x`}
                    onClick={() => {
                      setExitMultiple(mult);
                    }}
                    className={`cursor-pointer rounded-lg border py-1.5 font-mono-num text-xs font-extrabold transition ${
                      exitMultiple === mult
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-emerald-500'
                    }`}
                  >
                    {mult}x ({fmtUsd(40_000 * 1.5 * mult)})
                  </button>
                ))}
              </div>
            </div>

            {/* Live Corridor KPI Cards */}
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--ink-muted)]">
                  {lang === 'vi' ? 'Tổng Chi Phí DN / Năm' : 'Annual Team Cost'}
                </div>
                <div className="mt-0.5 font-mono-num text-sm font-extrabold text-[var(--ink-primary)]">
                  {formatMoney(
                    economics.teamTotalAnnualEmployerCostUsd,
                    economics.teamTotalAnnualEmployerCostUsd * 25_450
                  )}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  Burden +{economics.employerBurdenPct}%
                </div>
              </div>

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                  {lang === 'vi' ? 'Tiết Kiệm vs US HQ' : 'Saved vs US Onshore'}
                </div>
                <div className="mt-0.5 font-mono-num text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
                  {formatMoney(
                    economics.savingsVsUsOnshoreTeamUsd,
                    economics.savingsVsUsOnshoreTeamVnd
                  )}
                </div>
                <div className="font-mono-num text-[10px] text-emerald-800/80 dark:text-emerald-300/80">
                  vs EOR: {fmtUsd(economics.savingsVsSameHubEorTeamUsd)}
                </div>
              </div>
            </div>

            {/* Vietnam 2026 Law 109/2025 Callout */}
            {economics.vnLaw2026 && (
              <div className="rounded-xl border border-blue-600/25 bg-blue-600/8 px-3 py-2 text-[11px] leading-snug text-[var(--ink-secondary)]">
                <div className="flex items-center gap-1.5 font-bold text-blue-800 dark:text-blue-300">
                  <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>Vietnam Law 109/2025 (5-Tier PIT)</span>
                </div>
                <div className="mt-1 font-mono-num text-[11px]">
                  {lang === 'vi' ? 'Giảm thuế TNCN vs 2025:' : 'PIT Saving vs 2025:'}{' '}
                  <strong className="text-emerald-700 dark:text-emerald-300">
                    +{fmtVndShort(economics.vnLaw2026.annualTaxSavingVs2025Vnd)}/yr
                  </strong>{' '}
                  · ESOP 0.1% Advantage: <strong>+{fmtUsd(esop.totalVnTaxAdvantageUsd)}</strong>
                </div>
              </div>
            )}
          </div>

          {onJumpToGlobalLab && (
            <button
              type="button"
              onClick={onJumpToGlobalLab}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3 py-2 text-xs font-extrabold text-white transition hover:bg-blue-800"
            >
              <Cube3dIcon className="h-3.5 w-3.5" />
              <span>
                {lang === 'vi' ? 'Mở Toàn Bộ Bảng Global EOR & ESOP Lab' : 'Open Full Global EOR & ESOP Matrix'}
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
