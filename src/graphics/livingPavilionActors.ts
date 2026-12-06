import * as THREE from 'three';
import type { PavilionActivityRigTargets } from '../engines/pavilionActivityDirector';
import type { DisposableRegistry } from './pavilionGraphicsKit';

export interface LivingPavilionActorsController {
  readonly root: THREE.Group;
  update(
    dtSec: number,
    simTimeSec: number,
    targets: PavilionActivityRigTargets,
    nightBlend: number,
    cutawayBlend: number
  ): void;
}

interface ExecutiveRig {
  readonly group: THREE.Group;
  readonly torsoPivot: THREE.Group;
  readonly headPivot: THREE.Group;
  readonly leftShoulder: THREE.Group;
  readonly leftElbow: THREE.Group;
  readonly rightShoulder: THREE.Group;
  readonly rightElbow: THREE.Group;
  readonly propGlowMat?: THREE.MeshStandardMaterial;
}

interface AuditorRig {
  readonly group: THREE.Group;
  readonly torsoPivot: THREE.Group;
  readonly headPivot: THREE.Group;
  readonly leftShoulder: THREE.Group;
  readonly leftElbow: THREE.Group;
  readonly rightShoulder: THREE.Group;
  readonly rightElbow: THREE.Group;
}

interface ArcTrack {
  readonly curve: THREE.CatmullRomCurve3;
  readonly tubeMat: THREE.MeshBasicMaterial;
  readonly kind: 'liquidity' | 'equity' | 'audit' | 'eor';
}

function tagHeroSubject(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    child.userData.isHeroSubject = true;
  });
}

function createMonitorScreenTexture(
  registry: DisposableRegistry,
  variant: 'audit' | 'disbursement'
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep slate-navy FinTech glass-OLED background
  const grad = ctx.createLinearGradient(0, 0, 256, 160);
  grad.addColorStop(0, '#071326');
  grad.addColorStop(1, '#0d1f3c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 160);

  // Subtle architectural grid lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 24; x < 256; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 28);
    ctx.lineTo(x, 146);
    ctx.stroke();
  }
  for (let y = 36; y < 150; y += 24) {
    ctx.beginPath();
    ctx.moveTo(12, y);
    ctx.lineTo(244, y);
    ctx.stroke();
  }

  // Header strip
  ctx.fillStyle = variant === 'audit' ? '#1e3a8a' : '#065f46';
  ctx.fillRect(0, 0, 256, 26);

  ctx.fillStyle = '#34d399';
  ctx.beginPath();
  ctx.arc(14, 13, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 11px monospace';
  ctx.fillText(
    variant === 'audit' ? 'PIT 5-TIER · BHXH 23.5%' : 'NET-PAY BATCH · TREASURY',
    26,
    17
  );

  if (variant === 'audit') {
    const barHeights = [34, 52, 68, 84, 72, 92, 64];
    const barColors = ['#10b981', '#10b981', '#38bdf8', '#3b82f6', '#f59e0b', '#10b981', '#34d399'];
    for (let i = 0; i < barHeights.length; i += 1) {
      const bx = 22 + i * 31;
      const bh = barHeights[i];
      ctx.fillStyle = barColors[i];
      ctx.fillRect(bx, 132 - bh, 18, bh);
    }
    ctx.fillStyle = '#a7f3d0';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('LAW 109 AUDIT: PASS 100%', 20, 150);
  } else {
    // Glowing liquidity wave + ESOP gold progress bar
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(16, 112);
    ctx.bezierCurveTo(64, 96, 108, 62, 152, 74);
    ctx.bezierCurveTo(188, 84, 214, 42, 240, 48);
    ctx.stroke();

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(16, 124);
    ctx.bezierCurveTo(72, 118, 128, 92, 184, 80);
    ctx.lineTo(240, 62);
    ctx.stroke();

    ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
    ctx.fillRect(16, 134, 224, 16);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(16, 134, 188, 16);
    ctx.fillStyle = '#041b15';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('DISBURSEMENT QUEUE 142/142', 24, 146);
  }

  // Crisp glowing outer frame border
  ctx.strokeStyle = variant === 'audit' ? '#38bdf8' : '#10b981';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 253, 157);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return registry.track(tex);
}

interface HeadStyleOptions {
  skinHex: string;
  hairHex: string;
  lipHex: string;
  style: 'cfo' | 'director' | 'auditor';
  withGlasses?: boolean;
}

/**
 * Builds an expressive sculpted 3D human head facing strictly +Z.
 * Hair caps are strictly tilted BACKWARD (thetaLength <= 0.46*PI, rotation.x = -0.58)
 * so forehead, arched eyebrows, 3D sclera/iris/catchlight eyes, nose, and smiling mouth
 * remain 100% open, bright, and unobstructed from every angle.
 */
