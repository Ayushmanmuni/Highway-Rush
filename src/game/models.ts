import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { BikeSpec } from './types';

export interface BikeRig {
  root: THREE.Group;
  leanGroup: THREE.Group;
  steerGroup: THREE.Group;
  riderGroup: THREE.Group;
  riderTorsoPivot: THREE.Group;
  frontWheel: THREE.Object3D;
  rearWheel: THREE.Object3D;
  paintMat: THREE.MeshPhysicalMaterial;
  dashMesh?: THREE.Mesh;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  beamCone: THREE.Mesh;
  highBeamCone: THREE.Mesh;
  roadLightSpread?: THREE.Mesh;
  taillightRoadPool?: THREE.Mesh;
  headlightSpot?: THREE.SpotLight;
  exhaustFlame?: THREE.Mesh;
  rankSprite?: THREE.Sprite;
  rankCanvas?: HTMLCanvasElement;
  rankTexture?: THREE.CanvasTexture;
}

export interface TrafficRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  headlightMats: THREE.MeshStandardMaterial[];
  taillightMats: THREE.MeshStandardMaterial[];
  leftBlinkerMat: THREE.MeshStandardMaterial;
  rightBlinkerMat: THREE.MeshStandardMaterial;
  roadLightPool: THREE.Mesh;
  taillightRoadPool: THREE.Mesh;
  halfWidth: number;
  halfLength: number;
}

export interface CattleRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  legs: THREE.Object3D[];
}

function makeContactShadow(tex: THREE.CanvasTexture, width: number, length: number): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, length), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  return mesh;
}

function makeRankBadge(): {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 144;
  canvas.height = 64;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.65, 0.72, 1);
  sprite.position.set(0, 2.25, 0);
  sprite.renderOrder = 20;
  return { sprite, canvas, texture };
}

export function drawRankBadge(
  canvas: HTMLCanvasElement,
  texture: THREE.CanvasTexture,
  rank: number,
  name: string
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, 144, 64);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.beginPath();
  ctx.roundRect(6, 10, 132, 44, 8);
  ctx.fill();
  ctx.strokeStyle = rank === 1 ? '#f59e0b' : 'rgba(255,255,255,0.32)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = rank === 1 ? '#fbbf24' : '#f8fafc';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`#${rank} ${name.split(' ')[0]}`, 72, 39);
  texture.needsUpdate = true;
}