function buildSculptedExecutiveHead(
  registry: DisposableRegistry,
  opts: HeadStyleOptions,
  sharedMaterials: {
    scleraMat: THREE.MeshStandardMaterial;
    irisMat: THREE.MeshStandardMaterial;
    catchlightMat: THREE.MeshBasicMaterial;
    glassRimMat: THREE.MeshStandardMaterial;
  }
): THREE.Group {
  const headPivot = new THREE.Group();

  const skinMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(opts.skinHex),
      emissive: new THREE.Color('#3b2012'),
      emissiveIntensity: 0.1,
      roughness: 0.54,
      metalness: 0.02,
    })
  );

  const hairMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(opts.hairHex),
      roughness: 0.44,
      metalness: 0.08,
    })
  );

  const lipMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(opts.lipHex),
      emissive: new THREE.Color(opts.lipHex),
      emissiveIntensity: 0.08,
      roughness: 0.36,
      metalness: 0.04,
    })
  );

  const headCenterY = 0.115;

  // Cranium + sculpted oval face (+Z forward)
  const skullGeo = registry.track(new THREE.SphereGeometry(0.115, 22, 18));
  const skull = new THREE.Mesh(skullGeo, skinMat);
  skull.position.set(0, headCenterY, 0);
  skull.scale.set(0.94, 1.07, 0.98);
  skull.castShadow = true;
  skull.receiveShadow = true;
  headPivot.add(skull);

  // Subtle ears
  const earGeo = registry.track(new THREE.SphereGeometry(0.025, 10, 8));
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(side * 0.105, headCenterY - 0.004, -0.006);
    ear.scale.set(0.38, 0.72, 0.52);
    headPivot.add(ear);
  }

  // Expressive 3D Eyes: White Sclera + Dark Iris + Bright White Catchlight
  const scleraGeo = registry.track(new THREE.SphereGeometry(0.018, 14, 10));
  const irisGeo = registry.track(new THREE.SphereGeometry(0.011, 12, 10));
  const catchGeo = registry.track(new THREE.SphereGeometry(0.0042, 8, 8));
  const browGeo = registry.track(
    new THREE.TorusGeometry(0.021, 0.0038, 6, 12, Math.PI * 0.72)
  );

  for (const side of [-1, 1] as const) {
    const ex = side * 0.039;
    const ey = headCenterY + 0.016;

    const sclera = new THREE.Mesh(scleraGeo, sharedMaterials.scleraMat);
    sclera.position.set(ex, ey, 0.101);
    sclera.scale.set(1.12, 0.96, 0.62);
    headPivot.add(sclera);

    const iris = new THREE.Mesh(irisGeo, sharedMaterials.irisMat);
    iris.position.set(ex, ey - 0.001, 0.111);
    iris.scale.set(1.0, 1.0, 0.52);
    headPivot.add(iris);

    const catchlight = new THREE.Mesh(catchGeo, sharedMaterials.catchlightMat);
    catchlight.position.set(ex + 0.0042, ey + 0.0045, 0.1165);
    headPivot.add(catchlight);

    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(ex, ey + 0.021, 0.101);
    brow.rotation.set(0.12, side * 0.12, 0.36);
    headPivot.add(brow);
  }

  // Optional slim executive glasses for Compliance Auditor (frames eyes cleanly without blocking)
  if (opts.withGlasses) {
    const lensRimGeo = registry.track(new THREE.TorusGeometry(0.024, 0.0024, 6, 18));
    for (const side of [-1, 1] as const) {
      const rim = new THREE.Mesh(lensRimGeo, sharedMaterials.glassRimMat);
      rim.position.set(side * 0.04, headCenterY + 0.016, 0.118);
      rim.scale.set(1.14, 0.86, 1.0);
      headPivot.add(rim);
    }
    const bridgeGeo = registry.track(new THREE.CylinderGeometry(0.002, 0.002, 0.022, 6));
    bridgeGeo.rotateZ(Math.PI / 2);
    const bridge = new THREE.Mesh(bridgeGeo, sharedMaterials.glassRimMat);
    bridge.position.set(0, headCenterY + 0.019, 0.12);
    headPivot.add(bridge);
  }

  // Sculpted Nose
  const noseGeo = registry.track(new THREE.ConeGeometry(0.012, 0.032, 10));
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.position.set(0, headCenterY - 0.007, 0.113);
  nose.rotation.x = Math.PI * 0.36;
  headPivot.add(nose);

  // Warm Confident Smiling Mouth Arc (curves upward at corners!)
  const smileGeo = registry.track(
    new THREE.TorusGeometry(0.024, 0.004, 8, 16, Math.PI * 0.74)
  );
  const smile = new THREE.Mesh(smileGeo, lipMat);
  smile.position.set(0, headCenterY - 0.024, 0.104);
  smile.rotation.set(-0.18, 0, Math.PI + Math.PI * 0.13);
  headPivot.add(smile);

  // Back-Tilted Sculpted Hair Cap (thetaLength = 0.46*PI <= 0.5*PI, rotation.x = -0.55)
  // Leaves forehead, eyebrows, eyes, nose, and smile 100% open & bright!
  const hairCapGeo = registry.track(
    new THREE.SphereGeometry(0.125, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.46)
  );
  const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
  hairCap.position.set(0, headCenterY + 0.015, -0.02);
  hairCap.rotation.x = -0.55;
  hairCap.scale.set(0.98, 1.06, 1.02);
  hairCap.castShadow = true;
  headPivot.add(hairCap);

  // Rear skull hair shell (strictly behind z <= -0.01 so zero front face encroachment)
  const backHairGeo = registry.track(
    new THREE.SphereGeometry(0.121, 16, 12, Math.PI * 0.58, Math.PI * 0.84, 0.22, Math.PI * 0.66)
  );
  const backHair = new THREE.Mesh(backHairGeo, hairMat);
  backHair.position.set(0, headCenterY + 0.002, -0.01);
  backHair.rotation.y = Math.PI * 0.5;
  backHair.castShadow = true;
  headPivot.add(backHair);

  // Neat side-temple hair contour (strictly on left/right sides |x| >= 0.095, NEVER covering face!)
  const sideLockGeo = registry.track(new THREE.SphereGeometry(0.036, 12, 10));
  for (const side of [-1, 1] as const) {
    const lock = new THREE.Mesh(sideLockGeo, hairMat);
    if (opts.style === 'director') {
      lock.position.set(side * 0.102, headCenterY + 0.025, -0.006);
      lock.scale.set(0.62, 1.85, 1.18);
    } else {
      lock.position.set(side * 0.102, headCenterY + 0.048, -0.004);
      lock.scale.set(0.55, 1.25, 1.05);
    }
    headPivot.add(lock);
  }

  if (opts.style === 'cfo') {
    // Executive side-part crown crest seated cleanly above upper hairline (y >= +0.095)
    const crestGeo = registry.track(new THREE.SphereGeometry(0.062, 14, 10));
    const crest = new THREE.Mesh(crestGeo, hairMat);
    crest.position.set(-0.014, headCenterY + 0.106, 0.008);
    crest.scale.set(1.62, 0.52, 1.24);
    crest.rotation.z = -0.12;
    headPivot.add(crest);
  } else if (opts.style === 'director') {
    // Elegant rear chignon bun + sleek sculpted upper executive bob crown
    const bunGeo = registry.track(new THREE.SphereGeometry(0.06, 14, 12));
    const bun = new THREE.Mesh(bunGeo, hairMat);
    bun.position.set(0, headCenterY - 0.008, -0.13);
    bun.scale.set(1.06, 0.96, 0.9);
    bun.castShadow = true;
    headPivot.add(bun);

    const crownWaveGeo = registry.track(new THREE.SphereGeometry(0.062, 14, 10));
    const crownWave = new THREE.Mesh(crownWaveGeo, hairMat);
    crownWave.position.set(0.012, headCenterY + 0.105, 0.006);
    crownWave.scale.set(1.68, 0.54, 1.24);
    crownWave.rotation.z = 0.1;
    headPivot.add(crownWave);
  } else {
    // Neat analyst sculpted crown
    const topGeo = registry.track(new THREE.SphereGeometry(0.058, 12, 10));
    const top = new THREE.Mesh(topGeo, hairMat);
    top.position.set(0.008, headCenterY + 0.105, 0.004);
    top.scale.set(1.56, 0.5, 1.2);
    headPivot.add(top);
  }

  return headPivot;
}