export function buildMotorcycleModel(
  spec: BikeSpec,
  overrideColor: number | null,
  textures: ProceduralTextureSet,
  options: { isPlayer?: boolean; rivalLabel?: boolean } = {}
): BikeRig {
  const root = new THREE.Group();
  const leanGroup = new THREE.Group();
  const steerGroup = new THREE.Group();
  const riderGroup = new THREE.Group();
  const riderTorsoPivot = new THREE.Group();
  root.add(leanGroup);
  leanGroup.add(steerGroup);
  leanGroup.add(riderGroup);

  root.add(makeContactShadow(textures.contactShadow, 1.38, 2.85));

  const paintColor = overrideColor ?? spec.bodyColor;
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    metalness: 0.56,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    metalness: 0.48,
    roughness: 0.3,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x18212f,
    metalness: 0.82,
    roughness: 0.28,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.85,
    roughness: 0.24,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.96,
    roughness: 0.08,
  });
  const goldForkMat = new THREE.MeshStandardMaterial({
    color: 0xd4a024,
    metalness: 0.88,
    roughness: 0.2,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0f141c,
    metalness: 0.02,
    roughness: 0.92,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: spec.id === 'cruiser' ? 0x2c1b12 : 0x171717,
    metalness: 0.04,
    roughness: 0.78,
  });
  const jacketMat = new THREE.MeshStandardMaterial({
    color: options.isPlayer ? 0x111827 : 0x1e293b,
    metalness: 0.1,
    roughness: 0.66,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.06,
    roughness: 0.8,
  });
  const gloveBootMat = new THREE.MeshStandardMaterial({
    color: 0x161616,
    metalness: 0.16,
    roughness: 0.54,
  });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: options.isPlayer ? spec.accentColor : paintColor,
    metalness: 0.42,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x050811,
    metalness: 0.92,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.25,
    roughness: 0.15,
  });
  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.85,
    roughness: 0.15,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });

  // 1. Multi-Spoke Alloy / Wire-Spoke Wheels, Pinstripe & Floating Brake Rotors
  const wheelRadius = spec.id === 'cruiser' ? 0.34 : 0.32;
  const tireWidth = spec.id === 'sport' ? 0.08 : 0.072;
  const tireGeo = new THREE.TorusGeometry(wheelRadius - 0.062, tireWidth, 14, 32);
  const rimRingGeo = new THREE.TorusGeometry(wheelRadius - 0.118, 0.022, 10, 28);
  const rimStripeGeo = new THREE.TorusGeometry(wheelRadius - 0.116, 0.008, 6, 28);
  const discGeo = new THREE.CylinderGeometry(wheelRadius - 0.135, wheelRadius - 0.135, 0.016, 22);
  discGeo.rotateZ(Math.PI / 2);
  const innerDiscGeo = new THREE.CylinderGeometry(wheelRadius - 0.19, wheelRadius - 0.19, 0.02, 16);
  innerDiscGeo.rotateZ(Math.PI / 2);

  const buildWheel = (zPos: number, isFront: boolean) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;

    const rim = new THREE.Mesh(rimRingGeo, spec.id === 'cruiser' ? chromeMat : frameMat);
    rim.rotation.y = Math.PI / 2;

    const rimStripe = new THREE.Mesh(
      rimStripeGeo,
      spec.id === 'cruiser' ? chromeMat : accentMat
    );
    rimStripe.rotation.y = Math.PI / 2;
    rimStripe.position.x = 0.018;

    wg.add(tire, rim, rimStripe);

    const discSides = isFront && spec.id === 'sport' ? [-0.052, 0.052] : isFront ? [-0.048] : [0.048];
    discSides.forEach((dx) => {
      const disc = new THREE.Mesh(discGeo, chromeMat);
      disc.position.x = dx;
      const carrier = new THREE.Mesh(innerDiscGeo, spec.id === 'sport' ? goldForkMat : frameMat);
      carrier.position.x = dx;
      const caliper = new THREE.Mesh(
        new THREE.BoxGeometry(0.048, 0.088, 0.068),
        new THREE.MeshStandardMaterial({
          color: spec.id === 'sport' ? 0xd4a024 : 0xdc2626,
          metalness: 0.65,
          roughness: 0.3,
        })
      );
      caliper.position.set(dx * 1.06, wheelRadius * 0.42, isFront ? 0.08 : -0.07);
      wg.add(disc, carrier, caliper);
    });

    if (spec.id === 'cruiser') {
      const wireGeo = new THREE.CylinderGeometry(0.006, 0.006, (wheelRadius - 0.115) * 1.95, 5);
      for (let s = 0; s < 10; s++) {
        const sp = new THREE.Mesh(wireGeo, chromeMat);
        sp.rotation.x = (s / 10) * Math.PI;
        sp.rotation.z = s % 2 === 0 ? 0.1 : -0.1;
        wg.add(sp);
      }
    } else {
      const ySpokeGeo = new THREE.BoxGeometry(0.026, wheelRadius - 0.12, 0.022);
      for (let s = 0; s < 5; s++) {
        const baseAng = (s / 5) * Math.PI * 2;
        [-0.14, 0.14].forEach((split) => {
          const sp = new THREE.Mesh(ySpokeGeo, frameMat);
          const ang = baseAng + split;
          sp.position.set(0, Math.cos(ang) * (wheelRadius - 0.13) * 0.5, Math.sin(ang) * (wheelRadius - 0.13) * 0.5);
          sp.rotation.x = ang;
          wg.add(sp);
        });
      }
    }

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.058, 0.145, 12).rotateZ(Math.PI / 2),
      frameMat
    );
    wg.add(hub);
    wg.position.set(0, wheelRadius, zPos);
    return wg;
  };

  const frontWheel = buildWheel(0, true);
  frontWheel.position.set(0, wheelRadius, -0.76);
  const rearWheel = buildWheel(0.73, false);
  leanGroup.add(rearWheel);

  // Sculpted Swingarm, Rear Chain Sprocket & Shock Suspension
  const swingarmGeo = new THREE.BoxGeometry(0.058, 0.078, 0.72);
  const swingL = new THREE.Mesh(swingarmGeo, alloyMat);
  swingL.position.set(-0.145, 0.36, 0.42);
  const swingR = swingL.clone();
  swingR.position.x = 0.145;
  const sprocket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.125, 0.014, 18).rotateZ(Math.PI / 2),
    alloyMat
  );
  sprocket.position.set(-0.11, wheelRadius, 0.73);
  leanGroup.add(swingL, swingR, sprocket);

  if (spec.id === 'cruiser') {
    [-0.16, 0.16].forEach((sx) => {
      const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.34, 8), chromeMat);
      shock.position.set(sx, 0.54, 0.56);
      shock.rotation.x = 0.36;
      leanGroup.add(shock);
    });
  } else {
    const monoSpring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, 0.28, 10),
      new THREE.MeshStandardMaterial({ color: spec.id === 'sport' ? 0xeab308 : 0xdc2626, roughness: 0.35 })
    );
    monoSpring.position.set(0, 0.52, 0.34);
    monoSpring.rotation.x = 0.58;
    leanGroup.add(monoSpring);
  }

  const rearFender = new THREE.Mesh(
    new THREE.CylinderGeometry(wheelRadius + 0.055, wheelRadius + 0.055, 0.2, 14, 1, true, -0.75, 1.45),
    frameMat
  );
  rearFender.rotation.z = Math.PI / 2;
  rearFender.position.set(0, wheelRadius + 0.02, 0.73);
  leanGroup.add(rearFender);

  // 2. Engine Block, Crankcase Covers, Cooling Fins / Oil Cooler & Sculpted Exhaust
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.33, 0.48), frameMat);
  engineBlock.position.set(0, 0.43, 0.02);
  engineBlock.castShadow = true;
  const clutchCoverR = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.115, 0.06, 14).rotateZ(Math.PI / 2),
    spec.id === 'cruiser' ? chromeMat : alloyMat
  );
  clutchCoverR.position.set(0.17, 0.39, 0.06);
  const statorCoverL = clutchCoverR.clone();
  statorCoverL.position.set(-0.17, 0.4, -0.02);
  const cylinderHead = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.14, 0.25, 12), chromeMat);
  cylinderHead.position.set(0, 0.61, -0.06);
  cylinderHead.rotation.x = 0.26;
  const radiator = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.055), frameMat);
  radiator.position.set(0, 0.56, -0.27);
  leanGroup.add(engineBlock, clutchCoverR, statorCoverL, cylinderHead, radiator);

  for (let f = 0; f < 5; f++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.014, 0.26), chromeMat);
    fin.position.set(0, 0.51 + f * 0.04, -0.06);
    leanGroup.add(fin);
  }

  // Belly pan for sport/commuter
  if (spec.id !== 'cruiser') {
    const bellyPan = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.52), spec.id === 'sport' ? paintMat : frameMat);
    bellyPan.position.set(0, 0.26, -0.04);
    bellyPan.rotation.x = -0.14;
    leanGroup.add(bellyPan);
  }

  // Perimeter / Trellis frame rails
  const frameCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.88, -0.46),
    new THREE.Vector3(0.15, 0.75, -0.05),
    new THREE.Vector3(0.135, 0.63, 0.48),
  ]);
  const frameTubeR = new THREE.Mesh(new THREE.TubeGeometry(frameCurve, 12, 0.024, 6, false), alloyMat);
  const frameTubeL = frameTubeR.clone();
  frameTubeL.scale.x = -1;
  leanGroup.add(frameTubeR, frameTubeL);

  // Header pipe + sculpted muffler
  const headerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, 0.56, -0.2),
    new THREE.Vector3(0.16, 0.3, -0.18),
    new THREE.Vector3(0.2, 0.27, 0.18),
  ]);
  const headerPipe = new THREE.Mesh(
    new THREE.TubeGeometry(headerCurve, 10, 0.024, 8, false),
    spec.id === 'cruiser' ? chromeMat : alloyMat
  );
  leanGroup.add(headerPipe);

  const exhPts =
    spec.id === 'sport'
      ? [
          new THREE.Vector2(0.03, 0),
          new THREE.Vector2(0.052, 0.15),
          new THREE.Vector2(0.068, 0.52),
          new THREE.Vector2(0.045, 0.6),
        ]
      : [
          new THREE.Vector2(0.03, 0),
          new THREE.Vector2(0.042, 0.24),
          new THREE.Vector2(0.062, 0.4),
          new THREE.Vector2(0.064, 0.84),
          new THREE.Vector2(0.046, 0.92),
        ];
  const exhaustGeo = new THREE.LatheGeometry(exhPts, 14);
  exhaustGeo.rotateX(Math.PI / 2);
  const exhaust = new THREE.Mesh(exhaustGeo, spec.id === 'cruiser' ? chromeMat : frameMat);
  exhaust.position.set(0.21, spec.id === 'sport' ? 0.36 : 0.3, spec.id === 'sport' ? 0.24 : 0.08);
  exhaust.rotation.x = spec.id === 'sport' ? -0.34 : -0.12;
  const exhaustTip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.048, 0.08, 12).rotateX(Math.PI / 2),
    chromeMat
  );
  exhaustTip.position.set(0.21, spec.id === 'sport' ? 0.56 : 0.4, spec.id === 'sport' ? 0.8 : 0.98);
  exhaustTip.rotation.x = exhaust.rotation.x;
  const heatShield = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.078, spec.id === 'sport' ? 0.34 : 0.42),
    spec.id === 'cruiser' ? chromeMat : alloyMat
  );
  heatShield.position.set(0.268, spec.id === 'sport' ? 0.43 : 0.35, spec.id === 'sport' ? 0.48 : 0.44);
  heatShield.rotation.x = exhaust.rotation.x;
  leanGroup.add(exhaust, exhaustTip, heatShield);

  if (spec.id === 'cruiser') {
    const exhaustL = exhaust.clone();
    exhaustL.position.x = -0.21;
    const tipL = exhaustTip.clone();
    tipL.position.x = -0.21;
    const shieldL = heatShield.clone();
    shieldL.position.x = -0.268;
    leanGroup.add(exhaustL, tipL, shieldL);
  }

  // 3. Sculpted Fuel Tank, Beveled Side Shrouds, Stepped Seat & Tail Section
  const tankPts =
    spec.id === 'cruiser'
      ? [
          new THREE.Vector2(0.01, -0.33),
          new THREE.Vector2(0.18, -0.23),
          new THREE.Vector2(0.23, -0.02),
          new THREE.Vector2(0.14, 0.24),
          new THREE.Vector2(0.02, 0.33),
        ]
      : [
          new THREE.Vector2(0.01, -0.34),
          new THREE.Vector2(0.185, -0.22),
          new THREE.Vector2(0.225, 0.04),
          new THREE.Vector2(0.15, 0.26),
          new THREE.Vector2(0.02, 0.33),
        ];
  const tankGeo = new THREE.LatheGeometry(tankPts, 18);
  tankGeo.rotateX(Math.PI / 2);
  tankGeo.scale(1.02, 0.74, 1.0);
  const tank = new THREE.Mesh(tankGeo, paintMat);
  tank.position.set(0, 0.81, -0.16);
  tank.castShadow = true;
  leanGroup.add(tank);

  // Tank knee pads & racing stripe / chrome badge
  const tankPadGeo = new THREE.BoxGeometry(0.03, 0.11, 0.24);
  [-0.175, 0.175].forEach((kx) => {
    const pad = new THREE.Mesh(tankPadGeo, seatMat);
    pad.position.set(kx, 0.8, -0.06);
    pad.rotation.y = kx > 0 ? -0.18 : 0.18;
    leanGroup.add(pad);
  });

  if (spec.id === 'cruiser') {
    [-0.19, 0.19].forEach((bx) => {
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.055, 0.2), chromeMat);
      badge.position.set(bx, 0.84, -0.18);
      leanGroup.add(badge);
    });
  } else {
    // Sculpted extruded tank shrouds / air-scoop wings
    const shroudShape = new THREE.Shape();
    shroudShape.moveTo(0, 0);
    shroudShape.lineTo(0.26, 0.14);
    shroudShape.lineTo(0.32, 0.02);
    shroudShape.lineTo(0.14, -0.22);
    shroudShape.lineTo(-0.04, -0.16);
    shroudShape.closePath();
    const shroudGeo = new THREE.ExtrudeGeometry(shroudShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    shroudGeo.rotateY(Math.PI / 2);
    [-0.2, 0.16].forEach((sx) => {
      const shroud = new THREE.Mesh(shroudGeo, spec.id === 'sport' ? paintMat : accentMat);
      shroud.position.set(sx, 0.74, -0.24);
      leanGroup.add(shroud);
    });
  }

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.022, 14), chromeMat);
  cap.position.set(0, 0.96, -0.18);
  leanGroup.add(cap);

  // Sculpted Extruded Stepped Seat
  const seatShape = new THREE.Shape();
  seatShape.moveTo(-0.34, 0);
  seatShape.lineTo(0.34, 0.02);
  seatShape.lineTo(0.38, spec.id === 'sport' ? 0.17 : 0.13);
  seatShape.lineTo(0.04, spec.id === 'sport' ? 0.15 : 0.11);
  seatShape.lineTo(-0.04, 0.085);
  seatShape.lineTo(-0.34, 0.06);
  seatShape.closePath();
  const seatGeo = new THREE.ExtrudeGeometry(seatShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  seatGeo.rotateY(Math.PI / 2);
  seatGeo.translate(-0.12, 0, 0);
  const seat = new THREE.Mesh(seatGeo, seatMat);
  seat.position.set(0, spec.id === 'cruiser' ? 0.64 : 0.72, 0.36);
  leanGroup.add(seat);

  // Aerodynamic Tail Cowl & Grab Rail
  const tailCowl = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.12, 0.44),
    paintMat
  );
  tailCowl.position.set(0, 0.81, 0.7);
  tailCowl.rotation.x = spec.id === 'sport' ? -0.28 : -0.18;
  leanGroup.add(tailCowl);

  if (spec.id !== 'sport') {
    const grabCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.13, 0.84, 0.65),
      new THREE.Vector3(-0.14, 0.87, 0.9),
      new THREE.Vector3(0.14, 0.87, 0.9),
      new THREE.Vector3(0.13, 0.84, 0.65),
    ]);
    const grabRail = new THREE.Mesh(
      new THREE.TubeGeometry(grabCurve, 12, 0.015, 6, false),
      spec.id === 'cruiser' ? chromeMat : alloyMat
    );
    leanGroup.add(grabRail);
  }

  const taillightHousing = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.075, 0.05), frameMat);
  taillightHousing.position.set(0, 0.83, 0.905);
  const taillightMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.055), taillightMat);
  taillightMesh.position.set(0, 0.83, 0.925);
  const rearFenderStalk = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.04), frameMat);
  rearFenderStalk.position.set(0, 0.72, 0.94);
  rearFenderStalk.rotation.x = -0.22;
  const rearPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.095, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 })
  );
  rearPlate.position.set(0, 0.66, 0.965);
  rearPlate.rotation.x = -0.22;
  const rearReflector = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.025, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.45 })
  );
  rearReflector.position.set(0, 0.59, 0.985);
  const rearBlinkerMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
  });
  [-0.14, 0.14].forEach((bx) => {
    const rb = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.026, 0.036), rearBlinkerMat);
    rb.position.set(bx, 0.75, 0.94);
    leanGroup.add(rb);
  });
  leanGroup.add(taillightHousing, taillightMesh, rearFenderStalk, rearPlate, rearReflector);

  // 4. Front Steering Assembly: USD/Gaitered Forks, Fairing/Headlamp, Mirrors & Prominent 3D Speedometer
  steerGroup.position.set(0, 0.96, -0.46);
  leanGroup.add(steerGroup);

  const upperForkMat = spec.id === 'sport' ? goldForkMat : chromeMat;
  const forkOuterGeo = new THREE.CylinderGeometry(0.03, 0.028, 0.46, 10);
  const forkInnerGeo = new THREE.CylinderGeometry(0.023, 0.024, 0.36, 10);
  const forkAngle = spec.id === 'cruiser' ? -0.42 : -0.3;
  [-0.115, 0.115].forEach((fx) => {
    const forkUpper = new THREE.Mesh(forkOuterGeo, upperForkMat);
    forkUpper.position.set(fx, -0.18, -0.1);
    forkUpper.rotation.x = forkAngle;
    const forkLower = new THREE.Mesh(
      forkInnerGeo,
      spec.id === 'sport' ? chromeMat : spec.id === 'cruiser' ? tireMat : alloyMat
    );
    forkLower.position.set(fx, -0.44, -0.19);
    forkLower.rotation.x = forkAngle;
    steerGroup.add(forkUpper, forkLower);
  });

  frontWheel.position.set(0, wheelRadius - 0.96, -0.3);
  steerGroup.add(frontWheel);

  const frontFender = new THREE.Mesh(
    new THREE.CylinderGeometry(wheelRadius + 0.038, wheelRadius + 0.038, 0.17, 14, 1, true, -0.7, 1.4),
    paintMat
  );
  frontFender.rotation.z = Math.PI / 2;
  frontFender.position.copy(frontWheel.position);
  steerGroup.add(frontFender);

  // Class-specific Front Fairing & Multi-Element Headlight with DRLs
  if (spec.id === 'sport' || spec.id === 'superbike') {
    const fairingShape = new THREE.Shape();
    fairingShape.moveTo(0, -0.22);
    fairingShape.lineTo(0.28, -0.02);
    fairingShape.lineTo(0.18, 0.14);
    fairingShape.lineTo(-0.22, 0.1);
    fairingShape.lineTo(-0.34, -0.2);
    fairingShape.closePath();
    const fairingGeo = new THREE.ExtrudeGeometry(fairingShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    fairingGeo.rotateY(Math.PI / 2);
    fairingGeo.translate(-0.21, 0, 0);
    const fairing = new THREE.Mesh(fairingGeo, paintMat);
    fairing.position.set(0, -0.08, -0.18);
    steerGroup.add(fairing);

    // Side fairing wings sweeping down over radiator
    [-0.19, 0.19].forEach((wx) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.4), paintMat);
      wing.position.set(wx, -0.28, -0.02);
      wing.rotation.x = 0.22;
      steerGroup.add(wing);
      if (spec.id === 'superbike') {
        const downforceWing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.16), accentMat);
        downforceWing.position.set(wx + (wx > 0 ? 0.07 : -0.07), -0.18, -0.26);
        downforceWing.rotation.z = wx > 0 ? -0.18 : 0.18;
        steerGroup.add(downforceWing);
      }
    });

    // Twin slanted LED projector lamps + DRL eyebrows
    [-0.1, 0.1].forEach((lx) => {
      const proj = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.045, 0.04, 12).rotateX(Math.PI / 2),
        headlightMat
      );
      proj.position.set(lx, -0.14, -0.4);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.016, 0.03), drlMat);
      brow.position.set(lx, -0.08, -0.39);
      brow.rotation.z = lx < 0 ? -0.24 : 0.24;
      steerGroup.add(proj, brow);
    });
  } else if (spec.id === 'cruiser') {
    const bucket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.085, 0.16, 16).rotateX(Math.PI / 2),
      chromeMat
    );
    bucket.position.set(0, -0.12, -0.25);
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.105, 0.028, 16).rotateX(Math.PI / 2),
      headlightMat
    );
    lens.position.set(0, -0.12, -0.33);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.01, 6, 20), drlMat);
    halo.position.set(0, -0.12, -0.34);
    steerGroup.add(bucket, lens, halo);
  } else {
    // Commuter streetfighter LED cowl
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.25, 0.2), paintMat);
    cowl.position.set(0, -0.13, -0.24);
    cowl.rotation.x = 0.24;
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.04), headlightMat);
    lens.position.set(0, -0.14, -0.34);
    [-0.085, 0.085].forEach((dx) => {
      const fang = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.095, 0.03), drlMat);
      fang.position.set(dx, -0.12, -0.35);
      fang.rotation.z = dx < 0 ? 0.22 : -0.22;
      steerGroup.add(fang);
    });
    steerGroup.add(cowl, lens);
  }

  const blinkerMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.4,
  });
  [-0.18, 0.18].forEach((bx) => {
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.03, 0.04), blinkerMat);
    ind.position.set(bx, -0.1, -0.22);
    steerGroup.add(ind);
  });

  // Smoked Aerodynamic Windscreen
  const windscreen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 0.34, 16, 1, true, -0.95, 1.9),
    new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.42,
      roughness: 0.06,
      clearcoat: 1.0,
      side: THREE.DoubleSide,
    })
  );
  windscreen.position.set(0, 0.09, -0.23);
  windscreen.rotation.x = -0.6;
  steerGroup.add(windscreen);

  // Handlebars, Grips, Brake/Clutch Levers, Switchgear & Mirrors
  const barW = spec.id === 'cruiser' ? 0.78 : spec.id === 'sport' ? 0.62 : 0.7;
  const barY = spec.id === 'sport' ? 0.01 : 0.06;
  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, barW, 12).rotateZ(Math.PI / 2),
    chromeMat
  );
  bar.position.set(0, barY, 0.01);
  steerGroup.add(bar);

  [-1, 1].forEach((side) => {
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.145, 12).rotateZ(Math.PI / 2),
      gloveBootMat
    );
    grip.position.set(side * (barW * 0.46), barY, 0.01);

    const barEnd = new THREE.Mesh(
      new THREE.CylinderGeometry(0.021, 0.021, 0.025, 10).rotateZ(Math.PI / 2),
      chromeMat
    );
    barEnd.position.set(side * (barW * 0.56), barY, 0.01);

    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.014, 0.022), chromeMat);
    lever.position.set(side * (barW * 0.42), barY - 0.008, -0.042);
    lever.rotation.y = side * 0.18;

    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.16, 8), frameMat);
    stalk.position.set(side * (barW * 0.36), barY + 0.08, -0.02);
    stalk.rotation.z = -side * 0.42;

    const mirrorCase = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.075, 0.032), frameMat);
    mirrorCase.position.set(side * (barW * 0.44), barY + 0.15, -0.03);
    mirrorCase.rotation.y = side * -0.22;

    const mirrorGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.115, 0.058),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.96, roughness: 0.08 })
    );
    mirrorGlass.position.set(side * (barW * 0.44), barY + 0.15, -0.012);
    mirrorGlass.rotation.y = side * -0.22;

    const switchPod = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.058, 0.068), frameMat);
    switchPod.position.set(side * (barW * 0.33), barY, 0.01);
    if (side === 1) {
      const reservoir = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.042, 0.048), seatMat);
      reservoir.position.set(side * (barW * 0.34), barY + 0.038, -0.015);
      steerGroup.add(reservoir);
    }

    steerGroup.add(grip, barEnd, lever, stalk, mirrorCase, mirrorGlass, switchPod);
  });

  // Triple-clamp yoke + ignition key cylinder
  const tripleClamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.032, 0.11), alloyMat);
  tripleClamp.position.set(0, barY - 0.032, -0.04);
  const keySlot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 12), chromeMat);
  keySlot.position.set(0, barY - 0.012, -0.045);
  steerGroup.add(tripleClamp, keySlot);

  // Prominent Raised 3D Analog + Digital Speedometer Instrument Pod (clearly visible in Cockpit View)
  let dashMesh: THREE.Mesh | undefined;
  const dashPodY = barY + 0.095;
  const dashPodZ = -0.115;
  const dashTilt = -0.44;

  const dashFrame = new THREE.Mesh(new THREE.BoxGeometry(0.275, 0.145, 0.04), frameMat);
  dashFrame.position.set(0, dashPodY, dashPodZ);
  dashFrame.rotation.x = dashTilt;

  const dashBezel = new THREE.Mesh(new THREE.BoxGeometry(0.285, 0.152, 0.022), alloyMat);
  dashBezel.position.set(0, dashPodY, dashPodZ + 0.01);
  dashBezel.rotation.x = dashTilt;

  // Glare hood brow over speedometer cluster
  const dashHood = new THREE.Mesh(new THREE.BoxGeometry(0.278, 0.016, 0.062), frameMat);
  dashHood.position.set(0, dashPodY + 0.068, dashPodZ - 0.014);
  dashHood.rotation.x = dashTilt + 0.18;

  steerGroup.add(dashFrame, dashBezel, dashHood);

  if (spec.id === 'cruiser') {
    [-0.088, 0.088].forEach((gx) => {
      const chromeRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.058, 0.008, 8, 20),
        chromeMat
      );
      chromeRing.position.set(gx, dashPodY, dashPodZ + 0.022);
      chromeRing.rotation.x = dashTilt;
      steerGroup.add(chromeRing);
    });
  }

  if (options.isPlayer) {
    dashMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.25, 0.125),
      new THREE.MeshBasicMaterial({ map: textures.cockpitTexture })
    );
    dashMesh.position.set(0, dashPodY, dashPodZ + 0.022);
    dashMesh.rotation.x = dashTilt;

    const dashGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.252, 0.126),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.14,
        roughness: 0.05,
        clearcoat: 1.0,
        depthWrite: false,
      })
    );
    dashGlass.position.set(0, dashPodY, dashPodZ + 0.025);
    dashGlass.rotation.x = dashTilt;
    steerGroup.add(dashMesh, dashGlass);
  }

  // 5. Articulated Sculpted Rider (Armored Jacket, Helmet, Gloves, Knee Guards, Boots)
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.24), pantsMat);
  pelvis.position.set(0, 0.82, 0.24);
  riderGroup.add(pelvis);

  [-1, 1].forEach((side) => {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.066, 0.42, 10), pantsMat);
    thigh.position.set(side * 0.17, 0.72, 0.08);
    thigh.rotation.x = 0.96;
    thigh.rotation.z = side * 0.16;

    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), accentMat);
    kneePad.position.set(side * 0.21, 0.62, -0.09);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.05, 0.4, 10), pantsMat);
    shin.position.set(side * 0.2, 0.44, 0.04);
    shin.rotation.x = -0.45;

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.115, 0.23), gloveBootMat);
    boot.position.set(side * 0.2, 0.26, 0.1);

    riderGroup.add(thigh, kneePad, shin, boot);
  });

  riderTorsoPivot.position.set(0, 0.86, 0.22);
  riderGroup.add(riderTorsoPivot);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.198, 0.155, 0.48, 12).scale(1.18, 1, 0.74),
    jacketMat
  );
  torso.position.set(0, 0.26, -0.04);
  torso.castShadow = true;
  const backHump = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.28, 0.095),
    spec.id === 'sport' || spec.id === 'superbike' ? accentMat : jacketMat
  );
  backHump.position.set(0, 0.34, 0.095);
  backHump.rotation.x = -0.18;
  const neckCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.098, 0.07, 10), gloveBootMat);
  neckCollar.position.set(0, 0.5, -0.08);
  const backStripe = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.34, 0.02), accentMat);
  backStripe.position.set(0, 0.28, 0.142);
  backStripe.rotation.x = -0.18;
  riderTorsoPivot.add(torso, backHump, neckCollar, backStripe);

  [-1, 1].forEach((side) => {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.094, 10, 10), accentMat);
    shoulder.position.set(side * 0.22, 0.44, -0.06);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.32, 8), jacketMat);
    upperArm.position.set(side * 0.25, 0.35, -0.2);
    upperArm.rotation.x = 1.05;
    upperArm.rotation.z = side * 0.14;

    const elbowPad = new THREE.Mesh(new THREE.SphereGeometry(0.054, 8, 8), gloveBootMat);
    elbowPad.position.set(side * 0.265, 0.28, -0.31);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.3, 8), jacketMat);
    forearm.position.set(side * 0.27, 0.24, -0.42);
    forearm.rotation.x = 1.38;

    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.068, 0.105), gloveBootMat);
    glove.position.set(side * 0.29, 0.16, -0.56);

    riderTorsoPivot.add(shoulder, upperArm, elbowPad, forearm, glove);
  });

  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 0.62, -0.12);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), helmetMat);
  shell.scale.set(0.95, 1.06, 1.16);
  shell.castShadow = true;
  const crownStripe = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.032, 0.28), frameMat);
  crownStripe.position.set(0, 0.155, 0.02);
  const chinBar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.14), helmetMat);
  chinBar.position.set(0, -0.06, -0.12);
  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.154, 0.154, 0.096, 16, 1, true, -0.88, 1.76),
    visorMat
  );
  visor.position.set(0, 0.01, -0.04);
  visor.rotation.y = Math.PI;
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.052, 0.125), accentMat);
  spoiler.position.set(0, 0.095, 0.135);
  spoiler.rotation.x = -0.25;
  helmetGroup.add(shell, crownStripe, chinBar, visor, spoiler);
  riderTorsoPivot.add(helmetGroup);

  riderTorsoPivot.rotation.x = spec.id === 'sport' ? -0.52 : spec.id === 'cruiser' ? -0.16 : -0.32;

  // 6. Road-Spreading Directional Headlight Projection (No Rounded Blob Glow)
  // Keep atmospheric cones invisible/near-zero and project light onto road via SpotLight.map + ground spread sheet
  const beamGeo = new THREE.PlaneGeometry(0.01, 0.01);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const beamCone = new THREE.Mesh(beamGeo, beamMat);
  beamCone.visible = false;
  const highBeamCone = new THREE.Mesh(beamGeo, beamMat.clone());
  highBeamCone.visible = false;
  leanGroup.add(beamCone, highBeamCone);

  let roadLightSpread: THREE.Mesh | undefined;
  let taillightRoadPool: THREE.Mesh | undefined;
  let headlightSpot: THREE.SpotLight | undefined;
  let exhaustFlame: THREE.Mesh | undefined;

  // Ground-projected forward headlight spread fan (hugged to asphalt plane)
  const spreadGeo = new THREE.PlaneGeometry(8.5, 34);
  spreadGeo.rotateX(-Math.PI / 2);
  const spreadMat = new THREE.MeshBasicMaterial({
    map: textures.headlightSpreadTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  roadLightSpread = new THREE.Mesh(spreadGeo, spreadMat);
  roadLightSpread.position.set(0, 0.036, -17.8);
  root.add(roadLightSpread);

  const tlPoolGeo = new THREE.PlaneGeometry(2.4, 3.6);
  tlPoolGeo.rotateX(-Math.PI / 2);
  const tlPoolMat = new THREE.MeshBasicMaterial({
    map: textures.taillightRoadGlowTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  taillightRoadPool = new THREE.Mesh(tlPoolGeo, tlPoolMat);
  taillightRoadPool.position.set(0, 0.034, 2.35);
  root.add(taillightRoadPool);

  if (options.isPlayer) {
    headlightSpot = new THREE.SpotLight(0xfffbeb, 0, 74, Math.PI / 3.4, 0.72, 1.1);
    headlightSpot.map = textures.headlightSpreadTex;
    headlightSpot.position.set(0, 0.94, -0.78);
    headlightSpot.target.position.set(0, 0.0, -28);
    leanGroup.add(headlightSpot);
    leanGroup.add(headlightSpot.target);

    const flameGeo = new THREE.ConeGeometry(0.068, 0.4, 8);
    flameGeo.rotateX(Math.PI / 2);
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    exhaustFlame = new THREE.Mesh(flameGeo, flameMat);
    exhaustFlame.position.set(0.21, spec.id === 'sport' ? 0.58 : 0.42, 1.08);
    leanGroup.add(exhaustFlame);
  }

  let rankSprite: THREE.Sprite | undefined;
  let rankCanvas: HTMLCanvasElement | undefined;
  let rankTexture: THREE.CanvasTexture | undefined;
  if (options.rivalLabel) {
    const badge = makeRankBadge();
    rankSprite = badge.sprite;
    rankCanvas = badge.canvas;
    rankTexture = badge.texture;
    root.add(rankSprite);
  }

  return {
    root,
    leanGroup,
    steerGroup,
    riderGroup,
    riderTorsoPivot,
    frontWheel,
    rearWheel,
    paintMat,
    dashMesh,
    headlightMat,
    taillightMat,
    beamCone,
    highBeamCone,
    roadLightSpread,
    taillightRoadPool,
    headlightSpot,
    exhaustFlame,
    rankSprite,
    rankCanvas,
    rankTexture,
  };
}

export function buildPlayerCarModel(
  spec: BikeSpec,
  overrideColor: number | null,
  textures: ProceduralTextureSet,
  options: { isPlayer?: boolean; rivalLabel?: boolean } = {}
): BikeRig {
  const root = new THREE.Group();
  const leanGroup = new THREE.Group();
  const steerGroup = new THREE.Group();
  const riderGroup = new THREE.Group();
  const riderTorsoPivot = new THREE.Group();
  root.add(leanGroup);
  leanGroup.add(steerGroup);
  leanGroup.add(riderGroup);

  const isSuv = spec.id === 'suv_4x4';
  const isHatch = spec.id === 'hatch_gt';
  const bodyLen = isHatch ? 3.55 : isSuv ? 4.2 : 4.1;
  const bodyW = isSuv ? 1.82 : 1.68;

  root.add(makeContactShadow(textures.contactShadow, bodyW + 0.55, bodyLen + 0.55));

  const paintColor = overrideColor ?? spec.bodyColor;
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    metalness: 0.58,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.72,
    metalness: 0.25,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    metalness: 0.85,
    roughness: 0.22,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    metalness: 0.45,
    roughness: 0.3,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    roughness: 0.06,
    metalness: 0.2,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.72,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.45,
    roughness: 0.15,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });

  // Sculpted car body silhouette per class
  const profile = new THREE.Shape();
  if (isSuv) {
    profile.moveTo(-2.02, 0.34);
    profile.lineTo(2.04, 0.34);
    profile.lineTo(2.02, 1.02);
    profile.lineTo(1.75, 1.68);
    profile.lineTo(-0.62, 1.68);
    profile.lineTo(-1.18, 1.08);
    profile.lineTo(-2.04, 0.96);
    profile.closePath();
  } else if (isHatch) {
    profile.moveTo(-1.72, 0.26);
    profile.lineTo(1.74, 0.26);
    profile.lineTo(1.66, 0.84);
    profile.lineTo(1.26, 1.38);
    profile.lineTo(-0.34, 1.38);
    profile.lineTo(-0.92, 0.88);
    profile.lineTo(-1.72, 0.72);
    profile.closePath();
  } else {
    profile.moveTo(-2.0, 0.24);
    profile.lineTo(2.0, 0.24);
    profile.lineTo(1.94, 0.78);
    profile.lineTo(1.28, 0.94);
    profile.lineTo(0.76, 1.36);
    profile.lineTo(-0.56, 1.36);
    profile.lineTo(-1.12, 0.92);
    profile.lineTo(-1.98, 0.76);
    profile.closePath();
  }

  const carGeo = new THREE.ExtrudeGeometry(profile, {
    depth: bodyW,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  carGeo.rotateY(-Math.PI / 2);
  carGeo.translate(bodyW * 0.5, 0, 0);
  const carBody = new THREE.Mesh(carGeo, paintMat);
  carBody.castShadow = true;
  leanGroup.add(carBody);

  // Underbody skid/chassis pan & bumpers
  const frontZ = isHatch ? -1.78 : -2.06;
  const rearZ = isHatch ? 1.78 : 2.06;
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.08, 0.22, 0.2), trimMat);
  frontBumper.position.set(0, isSuv ? 0.42 : 0.34, frontZ);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.08, 0.22, 0.2), trimMat);
  rearBumper.position.set(0, isSuv ? 0.44 : 0.36, rearZ);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.56, 0.24, 0.08), trimMat);
  grille.position.set(0, isSuv ? 0.72 : 0.56, frontZ - 0.02);
  const rearPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.13, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  );
  rearPlate.position.set(0, isSuv ? 0.68 : 0.54, rearZ + 0.04);
  leanGroup.add(frontBumper, rearBumper, grille, rearPlate);

  // Tinted glass cabin
  const winY = isSuv ? 1.38 : 1.14;
  const frontWindshield = new THREE.Mesh(new THREE.PlaneGeometry(bodyW * 0.82, 0.62), glassMat);
  frontWindshield.position.set(0, winY, isSuv ? -0.92 : -0.84);
  frontWindshield.rotation.y = Math.PI;
  frontWindshield.rotation.x = isSuv ? 0.55 : 0.74;
  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(bodyW * 0.8, 0.54), glassMat);
  rearGlass.position.set(0, winY, isHatch ? 1.44 : isSuv ? 1.88 : 1.04);
  rearGlass.rotation.x = isSuv ? -0.34 : -0.76;
  leanGroup.add(frontWindshield, rearGlass);

  [-bodyW * 0.5 - 0.07, bodyW * 0.5 + 0.07].forEach((sx) => {
    const sideWin = new THREE.Mesh(new THREE.PlaneGeometry(isHatch ? 1.45 : 1.75, 0.36), glassMat);
    sideWin.position.set(sx, winY - 0.04, 0.2);
    sideWin.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.1), paintMat);
    mirror.position.set(sx + (sx > 0 ? 0.06 : -0.06), isSuv ? 1.12 : 0.92, -0.68);
    leanGroup.add(sideWin, mirror);
  });

  if (isSuv) {
    [-0.58, 0.58].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 2.2), alloyMat);
      rail.position.set(rx, 1.74, 0.52);
      leanGroup.add(rail);
    });
    const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 16).rotateX(Math.PI / 2), trimMat);
    spareTire.position.set(0, 0.96, rearZ + 0.08);
    leanGroup.add(spareTire);
  } else {
    const spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.84, 0.05, 0.24), accentMat);
    spoilerWing.position.set(0, isHatch ? 1.42 : 0.98, isHatch ? 1.54 : 1.82);
    leanGroup.add(spoilerWing);
  }

  // Headlights & Taillights
  [-bodyW * 0.36, bodyW * 0.36].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.15, 0.08), headlightMat);
    hl.position.set(lx, isSuv ? 0.78 : 0.58, frontZ - 0.02);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), taillightMat);
    tl.position.set(lx, isSuv ? 0.86 : 0.66, rearZ + 0.02);
    leanGroup.add(hl, tl);
  });

  // 4 Wheels rotated cleanly via frontWheel & rearWheel parent axles
  const wheelR = isSuv ? 0.42 : 0.34;
  const wheelW = isSuv ? 0.28 : 0.23;
  const wheelTrack = bodyW * 0.5 + 0.02;
  const frontAxleZ = isHatch ? -1.16 : -1.32;
  const rearAxleZ = isHatch ? 1.16 : 1.32;
  const frontWheel = new THREE.Group();
  frontWheel.position.set(0, wheelR, frontAxleZ);
  const rearWheel = new THREE.Group();
  rearWheel.position.set(0, wheelR, rearAxleZ);

  const makeCarWheel = (wx: number) => {
    const wg = new THREE.Group();
    wg.position.set(wx, 0, 0);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 18).rotateZ(Math.PI / 2), trimMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.62, wheelR * 0.62, wheelW + 0.02, 12).rotateZ(Math.PI / 2), alloyMat);
    const spokeA = new THREE.Mesh(new THREE.BoxGeometry(wheelW + 0.035, wheelR * 1.12, 0.045), trimMat);
    const spokeB = new THREE.Mesh(new THREE.BoxGeometry(wheelW + 0.035, 0.045, wheelR * 1.12), trimMat);
    const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.2, wheelR * 0.2, wheelW + 0.04, 10).rotateZ(Math.PI / 2), accentMat);
    wg.add(tire, rim, spokeA, spokeB, centerCap);
    return wg;
  };
  frontWheel.add(makeCarWheel(-wheelTrack), makeCarWheel(wheelTrack));
  rearWheel.add(makeCarWheel(-wheelTrack), makeCarWheel(wheelTrack));
  leanGroup.add(frontWheel, rearWheel);

  const finAntenna = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.18), trimMat);
  finAntenna.position.set(0, isSuv ? 1.72 : 1.4, isSuv ? 1.25 : 0.72);
  leanGroup.add(finAntenna);

  // Cockpit Steering Wheel + Digital Speedometer Dash (visible in hood/cockpit camera)
  steerGroup.position.set(0.36, 0.94, -0.58);
  leanGroup.add(steerGroup);
  const steeringRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 20), trimMat);
  steeringRim.rotation.x = -0.35;
  const steeringHub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12).rotateX(Math.PI / 2), accentMat);
  steerGroup.add(steeringRim, steeringHub);

  let dashMesh: THREE.Mesh | undefined;
  if (options.isPlayer) {
    const dashBacking = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.04), trimMat);
    dashBacking.position.set(0, 1.02, -0.78);
    dashBacking.rotation.x = -0.22;
    dashMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.14),
      new THREE.MeshBasicMaterial({ map: textures.cockpitTexture })
    );
    dashMesh.position.set(0, 1.02, -0.755);
    dashMesh.rotation.x = -0.22;
    leanGroup.add(dashBacking, dashMesh);
  }

  // Road-Spreading Dual Car Headlight Projection
  const beamGeo = new THREE.PlaneGeometry(0.01, 0.01);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0, depthWrite: false });
  const beamCone = new THREE.Mesh(beamGeo, beamMat);
  beamCone.visible = false;
  const highBeamCone = new THREE.Mesh(beamGeo, beamMat.clone());
  highBeamCone.visible = false;
  leanGroup.add(beamCone, highBeamCone);

  const spreadGeo = new THREE.PlaneGeometry(9.6, 36);
  spreadGeo.rotateX(-Math.PI / 2);
  const roadLightSpread = new THREE.Mesh(
    spreadGeo,
    new THREE.MeshBasicMaterial({
      map: textures.vehicleLightSpreadTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  roadLightSpread.position.set(0, 0.036, -18.5);
  root.add(roadLightSpread);

  const tlPoolGeo = new THREE.PlaneGeometry(3.2, 4.0);
  tlPoolGeo.rotateX(-Math.PI / 2);
  const taillightRoadPool = new THREE.Mesh(
    tlPoolGeo,
    new THREE.MeshBasicMaterial({
      map: textures.taillightRoadGlowTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  taillightRoadPool.position.set(0, 0.034, rearZ + 1.5);
  root.add(taillightRoadPool);

  let headlightSpot: THREE.SpotLight | undefined;
  let exhaustFlame: THREE.Mesh | undefined;
  if (options.isPlayer) {
    headlightSpot = new THREE.SpotLight(0xfffbeb, 0, 80, Math.PI / 3.0, 0.72, 1.05);
    headlightSpot.map = textures.vehicleLightSpreadTex;
    headlightSpot.position.set(0, 0.78, frontZ);
    headlightSpot.target.position.set(0, 0, -32);
    leanGroup.add(headlightSpot, headlightSpot.target);

    const flameGeo = new THREE.ConeGeometry(0.08, 0.45, 8);
    flameGeo.rotateX(Math.PI / 2);
    exhaustFlame = new THREE.Mesh(
      flameGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      })
    );
    exhaustFlame.position.set(-0.46, 0.28, rearZ + 0.14);
    leanGroup.add(exhaustFlame);
  }

  let rankSprite: THREE.Sprite | undefined;
  let rankCanvas: HTMLCanvasElement | undefined;
  let rankTexture: THREE.CanvasTexture | undefined;
  if (options.rivalLabel) {
    const badge = makeRankBadge();
    rankSprite = badge.sprite;
    rankSprite.position.y = isSuv ? 2.55 : 2.25;
    rankCanvas = badge.canvas;
    rankTexture = badge.texture;
    root.add(rankSprite);
  }

  return {
    root,
    leanGroup,
    steerGroup,
    riderGroup,
    riderTorsoPivot,
    frontWheel,
    rearWheel,
    paintMat,
    dashMesh,
    headlightMat,
    taillightMat,
    beamCone,
    highBeamCone,
    roadLightSpread,
    taillightRoadPool,
    headlightSpot,
    exhaustFlame,
    rankSprite,
    rankCanvas,
    rankTexture,
  };
}

export type TrafficKind = 'truck' | 'bus' | 'auto' | 'car' | 'scooter' | 'tractor';

export function buildTrafficVehicle(
  kind: TrafficKind,
  textures: ProceduralTextureSet,
  colorHex?: number
): TrafficRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const wheels: THREE.Object3D[] = [];
  const headlightMats: THREE.MeshStandardMaterial[] = [];
  const taillightMats: THREE.MeshStandardMaterial[] = [];

  const leftBlinkerMat = new THREE.MeshStandardMaterial({
    color: 0x92400e,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
  });
  const rightBlinkerMat = leftBlinkerMat.clone();

  const makeLightMat = (color: number, emissive: number, intensity = 0.2) =>
    new THREE.MeshStandardMaterial({
      color,
      emissive,
      emissiveIntensity: intensity,
      roughness: 0.2,
    });

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f141c, metalness: 0.02, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xb0bac8, metalness: 0.86, roughness: 0.24 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a1324,
    metalness: 0.22,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const addWheel = (x: number, y: number, z: number, r: number, w: number) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, w, 16).rotateZ(Math.PI / 2),
      tireMat
    );
    tire.castShadow = true;
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.02, 12).rotateZ(Math.PI / 2),
      rimMat
    );
    const crossA = new THREE.Mesh(new THREE.BoxGeometry(w + 0.032, r * 0.95, Math.max(0.035, r * 0.14)), tireMat);
    const crossB = new THREE.Mesh(new THREE.BoxGeometry(w + 0.032, Math.max(0.035, r * 0.14), r * 0.95), tireMat);
    wg.add(tire, hub, crossA, crossB);
    wg.position.set(x, y, z);
    bodyGroup.add(wg);
    wheels.push(wg);
  };

  let halfWidth = 1.0;
  let halfLength = 2.0;

  if (kind === 'truck') {
    halfWidth = 1.28;
    halfLength = 3.8;
    root.add(makeContactShadow(textures.contactShadow, 3.0, 8.0));

    const cabColor = colorHex ?? 0xb91c1c;
    const cabMat = new THREE.MeshPhysicalMaterial({
      color: cabColor,
      roughness: 0.3,
      metalness: 0.38,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    });
    const cargoMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.68 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.28, 7.1), chassisMat);
    chassis.position.set(0, 0.58, 0);
    bodyGroup.add(chassis);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.95, 1.9), cabMat);
    cab.position.set(0, 1.56, -2.55);
    cab.castShadow = true;
    bodyGroup.add(cab);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.32, 0.22), trimMat);
    bumper.position.set(0, 0.62, -3.58);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.68, 0.08), rimMat);
    grille.position.set(0, 1.05, -3.52);
    bodyGroup.add(bumper, grille);

    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 0.72), glassMat);
    windshield.position.set(0, 1.92, -3.51);
    windshield.rotation.y = Math.PI;
    [-0.52, 0.42].forEach((wx) => {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.03), tireMat);
      wiper.position.set(wx, 1.62, -3.52);
      wiper.rotation.z = 0.28;
      bodyGroup.add(wiper);
      const airHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.03, 0.45, 8).rotateX(Math.PI / 2), rimMat);
      airHorn.position.set(wx, 2.6, -2.85);
      bodyGroup.add(airHorn);
    });
    bodyGroup.add(windshield);

    const crown = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.42, 0.6), trimMat);
    crown.position.set(0, 2.7, -2.95);
    bodyGroup.add(crown);

    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.38, 2.36, 4.95), cargoMat);
    cargo.position.set(0, 1.82, 0.96);
    cargo.castShadow = true;
    bodyGroup.add(cargo);

    const tailgate = new THREE.Mesh(
      new THREE.PlaneGeometry(2.34, 2.28),
      new THREE.MeshStandardMaterial({ map: textures.truckTailgate, roughness: 0.5 })
    );
    tailgate.position.set(0, 1.82, 3.45);
    bodyGroup.add(tailgate);

    addWheel(-1.08, 0.48, -2.45, 0.48, 0.3);
    addWheel(1.08, 0.48, -2.45, 0.48, 0.3);
    addWheel(-1.08, 0.48, 1.85, 0.48, 0.44);
    addWheel(1.08, 0.48, 1.85, 0.48, 0.44);

    const hlMat = makeLightMat(0xfef9c3, 0xfef08a, 0.75);
    const tlMat = makeLightMat(0xdc2626, 0xff2a2a, 1.15);
    headlightMats.push(hlMat);
    taillightMats.push(tlMat);

    [-0.88, 0.88].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.08), hlMat);
      hl.position.set(x, 0.88, -3.52);
      bodyGroup.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.09), tlMat);
      tl.position.set(x, 0.72, 3.47);
      bodyGroup.add(tl);
    });
    // High-visibility rear reflective bumper & top roof clearance lights
    const truckReflect = new THREE.Mesh(
      new THREE.BoxGeometry(2.36, 0.16, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.65 })
    );
    truckReflect.position.set(0, 0.5, 3.47);
    [-0.9, 0, 0.9].forEach((mx) => {
      const topMarkerR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.08), tlMat);
      topMarkerR.position.set(mx, 2.98, 3.46);
      const topMarkerF = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.08), hlMat);
      topMarkerF.position.set(mx, 2.72, -2.98);
      bodyGroup.add(topMarkerR, topMarkerF);
    });
    bodyGroup.add(truckReflect);

    const lb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.1), leftBlinkerMat);
    lb.position.set(-1.12, 0.68, 3.47);
    const rb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.1), rightBlinkerMat);
    rb.position.set(1.12, 0.68, 3.47);
    const lbFront = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.1), leftBlinkerMat);
    lbFront.position.set(-1.12, 0.88, -3.52);
    const rbFront = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.1), rightBlinkerMat);
    rbFront.position.set(1.12, 0.88, -3.52);
    bodyGroup.add(lbFront, rbFront);
    // Truck side mirrors, fuel tank, exhaust stack, mudflaps & spare tire
    [-1.24, 1.24].forEach((mx) => {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.14), chassisMat);
      mirror.position.set(mx, 1.98, -3.28);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.05), tireMat);
      flap.position.set(mx * 0.86, 0.36, 2.75);
      const sideBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 3.2), trimMat);
      sideBar.position.set(mx * 0.94, 0.56, -0.1);
      bodyGroup.add(mirror, flap, sideBar);
    });
    const exhaustStack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.07, 1.75, 8),
      rimMat
    );
    exhaustStack.position.set(-1.14, 2.1, -1.55);
    const fuelTank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 1.2, 10).rotateX(Math.PI / 2),
      rimMat
    );
    fuelTank.position.set(1.06, 0.64, -0.6);
    const spareTire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.26, 12),
      tireMat
    );
    spareTire.position.set(0, 0.56, 2.85);
    bodyGroup.add(lb, rb, exhaustStack, fuelTank, spareTire);
  } else if (kind === 'bus') {
    halfWidth = 1.24;
    halfLength = 4.4;
    root.add(makeContactShadow(textures.contactShadow, 2.9, 9.2));

    const sideMat = new THREE.MeshStandardMaterial({ map: textures.busBody, roughness: 0.45 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 });
    const busFrontMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42 });
    const busRearMat = new THREE.MeshStandardMaterial({ map: textures.busRear, roughness: 0.45 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.38, 2.65, 8.6), [
      sideMat,
      sideMat,
      roofMat,
      tireMat,
      busRearMat,
      busFrontMat,
    ]);
    body.position.set(0, 1.76, 0);
    body.castShadow = true;
    bodyGroup.add(body);

    const frontWin = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.05), glassMat);
    frontWin.position.set(0, 2.18, -4.32);
    frontWin.rotation.y = Math.PI;
    const frontBumper = new THREE.Mesh(
      new THREE.BoxGeometry(2.42, 0.26, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
    );
    frontBumper.position.set(0, 0.56, -4.33);
    const acPod = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.28, 2.2),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 })
    );
    acPod.position.set(0, 3.22, -2.5);
    bodyGroup.add(frontBumper, acPod);
    const destBoard = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.24, 0.07),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0xf59e0b, emissiveIntensity: 1.05 })
    );
    destBoard.position.set(0, 2.84, -4.32);
    const rack = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 6.4), rimMat);
    rack.position.set(0, 3.18, 0.4);
    const bagA = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.42, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.8 })
    );
    bagA.position.set(-0.35, 3.45, -0.8);
    const bagB = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.36, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82 })
    );
    bagB.position.set(0.25, 3.42, 1.4);
    [-1.28, 1.28].forEach((mx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.36, 0.14), tireMat);
      m.position.set(mx, 2.02, -4.25);
      bodyGroup.add(m);
    });
    const busReflect = new THREE.Mesh(
      new THREE.BoxGeometry(2.34, 0.2, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.65 })
    );
    busReflect.position.set(0, 0.62, 4.33);
    bodyGroup.add(frontWin, destBoard, rack, bagA, bagB, busReflect);

    addWheel(-1.1, 0.48, -2.7, 0.48, 0.3);
    addWheel(1.1, 0.48, -2.7, 0.48, 0.3);
    addWheel(-1.1, 0.48, 2.5, 0.48, 0.38);
    addWheel(1.1, 0.48, 2.5, 0.48, 0.38);

    const hlMat = makeLightMat(0xfef9c3, 0xfef08a, 0.8);
    const tlMat = makeLightMat(0xdc2626, 0xff2a2a, 1.25);
    headlightMats.push(hlMat);
    taillightMats.push(tlMat);
    [-0.86, 0.86].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.08), hlMat);
      hl.position.set(x, 0.84, -4.32);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.09), tlMat);
      tl.position.set(x, 0.96, 4.32);
      const topTl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), tlMat);
      topTl.position.set(x, 3.0, 4.32);
      const topHl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), hlMat);
      topHl.position.set(x, 3.0, -4.32);
      bodyGroup.add(hl, tl, topTl, topHl);
    });
    const busLbRear = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.09), leftBlinkerMat);
    busLbRear.position.set(-1.08, 0.92, 4.32);
    const busRbRear = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.09), rightBlinkerMat);
    busRbRear.position.set(1.08, 0.92, 4.32);
    const busLbFront = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.09), leftBlinkerMat);
    busLbFront.position.set(-1.08, 0.84, -4.32);
    const busRbFront = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.09), rightBlinkerMat);
    busRbFront.position.set(1.08, 0.84, -4.32);
    bodyGroup.add(busLbRear, busRbRear, busLbFront, busRbFront);
  } else if (kind === 'auto') {
    halfWidth = 0.72;
    halfLength = 1.35;
    root.add(makeContactShadow(textures.contactShadow, 1.65, 2.8));

    const lowerMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.4 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.72 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.68, 2.3), lowerMat);
    base.position.set(0, 0.54, 0.05);
    base.castShadow = true;
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.82, 0.68), canopyMat);
    nose.position.set(0, 0.72, -1.04);
    nose.castShadow = true;
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.54), glassMat);
    windshield.position.set(0, 1.34, -0.82);
    windshield.rotation.x = -0.25;
    windshield.rotation.y = Math.PI;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.76, 1.95), canopyMat);
    roof.position.set(0, 1.32, 0.16);
    roof.castShadow = true;
    const frontFender = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10, 1, true, -0.8, 1.6),
      lowerMat
    );
    frontFender.rotation.z = Math.PI / 2;
    frontFender.position.set(0, 0.34, -1.02);
    const driverTorso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.14, 0.46, 8),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 })
    );
    driverTorso.position.set(0, 0.98, -0.35);
    const driverHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.75 })
    );
    driverHead.position.set(0, 1.3, -0.35);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.1), tireMat);
    rearBumper.position.set(0, 0.38, 1.24);
    bodyGroup.add(base, nose, windshield, roof, frontFender, driverTorso, driverHead, rearBumper);

    addWheel(0, 0.26, -1.02, 0.26, 0.18);
    addWheel(-0.62, 0.26, 0.78, 0.26, 0.18);
    addWheel(0.62, 0.26, 0.78, 0.26, 0.18);

    const hlMat = makeLightMat(0xfef9c3, 0xfef08a, 0.75);
    const tlMat = makeLightMat(0xdc2626, 0xff2a2a, 1.1);
    headlightMats.push(hlMat);
    taillightMats.push(tlMat);

    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 10).rotateX(Math.PI / 2), hlMat);
    hl.position.set(0, 0.68, -1.39);
    bodyGroup.add(hl);
    [-0.46, 0.46].forEach((x) => {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.07), tlMat);
      tl.position.set(x, 0.64, 1.21);
      bodyGroup.add(tl);
    });

    const lb = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.08), leftBlinkerMat);
    lb.position.set(-0.6, 0.62, 1.21);
    const rb = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.08), rightBlinkerMat);
    rb.position.set(0.6, 0.62, 1.21);
    const lbFront = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.08), leftBlinkerMat);
    lbFront.position.set(-0.34, 0.72, -1.36);
    const rbFront = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.08), rightBlinkerMat);
    rbFront.position.set(0.34, 0.72, -1.36);
    bodyGroup.add(lb, rb, lbFront, rbFront);
  } else if (kind === 'car') {
    halfWidth = 0.94;
    halfLength = 2.08;
    root.add(makeContactShadow(textures.contactShadow, 2.2, 4.4));

    const carPaint = new THREE.MeshPhysicalMaterial({
      color: colorHex ?? 0xe2e8f0,
      metalness: 0.6,
      roughness: 0.2,
      clearcoat: 0.98,
      clearcoatRoughness: 0.08,
    });

    // Sculpted extruded car profile
    const carShape = new THREE.Shape();
    carShape.moveTo(-1.98, 0.26);
    carShape.lineTo(1.98, 0.26);
    carShape.lineTo(1.92, 0.78);
    carShape.lineTo(1.25, 0.92);
    carShape.lineTo(0.75, 1.42);
    carShape.lineTo(-0.55, 1.42);
    carShape.lineTo(-1.12, 0.94);
    carShape.lineTo(-1.96, 0.78);
    carShape.closePath();

    const carGeo = new THREE.ExtrudeGeometry(carShape, {
      depth: 1.66,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    carGeo.rotateY(-Math.PI / 2);
    carGeo.translate(0.83, 0, 0);
    const carMesh = new THREE.Mesh(carGeo, carPaint);
    carMesh.castShadow = true;
    bodyGroup.add(carMesh);

    const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.56), glassMat);
    frontGlass.position.set(0, 1.18, -0.84);
    frontGlass.rotation.y = Math.PI;
    frontGlass.rotation.x = 0.74;
    const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.5), glassMat);
    rearGlass.position.set(0, 1.18, 1.02);
    rearGlass.rotation.x = -0.78;
    bodyGroup.add(frontGlass, rearGlass);

    addWheel(-0.84, 0.34, -1.25, 0.34, 0.24);
    addWheel(0.84, 0.34, -1.25, 0.34, 0.24);
    addWheel(-0.84, 0.34, 1.25, 0.34, 0.24);
    addWheel(0.84, 0.34, 1.25, 0.34, 0.24);

    const hlMat = makeLightMat(0xfef9c3, 0xfef08a, 0.75);
    const tlMat = makeLightMat(0xdc2626, 0xff2a2a, 1.15);
    headlightMats.push(hlMat);
    taillightMats.push(tlMat);

    [-0.64, 0.64].forEach((x) => {
      const hlBezel = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.05), tireMat);
      hlBezel.position.set(x, 0.64, -2.02);
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.07), hlMat);
      hl.position.set(x, 0.64, -2.04);
      const tlBezel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.21, 0.05), tireMat);
      tlBezel.position.set(x, 0.68, 2.0);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.07), tlMat);
      tl.position.set(x, 0.68, 2.02);
      bodyGroup.add(hlBezel, hl, tlBezel, tl);
    });
    const centerBrakeBar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.05), tlMat);
    centerBrakeBar.position.set(0, 1.38, 1.06);
    const sharkFin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.16), tireMat);
    sharkFin.position.set(0, 1.48, 0.68);
    bodyGroup.add(centerBrakeBar, sharkFin);

    const lb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.08), leftBlinkerMat);
    lb.position.set(-0.82, 0.68, 2.02);
    const rb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.08), rightBlinkerMat);
    rb.position.set(0.82, 0.68, 2.02);
    const lbFront = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.07), leftBlinkerMat);
    lbFront.position.set(-0.82, 0.64, -2.04);
    const rbFront = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.07), rightBlinkerMat);
    rbFront.position.set(0.82, 0.64, -2.04);
    bodyGroup.add(lbFront, rbFront);
    // Side windows, bumpers, roof rails, mirrors, rear number plate & chrome-trimmed front grille
    [-0.86, 0.86].forEach((sx) => {
      const sideWin = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.36), glassMat);
      sideWin.position.set(sx, 1.15, 0.08);
      sideWin.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.45), rimMat);
      rail.position.set(sx * 0.74, 1.46, 0.12);
      bodyGroup.add(sideWin, rail);
    });
    [-0.95, 0.95].forEach((mx) => {
      const sm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.09), carPaint);
      sm.position.set(mx, 0.96, -0.78);
      bodyGroup.add(sm);
    });
    const carFrontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.22, 0.16), tireMat);
    carFrontBumper.position.set(0, 0.38, -2.03);
    const carRearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.22, 0.16), tireMat);
    carRearBumper.position.set(0, 0.38, 2.02);
    const carPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.12, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    carPlate.position.set(0, 0.5, 2.05);
    const carGrille = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.22, 0.05), tireMat);
    carGrille.position.set(0, 0.56, -2.04);
    const carGrilleBar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.04, 0.06), rimMat);
    carGrilleBar.position.set(0, 0.62, -2.05);
    bodyGroup.add(lb, rb, carFrontBumper, carRearBumper, carPlate, carGrille, carGrilleBar);
  } else if (kind === 'tractor') {
    halfWidth = 1.05;
    halfLength = 2.6;
    root.add(makeContactShadow(textures.contactShadow, 2.3, 5.4));

    const tracMat = new THREE.MeshStandardMaterial({ color: colorHex ?? 0x16a34a, roughness: 0.48 });
    const trailerMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 });

    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 1.75), tracMat);
    hood.position.set(0, 0.95, -1.55);
    hood.castShadow = true;
    const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.95, 8), tireMat);
    exhaustPipe.position.set(0.28, 1.65, -1.75);
    const driverBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.15, 0.52, 8),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 })
    );
    driverBody.position.set(0, 1.48, -0.68);
    const driverHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.7 })
    );
    driverHead.position.set(0, 1.86, -0.68);
    const trailer = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.05, 2.7), trailerMat);
    trailer.position.set(0, 1.08, 1.15);
    trailer.castShadow = true;
    const loadHeap = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.45, 2.35),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.92 })
    );
    loadHeap.position.set(0, 1.68, 1.15);
    bodyGroup.add(hood, exhaustPipe, driverBody, driverHead, trailer, loadHeap);

    addWheel(-0.56, 0.34, -2.0, 0.34, 0.22);
    addWheel(0.56, 0.34, -2.0, 0.34, 0.22);
    addWheel(-0.72, 0.56, -0.75, 0.56, 0.34);
    addWheel(0.72, 0.56, -0.75, 0.56, 0.34);
    addWheel(-0.88, 0.42, 1.4, 0.42, 0.26);
    addWheel(0.88, 0.42, 1.4, 0.42, 0.26);

    const hlMat = makeLightMat(0xfef9c3, 0xfef08a, 0.75);
    const tlMat = makeLightMat(0xdc2626, 0xff2a2a, 1.1);
    headlightMats.push(hlMat);
    taillightMats.push(tlMat);
    [-0.36, 0.36].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10).rotateX(Math.PI / 2), hlMat);
      hl.position.set(x, 1.0, -2.44);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.07), tlMat);
      tl.position.set(x * 1.9, 0.74, 2.51);
      bodyGroup.add(hl, tl);
    });
    const trReflect = new THREE.Mesh(
      new THREE.BoxGeometry(1.78, 0.14, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.65 })
    );
    trReflect.position.set(0, 0.56, 2.51);
    const trLb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.07), leftBlinkerMat);
    trLb.position.set(-0.88, 0.72, 2.51);
    const trRb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.07), rightBlinkerMat);
    trRb.position.set(0.88, 0.72, 2.51);
    bodyGroup.add(trReflect, trLb, trRb);
  } else {
    // Detailed NPC commuter motorcycle / scooter with forks, handlebar, exhaust & rider limbs
    halfWidth = 0.45;
    halfLength = 1.05;
    root.add(makeContactShadow(textures.contactShadow, 1.15, 2.2));

    const scootMat = new THREE.MeshPhysicalMaterial({
      color: colorHex ?? 0x0ea5e9,
      metalness: 0.48,
      roughness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    });
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.68 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.8 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 1.15), scootMat);
    body.position.set(0, 0.58, 0.06);
    body.castShadow = true;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.65), seatMat);
    seat.position.set(0, 0.8, 0.2);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.24), scootMat);
    shield.position.set(0, 0.74, -0.48);
    shield.rotation.x = 0.24;
    const hbar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.64, 8).rotateZ(Math.PI / 2), rimMat);
    hbar.position.set(0, 0.98, -0.44);
    const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.54, 8), rimMat);
    forkL.position.set(-0.08, 0.5, -0.56);
    forkL.rotation.x = -0.25;
    const forkR = forkL.clone();
    forkR.position.x = 0.08;
    const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.68, 8).rotateX(Math.PI / 2), rimMat);
    muffler.position.set(0.18, 0.34, 0.44);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.48, 8), jacketMat);
    torso.position.set(0, 1.12, 0.12);
    torso.rotation.x = -0.24;
    const backpack = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.36, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 })
    );
    backpack.position.set(0, 1.15, 0.31);
    backpack.rotation.x = -0.22;
    [-1, 1].forEach((side) => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.44, 6), jacketMat);
      arm.position.set(side * 0.21, 1.06, -0.15);
      arm.rotation.x = 1.25;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.46, 6), tireMat);
      leg.position.set(side * 0.16, 0.58, -0.1);
      leg.rotation.x = 0.55;
      bodyGroup.add(arm, leg);
    });
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 12, 10),
      new THREE.MeshPhysicalMaterial({ color: 0xfef08a, roughness: 0.2, clearcoat: 0.9 })
    );
    helmet.position.set(0, 1.48, 0.04);
    const npcVisor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.152, 0.152, 0.085, 12, 1, true, -0.8, 1.6),
      glassMat
    );
    npcVisor.position.set(0, 1.49, 0.01);
    npcVisor.rotation.y = Math.PI;
    bodyGroup.add(body, seat, shield, hbar, forkL, forkR, muffler, torso, backpack, helmet, npcVisor);

    addWheel(0, 0.26, -0.62, 0.26, 0.14);
    addWheel(0, 0.26, 0.58, 0.26, 0.14);

    const hlMat = makeLightMat(0xfef9c3, 0xfef08a, 0.75);
    const tlMat = makeLightMat(0xdc2626, 0xff2a2a, 1.15);
    headlightMats.push(hlMat);
    taillightMats.push(tlMat);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.07), hlMat);
    hl.position.set(0, 0.88, -0.63);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.07), tlMat);
    tl.position.set(0, 0.74, 0.68);
    const bikeLb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.06), leftBlinkerMat);
    bikeLb.position.set(-0.18, 0.74, 0.68);
    const bikeRb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.06), rightBlinkerMat);
    bikeRb.position.set(0.18, 0.74, 0.68);
    const bikeLbFront = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.06), leftBlinkerMat);
    bikeLbFront.position.set(-0.22, 0.88, -0.56);
    const bikeRbFront = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.06), rightBlinkerMat);
    bikeRbFront.position.set(0.22, 0.88, -0.56);
    bodyGroup.add(hl, tl, bikeLb, bikeRb, bikeLbFront, bikeRbFront);
  }

  // Ground-projected forward headlight spread & rear red taillight asphalt wash
  const poolLen = kind === 'truck' || kind === 'bus' ? 22 : kind === 'car' ? 17 : 12;
  const poolW = kind === 'truck' || kind === 'bus' ? 6.4 : kind === 'car' ? 5.2 : 3.4;
  const poolGeo = new THREE.PlaneGeometry(poolW, poolLen);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({
    map: textures.vehicleLightSpreadTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const roadLightPool = new THREE.Mesh(poolGeo, poolMat);
  roadLightPool.position.set(0, 0.034, -(halfLength + poolLen * 0.5 - 0.3));
  root.add(roadLightPool);

  const tlW = kind === 'truck' || kind === 'bus' ? 3.4 : kind === 'car' ? 2.6 : 1.7;
  const tlGeo = new THREE.PlaneGeometry(tlW, 3.8);
  tlGeo.rotateX(-Math.PI / 2);
  const tlMat = new THREE.MeshBasicMaterial({
    map: textures.taillightRoadGlowTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const taillightRoadPool = new THREE.Mesh(tlGeo, tlMat);
  taillightRoadPool.position.set(0, 0.032, halfLength + 1.45);
  root.add(taillightRoadPool);

  return {
    root,
    bodyGroup,
    wheels,
    headlightMats,
    taillightMats,
    leftBlinkerMat,
    rightBlinkerMat,
    roadLightPool,
    taillightRoadPool,
    halfWidth,
    halfLength,
  };
}

export function buildCattleModel(textures: ProceduralTextureSet, variant: 'white' | 'brown'): CattleRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  root.add(makeContactShadow(textures.contactShadow, 1.5, 2.2));

  const coatColor = variant === 'white' ? 0xe7e5e4 : 0x78350f;
  const coatMat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.88 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.55 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.74, 1.48), coatMat);
  torso.position.set(0, 0.92, 0);
  torso.castShadow = true;
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), coatMat);
  hump.scale.set(0.9, 1.15, 1.1);
  hump.position.set(0, 1.35, -0.36);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.54), coatMat);
  head.position.set(0, 1.06, -0.88);
  head.rotation.x = 0.38;
  bodyGroup.add(torso, hump, head);

  const hornGeo = new THREE.ConeGeometry(0.045, 0.3, 6);
  const hornL = new THREE.Mesh(hornGeo, hornMat);
  hornL.position.set(-0.16, 1.32, -0.86);
  hornL.rotation.z = 0.45;
  hornL.rotation.x = -0.3;
  const hornR = hornL.clone();
  hornR.position.x = 0.16;
  hornR.rotation.z = -0.45;
  bodyGroup.add(hornL, hornR);

  const legGeo = new THREE.CylinderGeometry(0.075, 0.06, 0.62, 8);
  const legOffsets: [number, number][] = [
    [-0.22, -0.52],
    [0.22, -0.52],
    [-0.22, 0.52],
    [0.22, 0.52],
  ];
  const legs: THREE.Object3D[] = [];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, coatMat);
    leg.position.set(lx, 0.31, lz);
    leg.castShadow = true;
    bodyGroup.add(leg);
    legs.push(leg);
  });

  return { root, bodyGroup, legs };
}

export type PropKind =
  | 'tree'
  | 'palm'
  | 'bush'
  | 'pine_tree'
  | 'snow_pine'
  | 'sakura_tree'
  | 'autumn_tree'
  | 'jungle_fern'
  | 'bamboo'
  | 'sand_dune'
  | 'cactus'
  | 'fountain'
  | 'beach_shack'
  | 'river_rock'
  | 'himalaya_peak'
  | 'guardrail'
  | 'electric_pole'
  | 'village_house'
  | 'gantry'
  | 'km_stone'
  | 'accident_sign'
  | 'speed_limit_sign'
  | 'curve_sign'
  | 'slippery_sign'
  | 'direction_sign'
  | 'connected_road_left'
  | 'connected_road_right'
  | 'dhaba'
  | 'fuel_station'
  | 'river_rail'
  | 'tea_stall'
  | 'market_shop_a'
  | 'market_shop_b'
  | 'streetlamp'
  | 'billboard'
  | 'metro_tower'
  | 'metro_pillar'
  | 'railway_track'
  | 'airport_tower'
  | 'airport_hangar'
  | 'airport_terminal'
  | 'airport_runway_strip'
  | 'port_crane'
  | 'port_containers'
  | 'port_quay_strip'
  | 'port_warehouse'
  | 'lighthouse'
  | 'tea_terrace'
  | 'rice_paddy'
  | 'wheat_field'
  | 'temple'
  | 'ghat_retaining_wall'
  | 'finish_arch';