function buildStandingExecutive(
  registry: DisposableRegistry,
  role: 'cfo' | 'director',
  sharedMaterials: {
    scleraMat: THREE.MeshStandardMaterial;
    irisMat: THREE.MeshStandardMaterial;
    catchlightMat: THREE.MeshBasicMaterial;
    glassRimMat: THREE.MeshStandardMaterial;
    champagneMat: THREE.MeshStandardMaterial;
    titaniumMat: THREE.MeshStandardMaterial;
  }
): ExecutiveRig {
  const group = new THREE.Group();
  const isCfo = role === 'cfo';

  const blazerMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(isCfo ? '#233044' : '#16325b'),
      roughness: 0.52,
      metalness: 0.08,
    })
  );
  const trouserMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(isCfo ? '#192231' : '#1b2b44'),
      roughness: 0.56,
      metalness: 0.06,
    })
  );
  const shirtMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(isCfo ? '#f8fafc' : '#fffbeb'),
      roughness: 0.44,
      metalness: 0.02,
    })
  );
  const shoeMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#111827'),
      roughness: 0.24,
      metalness: 0.28,
    })
  );
  const accentMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(isCfo ? '#059669' : '#d97706'),
      emissive: new THREE.Color(isCfo ? '#059669' : '#d97706'),
      emissiveIntensity: 0.18,
      roughness: 0.3,
      metalness: 0.4,
    })
  );
  const skinMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(isCfo ? '#eec29d' : '#f4cca9'),
      emissive: new THREE.Color('#3b2012'),
      emissiveIntensity: 0.1,
      roughness: 0.54,
      metalness: 0.02,
    })
  );

  // Grounded shoes (y = 0.00 .. 0.06)
  const shoeGeo = registry.track(new THREE.BoxGeometry(0.082, 0.056, 0.16));
  const legGeo = registry.track(new THREE.CylinderGeometry(0.058, 0.044, 0.6, 12));
  const hipX = isCfo ? 0.088 : 0.074;

  for (const side of [-1, 1] as const) {
    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(side * hipX, 0.028, 0.028);
    shoe.castShadow = true;
    shoe.receiveShadow = true;
    group.add(shoe);

    const leg = new THREE.Mesh(legGeo, trouserMat);
    leg.position.set(side * hipX, 0.35, 0);
    leg.castShadow = true;
    leg.receiveShadow = true;
    group.add(leg);
  }

  // Pelvis / tailored jacket hem bridge
  const pelvisGeo = registry.track(new THREE.CylinderGeometry(0.132, 0.146, 0.16, 16));
  const pelvis = new THREE.Mesh(pelvisGeo, blazerMat);
  pelvis.position.set(0, 0.67, 0);
  pelvis.scale.set(isCfo ? 1.1 : 1.04, 1, 0.7);
  pelvis.castShadow = true;
  group.add(pelvis);

  // Articulated Torso Pivot (breathing & subtle executive lean)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.72, 0);
  group.add(torsoPivot);

  const chestGeo = registry.track(new THREE.CylinderGeometry(0.162, 0.132, 0.42, 18));
  const chest = new THREE.Mesh(chestGeo, blazerMat);
  chest.position.set(0, 0.21, 0);
  chest.scale.set(isCfo ? 1.12 : 1.02, 1, 0.66);
  chest.castShadow = true;
  chest.receiveShadow = true;
  torsoPivot.add(chest);

  // Crisp Shirt / Silk Blouse V-Front Placket
  const shirtVGeo = registry.track(new THREE.ConeGeometry(0.068, 0.22, 4));
  const shirtV = new THREE.Mesh(shirtVGeo, shirtMat);
  shirtV.position.set(0, 0.32, 0.094);
  shirtV.rotation.x = Math.PI;
  shirtV.rotation.y = Math.PI * 0.25;
  shirtV.scale.set(1.0, 1.0, 0.35);
  torsoPivot.add(shirtV);

  // Tailored Blazer Lapels
  const lapelGeo = registry.track(new THREE.BoxGeometry(0.036, 0.22, 0.022));
  for (const side of [-1, 1] as const) {
    const lapel = new THREE.Mesh(lapelGeo, blazerMat);
    lapel.position.set(side * 0.056, 0.31, 0.098);
    lapel.rotation.z = side * -0.22;
    torsoPivot.add(lapel);
  }

  if (isCfo) {
    // Emerald executive silk tie + champagne pocket square
    const tieGeo = registry.track(new THREE.BoxGeometry(0.026, 0.19, 0.016));
    const tie = new THREE.Mesh(tieGeo, accentMat);
    tie.position.set(0, 0.295, 0.106);
    torsoPivot.add(tie);

    const pocketGeo = registry.track(new THREE.BoxGeometry(0.036, 0.016, 0.012));
    const pocket = new THREE.Mesh(pocketGeo, sharedMaterials.champagneMat);
    pocket.position.set(0.088, 0.315, 0.098);
    torsoPivot.add(pocket);
  } else {
    // People-Ops Director champagne-gold executive lapel pin & delicate collar accent
    const pinGeo = registry.track(new THREE.OctahedronGeometry(0.014, 0));
    const pin = new THREE.Mesh(pinGeo, sharedMaterials.champagneMat);
    pin.position.set(0.068, 0.33, 0.112);
    torsoPivot.add(pin);
  }

  // Neck + Collar
  const neckGeo = registry.track(new THREE.CylinderGeometry(0.044, 0.05, 0.09, 12));
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, 0.455, 0);
  torsoPivot.add(neck);

  const collarGeo = registry.track(new THREE.TorusGeometry(0.054, 0.012, 8, 16));
  collarGeo.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, shirtMat);
  collar.position.set(0, 0.425, 0.004);
  torsoPivot.add(collar);

  // Expressive Head Pivot
  const headPivot = buildSculptedExecutiveHead(
    registry,
    {
      skinHex: isCfo ? '#eec29d' : '#f4cca9',
      hairHex: isCfo ? '#231f20' : '#4a2e20',
      lipHex: isCfo ? '#b85d52' : '#c95e63',
      style: isCfo ? 'cfo' : 'director',
    },
    sharedMaterials
  );
  headPivot.position.set(0, 0.48, 0);
  torsoPivot.add(headPivot);

  // Articulated Arms (Left & Right)
  const shoulderCapGeo = registry.track(new THREE.SphereGeometry(0.048, 12, 10));
  const upperArmGeo = registry.track(new THREE.CylinderGeometry(0.044, 0.038, 0.25, 12));
  const foreArmGeo = registry.track(new THREE.CylinderGeometry(0.036, 0.03, 0.23, 12));
  const cuffGeo = registry.track(new THREE.CylinderGeometry(0.033, 0.033, 0.026, 10));
  const handGeo = registry.track(new THREE.SphereGeometry(0.034, 12, 10));

  const buildArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (isCfo ? 0.205 : 0.185), 0.385, 0);
    torsoPivot.add(shoulder);

    const cap = new THREE.Mesh(shoulderCapGeo, blazerMat);
    shoulder.add(cap);

    const upper = new THREE.Mesh(upperArmGeo, blazerMat);
    upper.position.set(0, -0.125, 0);
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.245, 0);
    shoulder.add(elbow);

    const fore = new THREE.Mesh(foreArmGeo, blazerMat);
    fore.position.set(0, -0.115, 0);
    fore.castShadow = true;
    elbow.add(fore);

    const cuff = new THREE.Mesh(cuffGeo, shirtMat);
    cuff.position.set(0, -0.228, 0);
    elbow.add(cuff);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(0, -0.26, 0.008);
    hand.scale.set(0.9, 1.15, 0.72);
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);

  // Executive Hand Props
  const propGlowMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(isCfo ? '#0ea5e9' : '#10b981'),
      emissive: new THREE.Color(isCfo ? '#10b981' : '#f59e0b'),
      emissiveIntensity: 0.72,
      roughness: 0.18,
      metalness: 0.2,
    })
  );

  if (isCfo) {
    // Left hand holds sleek glass Executive Board Sign-Off Folio
    const folioFrameGeo = registry.track(new THREE.BoxGeometry(0.18, 0.016, 0.23));
    const folio = new THREE.Mesh(folioFrameGeo, sharedMaterials.titaniumMat);
    folio.position.set(-0.02, -0.26, 0.08);
    folio.rotation.set(0.28, 0.15, 0);
    leftArm.elbow.add(folio);

    const folioGlowGeo = registry.track(new THREE.BoxGeometry(0.15, 0.006, 0.19));
    const folioGlow = new THREE.Mesh(folioGlowGeo, propGlowMat);
    folioGlow.position.set(-0.02, -0.249, 0.08);
    folioGlow.rotation.set(0.28, 0.15, 0);
    leftArm.elbow.add(folioGlow);

    // Right hand holds champagne-gold Executive Approval Stylus
    const stylusGeo = registry.track(new THREE.CylinderGeometry(0.006, 0.004, 0.16, 8));
    const stylus = new THREE.Mesh(stylusGeo, sharedMaterials.champagneMat);
    stylus.position.set(0.01, -0.265, 0.06);
    stylus.rotation.x = Math.PI * 0.42;
    rightArm.elbow.add(stylus);
  } else {
    // Right hand holds glowing Compensation Briefing Tablet
    const tabFrameGeo = registry.track(new THREE.BoxGeometry(0.19, 0.014, 0.14));
    const tab = new THREE.Mesh(tabFrameGeo, sharedMaterials.titaniumMat);
    tab.position.set(0.02, -0.26, 0.075);
    tab.rotation.set(0.32, -0.12, 0);
    rightArm.elbow.add(tab);

    const tabGlowGeo = registry.track(new THREE.BoxGeometry(0.165, 0.006, 0.115));
    const tabGlow = new THREE.Mesh(tabGlowGeo, propGlowMat);
    tabGlow.position.set(0.02, -0.25, 0.075);
    tabGlow.rotation.set(0.32, -0.12, 0);
    rightArm.elbow.add(tabGlow);
  }

  return {
    group,
    torsoPivot,
    headPivot,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    propGlowMat,
  };
}

function buildSeatedComplianceAuditorAndTerminal(
  registry: DisposableRegistry,
  sharedMaterials: {
    scleraMat: THREE.MeshStandardMaterial;
    irisMat: THREE.MeshStandardMaterial;
    catchlightMat: THREE.MeshBasicMaterial;
    glassRimMat: THREE.MeshStandardMaterial;
    champagneMat: THREE.MeshStandardMaterial;
    titaniumMat: THREE.MeshStandardMaterial;
    glassDesktopMat: THREE.MeshStandardMaterial;
  }
): {
  group: THREE.Group;
  auditor: AuditorRig;
  tokenMat: THREE.MeshStandardMaterial;
  keyboardGlowMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();

  // Subtle machined brushed-titanium architectural pad grounded flush on upper deck
  const padGeo = registry.track(new THREE.CylinderGeometry(0.86, 0.9, 0.028, 32));
  const padMesh = new THREE.Mesh(padGeo, sharedMaterials.titaniumMat);
  padMesh.position.set(0, 0.014, 0.02);
  padMesh.receiveShadow = true;
  group.add(padMesh);

  // -------------------------------------------------------------------------
  // 1. Brushed-Steel Glass Treasury Workstation (local z = +0.24)
  // -------------------------------------------------------------------------
  const deskY = 0.68;
  const deskZ = 0.26;
  const desktopGeo = registry.track(new THREE.BoxGeometry(1.14, 0.032, 0.52));
  const desktop = new THREE.Mesh(desktopGeo, sharedMaterials.glassDesktopMat);
  desktop.position.set(0, deskY, deskZ);
  desktop.castShadow = true;
  desktop.receiveShadow = true;
  group.add(desktop);

  // Champagne-bronze perimeter front rail on desktop
  const deskTrimGeo = registry.track(new THREE.BoxGeometry(1.16, 0.018, 0.02));
  const deskTrim = new THREE.Mesh(deskTrimGeo, sharedMaterials.champagneMat);
  deskTrim.position.set(0, deskY, deskZ + 0.262);
  group.add(deskTrim);

  // Cantilevered brushed-steel workstation legs resting flush at y = 0.02
  const legPostGeo = registry.track(new THREE.BoxGeometry(0.044, deskY - 0.02, 0.044));
  const footRailGeo = registry.track(new THREE.BoxGeometry(0.056, 0.032, 0.48));
  for (const side of [-1, 1] as const) {
    const lx = side * 0.51;
    const post = new THREE.Mesh(legPostGeo, sharedMaterials.titaniumMat);
    post.position.set(lx, deskY * 0.5, deskZ + 0.14);
    post.castShadow = true;
    group.add(post);

    const foot = new THREE.Mesh(footRailGeo, sharedMaterials.titaniumMat);
    foot.position.set(lx, 0.036, deskZ);
    foot.castShadow = true;
    group.add(foot);
  }

  // Slim illuminated keyboard + hardware treasury signing token
  const kbBaseGeo = registry.track(new THREE.BoxGeometry(0.36, 0.016, 0.13));
  const kbBase = new THREE.Mesh(kbBaseGeo, sharedMaterials.titaniumMat);
  kbBase.position.set(0, deskY + 0.024, deskZ - 0.11);
  group.add(kbBase);

  const keyboardGlowMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0f172a'),
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.72,
      roughness: 0.3,
      metalness: 0.35,
    })
  );
  const kbKeysGeo = registry.track(new THREE.BoxGeometry(0.32, 0.008, 0.1));
  const kbKeys = new THREE.Mesh(kbKeysGeo, keyboardGlowMat);
  kbKeys.position.set(0, deskY + 0.034, deskZ - 0.11);
  group.add(kbKeys);

  const tokenMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#059669'),
      emissive: new THREE.Color('#10b981'),
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.4,
    })
  );
  const tokenGeo = registry.track(new THREE.CylinderGeometry(0.026, 0.032, 0.028, 12));
  const token = new THREE.Mesh(tokenGeo, tokenMat);
  token.position.set(0.24, deskY + 0.03, deskZ - 0.08);
  group.add(token);

  // Dual Angled Low-Profile Glass-OLED Treasury Monitors
  // Positioned left & right (x = ±0.35) BELOW Auditor's chin line (y = 0.72..0.99)
  // so there is a 100% open sightline to the Auditor's expressive smiling face!
  const auditTex = createMonitorScreenTexture(registry, 'audit');
  const disburseTex = createMonitorScreenTexture(registry, 'disbursement');

  const monitorFrameGeo = registry.track(new THREE.BoxGeometry(0.42, 0.25, 0.018));
  const monitorScreenGeo = registry.track(new THREE.PlaneGeometry(0.39, 0.22));
  const monitorArmGeo = registry.track(new THREE.CylinderGeometry(0.014, 0.018, 0.16, 10));

  const monitorSpecs: ReadonlyArray<{
    x: number;
    yaw: number;
    tex: THREE.CanvasTexture | null;
    fallbackHex: string;
  }> = [
    { x: -0.35, yaw: -0.34, tex: auditTex, fallbackHex: '#0ea5e9' },
    { x: 0.35, yaw: 0.34, tex: disburseTex, fallbackHex: '#10b981' },
  ];

  for (const ms of monitorSpecs) {
    const monGroup = new THREE.Group();
    monGroup.position.set(ms.x, deskY + 0.155, deskZ + 0.14);
    monGroup.rotation.y = ms.yaw;
    monGroup.rotation.x = -0.14;
    group.add(monGroup);

    const arm = new THREE.Mesh(monitorArmGeo, sharedMaterials.titaniumMat);
    arm.position.set(0, -0.095, 0.02);
    monGroup.add(arm);

    const frame = new THREE.Mesh(monitorFrameGeo, sharedMaterials.titaniumMat);
    frame.castShadow = true;
    monGroup.add(frame);

    const screenMat = registry.track(
      new THREE.MeshBasicMaterial({
        map: ms.tex ?? undefined,
        color: ms.tex ? '#ffffff' : ms.fallbackHex,
        side: THREE.DoubleSide,
      })
    );
    // Double-sided luminous OLED telemetry faces so both Auditor AND Viewer see crisp charts
    const screenFront = new THREE.Mesh(monitorScreenGeo, screenMat);
    screenFront.position.z = 0.011;
    monGroup.add(screenFront);

    const screenBack = new THREE.Mesh(monitorScreenGeo, screenMat);
    screenBack.position.z = -0.011;
    screenBack.rotation.y = Math.PI;
    monGroup.add(screenBack);
  }

  // -------------------------------------------------------------------------
  // 2. Ergonomic Executive Swivel Chair (local z = -0.26)
  // -------------------------------------------------------------------------
  const chairZ = -0.26;
  const chairFabricMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1e293b'),
      roughness: 0.62,
      metalness: 0.08,
    })
  );

  const pistonGeo = registry.track(new THREE.CylinderGeometry(0.028, 0.036, 0.34, 12));
  const piston = new THREE.Mesh(pistonGeo, sharedMaterials.titaniumMat);
  piston.position.set(0, 0.21, chairZ);
  group.add(piston);

  const spokeGeo = registry.track(new THREE.BoxGeometry(0.032, 0.022, 0.25));
  for (let i = 0; i < 5; i += 1) {
    const ang = (i / 5) * Math.PI * 2;
    const spoke = new THREE.Mesh(spokeGeo, sharedMaterials.titaniumMat);
    spoke.position.set(Math.sin(ang) * 0.12, 0.044, chairZ + Math.cos(ang) * 0.12);
    spoke.rotation.y = ang;
    group.add(spoke);
  }

  const seatGeo = registry.track(new THREE.BoxGeometry(0.38, 0.065, 0.38));
  const seat = new THREE.Mesh(seatGeo, chairFabricMat);
  seat.position.set(0, 0.41, chairZ + 0.02);
  seat.castShadow = true;
  group.add(seat);

  const backRestGeo = registry.track(new THREE.BoxGeometry(0.34, 0.42, 0.055));
  const backRest = new THREE.Mesh(backRestGeo, chairFabricMat);
  backRest.position.set(0, 0.66, chairZ - 0.16);
  backRest.rotation.x = -0.1;
  backRest.castShadow = true;
  group.add(backRest);

  // -------------------------------------------------------------------------
  // 3. Expressive 3D Payroll Compliance Auditor (seated, facing +Z)
  // -------------------------------------------------------------------------
  const auditorGroup = new THREE.Group();
  auditorGroup.position.set(0, 0, chairZ + 0.02);
  group.add(auditorGroup);

  const vestMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#27446d'),
      roughness: 0.5,
      metalness: 0.08,
    })
  );
  const sleeveShirtMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f1f5f9'),
      roughness: 0.46,
      metalness: 0.02,
    })
  );
  const pantsMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1e293b'),
      roughness: 0.56,
      metalness: 0.05,
    })
  );
  const shoeMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0f172a'),
      roughness: 0.25,
      metalness: 0.25,
    })
  );
  const skinMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f1c6a0'),
      emissive: new THREE.Color('#3b2012'),
      emissiveIntensity: 0.1,
      roughness: 0.54,
      metalness: 0.02,
    })
  );

  // Seated Legs: horizontal thighs -> vertical calves -> shoes grounded at y = 0.028
  const thighGeo = registry.track(new THREE.CylinderGeometry(0.056, 0.05, 0.34, 12));
  thighGeo.rotateX(Math.PI / 2);
  const calfGeo = registry.track(new THREE.CylinderGeometry(0.046, 0.04, 0.36, 12));
  const shoeGeo = registry.track(new THREE.BoxGeometry(0.078, 0.052, 0.14));

  for (const side of [-1, 1] as const) {
    const lx = side * 0.088;
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.position.set(lx, 0.47, 0.15);
    thigh.castShadow = true;
    auditorGroup.add(thigh);

    const calf = new THREE.Mesh(calfGeo, pantsMat);
    calf.position.set(lx, 0.25, 0.29);
    calf.castShadow = true;
    auditorGroup.add(calf);

    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(lx, 0.052, 0.32);
    shoe.castShadow = true;
    auditorGroup.add(shoe);
  }

  // Seated Torso Pivot (y = 0.51)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.51, 0);
  auditorGroup.add(torsoPivot);

  const chestGeo = registry.track(new THREE.CylinderGeometry(0.148, 0.128, 0.39, 16));
  const chest = new THREE.Mesh(chestGeo, vestMat);
  chest.position.set(0, 0.2, 0);
  chest.scale.set(1.06, 1, 0.66);
  chest.castShadow = true;
  torsoPivot.add(chest);

  // Shirt Collar & Emerald Treasury ID Badge
  const collarGeo = registry.track(new THREE.TorusGeometry(0.052, 0.012, 8, 14));
  collarGeo.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, sleeveShirtMat);
  collar.position.set(0, 0.4, 0.005);
  torsoPivot.add(collar);

  const badgeGeo = registry.track(new THREE.BoxGeometry(0.045, 0.06, 0.01));
  const badge = new THREE.Mesh(badgeGeo, tokenMat);
  badge.position.set(0.068, 0.24, 0.096);
  torsoPivot.add(badge);

  const neckGeo = registry.track(new THREE.CylinderGeometry(0.042, 0.048, 0.085, 12));
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, 0.43, 0);
  torsoPivot.add(neck);

  // Expressive Head with sleek thin-rim glasses (100% clear face!)
  const headPivot = buildSculptedExecutiveHead(
    registry,
    {
      skinHex: '#f1c6a0',
      hairHex: '#2b211c',
      lipHex: '#b96057',
      style: 'auditor',
      withGlasses: true,
    },
    sharedMaterials
  );
  headPivot.position.set(0, 0.46, 0);
  torsoPivot.add(headPivot);

  // Articulated Typing Arms extending naturally over keyboard
  const upperGeo = registry.track(new THREE.CylinderGeometry(0.04, 0.035, 0.23, 10));
  const foreGeo = registry.track(new THREE.CylinderGeometry(0.033, 0.028, 0.23, 10));
  const handGeo = registry.track(new THREE.SphereGeometry(0.032, 10, 8));

  const buildTypingArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.18, 0.36, 0.01);
    torsoPivot.add(shoulder);

    const upper = new THREE.Mesh(upperGeo, sleeveShirtMat);
    upper.position.set(0, -0.115, 0);
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.225, 0);
    shoulder.add(elbow);

    const fore = new THREE.Mesh(foreGeo, sleeveShirtMat);
    fore.position.set(0, -0.11, 0);
    elbow.add(fore);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(0, -0.235, 0.01);
    hand.scale.set(0.92, 0.72, 1.15);
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = buildTypingArm(1);
  const rightArm = buildTypingArm(-1);

  return {
    group,
    auditor: {
      group: auditorGroup,
      torsoPivot,
      headPivot,
      leftShoulder: leftArm.shoulder,
      leftElbow: leftArm.elbow,
      rightShoulder: rightArm.shoulder,
      rightElbow: rightArm.elbow,
    },
    tokenMat,
    keyboardGlowMat,
  };
}