export interface PropRig {
  root: THREE.Group;
  emissiveMats: THREE.MeshStandardMaterial[];
  waterJets?: THREE.Object3D[];
  nightPoolMats?: THREE.MeshBasicMaterial[];
}

let cachedFinishTex: THREE.CanvasTexture | null = null;
function getFinishBannerTexture(): THREE.CanvasTexture {
  if (cachedFinishTex) return cachedFinishTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const cell = 16;
  for (let y = 0; y < 128; y += cell) {
    for (let x = 0; x < 512; x += cell) {
      ctx.fillStyle = ((x / cell + y / cell) & 1) === 0 ? '#f8fafc' : '#0f172a';
      ctx.fillRect(x, y, cell, cell);
    }
  }
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fillRect(112, 22, 288, 84);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 5;
  ctx.strokeRect(112, 22, 288, 84);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINISH', 256, 65);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedFinishTex = tex;
  return tex;
}

export function createMountainRidgeGeometry(
  width: number,
  depth: number,
  height: number,
  snowy: boolean
): THREE.BufferGeometry {
  const segW = 14;
  const segD = 12;
  const geo = new THREE.PlaneGeometry(width, depth, segW, segD);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cBase = new THREE.Color(snowy ? 0x3b4252 : 0x374736);
  const cMid = new THREE.Color(snowy ? 0x64748b : 0x4b5c42);
  const cTop = new THREE.Color(snowy ? 0xf8fafc : 0x6b7b56);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const nx = vx / (width * 0.5);
    const nz = vz / (depth * 0.5);
    const radialSq = Math.min(1, nx * nx * 0.92 + nz * nz * 0.92);
    const edgeFalloff = Math.max(0, 1 - radialSq);

    const ridge =
      1 - Math.abs(Math.sin(nx * 2.4 + nz * 1.1) * 0.45 + nz * 0.55);
    const crag =
      Math.sin(nx * 6.5 + 1.3) * Math.cos(nz * 5.8 - 0.7) * 0.22 +
      Math.sin(nx * 11.2 - nz * 9.4) * 0.08;
    const hNorm = Math.pow(edgeFalloff, 0.85) * Math.max(0.1, ridge + crag);
    // Sink perimeter skirt -6.5m below baseline so mountains never float in valleys or on slopes
    const skirtDrop = (1 - Math.min(1, edgeFalloff * 2.4)) * -6.5;
    const y = hNorm * height + skirtDrop;
    pos.setY(i, y);

    const elev = Math.min(1, Math.max(0, y) / Math.max(0.1, height * 0.82));
    if (snowy) {
      if (elev < 0.45) {
        tmp.copy(cBase).lerp(cMid, elev / 0.45);
      } else {
        const snowMix = Math.min(1, (elev - 0.42) / 0.3);
        tmp.copy(cMid).lerp(cTop, snowMix);
      }
    } else {
      tmp.copy(cBase).lerp(cMid, Math.min(1, elev * 1.3)).lerp(cTop, Math.max(0, elev - 0.55));
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createSandDuneGeometry(width: number, depth: number, height: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, depth, 14, 10);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cShadow = new THREE.Color(0xb98242);
  const cSunlit = new THREE.Color(0xebb96d);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const nx = vx / (width * 0.5);
    const nz = vz / (depth * 0.5);
    const envelope = Math.max(0, 1 - Math.min(1, nx * nx * 0.9 + nz * nz * 0.9));

    // Crescent barchan ridge crest with asymmetric windward vs slip face
    const crestCurve = nx - 0.25 * (nz * nz);
    const slope = crestCurve < 0 ? Math.max(0, 1 + crestCurve * 1.1) : Math.max(0, 1 - crestCurve * 2.3);
    const ripple = Math.sin(nx * 14 + nz * 4) * 0.04;
    const skirtDrop = (1 - Math.min(1, envelope * 2.4)) * -3.5;
    const y = Math.pow(envelope, 0.7) * Math.max(0, slope + ripple) * height + skirtDrop;
    pos.setY(i, y);

    const shadeMix = crestCurve < 0 ? 0.72 + slope * 0.28 : 0.18 + slope * 0.45;
    tmp.copy(cShadow).lerp(cSunlit, Math.max(0, Math.min(1, shadeMix)));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

let cachedArchedFrondGeo: THREE.BufferGeometry | null = null;
function getArchedFrondGeo(): THREE.BufferGeometry {
  if (cachedArchedFrondGeo) return cachedArchedFrondGeo;
  const geo = new THREE.PlaneGeometry(1.15, 2.9, 1, 6);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i) + 1.45; // 0 at stem base -> 2.9 at tip
    const t = py / 2.9;
    const zOut = py * 0.95;
    const yDrop = Math.sin(t * Math.PI * 0.75) * 0.55 - t * t * 0.92;
    pos.setY(i, yDrop);
    pos.setZ(i, zOut);
  }
  geo.computeVertexNormals();
  cachedArchedFrondGeo = geo;
  return geo;
}

let cachedDunePropGeo: THREE.BufferGeometry | null = null;
let cachedPeakMainGeo: THREE.BufferGeometry | null = null;
let cachedPeakShoulderGeo: THREE.BufferGeometry | null = null;

export function buildRoadsideProp(kind: PropKind, textures: ProceduralTextureSet): PropRig {
  const root = new THREE.Group();
  const emissiveMats: THREE.MeshStandardMaterial[] = [];
  const waterJets: THREE.Object3D[] = [];
  const nightPoolMats: THREE.MeshBasicMaterial[] = [];

  if (kind === 'tree') {
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.94 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.48, 4.7, 8), barkMat);
    trunk.position.y = 0.95;
    trunk.castShadow = true;
    const rootFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.78, 0.9, 8), barkMat);
    rootFlare.position.y = -0.35;
    root.add(trunk, rootFlare);

    // Forked primary limbs
    const limbOffsets: [number, number, number, number][] = [
      [-0.55, 3.35, 0.25, 0.48],
      [0.58, 3.45, -0.2, -0.45],
      [0.12, 3.55, 0.55, 0.25],
    ];
    limbOffsets.forEach(([lx, ly, lz, rz]) => {
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 1.8, 6), barkMat);
      limb.position.set(lx, ly, lz);
      limb.rotation.z = rz;
      limb.rotation.x = lz * 0.6;
      root.add(limb);
    });

    // Crossed alpha-cutout botanical leaf cluster planes with 3-tone foliage shading
    const leafMatA = new THREE.MeshStandardMaterial({
      map: textures.foliageLeafTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.85,
      color: 0xe6f4df,
    });
    const leafMatB = new THREE.MeshStandardMaterial({
      map: textures.foliageLeafTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.88,
      color: 0xb8d9ac,
    });
    const leafMatC = new THREE.MeshStandardMaterial({
      map: textures.foliageLeafTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.82,
      color: 0xd9ebb8,
    });
    const canopyClusters: [number, number, number, number][] = [
      [0, 4.4, 0, 3.6],
      [-1.15, 3.9, 0.45, 2.7],
      [1.15, 4.05, -0.4, 2.8],
      [0.25, 5.1, 0.25, 2.5],
    ];
    const cardGeo = new THREE.PlaneGeometry(1, 1);
    const leafMats = [leafMatA, leafMatB, leafMatC];
    canopyClusters.forEach(([cx, cy, cz, scale], ci) => {
      for (let p = 0; p < 3; p++) {
        const card = new THREE.Mesh(cardGeo, leafMats[(ci + p) % 3]);
        card.position.set(cx, cy, cz);
        card.scale.set(scale, scale * 0.88, 1);
        card.rotation.y = (p / 3) * Math.PI + ci * 0.4;
        card.rotation.x = p === 2 ? 0.42 : -0.14;
        card.castShadow = !p;
        root.add(card);
      }
    });
  } else if (kind === 'palm') {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x624933, roughness: 0.92 });
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -1.5, 0),
      new THREE.Vector3(0.06, 0.2, 0),
      new THREE.Vector3(0.24, 2.6, 0),
      new THREE.Vector3(0.55, 5.6, 0.1),
    ]);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.18, 7, false), trunkMat);
    trunk.castShadow = true;
    root.add(trunk);

    // Coconut cluster under crown
    const nutMat = new THREE.MeshStandardMaterial({ color: 0x452b15, roughness: 0.85 });
    for (let c = 0; c < 3; c++) {
      const ca = (c / 3) * Math.PI * 2;
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 7), nutMat);
      nut.position.set(0.55 + Math.cos(ca) * 0.18, 5.38, 0.1 + Math.sin(ca) * 0.18);
      root.add(nut);
    }

    const frondGeo = getArchedFrondGeo();
    const frondMat = new THREE.MeshStandardMaterial({
      map: textures.palmFrondTex,
      alphaTest: 0.36,
      roughness: 0.78,
      side: THREE.DoubleSide,
    });
    for (let f = 0; f < 9; f++) {
      const angle = (f / 9) * Math.PI * 2 + (f % 2) * 0.18;
      const frond = new THREE.Mesh(frondGeo, frondMat);
      frond.position.set(0.55, 5.58, 0.1);
      frond.rotation.y = angle;
      frond.rotation.x = f % 2 === 0 ? -0.18 : 0.14;
      root.add(frond);
    }
  } else if (kind === 'bush') {
    const bushMat = new THREE.MeshStandardMaterial({
      map: textures.grassTuftTex,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.9,
      color: 0xd9edd2,
    });
    const planeGeo = new THREE.PlaneGeometry(1.75, 1.5);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(planeGeo, bushMat);
      m.position.set((i % 2 === 0 ? -0.25 : 0.25), 0.45, (i < 2 ? -0.18 : 0.18));
      m.rotation.y = (i / 4) * Math.PI;
      root.add(m);
    }
  } else if (kind === 'guardrail') {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.35 });
    const postGeo = new THREE.BoxGeometry(0.14, 2.0, 0.14);
    for (const pz of [-5.2, -1.8, 1.8, 5.2]) {
      const post = new THREE.Mesh(postGeo, steelMat);
      post.position.set(0, -0.15, pz);
      root.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.3, 13.4), steelMat);
    beam.position.set(0.06, 0.68, 0);
    const lowerCurb = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.85, 13.4),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 })
    );
    lowerCurb.position.set(0, -0.32, 0);
    root.add(beam, lowerCurb);
  } else if (kind === 'electric_pole') {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.75 });
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const insMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.25 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 9.2, 8), poleMat);
    pole.position.y = 3.0;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.12), poleMat);
    arm.position.set(0, 7.2, 0);
    // Porcelain pin insulators + overhead sagging wire span extending 26m along road
    [-0.78, 0.78].forEach((wx) => {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.18, 8), insMat);
      ins.position.set(wx, 7.33, 0);
      root.add(ins);
      const wireCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(wx, 7.38, 0),
        new THREE.Vector3(wx, 6.55, -13),
        new THREE.Vector3(wx, 7.38, -26),
      ]);
      const wire = new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 10, 0.02, 4, false), wireMat);
      root.add(wire);
    });
    root.add(pole, arm);
  } else if (kind === 'village_house') {
    const wallColors = [0xfef3c7, 0xdbeafe, 0xfde68a, 0xfecaca];
    const wallColor = wallColors[Math.floor(Math.random() * wallColors.length)];
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(6.1, 1.8, 5.3),
      new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92 })
    );
    plinth.position.y = -0.65;
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 3.2, 4.8),
      new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.88 })
    );
    wall.position.y = 1.6;
    wall.castShadow = true;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(4.4, 1.6, 4).rotateY(Math.PI / 4),
      new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.78 })
    );
    roof.position.y = 4.0;
    const eaveTrim = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.14, 5.2), trimMat);
    eaveTrim.position.y = 3.22;
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.95, 0.12), trimMat);
    door.position.set(-1.1, 1.0, 2.42);
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.16, 0.08), trimMat);
    winFrame.position.set(1.2, 1.7, 2.41);
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.05,
    });
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.96, 0.11), winMat);
    win.position.set(1.2, 1.7, 2.43);
    emissiveMats.push(winMat);
    root.add(plinth, wall, roof, eaveTrim, door, winFrame, win);
  } else if (kind === 'gantry') {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.35 });
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 9.2, 8), steelMat);
    postL.position.set(-10.2, 2.6, 0);
    const postR = postL.clone();
    postR.position.x = 10.2;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(21.2, 0.38, 0.38), steelMat);
    beam.position.set(0, 6.8, 0);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 2.2, 0.16),
      [
        steelMat,
        steelMat,
        steelMat,
        steelMat,
        new THREE.MeshStandardMaterial({ map: textures.nhGantrySign, roughness: 0.4 }),
        steelMat,
      ]
    );
    board.position.set(-3.2, 6.2, 0.18);
    root.add(postL, postR, beam, board);
  } else if (kind === 'km_stone') {
    const stone = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 1.85, 0.24),
      new THREE.MeshStandardMaterial({ map: textures.nhMilestoneStone, roughness: 0.72 })
    );
    stone.position.y = 0.15;
    stone.castShadow = true;
    root.add(stone);
  } else if (kind === 'accident_sign') {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.07, 3.8, 8),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.4 })
    );
    post.position.y = 0.7;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 1.18, 0.08),
      new THREE.MeshStandardMaterial({ map: textures.accidentProneSign, roughness: 0.38 })
    );
    board.position.set(0, 2.25, 0.05);
    root.add(post, board);
  } else if (kind === 'dhaba') {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xd6b48a, roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.7 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 });
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(7.5, 1.8, 5.1),
      new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92 })
    );
    plinth.position.y = -0.7;
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.0, 4.4), wallMat);
    body.position.y = 1.5;
    body.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.28, 5.2), roofMat);
    roof.position.y = 3.12;
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.0, 0.12), trimMat);
    door.position.set(-1.6, 1.0, 2.21);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 1.45),
      new THREE.MeshStandardMaterial({
        map: textures.dhabaSign,
        emissive: 0xf59e0b,
        emissiveMap: textures.dhabaSign,
        emissiveIntensity: 0.08,
      })
    );
    sign.position.set(0, 2.65, 2.24);
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.1,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), lampMat);
    bulb.position.set(0, 2.2, 2.7);
    emissiveMats.push(lampMat, sign.material as THREE.MeshStandardMaterial);
    root.add(plinth, body, roof, door, sign, bulb);
  } else if (kind === 'tea_stall') {
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 1.6, 3.0),
      new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92 })
    );
    plinth.position.y = -0.65;
    const stall = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.4, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.78 })
    );
    stall.position.y = 1.2;
    stall.castShadow = true;
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.18, 3.3),
      new THREE.MeshStandardMaterial({ map: textures.marketAwningB, roughness: 0.7 })
    );
    canopy.position.set(0, 2.48, 0.25);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.1,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), bulbMat);
    bulb.position.set(0, 2.15, 1.45);
    emissiveMats.push(bulbMat);
    root.add(plinth, stall, canopy, bulb);
  } else if (kind === 'market_shop_a' || kind === 'market_shop_b') {
    const shopColor = kind === 'market_shop_a' ? 0xeab308 : 0x0f766e;
    const awningTex = kind === 'market_shop_a' ? textures.marketAwningA : textures.marketAwningB;
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.2 });
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(6.0, 1.6, 4.7),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
    );
    plinth.position.y = -0.7;
    const building = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 4.4, 4.2),
      new THREE.MeshStandardMaterial({ color: shopColor, roughness: 0.82 })
    );
    building.position.y = 2.2;
    building.castShadow = true;
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(5.85, 0.24, 4.45), frameMat);
    cornice.position.y = 4.42;

    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(5.4, 0.18, 1.8),
      new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.65 })
    );
    awning.position.set(0, 2.55, 2.75);
    awning.rotation.x = 0.28;

    const shopFrame = new THREE.Mesh(new THREE.BoxGeometry(4.62, 2.08, 0.1), frameMat);
    shopFrame.position.set(0, 1.15, 2.1);

    const windowMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.08,
    });
    const shopFront = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.9, 0.14), windowMat);
    shopFront.position.set(0, 1.15, 2.12);
    emissiveMats.push(windowMat);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.15,
    });
    emissiveMats.push(bulbMat);
    for (let bx = -2.0; bx <= 2.0; bx += 1.0) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), bulbMat);
      b.position.set(bx, 2.25, 3.5);
      root.add(b);
    }

    root.add(plinth, building, cornice, awning, shopFrame, shopFront);
  } else if (kind === 'streetlamp') {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.72, roughness: 0.34 });
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.75, 8), poleMat);
    collar.position.y = 0.22;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 7.2, 8), poleMat);
    pole.position.y = 2.2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.09, 0.09), poleMat);
    arm.position.set(0.65, 5.72, 0);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.32), poleMat);
    hood.position.set(1.25, 5.73, 0);
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.1,
    });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.24), lampMat);
    lamp.position.set(1.25, 5.64, 0);
    const poolMat = new THREE.MeshBasicMaterial({
      map: textures.streetlampPoolTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.8), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(1.25, 0.04, 0);
    emissiveMats.push(lampMat);
    nightPoolMats.push(poolMat);
    root.add(collar, pole, arm, hood, lamp, pool);
  } else if (kind === 'pine_tree' || kind === 'snow_pine') {
    const isSnow = kind === 'snow_pine';
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.38, 4.6, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b261b, roughness: 0.94 })
    );
    trunk.position.y = 0.9;
    trunk.castShadow = true;
    root.add(trunk);

    const boughMat = new THREE.MeshStandardMaterial({
      map: textures.pineNeedleTex,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      roughness: 0.86,
      color: isSnow ? 0xdbeafe : 0xdcfce7,
    });
    const boughGeo = new THREE.PlaneGeometry(4.2, 5.6);
    for (let p = 0; p < 3; p++) {
      const plane = new THREE.Mesh(boughGeo, boughMat);
      plane.position.y = 3.85;
      plane.rotation.y = (p / 3) * Math.PI;
      plane.castShadow = p === 0;
      root.add(plane);
    }

    if (isSnow) {
      const snowMat = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.72,
        side: THREE.DoubleSide,
      });
      for (let tier = 0; tier < 3; tier++) {
        const y = 2.6 + tier * 1.45;
        const r = 1.65 - tier * 0.42;
        for (let b = 0; b < 4; b++) {
          const ang = (b / 4) * Math.PI * 2 + tier * 0.6;
          const cap = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.85, r * 0.45), snowMat);
          cap.position.set(Math.cos(ang) * r * 0.42, y, Math.sin(ang) * r * 0.42);
          cap.rotation.y = -ang;
          cap.rotation.x = -Math.PI / 2 + 0.42;
          root.add(cap);
        }
      }
    }
  } else if (kind === 'jungle_fern') {
    const frondGeo = getArchedFrondGeo();
    const frondMat = new THREE.MeshStandardMaterial({
      map: textures.palmFrondTex,
      alphaTest: 0.36,
      roughness: 0.8,
      color: 0xbef264,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const leaf = new THREE.Mesh(frondGeo, frondMat);
      leaf.position.set(0, 0.25, 0);
      leaf.scale.set(0.58, 0.62, 0.62);
      leaf.rotation.y = ang;
      leaf.rotation.x = -0.35;
      root.add(leaf);
    }
  } else if (kind === 'bamboo') {
    const culmMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.5 });
    const leafMat = new THREE.MeshStandardMaterial({
      map: textures.foliageLeafTex,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.82,
      color: 0xbef264,
    });
    const tuftGeo = new THREE.PlaneGeometry(1.75, 1.5);
    for (let b = 0; b < 5; b++) {
      const ox = (b - 2) * 0.34;
      const oz = (b % 2 === 0 ? 1 : -1) * 0.26;
      const h = 5.4 + (b % 3) * 1.1;
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, h + 1.4, 8), culmMat);
      stalk.position.set(ox, h * 0.5 - 0.7, oz);
      stalk.rotation.z = (b - 2) * 0.04;
      stalk.castShadow = true;
      root.add(stalk);

      for (let t = 0; t < 2; t++) {
        const tuft = new THREE.Mesh(tuftGeo, leafMat);
        tuft.position.set(ox, h - 0.35, oz);
        tuft.rotation.y = t * (Math.PI / 2) + b * 0.5;
        root.add(tuft);
      }
    }
  } else if (kind === 'sand_dune') {
    if (!cachedDunePropGeo) {
      cachedDunePropGeo = createSandDuneGeometry(22, 30, 4.4);
    }
    const duneMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
    });
    const dune = new THREE.Mesh(cachedDunePropGeo, duneMat);
    root.add(dune);
  } else if (kind === 'cactus') {
    const cacMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.85 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 3.6, 8), cacMat);
    stem.position.y = 0.7;
    stem.castShadow = true;
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.0, 7), cacMat);
    armL.position.set(-0.38, 1.55, 0);
    armL.rotation.z = 0.5;
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.9, 7), cacMat);
    armR.position.set(0.36, 1.35, 0);
    armR.rotation.z = -0.5;
    root.add(stem, armL, armR);
  } else if (kind === 'fountain') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
    const poolMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      roughness: 0.12,
      metalness: 0.1,
      clearcoat: 0.9,
    });
    const jetMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.85,
    });

    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 2.1, 16), stoneMat);
    basin.position.y = -0.4;
    basin.castShadow = true;
    const waterDisk = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 0.08, 16), poolMat);
    waterDisk.position.y = 0.62;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 1.65, 12), stoneMat);
    pillar.position.y = 1.1;
    const midBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.55, 0.36, 14), stoneMat);
    midBowl.position.y = 1.65;

    root.add(basin, waterDisk, pillar, midBowl);

    // Multi-stream animated fountain jets
    const centerPlume = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 1.7, 8), jetMat);
    centerPlume.position.set(0, 2.55, 0);
    root.add(centerPlume);
    waterJets.push(centerPlume);

    for (let j = 0; j < 6; j++) {
      const ang = (j / 6) * Math.PI * 2;
      const arc = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 7), jetMat);
      arc.scale.set(0.75, 2.4, 0.75);
      arc.position.set(Math.cos(ang) * 1.1, 1.45, Math.sin(ang) * 1.1);
      root.add(arc);
      waterJets.push(arc);
    }

    const fLightMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.18,
    });
    const ringGlow = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.05, 6, 16).rotateX(Math.PI / 2), fLightMat);
    ringGlow.position.y = 1.82;
    emissiveMats.push(fLightMat);
    root.add(ringGlow);
  } else if (kind === 'beach_shack') {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const thatchMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.92 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.7, 4.4), woodMat);
    deck.position.y = -0.55;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 1.5, 4).rotateY(Math.PI / 4), thatchMat);
    roof.position.y = 3.2;
    for (const px of [-2.0, 2.0]) {
      for (const pz of [-1.7, 1.7]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 2.4, 6), woodMat);
        p.position.set(px, 1.35, pz);
        root.add(p);
      }
    }
    const umbrella = new THREE.Mesh(
      new THREE.ConeGeometry(1.35, 0.6, 8),
      new THREE.MeshStandardMaterial({ map: textures.marketAwningA, roughness: 0.6 })
    );
    umbrella.position.set(3.2, 2.1, 0);
    const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.2, 6), woodMat);
    uPole.position.set(3.2, 0.5, 0);
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.12,
    });
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), lanternMat);
    lantern.position.set(0, 2.3, 1.5);
    emissiveMats.push(lanternMat);
    root.add(deck, roof, umbrella, uPole, lantern);
  } else if (kind === 'river_rock') {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92 });
    for (let r = 0; r < 3; r++) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7 + r * 0.25, 0), rockMat);
      rock.position.set((r - 1) * 0.95, 0.12, (r % 2) * 0.45);
      rock.scale.set(1.2, 0.85, 1.1);
      root.add(rock);
    }
  } else if (kind === 'himalaya_peak') {
    if (!cachedPeakMainGeo) {
      cachedPeakMainGeo = createMountainRidgeGeometry(36, 38, 29, true);
      cachedPeakShoulderGeo = createMountainRidgeGeometry(26, 28, 19, true);
    }
    const peakMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.04,
    });
    const mainPeak = new THREE.Mesh(cachedPeakMainGeo, peakMat);
    const shoulder = new THREE.Mesh(cachedPeakShoulderGeo!, peakMat);
    shoulder.position.set(11, -0.5, -6);
    shoulder.rotation.y = 0.65;
    root.add(mainPeak, shoulder);
  } else if (kind === 'speed_limit_sign' || kind === 'curve_sign' || kind === 'slippery_sign') {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.065, 3.7, 8),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.4 })
    );
    post.position.y = 0.7;
    const tex =
      kind === 'speed_limit_sign'
        ? textures.speedLimitSign
        : kind === 'curve_sign'
        ? textures.curveSign
        : textures.slipperySign;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.1, 0.08),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.38 })
    );
    board.position.set(0, 2.25, 0.04);
    root.add(post, board);
  } else if (kind === 'direction_sign') {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.38 });
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 4.6, 8), postMat);
    postL.position.set(-1.1, 0.9, 0);
    const postR = postL.clone();
    postR.position.x = 1.1;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, 1.55, 0.1),
      new THREE.MeshStandardMaterial({ map: textures.directionSign, roughness: 0.42 })
    );
    board.position.set(0, 2.65, 0.05);
    root.add(postL, postR, board);
  } else if (kind === 'connected_road_left' || kind === 'connected_road_right') {
    const dir = kind === 'connected_road_left' ? -1 : 1;
    const roadMat = new THREE.MeshStandardMaterial({
      map: textures.asphaltDistrict,
      roughness: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const sideRoad = new THREE.Mesh(new THREE.BoxGeometry(36, 0.45, 7.4), roadMat);
    sideRoad.position.set(dir * 18, -0.2, 0);
    sideRoad.receiveShadow = true;

    const bollardMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
    const tipMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
    [-4.2, 4.2].forEach((bz) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.8, 8), bollardMat);
      b.position.set(dir * 1.4, -0.05, bz);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 8), tipMat);
      top.position.set(dir * 1.4, 0.78, bz);
      root.add(b, top);
    });
    root.add(sideRoad);
  } else if (kind === 'fuel_station') {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 });
    const pumpMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x0f3d7a, roughness: 0.45 });
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(9.8, 1.7, 7.8),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 })
    );
    apron.position.y = -0.71;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.7, 7.2), canopyMat);
    canopy.position.y = 4.25;
    canopy.castShadow = true;
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, 1.05),
      new THREE.MeshStandardMaterial({
        map: textures.fuelSign,
        emissive: 0xffffff,
        emissiveMap: textures.fuelSign,
        emissiveIntensity: 0.14,
      })
    );
    signBoard.position.set(0, 4.25, 3.63);
    emissiveMats.push(signBoard.material as THREE.MeshStandardMaterial);
    [-2.8, 2.8].forEach((px) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.0, 0.42), steelMat);
      col.position.set(px, 2.0, 0);
      const disp = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.5, 0.55), pumpMat);
      disp.position.set(px + (px < 0 ? 1.1 : -1.1), 0.82, 0.4);
      root.add(col, disp);
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 0.25,
    });
    const underLight = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.08, 4.6), glowMat);
    underLight.position.set(0, 3.88, 0);
    emissiveMats.push(glowMat);
    root.add(apron, canopy, signBoard, underLight);
  } else if (kind === 'river_rail') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.82 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.4, 13.4), stoneMat);
    plinth.position.set(0, -0.58, 0);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 13.4), stoneMat);
    topBar.position.set(0, 0.88, 0);
    for (const rz of [-5.2, -2.6, 0, 2.6, 5.2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.4, 0.28), stoneMat);
      post.position.set(0, 0.18, rz);
      root.add(post);
    }
    root.add(plinth, topBar);
  } else if (kind === 'finish_arch') {
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.3 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    emissiveMats.push(accentMat);

    [-9.8, 9.8].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9.0, 0.8), pillarMat);
      pillar.position.set(px, 2.7, 0);
      pillar.castShadow = true;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.84, 5.2, 0.22), accentMat);
      strip.position.set(px, 3.2, 0.32);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 10), accentMat);
      beacon.position.set(px, 7.45, 0);
      root.add(pillar, strip, beacon);
    });

    const fTex = getFinishBannerTexture();
    const bannerMat = new THREE.MeshStandardMaterial({
      map: fTex,
      emissive: 0xffffff,
      emissiveMap: fTex,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    emissiveMats.push(bannerMat);
    const header = new THREE.Mesh(new THREE.BoxGeometry(20.4, 2.35, 0.45), bannerMat);
    header.position.set(0, 6.2, 0);
    root.add(header);
  } else if (kind === 'sakura_tree' || kind === 'autumn_tree') {
    const isSakura = kind === 'sakura_tree';
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x452d1d, roughness: 0.92 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 4.5, 8), barkMat);
    trunk.position.y = 0.85;
    trunk.castShadow = true;
    root.add(trunk);

    const canopyTex = isSakura ? textures.sakuraBlossomTex : textures.autumnCanopyTex;
    const canopyMat = new THREE.MeshStandardMaterial({
      map: canopyTex,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.82,
    });
    const cardGeo = new THREE.PlaneGeometry(1, 1);
    const clusters: [number, number, number, number][] = [
      [0, 4.1, 0, 3.8],
      [-1.0, 3.7, 0.35, 2.8],
      [1.0, 3.8, -0.3, 2.9],
    ];
    clusters.forEach(([cx, cy, cz, scale], ci) => {
      for (let p = 0; p < 3; p++) {
        const card = new THREE.Mesh(cardGeo, canopyMat);
        card.position.set(cx, cy, cz);
        card.scale.set(scale, scale * 0.88, 1);
        card.rotation.y = (p / 3) * Math.PI + ci * 0.35;
        card.rotation.x = p === 2 ? 0.35 : -0.1;
        root.add(card);
      }
    });
  } else if (kind === 'billboard') {
    // New York / Tokyo style Urban Commercial Building with attached corner-wrap & vertical LED billboards
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.78, roughness: 0.28 });
    const facadeMat = new THREE.MeshStandardMaterial({
      map: textures.metroFacade,
      emissive: 0xffffff,
      emissiveMap: textures.metroFacade,
      emissiveIntensity: 0.22,
      metalness: 0.55,
      roughness: 0.3,
    });
    emissiveMats.push(facadeMat);

    const bW = 7.4;
    const bH = 12.2;
    const bD = 6.2;

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(bW + 0.6, 2.2, bD + 0.6),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 })
    );
    plinth.position.y = -0.95;

    const body = new THREE.Mesh(new THREE.BoxGeometry(bW, bH, bD), facadeMat);
    body.position.y = bH * 0.5;
    body.castShadow = true;

    // Ground-floor glowing storefront glass + steel canopy awning
    const shopGlassMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });
    emissiveMats.push(shopGlassMat);
    const shopFront = new THREE.Mesh(new THREE.BoxGeometry(bW - 0.8, 2.2, 0.22), shopGlassMat);
    shopFront.position.set(0, 1.2, bD * 0.5 + 0.05);
    const shopSide = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.2, bD - 0.8), shopGlassMat);
    shopSide.position.set(-bW * 0.5 - 0.05, 1.2, 0);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.6, 0.2, 1.1), frameMat);
    awning.position.set(-0.2, 2.5, bD * 0.5 + 0.4);

    // Main Wide Building-Attached LED Mega-Screen on front (+Z) + wrap-around screen on road (-X) wall
    const texA = Math.random() > 0.5 ? textures.ledBillboardWideA : textures.ledBillboardWideB;
    const texB = Math.random() > 0.5 ? textures.billboardA : textures.billboardB;
    const ledMatFront = new THREE.MeshStandardMaterial({
      map: texA,
      emissive: 0xffffff,
      emissiveMap: texA,
      emissiveIntensity: 0.72,
      roughness: 0.22,
    });
    const ledMatSide = new THREE.MeshStandardMaterial({
      map: texB,
      emissive: 0xffffff,
      emissiveMap: texB,
      emissiveIntensity: 0.68,
      roughness: 0.22,
    });
    emissiveMats.push(ledMatFront, ledMatSide);

    const ledFrameZ = new THREE.Mesh(new THREE.BoxGeometry(bW - 0.4, 4.1, 0.32), frameMat);
    ledFrameZ.position.set(0, 7.6, bD * 0.5 + 0.16);
    const ledFaceZ = new THREE.Mesh(new THREE.PlaneGeometry(bW - 0.7, 3.8), ledMatFront);
    ledFaceZ.position.set(0, 7.6, bD * 0.5 + 0.34);

    const ledFrameX = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.6, bD - 0.6), frameMat);
    ledFrameX.position.set(-bW * 0.5 - 0.16, 7.4, 0);
    const ledFaceX = new THREE.Mesh(new THREE.PlaneGeometry(bD - 0.9, 3.3), ledMatSide);
    ledFaceX.rotation.y = -Math.PI / 2;
    ledFaceX.position.set(-bW * 0.5 - 0.34, 7.4, 0);

    // Protruding Vertical Tokyo Neon Sign Blade cantilevered on corner brackets
    const vertTex = Math.random() > 0.5 ? textures.ledBillboardVertA : textures.ledBillboardVertB;
    const vertMat = new THREE.MeshStandardMaterial({
      map: vertTex,
      emissive: 0xffffff,
      emissiveMap: vertTex,
      emissiveIntensity: 0.85,
      side: THREE.DoubleSide,
      roughness: 0.2,
    });
    emissiveMats.push(vertMat);
    for (const by of [5.2, 9.6]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 0.14), frameMat);
      strut.position.set(-bW * 0.5 - 0.35, by, bD * 0.5 - 0.35);
      root.add(strut);
    }
    const vertSign = new THREE.Mesh(new THREE.BoxGeometry(0.16, 6.2, 1.35), vertMat);
    vertSign.position.set(-bW * 0.5 - 0.78, 7.4, bD * 0.5 - 0.35);

    // Glowing Rooftop Neon Crown Band
    const crownCol = Math.random() > 0.5 ? 0x22d3ee : 0xf472b6;
    const neonTrimMat = new THREE.MeshStandardMaterial({
      color: crownCol,
      emissive: crownCol,
      emissiveIntensity: 0.95,
    });
    emissiveMats.push(neonTrimMat);
    const crownRim = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.3, 0.32, bD + 0.3), neonTrimMat);
    crownRim.position.y = bH + 0.16;

    root.add(
      plinth,
      body,
      shopFront,
      shopSide,
      awning,
      ledFrameZ,
      ledFaceZ,
      ledFrameX,
      ledFaceX,
      vertSign,
      crownRim
    );
  } else if (kind === 'metro_tower') {
    const h = 26 + Math.floor(Math.random() * 18);
    const w = 10.2 + Math.random() * 4.2;
    const d = 10.2 + Math.random() * 4.2;
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.76, roughness: 0.28 });
    const towerMat = new THREE.MeshStandardMaterial({
      map: textures.metroFacade,
      emissive: 0xffffff,
      emissiveMap: textures.metroFacade,
      emissiveIntensity: 0.25,
      metalness: 0.58,
      roughness: 0.26,
    });
    emissiveMats.push(towerMat);

    const podium = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.0, 4.8, d + 1.0),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, metalness: 0.25 })
    );
    podium.position.y = 1.4;

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h + 3.0, d), towerMat);
    body.position.y = h * 0.5 - 1.5;
    body.castShadow = true;

    // Attached New York / Tokyo Building-Mounted Wide LED Mega-Screens (+Z oncoming + -X/+X highway sides)
    const ledPool = [
      textures.ledBillboardWideA,
      textures.ledBillboardWideB,
      textures.billboardA,
      textures.billboardB,
    ];
    const screenTexMain = ledPool[Math.floor(Math.random() * ledPool.length)];
    const screenTexUpper = ledPool[(ledPool.indexOf(screenTexMain) + 1) % ledPool.length];

    const ledMatMain = new THREE.MeshStandardMaterial({
      map: screenTexMain,
      emissive: 0xffffff,
      emissiveMap: screenTexMain,
      emissiveIntensity: 0.78,
      roughness: 0.22,
    });
    const ledMatUpper = new THREE.MeshStandardMaterial({
      map: screenTexUpper,
      emissive: 0xffffff,
      emissiveMap: screenTexUpper,
      emissiveIntensity: 0.72,
      roughness: 0.22,
    });
    emissiveMats.push(ledMatMain, ledMatUpper);

    // Lower-mid wide LED billboard wrapping across front (+Z) & highway sides (-X, +X)
    const bandY = 8.4;
    const bandH = 4.6;
    const frameZ = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, bandH + 0.35, 0.32), frameMat);
    frameZ.position.set(0, bandY, d * 0.5 + 0.16);
    const faceZ = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.9, bandH), ledMatMain);
    faceZ.position.set(0, bandY, d * 0.5 + 0.34);

    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.32, bandH + 0.35, d - 1.0), frameMat);
    frameL.position.set(-w * 0.5 - 0.16, bandY, 0);
    const faceL = new THREE.Mesh(new THREE.PlaneGeometry(d - 1.3, bandH), ledMatUpper);
    faceL.rotation.y = -Math.PI / 2;
    faceL.position.set(-w * 0.5 - 0.34, bandY, 0);

    const frameR = frameL.clone();
    frameR.position.x = w * 0.5 + 0.16;
    const faceR = new THREE.Mesh(new THREE.PlaneGeometry(d - 1.3, bandH), ledMatUpper);
    faceR.rotation.y = Math.PI / 2;
    faceR.position.set(w * 0.5 + 0.34, bandY, 0);

    // Upper tower glowing LED marquee panel on +Z facade
    const upperY = Math.min(h - 4.2, bandY + 9.2);
    const upperFrame = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 3.4, 0.28), frameMat);
    upperFrame.position.set(0, upperY, d * 0.5 + 0.14);
    const upperFace = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.74, 3.1), ledMatUpper);
    upperFace.position.set(0, upperY, d * 0.5 + 0.3);

    // Cantilevered Vertical Tokyo Neon Blade Signs projecting off both front corners
    const vertTexA = Math.random() > 0.5 ? textures.ledBillboardVertA : textures.ledBillboardVertB;
    const vertMat = new THREE.MeshStandardMaterial({
      map: vertTexA,
      emissive: 0xffffff,
      emissiveMap: vertTexA,
      emissiveIntensity: 0.85,
      side: THREE.DoubleSide,
      roughness: 0.2,
    });
    emissiveMats.push(vertMat);
    [-1, 1].forEach((side) => {
      const bx = side * (w * 0.5 + 0.72);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 7.6, 1.45), vertMat);
      blade.position.set(bx, bandY + 6.4, d * 0.5 - 0.4);
      const bracketTop = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.15, 0.15), frameMat);
      bracketTop.position.set(side * (w * 0.5 + 0.36), bandY + 9.4, d * 0.5 - 0.4);
      const bracketBot = bracketTop.clone();
      bracketBot.position.y = bandY + 3.4;
      root.add(blade, bracketTop, bracketBot);
    });

    const crownNeonCol = Math.random() > 0.5 ? 0x38bdf8 : 0xec4899;
    const crownNeonMat = new THREE.MeshStandardMaterial({
      color: crownNeonCol,
      emissive: crownNeonCol,
      emissiveIntensity: 1.0,
    });
    emissiveMats.push(crownNeonMat);
    const crownBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.42, d + 0.25), crownNeonMat);
    crownBand.position.y = h - 0.05;

    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.72, 2.2, d * 0.72),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.3 })
    );
    crown.position.y = h + 1.1;
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.18, 4.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7 })
    );
    spire.position.y = h + 4.2;
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.5,
    });
    emissiveMats.push(beaconMat);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), beaconMat);
    beacon.position.y = h + 6.5;
    root.add(
      podium,
      body,
      frameZ,
      faceZ,
      frameL,
      faceL,
      frameR,
      faceR,
      upperFrame,
      upperFace,
      crownBand,
      crown,
      spire,
      beacon
    );
  } else if (kind === 'metro_pillar') {
    const concMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 });
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.7, 10.6, 1.7), concMat);
    pier.position.set(0, 2.3, 0);
    pier.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.1, 2.4), concMat);
    cap.position.set(0, 7.8, 0);
    const girder = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.25, 25.4), concMat);
    girder.position.set(0, 8.95, 0);
    const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.75, 25.4), concMat);
    sideWallL.position.set(-1.9, 9.85, 0);
    const sideWallR = sideWallL.clone();
    sideWallR.position.x = 1.9;
    root.add(pier, cap, girder, sideWallL, sideWallR);
  } else if (kind === 'railway_track') {
    const ballastMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.96 });
    const tieMat = new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.9 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });
    const bed = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.6, 13.4), ballastMat);
    bed.position.y = -0.64;
    bed.receiveShadow = true;
    root.add(bed);
    for (let z = -5.8; z <= 5.8; z += 1.16) {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.1, 0.24), tieMat);
      tie.position.set(0, 0.18, z);
      root.add(tie);
    }
    [-0.84, 0.84].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 13.4), railMat);
      rail.position.set(rx, 0.27, 0);
      root.add(rail);
    });
    if (Math.random() < 0.2) {
      const sigPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.4, 8), railMat);
      sigPost.position.set(-2.3, 1.7, 0);
      const sigHead = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.1, 0.3), tieMat);
      sigHead.position.set(-2.3, 4.2, 0);
      const greenLamp = new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x22c55e,
        emissiveIntensity: 1.5,
      });
      emissiveMats.push(greenLamp);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), greenLamp);
      bulb.position.set(-2.3, 4.4, 0.18);
      root.add(sigPost, sigHead, bulb);
    }
  } else if (kind === 'airport_tower') {
    const concMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.52 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.3 });
    const cabGlass = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      roughness: 0.08,
      metalness: 0.45,
      clearcoat: 1.0,
    });
    const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.4, 5.2, 12), concMat);
    basePlinth.position.y = 0.2;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 3.1, 29, 12), concMat);
    shaft.position.y = 12.5;
    shaft.castShadow = true;
    const catwalk = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.4, 0.65, 14), steelMat);
    catwalk.position.y = 26.8;
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 3.1, 3.5, 14), cabGlass);
    cab.position.y = 28.9;
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 4.9, 0.65, 14), concMat);
    roof.position.y = 30.9;
    const radar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.7, 0.34), steelMat);
    radar.position.y = 32.3;
    const beaconMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 });
    emissiveMats.push(beaconMat);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 8), beaconMat);
    beacon.position.set(2.0, 31.7, 0);
    root.add(basePlinth, shaft, catwalk, cab, roof, radar, beacon);
  } else if (kind === 'airport_hangar') {
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.58, roughness: 0.38 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.62 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 });
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(24.0, 2.4, 29.0),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
    );
    plinth.position.y = -1.1;
    const hangar = new THREE.Mesh(new THREE.BoxGeometry(22.0, 7.6, 27.0), wallMat);
    hangar.position.y = 3.8;
    hangar.castShadow = true;
    const arch = new THREE.Mesh(
      new THREE.CylinderGeometry(11.1, 11.1, 27.4, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2),
      roofMat
    );
    arch.rotation.z = Math.PI / 2;
    arch.position.y = 7.4;
    const doorLeft = new THREE.Mesh(new THREE.BoxGeometry(0.28, 6.8, 11.2), trimMat);
    doorLeft.position.set(-11.05, 3.4, -6.2);
    const doorRight = doorLeft.clone();
    doorRight.position.z = 6.2;
    const runwayLampMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.4,
    });
    emissiveMats.push(runwayLampMat);
    [-10, 0, 10].forEach((lz) => {
      const rl = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 8), runwayLampMat);
      rl.position.set(-12.6, 0.25, lz);
      root.add(rl);
    });
    root.add(plinth, hangar, arch, doorLeft, doorRight);
  } else if (kind === 'airport_terminal') {
    // Grand unified Glass & Steel International Terminal Concourse + Jetbridges + Parked Jet
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.28 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.45, roughness: 0.32 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.26,
      roughness: 0.1,
      metalness: 0.45,
      clearcoat: 1.0,
    });
    emissiveMats.push(glassMat as unknown as THREE.MeshStandardMaterial);

    const apron = new THREE.Mesh(new THREE.BoxGeometry(20, 2.2, 46), concreteMat);
    apron.position.y = -1.05;
    const concourse = new THREE.Mesh(new THREE.BoxGeometry(13.5, 9.2, 42), glassMat);
    concourse.position.set(-1.5, 4.6, 0);
    concourse.castShadow = true;

    // Sweeping cantilevered terminal roof canopy
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.95, 45), roofMat);
    canopy.position.set(0.5, 9.6, 0);

    // Structural facade ribs along the terminal
    for (let z = -18; z <= 18; z += 6) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 9.4, 8), steelMat);
      col.position.set(6.2, 4.7, z);
      root.add(col);
    }

    // Two Boarding Jetbridges extending from the concourse out toward apron side
    [-11, 11].forEach((jz) => {
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(9.5, 2.2, 2.4), steelMat);
      bridge.position.set(9.2, 4.4, jz);
      root.add(bridge);
    });

    // Parked Commercial Airliner silhouette docked at terminal gate
    const planeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.35, roughness: 0.28 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.38 });
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.35, 19.5, 12).rotateX(Math.PI / 2), planeMat);
    fuselage.position.set(16.2, 3.2, -11);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.24, 3.2), planeMat);
    wing.position.set(16.2, 2.7, -11);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.8, 2.6), tailMat);
    tail.position.set(16.2, 5.2, -2.5);

    root.add(apron, concourse, canopy, fuselage, wing, tail);
  } else if (kind === 'airport_runway_strip') {
    const apronMat = new THREE.MeshStandardMaterial({
      map: textures.airportRunwayTex,
      roughness: 0.86,
      metalness: 0.04,
    });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(20.0, 1.8, 12.6), apronMat);
    slab.position.set(2.0, -0.86, 0);
    slab.receiveShadow = true;

    const fenceMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.65, roughness: 0.4 });
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.45, 12.6), fenceMat);
    rail.position.set(-7.6, 0.72, 0);

    const edgeLampMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.4,
    });
    emissiveMats.push(edgeLampMat);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), edgeLampMat);
    lamp.position.set(-6.4, 0.14, 0);
    root.add(slab, rail, lamp);
  } else if (kind === 'port_quay_strip') {
    const concMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
    const bollardMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.4 });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(16.0, 3.8, 12.6), concMat);
    deck.position.set(2.0, -1.65, 0);
    deck.receiveShadow = true;
    const edgeCurb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.35, 12.6), curbMat);
    edgeCurb.position.set(9.8, 0.38, 0);
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.75, 8), bollardMat);
    bollard.position.set(9.2, 0.62, 0);
    root.add(deck, edgeCurb, bollard);
  } else if (kind === 'port_warehouse') {
    const concMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.38, roughness: 0.45 });
    const bayMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(14.0, 2.2, 26.5), concMat);
    plinth.position.y = -1.0;
    const shed = new THREE.Mesh(new THREE.BoxGeometry(12.2, 7.8, 24.4), wallMat);
    shed.position.y = 3.9;
    shed.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.85, 25.4), roofMat);
    roof.position.y = 8.1;
    for (const bz of [-7.5, -2.5, 2.5, 7.5]) {
      const bay = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.2, 3.4), bayMat);
      bay.position.set(6.15, 2.1, bz);
      root.add(bay);
    }
    const signMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.65,
    });
    emissiveMats.push(signMat);
    const signBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.15, 11.5), signMat);
    signBar.position.set(6.3, 6.8, 0);
    root.add(plinth, shed, roof, signBar);
  } else if (kind === 'port_crane') {
    const craneMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.48, roughness: 0.38 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.58 });
    [-3.4, 3.4].forEach((cx) => {
      [-2.4, 2.4].forEach((cz) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.82, 24, 0.82), craneMat);
        leg.position.set(cx, 9.0, cz);
        leg.castShadow = true;
        root.add(leg);
      });
    });
    const boom = new THREE.Mesh(new THREE.BoxGeometry(24, 1.5, 3.0), craneMat);
    boom.position.set(5.5, 20.5, 0);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.1, 2.3), steelMat);
    cab.position.set(6.0, 18.2, 0);
    const warnMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 1.2 });
    emissiveMats.push(warnMat);
    const topLight = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 8), warnMat);
    topLight.position.set(0, 22.0, 0);
    root.add(boom, cab, topLight);
  } else if (kind === 'port_containers') {
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(11.6, 2.0, 12.2),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
    );
    slab.position.y = -0.95;
    root.add(slab);
    const colors = [0xb91c1c, 0x0284c7, 0x15803d, 0xd97706];
    for (let row = 0; row < 3; row++) {
      for (let tier = 0; tier < 2; tier++) {
        const mat = new THREE.MeshStandardMaterial({
          map: textures.containerTex,
          color: colors[(row + tier * 2) % colors.length],
          roughness: 0.55,
          metalness: 0.3,
        });
        const box = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.7, 9.8), mat);
        box.position.set((row - 1) * 3.6, 1.35 + tier * 2.72, 0);
        box.castShadow = true;
        root.add(box);
      }
    }
  } else if (kind === 'lighthouse') {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 });
    const baseRock = new THREE.Mesh(
      new THREE.CylinderGeometry(3.6, 4.9, 3.8, 14),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.92 })
    );
    baseRock.position.y = -1.7;
    root.add(baseRock);
    for (let s = 0; s < 4; s++) {
      const rBot = 2.6 - s * 0.35;
      const rTop = 2.25 - s * 0.35;
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, 4.0, 14),
        s % 2 === 0 ? whiteMat : redMat
      );
      seg.position.y = 2.0 + s * 4.0;
      seg.castShadow = true;
      root.add(seg);
    }
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 2.0,
    });
    emissiveMats.push(lanternMat);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.8, 12), lanternMat);
    lantern.position.y = 17.0;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.6, 12), redMat);
    cap.position.y = 18.6;
    root.add(lantern, cap);
  } else if (kind === 'tea_terrace') {
    const bushColors = [0x15803d, 0x16a34a, 0x22c55e];
    const earthMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.95 });
    const baseSkirt = new THREE.Mesh(new THREE.BoxGeometry(20, 3.0, 13.4), earthMat);
    baseSkirt.position.set(6.8, -1.4, 0);
    root.add(baseSkirt);
    for (let step = 0; step < 4; step++) {
      const mat = new THREE.MeshStandardMaterial({
        color: bushColors[step % bushColors.length],
        roughness: 0.88,
      });
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.2, 13.4), mat);
      hedge.position.set(step * 4.4, 0.05 + step * 1.15, 0);
      hedge.castShadow = true;
      hedge.receiveShadow = true;
      root.add(hedge);
    }
  } else if (kind === 'rice_paddy' || kind === 'wheat_field') {
    const isRice = kind === 'rice_paddy';
    const bundMat = new THREE.MeshStandardMaterial({ color: 0x785a3c, roughness: 0.96 });
    const plot = new THREE.Mesh(
      new THREE.BoxGeometry(14.6, 1.8, 13.4),
      bundMat
    );
    plot.position.y = -0.66;
    const cropMat = new THREE.MeshStandardMaterial({
      color: isRice ? 0x4d7c0f : 0xd97706,
      roughness: 0.85,
    });
    const cropMatB = new THREE.MeshStandardMaterial({
      color: isRice ? 0x65a30d : 0xf59e0b,
      roughness: 0.85,
    });
    for (let r = -2; r <= 2; r++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(13.2, isRice ? 0.45 : 0.72, 1.85), r % 2 === 0 ? cropMat : cropMatB);
      strip.position.set(0, isRice ? 0.42 : 0.56, r * 2.45);
      root.add(strip);
    }
    root.add(plot);
  } else if (kind === 'temple') {
    const stoneMat = new THREE.MeshStandardMaterial({ map: textures.templeStone, roughness: 0.78 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.82, roughness: 0.22 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(11.8, 3.6, 11.8), stoneMat);
    plinth.position.y = -0.4;
    plinth.castShadow = true;
    const hall = new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.6, 8.4), stoneMat);
    hall.position.y = 3.2;
    hall.castShadow = true;
    root.add(plinth, hall);
    // Stepped Shikhara spire tiers
    for (let t = 0; t < 4; t++) {
      const w = 6.2 - t * 1.25;
      const tier = new THREE.Mesh(new THREE.BoxGeometry(w, 1.65, w), stoneMat);
      tier.position.set(0, 5.8 + t * 1.55, 0);
      tier.castShadow = true;
      root.add(tier);
    }
    const kalash = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 10), goldMat);
    kalash.position.y = 11.75;
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.35, 8), goldMat);
    finial.position.y = 12.65;
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 0.7),
      new THREE.MeshStandardMaterial({ color: 0xf97316, side: THREE.DoubleSide })
    );
    flag.position.set(0.65, 12.8, 0);
    const diyaMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 1.2,
    });
    emissiveMats.push(diyaMat);
    [-2.4, 2.4].forEach((dx) => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 3.6, 8), stoneMat);
      pillar.position.set(dx, 3.2, 4.6);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), diyaMat);
      lamp.position.set(dx, 1.7, 5.2);
      root.add(pillar, lamp);
    });
    root.add(kalash, finial, flag);
  } else if (kind === 'ghat_retaining_wall') {
    // Grounded Left-Side Mountain Ghat Rock Wall + Stone Parapet Curb facing highway shoulder (+X side faces road)
    const lowerWallMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
    const rockFaceMat = new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.96 });
    const mossSlopeMat = new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.94 });
    const hazardMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });

    // Concrete retaining masonry base sunk -4.0m below road level
    const curbBase = new THREE.Mesh(new THREE.BoxGeometry(1.3, 6.2, 13.5), lowerWallMat);
    curbBase.position.set(0.55, -0.9, 0);
    curbBase.receiveShadow = true;

    // Yellow/slate safety curb band facing the road
    const hazardStripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 13.5), hazardMat);
    hazardStripe.position.set(1.22, 0.72, 0);

    // Tall rugged cut-rock cliff backing wall behind the masonry curb (-X side extends deep into hillside)
    const rockMass = new THREE.Mesh(new THREE.BoxGeometry(6.8, 17.5, 13.5), rockFaceMat);
    rockMass.position.set(-2.9, 4.6, 0);
    rockMass.castShadow = true;
    rockMass.receiveShadow = true;

    // Stepped craggy boulders & mossy crest on cliff face so it looks natural, not a flat grey plank
    const cragA = new THREE.Mesh(new THREE.BoxGeometry(2.6, 10.5, 6.9), rockFaceMat);
    cragA.position.set(-0.6, 5.4, -3.1);
    cragA.rotation.z = 0.08;
    const cragB = new THREE.Mesh(new THREE.BoxGeometry(2.8, 12.2, 6.7), rockFaceMat);
    cragB.position.set(-0.7, 6.0, 3.2);
    cragB.rotation.z = -0.06;
    const mossCap = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.4, 13.5), mossSlopeMat);
    mossCap.position.set(-3.1, 13.5, 0);

    root.add(curbBase, hazardStripe, rockMass, cragA, cragB, mossCap);
  }

  return { root, emissiveMats, waterJets, nightPoolMats };
}