/**
 * Mounts the complete Wave 18 Living World into the Executive Compensation Pavilion 3D stage.
 * - ZERO PointLights
 * - ZERO per-frame allocations
 * - 100% DisposableRegistry cleanup
 * - Every mesh tagged userData.isHeroSubject = true for clear Line-of-Sight
 */
export function createLivingPavilionActors(
  registry: DisposableRegistry,
  shared: {
    titaniumMat: THREE.MeshStandardMaterial;
    champagneMat: THREE.MeshStandardMaterial;
    limestoneMat: THREE.MeshStandardMaterial;
  }
): LivingPavilionActorsController {
  const root = new THREE.Group();
  // Grounded directly on Pavilion Upper Deck top surface (y = 0.22)
  root.position.set(0, 0.22, 0);

  // Shared high-craft facial & glass materials
  const scleraMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.16,
      roughness: 0.18,
      metalness: 0.0,
    })
  );
  const irisMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#18181b'),
      roughness: 0.12,
      metalness: 0.1,
    })
  );
  const catchlightMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#ffffff',
    })
  );
  const glassRimMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#94a3b8'),
      roughness: 0.2,
      metalness: 0.88,
    })
  );
  const glassDesktopMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d8eefc'),
      emissive: new THREE.Color('#0ea5e9'),
      emissiveIntensity: 0.14,
      roughness: 0.12,
      metalness: 0.18,
      transparent: true,
      opacity: 0.78,
    })
  );

  // -------------------------------------------------------------------------
  // 1. Sunlit Architectural Glass Compensation Briefing Table + Central Vault
  // -------------------------------------------------------------------------
  const tablePos = new THREE.Vector3(-0.42, 0, 2.02);
  const tableGroup = new THREE.Group();
  tableGroup.position.copy(tablePos);
  root.add(tableGroup);

  // Architectural titanium floor inlay beneath briefing table
  const tableBasePadGeo = registry.track(new THREE.CylinderGeometry(0.95, 1.02, 0.03, 36));
  const tableBasePad = new THREE.Mesh(tableBasePadGeo, shared.limestoneMat);
  tableBasePad.position.set(0, 0.015, 0);
  tableBasePad.receiveShadow = true;
  tableGroup.add(tableBasePad);

  const tableBaseRingGeo = registry.track(new THREE.TorusGeometry(0.96, 0.016, 8, 40));
  tableBaseRingGeo.rotateX(Math.PI / 2);
  const tableBaseRing = new THREE.Mesh(tableBaseRingGeo, shared.champagneMat);
  tableBaseRing.position.set(0, 0.032, 0);
  tableGroup.add(tableBaseRing);

  // Twin brushed-titanium sculpted pedestal struts
  const strutGeo = registry.track(new THREE.CylinderGeometry(0.065, 0.095, 0.65, 16));
  for (const sx of [-0.46, 0.46] as const) {
    const strut = new THREE.Mesh(strutGeo, shared.titaniumMat);
    strut.position.set(sx, 0.34, 0);
    strut.castShadow = true;
    tableGroup.add(strut);
  }

  // Central Treasury Vault Column rising cleanly through center of briefing table
  const vaultColMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#059669'),
      emissive: new THREE.Color('#10b981'),
      emissiveIntensity: 0.95,
      roughness: 0.16,
      metalness: 0.32,
      transparent: true,
      opacity: 0.88,
    })
  );
  const vaultCoreGeo = registry.track(new THREE.CylinderGeometry(0.092, 0.115, 0.96, 20));
  const vaultCore = new THREE.Mesh(vaultCoreGeo, vaultColMat);
  vaultCore.position.set(0, 0.49, 0);
  tableGroup.add(vaultCore);

  const vaultCollarGeo = registry.track(new THREE.TorusGeometry(0.125, 0.016, 8, 24));
  vaultCollarGeo.rotateX(Math.PI / 2);
  for (const cy of [0.16, 0.68, 0.96] as const) {
    const collar = new THREE.Mesh(vaultCollarGeo, shared.champagneMat);
    collar.position.set(0, cy, 0);
    tableGroup.add(collar);
  }

  // Sunlit Beveled Architectural Glass Tabletop (y = 0.68)
  const tabletopGeo = registry.track(new THREE.CylinderGeometry(0.76, 0.78, 0.042, 36));
  const tabletop = new THREE.Mesh(tabletopGeo, glassDesktopMat);
  tabletop.position.set(0, 0.68, 0);
  tabletop.scale.set(1.06, 1, 0.62);
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;
  tableGroup.add(tabletop);

  const tabletopRimGeo = registry.track(new THREE.TorusGeometry(0.77, 0.018, 10, 44));
  tabletopRimGeo.rotateX(Math.PI / 2);
  const tabletopRim = new THREE.Mesh(tabletopRimGeo, shared.champagneMat);
  tabletopRim.position.set(0, 0.685, 0);
  tabletopRim.scale.set(1.06, 1, 0.62);
  tableGroup.add(tabletopRim);

  // Tabletop Holographic Pillars: Left = Payroll Liquidity (emerald/sapphire), Right = ESOP Equity (gold)
  const holoPillarGeo = registry.track(new THREE.CylinderGeometry(0.036, 0.044, 1.0, 8));
  holoPillarGeo.translate(0, 0.5, 0);

  const liquidityMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0ea5e9'),
      emissive: new THREE.Color('#10b981'),
      emissiveIntensity: 0.82,
      roughness: 0.16,
      metalness: 0.25,
      transparent: true,
      opacity: 0.86,
    })
  );

  const equityGoldMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f59e0b'),
      emissive: new THREE.Color('#fbbf24'),
      emissiveIntensity: 0.88,
      roughness: 0.16,
      metalness: 0.45,
      transparent: true,
      opacity: 0.9,
    })
  );

  const liquidityPillars: Array<{ mesh: THREE.Mesh; baseH: number; curH: number }> = [];
  const liqCoords: ReadonlyArray<readonly [number, number, number]> = [
    [-0.54, 0.1, 0.24],
    [-0.42, -0.06, 0.34],
    [-0.31, 0.14, 0.28],
    [-0.24, -0.14, 0.38],
    [-0.17, 0.04, 0.32],
  ];
  for (const [px, pz, baseH] of liqCoords) {
    const m = new THREE.Mesh(holoPillarGeo, liquidityMat);
    m.position.set(px, 0.705, pz);
    m.scale.set(1, baseH, 1);
    tableGroup.add(m);
    liquidityPillars.push({ mesh: m, baseH, curH: baseH });
  }

  const equityPillars: Array<{ mesh: THREE.Mesh; baseH: number; curH: number }> = [];
  const eqCoords: ReadonlyArray<readonly [number, number, number]> = [
    [0.18, 0.12, 0.22],
    [0.27, -0.1, 0.28],
    [0.36, 0.08, 0.34],
    [0.44, -0.12, 0.4],
    [0.52, 0.06, 0.46],
    [0.6, -0.04, 0.52],
  ];
  for (const [px, pz, baseH] of eqCoords) {
    const m = new THREE.Mesh(holoPillarGeo, equityGoldMat);
    m.position.set(px, 0.705, pz);
    m.scale.set(1, baseH, 1);
    tableGroup.add(m);
    equityPillars.push({ mesh: m, baseH, curH: baseH });
  }

  // Payroll Approval Halo crowning the Pavilion Briefing Table (elevates & glows in Board Sign-Off!)
  const approvalHaloGroup = new THREE.Group();
  approvalHaloGroup.position.set(0, 0.74, 0);
  tableGroup.add(approvalHaloGroup);

  const haloOuterMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.45,
    })
  );
  const haloInnerMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.4,
    })
  );

  const haloOuterGeo = registry.track(new THREE.TorusGeometry(0.68, 0.015, 10, 48));
  haloOuterGeo.rotateX(Math.PI / 2);
  const haloOuter = new THREE.Mesh(haloOuterGeo, haloOuterMat);
  haloOuter.scale.set(1.06, 1, 0.64);
  approvalHaloGroup.add(haloOuter);

  const haloInnerGeo = registry.track(new THREE.TorusGeometry(0.46, 0.011, 8, 40));
  haloInnerGeo.rotateX(Math.PI / 2);
  const haloInner = new THREE.Mesh(haloInnerGeo, haloInnerMat);
  haloInner.scale.set(1.08, 1, 0.66);
  approvalHaloGroup.add(haloInner);

  const haloMarkerGeo = registry.track(new THREE.OctahedronGeometry(0.028, 0));
  const haloMarkers = new THREE.InstancedMesh(haloMarkerGeo, haloInnerMat, 8);
  const scratchDummy = new THREE.Object3D();
  for (let i = 0; i < 8; i += 1) {
    const ang = (i / 8) * Math.PI * 2;
    scratchDummy.position.set(Math.cos(ang) * 0.72, 0.02, Math.sin(ang) * 0.44);
    scratchDummy.rotation.set(0, ang, 0);
    scratchDummy.scale.set(1, 1, 1);
    scratchDummy.updateMatrix();
    haloMarkers.setMatrixAt(i, scratchDummy.matrix);
  }
  haloMarkers.instanceMatrix.needsUpdate = true;
  approvalHaloGroup.add(haloMarkers);

  // -------------------------------------------------------------------------
  // 2. Sculpted Chief Financial Officer (CFO) & People-Ops Director
  // -------------------------------------------------------------------------
  const cfo = buildStandingExecutive(registry, 'cfo', {
    scleraMat,
    irisMat,
    catchlightMat,
    glassRimMat,
    champagneMat: shared.champagneMat,
    titaniumMat: shared.titaniumMat,
  });
  cfo.group.position.set(-1.42, 0, 2.02);
  // 3/4 executive orientation: faces both briefing table & camera cleanly!
  cfo.group.rotation.y = 0.68;
  root.add(cfo.group);

  const director = buildStandingExecutive(registry, 'director', {
    scleraMat,
    irisMat,
    catchlightMat,
    glassRimMat,
    champagneMat: shared.champagneMat,
    titaniumMat: shared.titaniumMat,
  });
  director.group.position.set(0.58, 0, 2.02);
  // 3/4 symmetric orientation toward briefing table & camera!
  director.group.rotation.y = -0.68;
  root.add(director.group);

  // -------------------------------------------------------------------------
  // 3. Seated Payroll Compliance Auditor at Dual-Monitor Treasury Terminal
  // -------------------------------------------------------------------------
  const terminalBundle = buildSeatedComplianceAuditorAndTerminal(registry, {
    scleraMat,
    irisMat,
    catchlightMat,
    glassRimMat,
    champagneMat: shared.champagneMat,
    titaniumMat: shared.titaniumMat,
    glassDesktopMat,
  });
  terminalBundle.group.position.set(2.18, 0, 1.98);
  // Faces front-left 3/4 toward camera & briefing table!
  terminalBundle.group.rotation.y = -0.44;
  root.add(terminalBundle.group);

  // -------------------------------------------------------------------------
  // 4. Animated Disbursement Flow Arcs from Central Treasury Vault Column
  // -------------------------------------------------------------------------
  const vaultOrigin = new THREE.Vector3(tablePos.x, 0.98, tablePos.z);
  const arcSpecs: ReadonlyArray<{
    kind: ArcTrack['kind'];
    colorHex: string;
    points: readonly THREE.Vector3[];
  }> = [
    {
      // Arc 0: Central Treasury Vault -> Law 109 Primary Monolith
      kind: 'liquidity',
      colorHex: '#10b981',
      points: [
        vaultOrigin.clone(),
        new THREE.Vector3(-1.25, 1.72, 1.48),
        new THREE.Vector3(-1.82, 2.02, 0.96),
        new THREE.Vector3(-2.2, 1.72, 0.52),
      ],
    },
    {
      // Arc 1: Central Treasury Vault -> Law 109 5-Tier Tax Waterfall Columns
      kind: 'liquidity',
      colorHex: '#34d399',
      points: [
        vaultOrigin.clone(),
        new THREE.Vector3(-0.56, 1.56, 1.44),
        new THREE.Vector3(-0.68, 1.62, 0.94),
        new THREE.Vector3(-0.76, 1.28, 0.52),
      ],
    },
    {
      // Arc 2: Central Treasury Vault -> 48-Month ESOP Equity Escalator (Gold!)
      kind: 'equity',
      colorHex: '#f59e0b',
      points: [
        vaultOrigin.clone(),
        new THREE.Vector3(0.45, 1.78, 1.5),
        new THREE.Vector3(1.36, 1.88, 0.82),
        new THREE.Vector3(2.08, 1.24, 0.16),
      ],
    },
    {
      // Arc 3: Central Treasury Vault -> Auditor Dual-Monitor Treasury Terminal
      kind: 'audit',
      colorHex: '#38bdf8',
      points: [
        vaultOrigin.clone(),
        new THREE.Vector3(0.46, 1.46, 2.24),
        new THREE.Vector3(1.34, 1.42, 2.2),
        new THREE.Vector3(2.02, 0.96, 2.08),
      ],
    },
    {
      // Arc 4: Central Treasury Vault -> Global EOR Corridor Arch Apex
      kind: 'eor',
      colorHex: '#10b981',
      points: [
        vaultOrigin.clone(),
        new THREE.Vector3(-0.18, 2.08, 1.18),
        new THREE.Vector3(0.02, 2.72, 0.02),
        new THREE.Vector3(0.18, 2.52, -1.22),
      ],
    },
  ];

  const arcs: ArcTrack[] = [];
  for (const spec of arcSpecs) {
    const curve = new THREE.CatmullRomCurve3([...spec.points]);
    const tubeGeo = registry.track(new THREE.TubeGeometry(curve, 32, 0.013, 6, false));
    const tubeMat = registry.track(
      new THREE.MeshBasicMaterial({
        color: spec.colorHex,
        transparent: true,
        opacity: 0.42,
      })
    );
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    root.add(tube);
    arcs.push({ curve, tubeMat, kind: spec.kind });
  }

  // Single shared InstancedMesh of 40 glowing disbursement pulses (8 per arc, ZERO per-frame allocs!)
  const PULSES_PER_ARC = 8;
  const TOTAL_PULSES = arcs.length * PULSES_PER_ARC;
  const pulseGeo = registry.track(new THREE.SphereGeometry(0.036, 8, 6));
  const pulseMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#ffffff',
    })
  );
  const pulseInst = new THREE.InstancedMesh(pulseGeo, pulseMat, TOTAL_PULSES);
  const pulseT = new Float32Array(TOTAL_PULSES);

  const colEmerald = new THREE.Color('#34d399');
  const colGold = new THREE.Color('#fbbf24');
  const colSky = new THREE.Color('#38bdf8');
  const scratchPoint = new THREE.Vector3();

  for (let a = 0; a < arcs.length; a += 1) {
    const col =
      arcs[a].kind === 'equity'
        ? colGold
        : arcs[a].kind === 'audit'
          ? colSky
          : colEmerald;
    for (let k = 0; k < PULSES_PER_ARC; k += 1) {
      const idx = a * PULSES_PER_ARC + k;
      pulseT[idx] = k / PULSES_PER_ARC;
      pulseInst.setColorAt(idx, col);
      arcs[a].curve.getPoint(pulseT[idx], scratchPoint);
      scratchDummy.position.copy(scratchPoint);
      scratchDummy.rotation.set(0, 0, 0);
      scratchDummy.scale.set(1, 1, 1);
      scratchDummy.updateMatrix();
      pulseInst.setMatrixAt(idx, scratchDummy.matrix);
    }
  }
  if (pulseInst.instanceColor) pulseInst.instanceColor.needsUpdate = true;
  pulseInst.instanceMatrix.needsUpdate = true;
  root.add(pulseInst);

  // Tag every actor, table, terminal, halo, and flow mesh as hero subject (Rule 13 LOS clear!)
  tagHeroSubject(root);

  // Smooth stateful blenders (zero allocations per frame)
  let smoothEqLift = 0.36;
  let smoothLiqLift = 0.72;
  let smoothHaloY = 0.76;
  let smoothHaloOp = 0.35;
  let smoothSignOff = 0.1;

  const update = (
    dtSec: number,
    simTimeSec: number,
    targets: PavilionActivityRigTargets,
    nightBlend: number,
    cutawayBlend: number
  ): void => {
    const dt = Math.min(0.05, Math.max(0.001, dtSec));
    const lerpK = 1 - Math.exp(-5.8 * dt);

    smoothEqLift += (targets.equityPillarLift - smoothEqLift) * lerpK;
    smoothLiqLift += (targets.liquidityPillarLift - smoothLiqLift) * lerpK;
    smoothHaloY += (0.74 + targets.approvalHaloElevation - smoothHaloY) * lerpK;
    smoothHaloOp += (targets.approvalHaloIntensity - smoothHaloOp) * lerpK;
    smoothSignOff += (targets.cfoSignOffFocus - smoothSignOff) * lerpK;

    // Gentle lift-guard only if cutaway slices far front (keeps visual grounding clean)
    tableBasePad.visible = cutawayBlend < 0.85;

    // 1. Update Central Treasury Vault & Holographic Tabletop Pillars
    vaultColMat.emissiveIntensity =
      (0.65 + targets.vaultColumnGlow * 0.85 + nightBlend * 0.25) *
      (0.92 + 0.08 * Math.sin(simTimeSec * 3.2));
    vaultColMat.emissive.set(
      targets.phase === 'equity_grant' ? '#f59e0b' : '#10b981'
    );

    liquidityMat.emissiveIntensity = 0.55 + targets.disbursementArcIntensity * 0.65 + nightBlend * 0.22;
    equityGoldMat.emissiveIntensity = 0.58 + targets.equityArcIntensity * 0.85 + nightBlend * 0.24;

    for (let i = 0; i < liquidityPillars.length; i += 1) {
      const p = liquidityPillars[i];
      const wave = 0.04 * Math.sin(simTimeSec * 2.6 + i * 0.85);
      const goalH = p.baseH * (0.55 + smoothLiqLift * 0.85) + wave;
      p.curH += (goalH - p.curH) * lerpK;
      p.mesh.scale.set(1, Math.max(0.12, p.curH), 1);
    }

    for (let i = 0; i < equityPillars.length; i += 1) {
      const p = equityPillars[i];
      const wave = 0.045 * Math.sin(simTimeSec * 2.9 + i * 0.72);
      const goalH = p.baseH * (0.45 + smoothEqLift * 1.18) + wave;
      p.curH += (goalH - p.curH) * lerpK;
      p.mesh.scale.set(1, Math.max(0.12, p.curH), 1);
    }

    // 2. Payroll Approval Halo (crowns briefing table cleanly during Board Sign-Off!)
    approvalHaloGroup.position.y = smoothHaloY;
    const haloScale = 0.94 + smoothHaloOp * 0.14 + 0.02 * Math.sin(simTimeSec * 3.0);
    approvalHaloGroup.scale.set(haloScale, 1, haloScale);
    approvalHaloGroup.rotation.y = simTimeSec * (0.35 + smoothHaloOp * 0.55);
    haloOuterMat.opacity = 0.22 + smoothHaloOp * 0.72;
    haloInnerMat.opacity = 0.2 + smoothHaloOp * 0.68;

    // 3. Animate Chief Financial Officer (CFO) — expressive breathing, briefing gesture & sign-off
    const cfoBreath = Math.sin(simTimeSec * 2.1);
    cfo.torsoPivot.scale.set(1, 1 + cfoBreath * 0.012, 1);
    cfo.torsoPivot.rotation.x = 0.05 + smoothSignOff * 0.04 + Math.sin(simTimeSec * 1.1) * 0.02;
    cfo.headPivot.rotation.y =
      Math.sin(simTimeSec * 0.95) * 0.18 * (1 - smoothSignOff * 0.5);
    cfo.headPivot.rotation.x =
      0.08 + Math.sin(simTimeSec * 2.4) * (0.045 + smoothSignOff * 0.06);

    // CFO left arm holds glowing sign-off folio forward; right arm gestures over pillars or signs off
    cfo.leftShoulder.rotation.set(-0.55 - smoothSignOff * 0.12, 0.12, 0.14);
    cfo.leftElbow.rotation.set(-0.78, 0, -0.18);

    const gestureSwing = Math.sin(simTimeSec * 2.3) * 0.16 * targets.cfoGestureEnergy;
    cfo.rightShoulder.rotation.set(
      -0.68 - smoothSignOff * 0.25 + gestureSwing,
      -0.18,
      -0.14 - smoothSignOff * 0.08
    );
    cfo.rightElbow.rotation.set(
      -0.62 - smoothSignOff * 0.28 + Math.cos(simTimeSec * 2.3) * 0.12,
      0,
      0.16
    );
    if (cfo.propGlowMat) {
      cfo.propGlowMat.emissiveIntensity = 0.58 + smoothSignOff * 0.68;
    }

    // 4. Animate People-Ops Director — warm nodding & ESOP pillar presentation
    const dirBreath = Math.sin(simTimeSec * 2.25 + 1.1);
    director.torsoPivot.scale.set(1, 1 + dirBreath * 0.012, 1);
    director.torsoPivot.rotation.x = 0.04 + Math.sin(simTimeSec * 1.2 + 0.8) * 0.022;
    director.headPivot.rotation.y = Math.sin(simTimeSec * 1.05 + 1.4) * 0.2;
    director.headPivot.rotation.x =
      0.06 + Math.sin(simTimeSec * 2.8 + 0.4) * (0.04 + targets.directorNodEnergy * 0.065);

    const eqGesture = Math.sin(simTimeSec * 2.5 + 0.6) * 0.18 * targets.directorNodEnergy;
    director.leftShoulder.rotation.set(
      -0.64 - smoothEqLift * 0.2 + eqGesture,
      0.2,
      0.16
    );
    director.leftElbow.rotation.set(-0.62 + Math.cos(simTimeSec * 2.5) * 0.1, 0, -0.15);

    director.rightShoulder.rotation.set(-0.54, -0.12, -0.14);
    director.rightElbow.rotation.set(-0.78, 0, 0.18);
    if (director.propGlowMat) {
      director.propGlowMat.emissiveIntensity = 0.56 + targets.equityArcIntensity * 0.58;
    }

    // 5. Animate Seated Payroll Compliance Auditor — active keyboard verification rhythm
    const { auditor } = terminalBundle;
    const typeFreq = 5.5 + targets.auditorTypingSpeed * 6.5;
    auditor.torsoPivot.scale.set(1, 1 + Math.sin(simTimeSec * 2.4 + 2.0) * 0.01, 1);
    auditor.torsoPivot.rotation.x = 0.09 + Math.sin(simTimeSec * 1.5) * 0.02;
    // Glances rhythmically between Left PIT Monitor and Right Net-Pay Monitor
    auditor.headPivot.rotation.y = Math.sin(simTimeSec * 1.35) * 0.26;
    auditor.headPivot.rotation.x = 0.08 + Math.sin(simTimeSec * 2.9) * 0.035;

    const tapL = Math.sin(simTimeSec * typeFreq) * 0.08 * targets.auditorTypingSpeed;
    const tapR = Math.sin(simTimeSec * typeFreq + Math.PI) * 0.08 * targets.auditorTypingSpeed;
    auditor.leftShoulder.rotation.set(-0.74, 0.16, 0.08);
    auditor.leftElbow.rotation.set(-0.78 + tapL, 0, -0.16);
    auditor.rightShoulder.rotation.set(-0.74, -0.16, -0.08);
    auditor.rightElbow.rotation.set(-0.78 + tapR, 0, 0.16);

    terminalBundle.tokenMat.emissiveIntensity =
      0.6 + targets.disbursementArcIntensity * 0.75 + 0.15 * Math.sin(simTimeSec * 5.0);
    terminalBundle.keyboardGlowMat.emissiveIntensity =
      0.52 + targets.auditorTypingSpeed * 0.45;

    // 6. Animate Disbursement Flow Arcs & 40 Instanced Luminous Pulses
    for (let a = 0; a < arcs.length; a += 1) {
      const arc = arcs[a];
      const arcBoost =
        arc.kind === 'equity'
          ? targets.equityArcIntensity
          : arc.kind === 'audit'
            ? 0.45 + targets.auditorTypingSpeed * 0.45
            : targets.disbursementArcIntensity;

      arc.tubeMat.opacity = Math.min(0.88, 0.18 + arcBoost * 0.55 + nightBlend * 0.12);

      const speed =
        targets.disbursementPulseSpeed *
        (arc.kind === 'equity'
          ? 0.75 + targets.equityArcIntensity * 0.7
          : arc.kind === 'eor'
            ? 0.8 + targets.disbursementArcIntensity * 0.75
            : 0.9);

      for (let k = 0; k < PULSES_PER_ARC; k += 1) {
        const idx = a * PULSES_PER_ARC + k;
        pulseT[idx] = (pulseT[idx] + dt * speed) % 1;
        arc.curve.getPoint(pulseT[idx], scratchPoint);
        scratchDummy.position.copy(scratchPoint);
        scratchDummy.rotation.set(0, 0, 0);
        const beadScale = (0.75 + arcBoost * 0.65) * (k % 2 === 0 ? 1.15 : 0.86);
        scratchDummy.scale.set(beadScale, beadScale, beadScale);
        scratchDummy.updateMatrix();
        pulseInst.setMatrixAt(idx, scratchDummy.matrix);
      }
    }
    pulseInst.instanceMatrix.needsUpdate = true;
  };

  return { root, update };
}