export function buildIndianTrainModel(textures: ProceduralTextureSet): {
  root: THREE.Group;
  cars: THREE.Group[];
  headlightMat: THREE.MeshStandardMaterial;
} {
  const root = new THREE.Group();
  const cars: THREE.Group[] = [];
  const locoMat = new THREE.MeshStandardMaterial({ color: 0x0f3d7a, roughness: 0.4, metalness: 0.35 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 });
  const bogieMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef08a,
    emissiveIntensity: 2.2,
  });

  const addBogies = (carGroup: THREE.Group) => {
    for (const bz of [-3.9, 3.9]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.32, 2.4), bogieMat);
      frame.position.set(0, 0.56, bz);
      carGroup.add(frame);
      for (const wz of [-0.75, 0.75]) {
        for (const wx of [-0.84, 0.84]) {
          const wheel = new THREE.Mesh(
            new THREE.CylinderGeometry(0.32, 0.32, 0.14, 12).rotateZ(Math.PI / 2),
            roofMat
          );
          wheel.position.set(wx, 0.58, bz + wz);
          carGroup.add(wheel);
        }
      }
    }
  };

  // Electric WAP Locomotive (car 0) facing -Z, bogie wheels seated flush on rail top (0.27m -> wheel bottom ~0.26m)
  const locoGroup = new THREE.Group();
  const loco = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.1, 11.6), locoMat);
  loco.position.set(0, 2.22, 0);
  loco.castShadow = true;
  const band = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.55, 11.66), stripeMat);
  band.position.set(0, 1.98, 0);
  const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12).rotateX(Math.PI / 2), headlightMat);
  hl.position.set(0, 2.9, -5.85);
  addBogies(locoGroup);
  locoGroup.add(loco, band, hl);
  root.add(locoGroup);
  cars.push(locoGroup);

  // 3 Articulated Passenger Express Coaches (cars 1..3)
  const coachMat = new THREE.MeshStandardMaterial({
    map: textures.trainCoach,
    emissive: 0xffffff,
    emissiveMap: textures.trainCoach,
    emissiveIntensity: 0.28,
    roughness: 0.42,
  });
  for (let c = 1; c <= 3; c++) {
    const coachGroup = new THREE.Group();
    const coach = new THREE.Mesh(
      new THREE.BoxGeometry(2.75, 3.0, 12.6),
      [coachMat, coachMat, roofMat, roofMat, locoMat, locoMat]
    );
    coach.position.set(0, 2.18, 0);
    coach.castShadow = true;
    addBogies(coachGroup);
    coachGroup.add(coach);
    root.add(coachGroup);
    cars.push(coachGroup);
  }
  return { root, cars, headlightMat };
}

export function buildAeroplaneModel(): {
  root: THREE.Group;
  strobeMat: THREE.MeshStandardMaterial;
} {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.35, roughness: 0.28 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35 });
  const engineMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.3 });
  const strobeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.0 });

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.05, 15.5, 14).rotateX(Math.PI / 2), bodyMat);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.2, 14).rotateX(-Math.PI / 2), bodyMat);
  nose.position.z = -9.3;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.22, 3.1), bodyMat);
  wing.position.set(0, -0.25, -0.5);
  const hStab = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.16, 1.5), bodyMat);
  hStab.position.set(0, 0.2, 6.8);
  const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.4, 2.4), tailMat);
  vTail.position.set(0, 1.8, 6.5);
  vTail.rotation.x = -0.35;

  [-3.8, 3.8].forEach((ex) => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 2.2, 10).rotateX(Math.PI / 2), engineMat);
    pod.position.set(ex, -0.68, -1.2);
    root.add(pod);
  });
  const strobeL = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), strobeMat);
  strobeL.position.set(-8.8, -0.2, -0.5);
  const strobeR = strobeL.clone();
  strobeR.position.x = 8.8;
  root.add(fuselage, nose, wing, hStab, vTail, strobeL, strobeR);
  return { root, strobeMat };
}

export function buildCargoShipModel(textures: ProceduralTextureSet): {
  root: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
} {
  const root = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 });
  const redKeelMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.78 });
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 1.5 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(9.5, 3.2, 34), hullMat);
  hull.position.y = 1.6;
  const keel = new THREE.Mesh(new THREE.BoxGeometry(9.7, 1.0, 34.2), redKeelMat);
  keel.position.y = 0.5;
  const bow = new THREE.Mesh(new THREE.ConeGeometry(4.9, 8.2, 4).rotateY(Math.PI / 4).rotateX(-Math.PI / 2), hullMat);
  bow.position.set(0, 1.7, -20.5);

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(7.8, 6.2, 5.5), bridgeMat);
  bridge.position.set(0, 6.2, 11.5);
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 3.4, 10), redKeelMat);
  funnel.position.set(0, 9.8, 13.0);
  const mastLight = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 8), beaconMat);
  mastLight.position.set(0, 10.6, 11.2);

  const colors = [0xdc2626, 0x0284c7, 0xd97706, 0x16a34a];
  for (let row = 0; row < 3; row++) {
    const c = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 2.4, 6.4),
      new THREE.MeshStandardMaterial({ map: textures.containerTex, color: colors[row], roughness: 0.55 })
    );
    c.position.set(0, 4.4, -10 + row * 7.2);
    root.add(c);
  }
  root.add(hull, keel, bow, bridge, funnel, mastLight);
  return { root, beaconMat };
}

export function createLightningBoltGeometry(): THREE.BufferGeometry {
  const pts: number[] = [];
  let x = 0;
  let y = 78;
  let z = 0;
  const segments = 12;
  for (let i = 0; i < segments; i++) {
    const ny = 78 - ((i + 1) / segments) * 78;
    const nx = x + (Math.random() - 0.5) * 9.5;
    const nz = z + (Math.random() - 0.5) * 6.0;
    pts.push(x, y, z, nx, ny, nz);
    if (i === 3 || i === 6) {
      pts.push(nx, ny, nz, nx + (Math.random() > 0.5 ? 8 : -8), ny - 14, nz + 3);
    }
    x = nx;
    y = ny;
    z = nz;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return geo;
}
