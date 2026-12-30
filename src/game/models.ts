import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ProceduralTextureSet } from './textures';
import { BikeSpec } from './types';

const gltfLoader = new GLTFLoader();

function loadAndAttachGltfBike(leanGroup: THREE.Group, rig: BikeRig) {
  gltfLoader.load(
    '/models/bike.glb',
    (gltf) => {
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      model.position.y -= box.min.y;
      model.rotation.y = 0;

      let fWheel: THREE.Object3D | null = null;
      let rWheel: THREE.Object3D | null = null;
      const extraPaintMats: THREE.MeshStandardMaterial[] = [];
      const extraHeadlightMats: THREE.MeshStandardMaterial[] = [];
      const extraTaillightMats: THREE.MeshStandardMaterial[] = [];

      model.traverse((child) => {
        const name = child.name.toLowerCase();
        if (name.includes('wheel_front') || name.includes('front_wheel') || name === 'wheel_front') {
          fWheel = child;
        } else if (name.includes('wheel_rear') || name.includes('rear_wheel') || name === 'wheel_rear') {
          rWheel = child;
        }

        const mesh = child as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        }
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            const matStd = m as THREE.MeshStandardMaterial;
            if (!matStd) continue;
            if (matStd.envMapIntensity !== undefined) matStd.envMapIntensity = 1.45;
            if (matStd.emissiveIntensity !== undefined && matStd.emissiveIntensity > 2.0) {
              matStd.emissiveIntensity = 2.0;
            }
            const matName = (matStd.name || '').toLowerCase();
            if (matName.includes('fairing_pearl') || matName.includes('fairing_body')) {
              matStd.color.copy(rig.paintMat.color);
              extraPaintMats.push(matStd);
            } else if (matName.includes('headlight')) {
              extraHeadlightMats.push(matStd);
            } else if (matName.includes('taillight')) {
              extraTaillightMats.push(matStd);
            }
            matStd.needsUpdate = true;
          }
        }
      });

      const keepSet = new Set<THREE.Object3D | undefined>([
        rig.riderGroup,
        rig.beamCone,
        rig.highBeamCone,
        rig.headlightSpot,
        rig.headlightSpot?.target,
        rig.exhaustFlame,
      ]);
      for (let i = leanGroup.children.length - 1; i >= 0; i--) {
        const ch = leanGroup.children[i];
        if (!keepSet.has(ch)) {
          leanGroup.remove(ch);
        }
      }
      leanGroup.add(model);

      if (fWheel) rig.frontWheel = fWheel;
      if (rWheel) rig.rearWheel = rWheel;
      rig.extraPaintMats = extraPaintMats;
      rig.extraHeadlightMats = extraHeadlightMats;
      rig.extraTaillightMats = extraTaillightMats;
    },
    undefined,
    (error) => {
      console.warn('Failed to load bike.glb, using procedural fallback:', error);
    }
  );
}

function loadAndAttachGltfRider(rig: BikeRig) {
  gltfLoader.load(
    '/models/rider.glb',
    (gltf) => {
      const model = gltf.scene;
      model.rotation.y = 0;

      let torsoNode: THREE.Object3D | null = null;
      let helmetNode: THREE.Object3D | null = null;

      model.traverse((child) => {
        const name = child.name.toLowerCase();
        if (name.includes('torso')) {
          torsoNode = child;
        } else if (name.includes('helmet')) {
          helmetNode = child;
        }

        const mesh = child as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        }
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            const matStd = m as THREE.MeshStandardMaterial;
            if (!matStd) continue;
            if (matStd.envMapIntensity !== undefined) matStd.envMapIntensity = 1.25;
            if (matStd.emissiveIntensity !== undefined && matStd.emissiveIntensity > 2.0) {
              matStd.emissiveIntensity = 2.0;
            }
            matStd.needsUpdate = true;
          }
        }
      });

      const { riderGroup, riderTorsoPivot } = rig;
      for (let i = riderGroup.children.length - 1; i >= 0; i--) {
        const ch = riderGroup.children[i];
        if (ch !== riderTorsoPivot) {
          riderGroup.remove(ch);
        }
      }
      while (riderTorsoPivot.children.length > 0) {
        riderTorsoPivot.remove(riderTorsoPivot.children[0]);
      }

      const pivotX = 0;
      const pivotY = 0.82;
      const pivotZ = 0.26;
      riderTorsoPivot.position.set(pivotX, pivotY, pivotZ);
      riderTorsoPivot.rotation.set(0, 0, 0);

      if (torsoNode) {
        (torsoNode as THREE.Object3D).position.sub(new THREE.Vector3(pivotX, pivotY, pivotZ));
        riderTorsoPivot.add(torsoNode);
      }
      if (helmetNode) {
        (helmetNode as THREE.Object3D).position.sub(new THREE.Vector3(pivotX, pivotY, pivotZ));
        riderTorsoPivot.add(helmetNode);
      }

      riderGroup.add(model);
      rig.hasGltfRider = true;
    },
    undefined,
    (error) => {
      console.warn('Failed to load rider.glb, using procedural rider fallback:', error);
    }
  );
}

export interface BikeRig {
  root: THREE.Group;
  leanGroup: THREE.Group;
  steerGroup: THREE.Group;
  riderGroup: THREE.Group;
  riderTorsoPivot: THREE.Group;
  frontWheel: THREE.Object3D;
  rearWheel: THREE.Object3D;
  paintMat: THREE.MeshPhysicalMaterial;
  extraPaintMats?: THREE.MeshStandardMaterial[];
  extraHeadlightMats?: THREE.MeshStandardMaterial[];
  extraTaillightMats?: THREE.MeshStandardMaterial[];
  hasGltfRider?: boolean;
  dashMesh?: THREE.Mesh;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  beamCone: THREE.Mesh;
  highBeamCone: THREE.Mesh;
  roadLightSpread?: THREE.Mesh;
  taillightRoadPool?: THREE.Mesh;
  headlightSpot?: THREE.SpotLight;
  exhaustFlame?: THREE.Mesh;
  rotorMat?: THREE.MeshStandardMaterial;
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
    metalness: 0.76,
    roughness: 0.14,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    reflectivity: 0.85,
    envMapIntensity: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    metalness: 0.6,
    roughness: 0.26,
    envMapIntensity: 0.75,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x18212f,
    metalness: 0.86,
    roughness: 0.26,
    envMapIntensity: 0.75,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.9,
    roughness: 0.18,
    envMapIntensity: 0.88,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.96,
    roughness: 0.08,
    envMapIntensity: 1.05,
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
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.85,
    roughness: 0.28,
    emissive: 0xff3b00,
    emissiveIntensity: 0,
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
      const disc = new THREE.Mesh(discGeo, rotorMat);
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

  const rig: BikeRig = {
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
    rotorMat,
    rankSprite,
    rankCanvas,
    rankTexture,
  };

  if (spec.id === 'superbike') {
    loadAndAttachGltfBike(leanGroup, rig);
    loadAndAttachGltfRider(rig);
  }

  return rig;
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
    metalness: 0.76,
    roughness: 0.14,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    reflectivity: 0.85,
    envMapIntensity: 0.85,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.42,
    metalness: 0.65,
    envMapIntensity: 0.65,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    metalness: 0.9,
    roughness: 0.18,
    envMapIntensity: 0.88,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    metalness: 0.6,
    roughness: 0.26,
    envMapIntensity: 0.75,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    roughness: 0.06,
    metalness: 0.25,
    clearcoat: 0.85,
    transmission: 0.92,
    transparent: true,
    opacity: 0.75,
    envMapIntensity: 0.95,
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
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.86,
    roughness: 0.26,
    emissive: 0xff3b00,
    emissiveIntensity: 0,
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

  const rotorDiscGeo = new THREE.CylinderGeometry(wheelR * 0.48, wheelR * 0.48, wheelW * 0.42, 16).rotateZ(Math.PI / 2);
  const makeCarWheel = (wx: number) => {
    const wg = new THREE.Group();
    wg.position.set(wx, 0, 0);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 18).rotateZ(Math.PI / 2), trimMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.62, wheelR * 0.62, wheelW + 0.02, 12).rotateZ(Math.PI / 2), alloyMat);
    const rotorDisc = new THREE.Mesh(rotorDiscGeo, rotorMat);
    const spokeA = new THREE.Mesh(new THREE.BoxGeometry(wheelW + 0.035, wheelR * 1.12, 0.045), trimMat);
    const spokeB = new THREE.Mesh(new THREE.BoxGeometry(wheelW + 0.035, 0.045, wheelR * 1.12), trimMat);
    const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.2, wheelR * 0.2, wheelW + 0.04, 10).rotateZ(Math.PI / 2), accentMat);
    wg.add(tire, rim, rotorDisc, spokeA, spokeB, centerCap);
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
    rotorMat,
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
  | 'finish_arch'
  | 'taj_mahal'
  | 'india_gate'
  | 'qutub_minar'
  | 'hawa_mahal'
  | 'gateway_of_india'
  | 'charminar'
  | 'golden_temple'
  | 'howrah_bridge'
  | 'statue_of_unity'
  | 'kerala_houseboat'
  | 'prayer_flags'
  | 'konark_wheel'
  | 'gopuram_temple'
  | 'stupa_dome'
  | 'sikkim_monastery'
  | 'mysore_palace'
  | 'auroville_dome'
  | 'lighthouse_fort'
  | 'waterfall_cliff'
  | 'shikara_boat'
  | 'city_skyline'
  | 'airport_gantry'
  | 'heritage_sign'
  | 'parking_bay'
  | 'boundary_wall'
  | 'runway_lights';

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

/** Deterministic 32-bit integer hash returning [0, 1] without float drift at large world distances. */
export function hash2D(ix: number, iz: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Smooth 2D value noise returning [0, 1]. */
export function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

/** Multi-octave fractional Brownian motion returning approximately [-1, 1]. */
export function fbmNoise2D(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += (valueNoise2D(x * freq, z * freq) * 2 - 1) * amp;
    norm += amp;
    freq *= 2.07;
    amp *= 0.48;
  }
  return norm > 0 ? sum / norm : 0;
}

/** Ridged multifractal noise returning [0, 1] for sharp alpine ridges and rocky strata. */
export function ridgedNoise2D(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let weight = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(valueNoise2D(x * freq, z * freq) * 2 - 1);
    const signal = n * n * weight;
    weight = Math.min(1, Math.max(0.2, signal * 1.85));
    sum += signal * amp;
    norm += amp;
    freq *= 2.13;
    amp *= 0.46;
  }
  return norm > 0 ? sum / norm : 0;
}

export function createMountainRidgeGeometry(
  width: number,
  depth: number,
  height: number,
  snowy: boolean
): THREE.BufferGeometry {
  const segW = 24;
  const segD = 20;
  const geo = new THREE.PlaneGeometry(width, depth, segW, segD);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cBase = new THREE.Color(snowy ? 0x333b4a : 0x2f3f2f);
  const cRock = new THREE.Color(snowy ? 0x576170 : 0x595346);
  const cMid = new THREE.Color(snowy ? 0x6b7b92 : 0x4b5c42);
  const cTop = new THREE.Color(snowy ? 0xf8fafc : 0x71815a);
  const tmp = new THREE.Color();

  // Seed varies slightly by dimensions so main, shoulder, and horizon peaks stay distinct
  const seedX = (width * 0.13 + (snowy ? 17.4 : 3.1));
  const seedZ = (depth * 0.19 + (snowy ? 9.2 : 11.7));

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const nx = vx / (width * 0.5);
    const nz = vz / (depth * 0.5);

    // Subtle domain warp breaks elliptical symmetry for natural foothill spurs
    const warpX = fbmNoise2D(nx * 1.6 + seedX, nz * 1.6 + seedZ, 3) * 0.24;
    const warpZ = fbmNoise2D(nx * 1.6 - seedZ, nz * 1.6 + seedX, 3) * 0.24;
    const wx = nx + warpX;
    const wz = nz + warpZ;

    const radialSq = Math.min(1, nx * nx * 0.92 + nz * nz * 0.92);
    const edgeFalloff = Math.max(0, 1 - radialSq);

    const ridge = ridgedNoise2D(wx * 1.9 + seedX, wz * 1.9 + seedZ, 4);
    const macro = fbmNoise2D(wx * 1.15 - seedZ, wz * 1.15 + seedX, 3) * 0.26;
    const crags = fbmNoise2D(nx * 5.2 + seedX, nz * 5.2 - seedZ, 3) * 0.14;
    const spineBias = Math.max(0, 1 - Math.abs(wz * 0.72 + macro * 0.35)) * 0.22;

    const hNorm = Math.pow(edgeFalloff, 0.78) * Math.max(0.08, ridge * 0.92 + spineBias + macro + crags);
    // Sink perimeter skirt -6.5m below baseline so mountains never float in valleys or on slopes
    const skirtDrop = (1 - Math.min(1, edgeFalloff * 2.4)) * -6.5;
    const y = hNorm * height + skirtDrop;
    pos.setY(i, y);
  }

  geo.computeVertexNormals();
  const norm = geo.attributes.normal as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const ny = Math.max(0, norm.getY(i));
    const slope = 1 - ny; // 0 = flat terrace, 1 = sheer rock face
    const elev = Math.min(1, Math.max(0, y) / Math.max(0.1, height * 0.78));

    if (snowy) {
      if (elev < 0.42) {
        tmp.copy(cBase).lerp(cMid, elev / 0.42);
      } else {
        const snowHold = Math.max(0, 1 - slope * 1.65);
        const snowMix = Math.min(1, ((elev - 0.36) / 0.28) * (0.45 + snowHold * 0.55));
        tmp.copy(cMid).lerp(cTop, snowMix);
      }
      if (slope > 0.34) {
        tmp.lerp(cRock, Math.min(0.65, (slope - 0.34) * 1.4));
      }
    } else {
      tmp.copy(cBase).lerp(cMid, Math.min(1, elev * 1.35)).lerp(cTop, Math.max(0, elev - 0.5));
      if (slope > 0.3) {
        tmp.lerp(cRock, Math.min(0.7, (slope - 0.3) * 1.6));
      }
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

export function createSandDuneGeometry(width: number, depth: number, height: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, depth, 24, 18);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cShadow = new THREE.Color(0xb27b3c);
  const cMid = new THREE.Color(0xd7a057);
  const cSunlit = new THREE.Color(0xf0c274);
  const tmp = new THREE.Color();
  const seed = width * 0.27 + depth * 0.11;

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const nx = vx / (width * 0.5);
    const nz = vz / (depth * 0.5);
    const envelope = Math.max(0, 1 - Math.min(1, nx * nx * 0.9 + nz * nz * 0.9));

    // Domain-warped crescent barchan ridge crest with asymmetric windward vs slip face
    const warp = fbmNoise2D(nx * 1.7 + seed, nz * 1.7 - seed, 3) * 0.22;
    const undulation = fbmNoise2D(nx * 2.4 - seed, nz * 2.4 + seed, 3) * 0.14;
    const crestCurve = nx + warp - 0.28 * (nz * nz);
    const slope = crestCurve < 0 ? Math.max(0, 1 + crestCurve * 1.05) : Math.max(0, 1 - crestCurve * 2.35);

    // Fine wind-sculpted ripples aligned perpendicular to prevailing breeze
    const ripplePhase = (nx * 16 + nz * 4.5) + valueNoise2D(nx * 6 + seed, nz * 6) * 2.4;
    const ripple = (Math.sin(ripplePhase) * 0.028 + (valueNoise2D(nx * 9 - seed, nz * 9 + seed) - 0.5) * 0.03);
    const skirtDrop = (1 - Math.min(1, envelope * 2.4)) * -3.5;
    const y = Math.pow(envelope, 0.72) * Math.max(0, slope + undulation + ripple) * height + skirtDrop;
    pos.setY(i, y);

    const shadeMix = crestCurve < 0 ? 0.65 + slope * 0.35 : 0.12 + slope * 0.48;
    const rippleTint = ripple * 3.0;
    const t = Math.max(0, Math.min(1, shadeMix + rippleTint));
    if (t < 0.5) {
      tmp.copy(cShadow).lerp(cMid, t * 2);
    } else {
      tmp.copy(cMid).lerp(cSunlit, (t - 0.5) * 2);
    }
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

/** Sweeps a circular cross-section along a CatmullRomCurve3 with smooth tapering and optional organic bark ridges. */
function createTaperedTubeGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegs: number,
  rStart: number,
  rEnd: number,
  radialSegs: number,
  barkNoise = 0
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const vertCount = (tubularSegs + 1) * (radialSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const b = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, p);
    n.copy(frames.normals[i]);
    b.copy(frames.binormals[i]);
    // Root flare near base (t < 0.22) + smooth taper along height
    const flare = barkNoise > 0 ? Math.pow(Math.max(0, 1 - t * 4.2), 2) * 0.42 : 0;
    const baseR = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.88)) * (1 + flare);

    for (let j = 0; j <= radialSegs; j++) {
      const s = j / radialSegs;
      const theta = s * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      const buttress = barkNoise > 0 ? Math.sin(theta * 5 + t * 2.2) * flare * 0.28 : 0;
      const wobble = barkNoise > 0 ? fbmNoise2D(cos * 1.8 + t * 3.1, sin * 1.8 - t * 2.4, 2) * barkNoise : 0;
      const r = Math.max(0.015, baseR * (1 + buttress + wobble));
      v.copy(p).addScaledVector(n, cos * r).addScaledVector(b, sin * r);
      const idx = i * (radialSegs + 1) + j;
      positions[idx * 3] = v.x;
      positions[idx * 3 + 1] = v.y;
      positions[idx * 3 + 2] = v.z;
      uvs[idx * 2] = s;
      uvs[idx * 2 + 1] = t;
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + j;
      const d = (i + 1) * (radialSegs + 1) + (j + 1);
      const e = i * (radialSegs + 1) + (j + 1);
      indices.push(a, c, e, c, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const cachedBoulderGeos: THREE.BufferGeometry[] = [];
function getDisplacedBoulderGeo(variant: number): THREE.BufferGeometry {
  if (cachedBoulderGeos[variant]) return cachedBoulderGeos[variant];
  const geo = new THREE.IcosahedronGeometry(0.88, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const seed = variant * 13.7 + 4.2;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;
    const n1 = fbmNoise2D(nx * 1.9 + seed, nz * 1.9 + ny * 1.3, 3);
    const n2 = ridgedNoise2D(nx * 2.8 - seed, ny * 2.5 + nz * 1.7, 2);
    const disp = 0.78 + n1 * 0.24 + (n2 - 0.4) * 0.18;
    // Slightly flatten underside so rocks seat firmly on riverbanks & terrain
    const flatY = ny < -0.25 ? ny * 0.58 : ny * 0.84;
    pos.setXYZ(i, nx * disp * 1.18, flatY * disp, nz * disp * 1.04);
  }
  geo.computeVertexNormals();
  cachedBoulderGeos[variant] = geo;
  return geo;
}

let cachedTreeTrunkGeo: THREE.BufferGeometry | null = null;
let cachedTreeLimbGeos: THREE.BufferGeometry[] | null = null;
let cachedGnarledTrunkGeo: THREE.BufferGeometry | null = null;
function getTreeTrunkGeo(): THREE.BufferGeometry {
  if (cachedTreeTrunkGeo) return cachedTreeTrunkGeo;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -1.25, 0),
    new THREE.Vector3(0.06, 0.2, 0.04),
    new THREE.Vector3(-0.08, 1.85, -0.05),
    new THREE.Vector3(0.04, 3.55, 0.02),
  ]);
  cachedTreeTrunkGeo = createTaperedTubeGeometry(curve, 12, 0.46, 0.19, 10, 0.16);
  return cachedTreeTrunkGeo;
}

function getTreeLimbGeos(): THREE.BufferGeometry[] {
  if (cachedTreeLimbGeos) return cachedTreeLimbGeos;
  const paths = [
    [new THREE.Vector3(0.0, 2.5, 0.0), new THREE.Vector3(-0.55, 3.15, 0.2), new THREE.Vector3(-1.25, 3.9, 0.42)],
    [new THREE.Vector3(0.02, 2.65, 0.0), new THREE.Vector3(0.58, 3.28, -0.18), new THREE.Vector3(1.22, 4.02, -0.38)],
    [new THREE.Vector3(0.0, 2.95, 0.02), new THREE.Vector3(0.14, 3.72, 0.42), new THREE.Vector3(0.28, 4.55, 0.55)],
  ];
  cachedTreeLimbGeos = paths.map((pts) =>
    createTaperedTubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.17, 0.065, 7, 0.08)
  );
  return cachedTreeLimbGeos;
}

function getGnarledTrunkGeo(): THREE.BufferGeometry {
  if (cachedGnarledTrunkGeo) return cachedGnarledTrunkGeo;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -1.2, 0),
    new THREE.Vector3(-0.14, 0.35, 0.08),
    new THREE.Vector3(0.18, 1.85, -0.12),
    new THREE.Vector3(-0.08, 3.3, 0.06),
  ]);
  cachedGnarledTrunkGeo = createTaperedTubeGeometry(curve, 12, 0.42, 0.17, 10, 0.18);
  return cachedGnarledTrunkGeo;
}

let cachedGuardrailWBeamGeo: THREE.BufferGeometry | null = null;
function getGuardrailWBeamGeo(): THREE.BufferGeometry {
  if (cachedGuardrailWBeamGeo) return cachedGuardrailWBeamGeo;
  // Authentic corrugated highway W-beam cross-section extruded 13.4m along Z
  const s = new THREE.Shape();
  s.moveTo(-0.03, -0.19);
  s.lineTo(0.075, -0.12);
  s.lineTo(0.075, -0.05);
  s.lineTo(-0.015, 0.0);
  s.lineTo(0.075, 0.05);
  s.lineTo(0.075, 0.12);
  s.lineTo(-0.03, 0.19);
  s.lineTo(-0.06, 0.17);
  s.lineTo(0.04, 0.105);
  s.lineTo(0.04, 0.06);
  s.lineTo(-0.055, 0.0);
  s.lineTo(0.04, -0.06);
  s.lineTo(0.04, -0.105);
  s.lineTo(-0.06, -0.17);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 13.4, bevelEnabled: false, steps: 1 });
  geo.translate(0, 0, -6.7);
  geo.computeVertexNormals();
  cachedGuardrailWBeamGeo = geo;
  return geo;
}

let cachedFountainBasinGeo: THREE.BufferGeometry | null = null;
let cachedFountainPedestalGeo: THREE.BufferGeometry | null = null;
let cachedFountainBowlGeo: THREE.BufferGeometry | null = null;
function getFountainBasinGeo(): THREE.BufferGeometry {
  if (cachedFountainBasinGeo) return cachedFountainBasinGeo;
  const pts = [
    new THREE.Vector2(0, -1.4),
    new THREE.Vector2(3.05, -1.4),
    new THREE.Vector2(2.95, 0.15),
    new THREE.Vector2(2.75, 0.35),
    new THREE.Vector2(2.82, 0.72),
    new THREE.Vector2(2.68, 0.86),
    new THREE.Vector2(2.42, 0.86),
    new THREE.Vector2(2.38, 0.52),
    new THREE.Vector2(0, 0.5),
  ];
  cachedFountainBasinGeo = new THREE.LatheGeometry(pts, 24);
  return cachedFountainBasinGeo;
}
function getFountainPedestalGeo(): THREE.BufferGeometry {
  if (cachedFountainPedestalGeo) return cachedFountainPedestalGeo;
  const pts = [
    new THREE.Vector2(0.0, 0.45),
    new THREE.Vector2(0.72, 0.45),
    new THREE.Vector2(0.58, 0.72),
    new THREE.Vector2(0.36, 1.05),
    new THREE.Vector2(0.46, 1.32),
    new THREE.Vector2(0.3, 1.56),
    new THREE.Vector2(0.55, 1.72),
    new THREE.Vector2(0.28, 1.84),
    new THREE.Vector2(0.18, 2.38),
    new THREE.Vector2(0.32, 2.48),
    new THREE.Vector2(0.08, 2.58),
    new THREE.Vector2(0.0, 2.58),
  ];
  cachedFountainPedestalGeo = new THREE.LatheGeometry(pts, 20);
  return cachedFountainPedestalGeo;
}
function getFountainBowlGeo(): THREE.BufferGeometry {
  if (cachedFountainBowlGeo) return cachedFountainBowlGeo;
  const pts = [
    new THREE.Vector2(0.0, 1.55),
    new THREE.Vector2(0.46, 1.55),
    new THREE.Vector2(0.95, 1.72),
    new THREE.Vector2(1.26, 1.94),
    new THREE.Vector2(1.32, 2.02),
    new THREE.Vector2(1.2, 2.04),
    new THREE.Vector2(0.88, 1.82),
    new THREE.Vector2(0.25, 1.7),
    new THREE.Vector2(0.0, 1.7),
  ];
  cachedFountainBowlGeo = new THREE.LatheGeometry(pts, 24);
  return cachedFountainBowlGeo;
}

let cachedCactusStemGeo: THREE.BufferGeometry | null = null;
let cachedCactusArmGeos: THREE.BufferGeometry[] | null = null;
function getCactusStemGeo(): THREE.BufferGeometry {
  if (cachedCactusStemGeo) return cachedCactusStemGeo;
  const segR = 18;
  const segH = 12;
  const geo = new THREE.CylinderGeometry(0.22, 0.28, 3.8, segR, segH);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.001) continue;
    const ang = Math.atan2(z, x);
    // 9 fluted desert saguaro ribs + rounded crown tip
    const tTop = Math.max(0, (y - 1.35) / 0.55);
    const crownScale = tTop > 0 ? Math.cos(Math.min(1, tTop) * Math.PI * 0.45) : 1;
    const rib = 1 + Math.sin(ang * 9) * 0.14 * crownScale;
    pos.setXYZ(i, x * rib * crownScale, y, z * rib * crownScale);
  }
  geo.computeVertexNormals();
  cachedCactusStemGeo = geo;
  return geo;
}
function getCactusArmGeos(): THREE.BufferGeometry[] {
  if (cachedCactusArmGeos) return cachedCactusArmGeos;
  const leftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.14, 1.15, 0),
    new THREE.Vector3(-0.56, 1.24, 0.02),
    new THREE.Vector3(-0.68, 1.62, 0.03),
    new THREE.Vector3(-0.64, 2.25, 0),
  ]);
  const rightCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.14, 1.4, 0),
    new THREE.Vector3(0.54, 1.5, -0.02),
    new THREE.Vector3(0.66, 1.92, 0),
    new THREE.Vector3(0.62, 2.65, 0.02),
  ]);
  cachedCactusArmGeos = [
    createTaperedTubeGeometry(leftCurve, 10, 0.15, 0.11, 8, 0.06),
    createTaperedTubeGeometry(rightCurve, 10, 0.14, 0.105, 8, 0.06),
  ];
  return cachedCactusArmGeos;
}

let cachedLighthouseShaftGeo: THREE.BufferGeometry | null = null;
let cachedLighthouseGalleryGeo: THREE.BufferGeometry | null = null;
let cachedLighthouseDomeGeo: THREE.BufferGeometry | null = null;
function getLighthouseGalleryGeo(): THREE.BufferGeometry {
  if (cachedLighthouseGalleryGeo) return cachedLighthouseGalleryGeo;
  const pts = [
    new THREE.Vector2(1.1, 14.9),
    new THREE.Vector2(1.38, 15.15),
    new THREE.Vector2(1.92, 15.55),
    new THREE.Vector2(1.95, 15.88),
    new THREE.Vector2(1.22, 15.88),
    new THREE.Vector2(1.1, 15.8),
  ];
  cachedLighthouseGalleryGeo = new THREE.LatheGeometry(pts, 20);
  return cachedLighthouseGalleryGeo;
}
function getLighthouseDomeGeo(): THREE.BufferGeometry {
  if (cachedLighthouseDomeGeo) return cachedLighthouseDomeGeo;
  const pts = [
    new THREE.Vector2(1.42, 17.65),
    new THREE.Vector2(1.36, 17.95),
    new THREE.Vector2(1.1, 18.55),
    new THREE.Vector2(0.65, 19.05),
    new THREE.Vector2(0.18, 19.35),
    new THREE.Vector2(0.06, 19.95),
    new THREE.Vector2(0.0, 20.05),
  ];
  cachedLighthouseDomeGeo = new THREE.LatheGeometry(pts, 20);
  return cachedLighthouseDomeGeo;
}
function getLighthouseShaftGeo(): THREE.BufferGeometry {
  if (cachedLighthouseShaftGeo) return cachedLighthouseShaftGeo;
  const pts = [
    new THREE.Vector2(2.75, 0.0),
    new THREE.Vector2(2.35, 3.8),
    new THREE.Vector2(2.0, 7.8),
    new THREE.Vector2(1.66, 11.8),
    new THREE.Vector2(1.38, 15.2),
  ];
  cachedLighthouseShaftGeo = new THREE.LatheGeometry(pts, 20);
  return cachedLighthouseShaftGeo;
}

let cachedTempleShikharaGeo: THREE.BufferGeometry | null = null;
let cachedTempleAmalakaGeo: THREE.BufferGeometry | null = null;
let cachedTempleKalashGeo: THREE.BufferGeometry | null = null;
let cachedTemplePillarGeo: THREE.BufferGeometry | null = null;
let cachedTempleToranaGeo: THREE.BufferGeometry | null = null;
function getTempleShikharaGeo(): THREE.BufferGeometry {
  if (cachedTempleShikharaGeo) return cachedTempleShikharaGeo;
  // Curved parabolic Nagara Shikhara tower with sculpted vertical ratha ribs
  const radialSegs = 28;
  const heightSegs = 16;
  const height = 7.4;
  const geo = new THREE.CylinderGeometry(0.85, 3.45, height, radialSegs, heightSegs);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (Math.hypot(x, z) < 0.001) continue;
    const t = THREE.MathUtils.clamp((y + height * 0.5) / height, 0, 1); // 0 base -> 1 apex
    const ang = Math.atan2(z, x);
    // Square-ish stepped Nagara plan blended smoothly via superellipse
    const superBase = Math.max(
      1e-6,
      Math.pow(Math.abs(Math.cos(ang)), 3.2) + Math.pow(Math.abs(Math.sin(ang)), 3.2)
    );
    const superR = Math.pow(superBase, -1 / 3.2);
    const curveTaper = THREE.MathUtils.lerp(1.0, 0.28, Math.pow(t, 1.38));
    const ratha = 1 + Math.abs(Math.cos(ang * 4)) * 0.14;
    const bhumiBand = 1 + Math.sin(t * Math.PI * 10) * 0.045;
    const baseR = 3.25 * curveTaper * superR * ratha * bhumiBand;
    pos.setXYZ(i, Math.cos(ang) * baseR, y, Math.sin(ang) * baseR);
  }
  geo.computeVertexNormals();
  cachedTempleShikharaGeo = geo;
  return cachedTempleShikharaGeo;
}
function getTempleAmalakaGeo(): THREE.BufferGeometry {
  if (cachedTempleAmalakaGeo) return cachedTempleAmalakaGeo;
  const geo = new THREE.TorusGeometry(0.95, 0.34, 10, 24);
  geo.rotateX(Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const flute = 1 + Math.sin(ang * 16) * 0.1;
    pos.setXYZ(i, x * flute, y * 0.85, z * flute);
  }
  geo.computeVertexNormals();
  cachedTempleAmalakaGeo = geo;
  return geo;
}
function getTempleKalashGeo(): THREE.BufferGeometry {
  if (cachedTempleKalashGeo) return cachedTempleKalashGeo;
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.45, 0.0),
    new THREE.Vector2(0.26, 0.16),
    new THREE.Vector2(0.56, 0.45),
    new THREE.Vector2(0.48, 0.72),
    new THREE.Vector2(0.22, 0.92),
    new THREE.Vector2(0.32, 1.05),
    new THREE.Vector2(0.12, 1.32),
    new THREE.Vector2(0.04, 2.05),
    new THREE.Vector2(0.0, 2.15),
  ];
  cachedTempleKalashGeo = new THREE.LatheGeometry(pts, 18);
  return cachedTempleKalashGeo;
}
function getTemplePillarGeo(): THREE.BufferGeometry {
  if (cachedTemplePillarGeo) return cachedTemplePillarGeo;
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.44, 0.0),
    new THREE.Vector2(0.44, 0.36),
    new THREE.Vector2(0.3, 0.56),
    new THREE.Vector2(0.26, 2.45),
    new THREE.Vector2(0.38, 2.7),
    new THREE.Vector2(0.28, 2.95),
    new THREE.Vector2(0.46, 3.2),
    new THREE.Vector2(0.46, 3.45),
    new THREE.Vector2(0.0, 3.45),
  ];
  cachedTemplePillarGeo = new THREE.LatheGeometry(pts, 14);
  return cachedTemplePillarGeo;
}
function getTempleToranaGeo(): THREE.BufferGeometry {
  if (cachedTempleToranaGeo) return cachedTempleToranaGeo;
  const s = new THREE.Shape();
  s.moveTo(-2.7, 0);
  s.lineTo(-2.7, 3.7);
  s.quadraticCurveTo(-2.4, 4.35, 0, 4.65);
  s.quadraticCurveTo(2.4, 4.35, 2.7, 3.7);
  s.lineTo(2.7, 0);
  s.lineTo(1.75, 0);
  s.lineTo(1.75, 2.15);
  s.absarc(0, 2.15, 1.75, 0, Math.PI, false);
  s.lineTo(-1.75, 0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.72,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.36);
  cachedTempleToranaGeo = geo;
  return geo;
}

let cachedFinishArchGeo: THREE.BufferGeometry | null = null;
function getFinishArchGeo(): THREE.BufferGeometry {
  if (cachedFinishArchGeo) return cachedFinishArchGeo;
  const s = new THREE.Shape();
  s.moveTo(-10.8, -1.8);
  s.lineTo(-10.8, 6.2);
  s.quadraticCurveTo(-10.6, 8.6, -7.8, 8.8);
  s.lineTo(7.8, 8.8);
  s.quadraticCurveTo(10.6, 8.6, 10.8, 6.2);
  s.lineTo(10.8, -1.8);
  s.lineTo(9.35, -1.8);
  s.lineTo(9.35, 5.2);
  s.quadraticCurveTo(9.2, 7.15, 7.2, 7.3);
  s.lineTo(-7.2, 7.3);
  s.quadraticCurveTo(-9.2, 7.15, -9.35, 5.2);
  s.lineTo(-9.35, -1.8);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.78,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.1,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.39);
  cachedFinishArchGeo = geo;
  return geo;
}

let cachedTeaHedgeGeo: THREE.BufferGeometry | null = null;
function getTeaHedgeGeo(): THREE.BufferGeometry {
  if (cachedTeaHedgeGeo) return cachedTeaHedgeGeo;
  const s = new THREE.Shape();
  s.moveTo(-2.85, -1.1);
  s.lineTo(-2.85, 0.3);
  s.quadraticCurveTo(-2.6, 1.15, -1.45, 1.24);
  s.quadraticCurveTo(0, 1.38, 1.45, 1.24);
  s.quadraticCurveTo(2.6, 1.15, 2.85, 0.3);
  s.lineTo(2.85, -1.1);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 13.4,
    bevelEnabled: true,
    bevelThickness: 0.18,
    bevelSize: 0.12,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -6.7);
  cachedTeaHedgeGeo = geo;
  return geo;
}

let cachedGhatCliffGeo: THREE.BufferGeometry | null = null;
function getGhatCliffGeo(): THREE.BufferGeometry {
  if (cachedGhatCliffGeo) return cachedGhatCliffGeo;
  const geo = new THREE.BoxGeometry(7.6, 18.2, 13.6, 6, 14, 10);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Displace primarily the road-facing (+X) cliff wall with sedimentary strata + ridged crags
    if (x > 1.8) {
      const strata = Math.sin(y * 1.15 + z * 0.18) * 0.48;
      const crag = (ridgedNoise2D(z * 0.32 + 5.1, y * 0.24 + 2.7, 3) - 0.35) * 1.85;
      const overhang = fbmNoise2D(z * 0.2, y * 0.14 - 4.3, 2) * 0.85;
      pos.setX(i, x + strata + crag + overhang);
    }
    if (y > 8.2) {
      pos.setY(i, y + fbmNoise2D(x * 0.35, z * 0.28 + 9.2, 2) * 1.25);
    }
  }
  geo.computeVertexNormals();
  cachedGhatCliffGeo = geo;
  return geo;
}

export function buildRoadsideProp(kind: PropKind, textures: ProceduralTextureSet): PropRig {
  const root = new THREE.Group();
  const emissiveMats: THREE.MeshStandardMaterial[] = [];
  const waterJets: THREE.Object3D[] = [];
  const nightPoolMats: THREE.MeshBasicMaterial[] = [];

  if (kind === 'tree') {
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.94 });
    const trunk = new THREE.Mesh(getTreeTrunkGeo(), barkMat);
    trunk.castShadow = true;
    root.add(trunk);

    // Curved tapered primary limbs swept along CatmullRomCurve3 paths
    getTreeLimbGeos().forEach((limbGeo) => {
      const limb = new THREE.Mesh(limbGeo, barkMat);
      limb.castShadow = true;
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
    const beam = new THREE.Mesh(getGuardrailWBeamGeo(), steelMat);
    beam.position.set(0.08, 0.68, 0);
    beam.castShadow = true;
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
    const cacMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.84 });
    const stem = new THREE.Mesh(getCactusStemGeo(), cacMat);
    stem.position.y = 0.7;
    stem.castShadow = true;
    const armGeos = getCactusArmGeos();
    const armL = new THREE.Mesh(armGeos[0], cacMat);
    armL.castShadow = true;
    const armR = new THREE.Mesh(armGeos[1], cacMat);
    armR.castShadow = true;
    root.add(stem, armL, armR);
  } else if (kind === 'fountain') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7 });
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

    const basin = new THREE.Mesh(getFountainBasinGeo(), stoneMat);
    basin.castShadow = true;
    basin.receiveShadow = true;
    const waterDisk = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.08, 24), poolMat);
    waterDisk.position.y = 0.62;
    const pillar = new THREE.Mesh(getFountainPedestalGeo(), stoneMat);
    pillar.castShadow = true;
    const midBowl = new THREE.Mesh(getFountainBowlGeo(), stoneMat);
    midBowl.castShadow = true;

    root.add(basin, waterDisk, pillar, midBowl);

    // Multi-stream animated fountain jets with parabolic water arcs
    const centerPlume = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.18, 1.5, 10), jetMat);
    centerPlume.position.set(0, 3.25, 0);
    root.add(centerPlume);
    waterJets.push(centerPlume);

    for (let j = 0; j < 6; j++) {
      const ang = (j / 6) * Math.PI * 2;
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);
      const arcCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(dx * 0.25, 2.35, dz * 0.25),
        new THREE.Vector3(dx * 0.78, 2.65, dz * 0.78),
        new THREE.Vector3(dx * 1.16, 1.88, dz * 1.16),
      ]);
      const arc = new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 8, 0.045, 5, false), jetMat);
      root.add(arc);
      waterJets.push(arc);
    }

    const fLightMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.18,
    });
    const ringGlow = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.05, 8, 24).rotateX(Math.PI / 2), fLightMat);
    ringGlow.position.y = 1.98;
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
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, metalness: 0.04 });
    for (let r = 0; r < 3; r++) {
      const rock = new THREE.Mesh(getDisplacedBoulderGeo(r), rockMat);
      const sc = 0.72 + r * 0.24;
      rock.scale.set(sc * 1.15, sc * 0.88, sc);
      rock.position.set((r - 1) * 1.05, 0.16, (r % 2) * 0.45);
      rock.rotation.y = r * 1.9 + 0.4;
      rock.castShadow = true;
      rock.receiveShadow = true;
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
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.68, roughness: 0.28 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    emissiveMats.push(accentMat);

    const archPortal = new THREE.Mesh(getFinishArchGeo(), pillarMat);
    archPortal.castShadow = true;
    root.add(archPortal);

    [-10.05, 10.05].forEach((px) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.8, 0.22), accentMat);
      strip.position.set(px, 2.8, 0.44);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 10), accentMat);
      beacon.position.set(px, 8.95, 0);
      root.add(strip, beacon);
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
    const header = new THREE.Mesh(new THREE.BoxGeometry(17.6, 2.15, 0.52), bannerMat);
    header.position.set(0, 7.65, 0.14);
    root.add(header);
  } else if (kind === 'sakura_tree' || kind === 'autumn_tree') {
    const isSakura = kind === 'sakura_tree';
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x452d1d, roughness: 0.92 });
    const trunk = new THREE.Mesh(getGnarledTrunkGeo(), barkMat);
    trunk.castShadow = true;
    root.add(trunk);
    getTreeLimbGeos().forEach((limbGeo) => {
      const limb = new THREE.Mesh(limbGeo, barkMat);
      limb.scale.setScalar(0.88);
      limb.position.y = -0.25;
      root.add(limb);
    });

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
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.68 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.62 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.32 });
    const baseRock = new THREE.Mesh(
      getDisplacedBoulderGeo(2),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.94 })
    );
    baseRock.scale.set(4.1, 3.6, 4.1);
    baseRock.position.y = -1.6;
    root.add(baseRock);

    // Concave-tapered masonry lighthouse shaft + painted warning bands
    const tower = new THREE.Mesh(getLighthouseShaftGeo(), whiteMat);
    tower.castShadow = true;
    root.add(tower);
    [
      [5.8, 2.08, 2.34, 3.0],
      [11.8, 1.57, 1.81, 2.8],
    ].forEach(([by, rt, rb, bh]) => {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, bh, 20), redMat);
      band.position.y = by;
      root.add(band);
    });

    const gallery = new THREE.Mesh(getLighthouseGalleryGeo(), ironMat);
    const rail = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.045, 6, 22).rotateX(Math.PI / 2), ironMat);
    rail.position.y = 16.55;
    const stanchionGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.68, 6);
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      const post = new THREE.Mesh(stanchionGeo, ironMat);
      post.position.set(Math.cos(a) * 1.9, 16.21, Math.sin(a) * 1.9);
      root.add(post);
    }
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 2.0,
    });
    emissiveMats.push(lanternMat);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 1.85, 16), lanternMat);
    lantern.position.y = 16.78;
    const dome = new THREE.Mesh(getLighthouseDomeGeo(), redMat);
    root.add(gallery, rail, lantern, dome);
  } else if (kind === 'tea_terrace') {
    const bushColors = [0x15803d, 0x16a34a, 0x22c55e];
    const earthMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.95 });
    const baseSkirt = new THREE.Mesh(new THREE.BoxGeometry(20, 3.0, 13.4), earthMat);
    baseSkirt.position.set(6.8, -1.4, 0);
    root.add(baseSkirt);
    const hedgeGeo = getTeaHedgeGeo();
    for (let step = 0; step < 4; step++) {
      const mat = new THREE.MeshStandardMaterial({
        color: bushColors[step % bushColors.length],
        roughness: 0.88,
      });
      const hedge = new THREE.Mesh(hedgeGeo, mat);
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
    const stoneMat = new THREE.MeshStandardMaterial({
      map: textures.templeStone,
      normalMap: textures.stoneNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.78,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.2 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(11.8, 3.6, 11.8), stoneMat);
    plinth.position.y = -0.4;
    plinth.castShadow = true;
    const hall = new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.6, 8.4), stoneMat);
    hall.position.y = 3.2;
    hall.castShadow = true;
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(9.1, 0.45, 9.1), stoneMat);
    cornice.position.y = 5.0;
    root.add(plinth, hall, cornice);

    // Curved parabolic Nagara Shikhara tower + fluted Amalaka wheel + Lathe Kalash finial
    const shikhara = new THREE.Mesh(getTempleShikharaGeo(), stoneMat);
    shikhara.position.y = 8.7;
    shikhara.castShadow = true;
    const amalaka = new THREE.Mesh(getTempleAmalakaGeo(), stoneMat);
    amalaka.position.y = 12.65;
    const kalash = new THREE.Mesh(getTempleKalashGeo(), goldMat);
    kalash.position.y = 12.95;
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 0.72),
      new THREE.MeshStandardMaterial({ color: 0xf97316, side: THREE.DoubleSide })
    );
    flag.position.set(0.7, 14.55, 0);

    // Arched Torana mandapa gateway + carved lotus lathe pillars
    const torana = new THREE.Mesh(getTempleToranaGeo(), stoneMat);
    torana.position.set(0, 1.4, 4.75);
    torana.castShadow = true;

    const diyaMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 1.2,
    });
    emissiveMats.push(diyaMat);
    const pillarGeo = getTemplePillarGeo();
    [-2.55, 2.55].forEach((dx) => {
      const pillar = new THREE.Mesh(pillarGeo, stoneMat);
      pillar.position.set(dx, 1.4, 5.55);
      pillar.castShadow = true;
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), diyaMat);
      lamp.position.set(dx, 1.75, 5.95);
      root.add(pillar, lamp);
    });
    root.add(shikhara, amalaka, kalash, flag, torana);
  } else if (kind === 'ghat_retaining_wall') {
    // Grounded Left-Side Mountain Ghat Stratified Rock Cliff + Masonry Parapet Curb facing highway (+X)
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

    // Sculpted stratified cut-rock cliff mass displaced with horizontal strata + ridged fBM crags
    const cliffMass = new THREE.Mesh(getGhatCliffGeo(), rockFaceMat);
    cliffMass.position.set(-3.2, 5.0, 0);
    cliffMass.castShadow = true;
    cliffMass.receiveShadow = true;

    const mossCap = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.4, 13.5), mossSlopeMat);
    mossCap.position.set(-3.4, 14.0, 0);

    root.add(curbBase, hazardStripe, cliffMass, mossCap);
  } else if (kind === 'taj_mahal') {
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38, metalness: 0.05 });
    const marbleShadeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });
    const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.82 });
    const archDarkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 });
    const poolMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.12, metalness: 0.35 });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 });
    const cypressMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.92 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xfff7ed,
      emissive: 0xfde68a,
      emissiveIntensity: 0.65,
    });
    emissiveMats.push(glowMat);

    // Charbagh garden base & reflecting pool
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(36, 0.5, 42), grassMat);
    lawn.position.set(0, 0.1, 0);
    const pool = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.56, 20), poolMat);
    pool.position.set(0, 0.12, 13.5);
    root.add(lawn, pool);

    // Cypress avenues along reflecting pool
    [-3.6, 3.6].forEach((cx) => {
      for (let i = 0; i < 4; i++) {
        const tree = new THREE.Mesh(new THREE.ConeGeometry(0.65, 4.0, 6), cypressMat);
        tree.position.set(cx, 2.2, 6 + i * 4.2);
        root.add(tree);
      }
    });

    // Red sandstone lower base & white marble plinth
    const redBase = new THREE.Mesh(new THREE.BoxGeometry(30, 1.4, 24), sandstoneMat);
    redBase.position.set(0, 0.7, -3.5);
    const whitePlinth = new THREE.Mesh(new THREE.BoxGeometry(26, 2.2, 22), marbleShadeMat);
    whitePlinth.position.set(0, 2.1, -3.5);
    whitePlinth.receiveShadow = true;
    root.add(redBase, whitePlinth);

    // Main mausoleum block
    const body = new THREE.Mesh(new THREE.BoxGeometry(15.5, 9.6, 15.5), marbleMat);
    body.position.set(0, 7.9, -3.5);
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);

    // Four central iwans (arched alcoves)
    [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((ang) => {
      const iwan = new THREE.Mesh(new THREE.BoxGeometry(5.6, 6.8, 0.6), archDarkMat);
      iwan.position.set(Math.sin(ang) * 7.65, 6.8, -3.5 + Math.cos(ang) * 7.65);
      iwan.rotation.y = ang;
      root.add(iwan);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.8), glowMat);
      glow.position.set(Math.sin(ang) * 7.98, 6.4, -3.5 + Math.cos(ang) * 7.98);
      glow.rotation.y = ang;
      root.add(glow);
    });

    // Central grand onion dome + drum + kalash finial
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.6, 3.2, 20), marbleMat);
    drum.position.set(0, 14.0, -3.5);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(5.2, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.68), marbleMat);
    dome.scale.set(1, 1.18, 1);
    dome.position.set(0, 17.6, -3.5);
    dome.castShadow = true;
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.2, 8), goldMat);
    finial.position.set(0, 24.4, -3.5);
    root.add(drum, dome, finial);

    // 4 Corner chhatris on roof
    [[-4.8, -4.8], [4.8, -4.8], [-4.8, 4.8], [4.8, 4.8]].forEach(([dx, dz]) => {
      const chDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 1.6, 10), marbleShadeMat);
      chDrum.position.set(dx, 13.5, -3.5 + dz);
      const chDome = new THREE.Mesh(new THREE.SphereGeometry(1.65, 12, 10), marbleMat);
      chDome.position.set(dx, 14.9, -3.5 + dz);
      const chPin = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.0, 6), goldMat);
      chPin.position.set(dx, 16.9, -3.5 + dz);
      root.add(chDrum, chDome, chPin);
    });

    // 4 Iconic slender corner minarets
    [[-11.6, -12.6], [11.6, -12.6], [-11.6, 5.6], [11.6, 5.6]].forEach(([mx, mz]) => {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 1.15, 17.5, 12), marbleMat);
      shaft.position.set(mx, 11.4, mz);
      shaft.castShadow = true;
      root.add(shaft);
      [8.5, 13.2, 18.0].forEach((by) => {
        const balc = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.35, 12), marbleShadeMat);
        balc.position.set(mx, by, mz);
        root.add(balc);
      });
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.92, 10, 8), marbleMat);
      cap.position.set(mx, 20.6, mz);
      const pin = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.1, 6), goldMat);
      pin.position.set(mx, 21.8, mz);
      root.add(cap, pin);
    });
  } else if (kind === 'india_gate') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6a575, roughness: 0.78 });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0xa16236, roughness: 0.85 });
    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 1.5,
    });
    emissiveMats.push(flameMat);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(24, 1.2, 10), darkStoneMat);
    plinth.position.y = 0.6;
    const leftPier = new THREE.Mesh(new THREE.BoxGeometry(5.6, 17.5, 6.6), stoneMat);
    leftPier.position.set(-7.2, 9.6, 0);
    leftPier.castShadow = true;
    const rightPier = leftPier.clone();
    rightPier.position.x = 7.2;
    const topLintel = new THREE.Mesh(new THREE.BoxGeometry(20.6, 6.8, 6.8), stoneMat);
    topLintel.position.set(0, 19.6, 0);
    topLintel.castShadow = true;
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(22.4, 1.6, 7.6), darkStoneMat);
    cornice.position.set(0, 23.6, 0);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(17.2, 2.6, 6.0), stoneMat);
    crown.position.set(0, 25.5, 0);
    const domeCap = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.0, 1.6, 12), darkStoneMat);
    domeCap.position.set(0, 27.4, 0);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.2, 8), flameMat);
    flame.position.set(0, 2.4, 0);
    root.add(plinth, leftPier, rightPier, topLintel, cornice, crown, domeCap, flame);
  } else if (kind === 'qutub_minar') {
    const redMat = new THREE.MeshStandardMaterial({ color: 0x9f3b2e, roughness: 0.78 });
    const marbleBandMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.48 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.2, 1.8, 16), redMat);
    base.position.y = 0.9;
    root.add(base);
    const tiers = [
      { h: 10.5, r1: 3.7, r2: 4.3, y: 6.8, mat: redMat },
      { h: 8.0, r1: 3.0, r2: 3.55, y: 16.0, mat: redMat },
      { h: 6.5, r1: 2.35, r2: 2.85, y: 23.2, mat: redMat },
      { h: 5.2, r1: 1.8, r2: 2.2, y: 29.0, mat: marbleBandMat },
      { h: 4.6, r1: 1.25, r2: 1.68, y: 33.8, mat: marbleBandMat },
    ];
    tiers.forEach((tr) => {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(tr.r1, tr.r2, tr.h, 16), tr.mat);
      seg.position.y = tr.y;
      seg.castShadow = true;
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(tr.r1 + 0.42, tr.r1 + 0.25, 0.7, 16),
        marbleBandMat
      );
      ring.position.y = tr.y + tr.h * 0.5;
      root.add(seg, ring);
    });
  } else if (kind === 'hawa_mahal') {
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xe07a7a, roughness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xfee2e2, roughness: 0.58 });
    const winMat = new THREE.MeshStandardMaterial({
      color: 0x3b1d1d,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.35,
    });
    emissiveMats.push(winMat);
    const podium = new THREE.Mesh(new THREE.BoxGeometry(24, 1.5, 9), trimMat);
    podium.position.y = 0.75;
    root.add(podium);
    const levels = [
      { w: 22.5, h: 4.8, y: 3.9, bays: 7 },
      { w: 21.0, h: 4.5, y: 8.5, bays: 7 },
      { w: 18.2, h: 4.2, y: 12.8, bays: 5 },
      { w: 13.5, h: 3.8, y: 16.8, bays: 3 },
      { w: 8.2, h: 3.2, y: 20.2, bays: 1 },
    ];
    levels.forEach((lv) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(lv.w, lv.h, 5.4), pinkMat);
      wall.position.y = lv.y;
      wall.castShadow = true;
      const band = new THREE.Mesh(new THREE.BoxGeometry(lv.w + 0.6, 0.45, 5.9), trimMat);
      band.position.y = lv.y + lv.h * 0.5;
      root.add(wall, band);
      const step = lv.w / (lv.bays + 0.6);
      for (let b = 0; b < lv.bays; b++) {
        const bx = -((lv.bays - 1) * step) / 2 + b * step;
        const bay = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, lv.h * 0.78, 6), pinkMat);
        bay.position.set(bx, lv.y, 2.9);
        const wPane = new THREE.Mesh(new THREE.BoxGeometry(0.75, lv.h * 0.45, 0.25), winMat);
        wPane.position.set(bx, lv.y, 3.72);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.92, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), trimMat);
        dome.position.set(bx, lv.y + lv.h * 0.4, 2.9);
        root.add(bay, wPane, dome);
      }
    });
  } else if (kind === 'gateway_of_india') {
    const basaltMat = new THREE.MeshStandardMaterial({ color: 0xa68966, roughness: 0.8 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x786248, roughness: 0.85 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.5,
    });
    emissiveMats.push(glowMat);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(28, 1.4, 14), trimMat);
    deck.position.y = 0.7;
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 13.5, 8.2), basaltMat);
    leftWing.position.set(-8.6, 8.0, 0);
    leftWing.castShadow = true;
    const rightWing = leftWing.clone();
    rightWing.position.x = 8.6;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(10.8, 6.2, 8.2), basaltMat);
    bridge.position.set(0, 13.6, 0);
    const centralDome = new THREE.Mesh(
      new THREE.SphereGeometry(3.8, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
      basaltMat
    );
    centralDome.position.set(0, 16.9, 0);
    root.add(deck, leftWing, rightWing, bridge, centralDome);
    [-11.8, -5.4, 5.4, 11.8].forEach((tx) => {
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 18.2, 8), basaltMat);
      turret.position.set(tx, 10.2, 3.6);
      const tDome = new THREE.Mesh(new THREE.SphereGeometry(1.25, 10, 8), trimMat);
      tDome.position.set(tx, 19.6, 3.6);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), glowMat);
      lamp.position.set(tx, 17.5, 4.8);
      root.add(turret, tDome, lamp);
    });
  } else if (kind === 'charminar') {
    const limeMat = new THREE.MeshStandardMaterial({ color: 0xe7d9c4, roughness: 0.74 });
    const shadeMat = new THREE.MeshStandardMaterial({ color: 0xbca98e, roughness: 0.8 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(16.5, 1.2, 16.5), shadeMat);
    base.position.y = 0.6;
    root.add(base);
    [[-5.2, -5.2], [5.2, -5.2], [-5.2, 5.2], [5.2, 5.2]].forEach(([px, pz]) => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(3.6, 13.5, 3.6), limeMat);
      pier.position.set(px, 7.6, pz);
      pier.castShadow = true;
      const minaret = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.55, 21.0, 12), limeMat);
      minaret.position.set(px, 19.5, pz);
      minaret.castShadow = true;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.65, 12, 10), shadeMat);
      dome.position.set(px, 30.8, pz);
      root.add(pier, minaret, dome);
      [19.5, 25.0, 29.0].forEach((by) => {
        const balc = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.7, 0.55, 12), shadeMat);
        balc.position.set(px, by, pz);
        root.add(balc);
      });
    });
    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(13.8, 3.8, 13.8), limeMat);
    upperDeck.position.y = 13.8;
    const gallery = new THREE.Mesh(new THREE.BoxGeometry(14.6, 1.1, 14.6), shadeMat);
    gallery.position.y = 16.2;
    root.add(upperDeck, gallery);
  } else if (kind === 'golden_temple') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.2,
      metalness: 0.9,
      emissive: 0xca8a04,
      emissiveIntensity: 0.35,
    });
    emissiveMats.push(goldMat);
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.36 });
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.14, metalness: 0.45 });
    const sarovarBorder = new THREE.Mesh(new THREE.BoxGeometry(34, 0.7, 34), marbleMat);
    sarovarBorder.position.y = 0.2;
    const sarovarWater = new THREE.Mesh(new THREE.BoxGeometry(27, 0.78, 27), waterMat);
    sarovarWater.position.y = 0.22;
    const causeway = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.95, 14), marbleMat);
    causeway.position.set(0, 0.35, 9.5);
    const sanctumLower = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.6, 10.5), marbleMat);
    sanctumLower.position.y = 2.8;
    sanctumLower.castShadow = true;
    const sanctumUpper = new THREE.Mesh(new THREE.BoxGeometry(10.2, 5.4, 10.2), goldMat);
    sanctumUpper.position.y = 7.6;
    sanctumUpper.castShadow = true;
    const mainDome = new THREE.Mesh(new THREE.SphereGeometry(3.4, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.7), goldMat);
    mainDome.position.y = 12.2;
    mainDome.scale.set(1, 1.15, 1);
    const kalash = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.1, 8), goldMat);
    kalash.position.y = 16.5;
    root.add(sarovarBorder, sarovarWater, causeway, sanctumLower, sanctumUpper, mainDome, kalash);
    [[-4.0, -4.0], [4.0, -4.0], [-4.0, 4.0], [4.0, 4.0]].forEach(([dx, dz]) => {
      const kDome = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), goldMat);
      kDome.position.set(dx, 10.9, dz);
      root.add(kDome);
    });
  } else if (kind === 'howrah_bridge') {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.48, metalness: 0.72 });
    const lightMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.85,
    });
    emissiveMats.push(lightMat);
    const spanW = 24;
    const sideOffsetZ = 0;
    [-12, 12].forEach((tx) => {
      const legA = new THREE.Mesh(new THREE.BoxGeometry(1.4, 24, 1.4), steelMat);
      legA.position.set(tx, 12, sideOffsetZ - 18);
      const legB = legA.clone();
      legB.position.set(tx, 12, sideOffsetZ + 18);
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 37.5), steelMat);
      crossBeam.position.set(tx, 23.2, sideOffsetZ);
      root.add(legA, legB, crossBeam);
    });
    const topChordL = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.1, 38), steelMat);
    topChordL.position.set(-12, 18.0, sideOffsetZ);
    const topChordR = topChordL.clone();
    topChordR.position.set(12, 18.0, sideOffsetZ);
    const overheadTie = new THREE.Mesh(new THREE.BoxGeometry(spanW + 1.2, 1.2, 1.2), steelMat);
    overheadTie.position.set(0, 23.2, 0);
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(spanW * 0.8, 0.35, 0.35), lightMat);
    beacon.position.set(0, 22.3, 0);
    root.add(topChordL, topChordR, overheadTie, beacon);
    for (let s = -16; s <= 16; s += 8) {
      const diagL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 13.5, 0.6), steelMat);
      diagL.position.set(-12, 12.2, s);
      diagL.rotation.x = s < 0 ? 0.52 : -0.52;
      const diagR = diagL.clone();
      diagR.position.x = 12;
      root.add(diagL, diagR);
    }
  } else if (kind === 'statue_of_unity') {
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x7c5438, roughness: 0.45, metalness: 0.65 });
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 });
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 11.2, 5.5, 8), baseMat);
    plinth.position.y = 2.75;
    const upperBase = new THREE.Mesh(new THREE.BoxGeometry(10.2, 4.0, 7.6), baseMat);
    upperBase.position.y = 7.4;
    const legs = new THREE.Mesh(new THREE.BoxGeometry(6.8, 17.5, 4.8), bronzeMat);
    legs.position.y = 18.0;
    legs.castShadow = true;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(8.2, 14.5, 5.4), bronzeMat);
    torso.position.y = 33.8;
    torso.castShadow = true;
    const shawl = new THREE.Mesh(new THREE.BoxGeometry(9.0, 12.0, 2.2), bronzeMat);
    shawl.position.set(-0.5, 32.8, 2.2);
    shawl.rotation.z = 0.08;
    const head = new THREE.Mesh(new THREE.SphereGeometry(2.8, 14, 12), bronzeMat);
    head.position.y = 43.8;
    head.castShadow = true;
    root.add(plinth, upperBase, legs, torso, shawl, head);
  } else if (kind === 'kerala_houseboat') {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 });
    const thatchMat = new THREE.MeshStandardMaterial({ color: 0xc29b58, roughness: 0.92 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.0,
    });
    emissiveMats.push(lampMat);
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.15, 12.5), woodMat);
    hull.position.y = 0.35;
    hull.castShadow = true;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(2.0, 3.2, 4), woodMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.position.set(0, 0.7, 7.6);
    const cabin = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 7.8, 10, 1, false, 0, Math.PI), thatchMat);
    cabin.rotation.z = Math.PI / 2;
    cabin.rotation.y = Math.PI / 2;
    cabin.position.set(0, 0.95, -0.4);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), lampMat);
    lamp.position.set(0, 1.65, 4.1);
    root.add(hull, bow, cabin, lamp);
  } else if (kind === 'prayer_flags') {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const flagColors = [0x2563eb, 0xf8fafc, 0xdc2626, 0x16a34a, 0xfacc15];
    const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 9.2, 6), poleMat);
    poleL.position.set(-10.8, 4.6, 0);
    const poleR = poleL.clone();
    poleR.position.set(10.8, 4.6, 0);
    root.add(poleL, poleR);
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const fx = THREE.MathUtils.lerp(-9.8, 9.8, t);
      const sag = Math.sin(t * Math.PI) * 1.15;
      const flag = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.75, 0.08),
        new THREE.MeshStandardMaterial({ color: flagColors[i % 5], roughness: 0.7, side: THREE.DoubleSide })
      );
      flag.position.set(fx, 8.2 - sag, 0);
      flag.rotation.x = (i % 2 === 0 ? 1 : -1) * 0.12;
      root.add(flag);
    }
  } else if (kind === 'konark_wheel') {
    const redStoneMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.8 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(24, 3.2, 16), darkStoneMat);
    base.position.y = 1.6;
    const sanctum = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 8.2, 19.5, 8), redStoneMat);
    sanctum.position.set(0, 12.6, -1.5);
    sanctum.castShadow = true;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 1.4, 12), darkStoneMat);
    crown.position.set(0, 23.0, -1.5);
    const kalash = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3.4, 8), goldMat);
    kalash.position.set(0, 25.4, -1.5);
    // Iconic sculpted Konark chariot wheel facing the road
    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.65, 10, 24), redStoneMat);
    wheelRim.position.set(0, 4.6, 8.2);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.9, 12), goldMat);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(0, 4.6, 8.2);
    root.add(base, sanctum, crown, kalash, wheelRim, hub);
    for (let s = 0; s < 8; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.35, 8.1, 0.35), darkStoneMat);
      spoke.position.set(0, 4.6, 8.2);
      spoke.rotation.z = (s * Math.PI) / 8;
      root.add(spoke);
    }
  } else if (kind === 'gopuram_temple') {
    const tierColors = [0xf59e0b, 0xec4899, 0x06b6d4, 0xef4444, 0x10b981, 0x8b5cf6];
    const baseStone = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.85 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(19, 6.2, 11.5), baseStone);
    plinth.position.y = 3.1;
    plinth.castShadow = true;
    const archDark = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 4.6, 11.8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 })
    );
    archDark.position.y = 2.3;
    root.add(plinth, archDark);
    for (let t = 0; t < 6; t++) {
      const w = 17.5 - t * 2.15;
      const d = 10.2 - t * 1.15;
      const tier = new THREE.Mesh(
        new THREE.BoxGeometry(w, 3.8, d),
        new THREE.MeshStandardMaterial({ color: tierColors[t], roughness: 0.65 })
      );
      tier.position.y = 8.0 + t * 3.75;
      tier.castShadow = true;
      root.add(tier);
    }
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.2, 8.2, 10), goldMat);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.y = 30.8;
    root.add(barrel);
    [-3.0, -1.5, 0, 1.5, 3.0].forEach((kx) => {
      const kal = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.9, 6), goldMat);
      kal.position.set(kx, 33.4, 0);
      root.add(kal);
    });
  } else if (kind === 'stupa_dome') {
    const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xd6b48a, roughness: 0.78 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 13.8, 3.5, 24), sandstoneMat);
    drum.position.y = 1.75;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(11.4, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
      sandstoneMat
    );
    dome.position.y = 3.2;
    dome.castShadow = true;
    const harmika = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 4.2), trimMat);
    harmika.position.y = 14.6;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.75, 5.4, 8), goldMat);
    spire.position.y = 18.2;
    // Iconic Torana gateway facing highway
    const pL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8.5, 1.1), trimMat);
    pL.position.set(-3.8, 4.25, 14.0);
    const pR = pL.clone();
    pR.position.x = 3.8;
    const beam1 = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.9, 1.3), sandstoneMat);
    beam1.position.set(0, 7.6, 14.0);
    const beam2 = beam1.clone();
    beam2.position.y = 9.0;
    root.add(drum, dome, harmika, spire, pL, pR, beam1, beam2);
  } else if (kind === 'sikkim_monastery') {
    const crimsonMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.7 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.76 });
    const goldRoofMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.3, metalness: 0.75 });
    const darkTrim = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(22, 2.2, 16), creamMat);
    base.position.y = 1.1;
    const hall1 = new THREE.Mesh(new THREE.BoxGeometry(18, 6.2, 13.5), crimsonMat);
    hall1.position.y = 5.2;
    hall1.castShadow = true;
    const roof1 = new THREE.Mesh(new THREE.ConeGeometry(13.8, 3.2, 4), goldRoofMat);
    roof1.rotation.y = Math.PI / 4;
    roof1.position.y = 9.7;
    const hall2 = new THREE.Mesh(new THREE.BoxGeometry(12.5, 5.0, 9.8), creamMat);
    hall2.position.y = 12.2;
    const roof2 = new THREE.Mesh(new THREE.ConeGeometry(9.6, 3.0, 4), goldRoofMat);
    roof2.rotation.y = Math.PI / 4;
    roof2.position.y = 16.0;
    const band = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.7, 14.0), darkTrim);
    band.position.y = 8.1;
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.2, 8), goldRoofMat);
    finial.position.y = 18.8;
    root.add(base, hall1, roof1, hall2, roof2, band, finial);
  } else if (kind === 'mysore_palace') {
    const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 });
    const terraMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.65 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.85 });
    const bulbGlow = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.75,
    });
    emissiveMats.push(bulbGlow);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(32, 10.5, 14), ivoryMat);
    wing.position.y = 5.25;
    wing.castShadow = true;
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(32.8, 1.0, 14.8), bulbGlow);
    cornice.position.y = 10.6;
    const centerBlock = new THREE.Mesh(new THREE.BoxGeometry(12, 15.5, 12.5), ivoryMat);
    centerBlock.position.y = 7.75;
    const centerDome = new THREE.Mesh(new THREE.SphereGeometry(5.2, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), terraMat);
    centerDome.position.y = 16.5;
    const centerFinial = new THREE.Mesh(new THREE.ConeGeometry(0.6, 3.8, 8), goldMat);
    centerFinial.position.y = 22.8;
    root.add(wing, cornice, centerBlock, centerDome, centerFinial);
    [-12.5, -6.2, 6.2, 12.5].forEach((tx) => {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.0, 13.5, 8), ivoryMat);
      tower.position.set(tx, 6.75, 4.8);
      const tDome = new THREE.Mesh(new THREE.SphereGeometry(2.1, 10, 8), terraMat);
      tDome.position.set(tx, 14.0, 4.8);
      const pin = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.8, 6), goldMat);
      pin.position.set(tx, 16.6, 4.8);
      root.add(tower, tDome, pin);
    });
  } else if (kind === 'auroville_dome') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.2,
      metalness: 0.9,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
    });
    emissiveMats.push(goldMat);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.9 });
    const lawn = new THREE.Mesh(new THREE.CylinderGeometry(16, 18, 1.4, 24), grassMat);
    lawn.position.y = 0.7;
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(9.6, 24, 20), goldMat);
    sphere.scale.set(1.06, 0.94, 1.06);
    sphere.position.y = 10.6;
    sphere.castShadow = true;
    root.add(lawn, sphere);
  } else if (kind === 'lighthouse_fort') {
    const fortMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 1.5,
    });
    emissiveMats.push(beaconMat);
    const bastion = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.8, 5.2, 8), fortMat);
    bastion.position.y = 2.6;
    bastion.castShadow = true;
    const towerLower = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 3.0, 9.0, 12), whiteMat);
    towerLower.position.y = 9.5;
    const towerStripe = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.1, 5.2, 12), redMat);
    towerStripe.position.y = 16.4;
    const towerTop = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.75, 4.2, 12), whiteMat);
    towerTop.position.y = 21.0;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.35, 10, 8), beaconMat);
    lamp.position.y = 24.0;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.2, 10), redMat);
    cap.position.y = 26.2;
    root.add(bastion, towerLower, towerStripe, towerTop, lamp, cap);
  } else if (kind === 'waterfall_cliff') {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.94 });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.92 });
    const waterFallMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.25,
      roughness: 0.12,
      transparent: true,
      opacity: 0.88,
    });
    const cliffL = new THREE.Mesh(new THREE.BoxGeometry(11, 28, 12), rockMat);
    cliffL.position.set(-7.5, 14, 0);
    cliffL.castShadow = true;
    const cliffR = new THREE.Mesh(new THREE.BoxGeometry(11, 30, 12), rockMat);
    cliffR.position.set(7.5, 15, 0);
    cliffR.castShadow = true;
    const cliffBack = new THREE.Mesh(new THREE.BoxGeometry(26, 31, 7), rockMat);
    cliffBack.position.set(0, 15.5, -4.5);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(28, 2.4, 14), mossMat);
    cap.position.set(0, 30.8, -1.0);
    const chute = new THREE.Mesh(new THREE.BoxGeometry(5.6, 29.5, 1.4), waterFallMat);
    chute.position.set(0, 14.8, -0.3);
    const plungePool = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.8, 0.9, 16), waterFallMat);
    plungePool.position.set(0, 0.35, 3.2);
    root.add(cliffL, cliffR, cliffBack, cap, chute, plungePool);
  } else if (kind === 'shikara_boat') {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.78 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.6 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.7 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.1,
    });
    emissiveMats.push(lampMat);
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 13.5), woodMat);
    hull.position.y = 0.35;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.4, 8.8), woodMat);
    cabin.position.y = 1.9;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.5, 9.6), canopyMat);
    roof.position.y = 3.3;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.25, 9.8), goldMat);
    trim.position.y = 3.05;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), lampMat);
    lamp.position.set(0, 2.3, 5.2);
    root.add(hull, cabin, roof, trim, lamp);
  } else if (kind === 'city_skyline') {
    const glassMats = [
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.22, metalness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.28, metalness: 0.78 }),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.75 }),
    ];
    const glowWinMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.55,
    });
    emissiveMats.push(glowWinMat);
    const towerSpecs = [
      { x: -12, z: -4, w: 9, h: 42, d: 9 },
      { x: 0, z: 0, w: 11, h: 58, d: 11 },
      { x: 13, z: -5, w: 9.5, h: 48, d: 9.5 },
      { x: -6, z: 10, w: 8, h: 34, d: 8 },
      { x: 8, z: 11, w: 8.5, h: 38, d: 8.5 },
    ];
    towerSpecs.forEach((ts, idx) => {
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(ts.w, ts.h, ts.d), glassMats[idx % 3]);
      bldg.position.set(ts.x, ts.h * 0.5, ts.z);
      bldg.castShadow = true;
      const crownStrip = new THREE.Mesh(new THREE.BoxGeometry(ts.w + 0.3, 0.7, ts.d + 0.3), glowWinMat);
      crownStrip.position.set(ts.x, ts.h - 2.0, ts.z);
      const midStrip = new THREE.Mesh(new THREE.BoxGeometry(ts.w + 0.2, 0.5, ts.d + 0.2), glowWinMat);
      midStrip.position.set(ts.x, ts.h * 0.62, ts.z);
      root.add(bldg, crownStrip, midStrip);
    });
  } else if (kind === 'airport_gantry') {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.32 });
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 9.6, 8), steelMat);
    postL.position.set(-10.4, 2.8, 0);
    const postR = postL.clone();
    postR.position.x = 10.4;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(21.6, 0.44, 0.44), steelMat);
    beam.position.set(0, 7.2, 0);
    const boardMat = new THREE.MeshStandardMaterial({
      map: textures.airportGantrySign,
      emissive: 0xffffff,
      emissiveMap: textures.airportGantrySign,
      emissiveIntensity: 0.25,
      roughness: 0.35,
    });
    emissiveMats.push(boardMat);
    const board = new THREE.Mesh(new THREE.BoxGeometry(10.8, 2.7, 0.18), [
      steelMat,
      steelMat,
      steelMat,
      steelMat,
      boardMat,
      steelMat,
    ]);
    board.position.set(0, 6.45, 0.22);
    const strobeMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
    });
    emissiveMats.push(strobeMat);
    [-4.8, 4.8].forEach((bx) => {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), strobeMat);
      lamp.position.set(bx, 8.0, 0.2);
      root.add(lamp);
    });
    root.add(postL, postR, beam, board);
  } else if (kind === 'heritage_sign') {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x78350f, metalness: 0.35, roughness: 0.55 });
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 5.2, 8), postMat);
    postL.position.set(-1.7, 1.2, 0);
    const postR = postL.clone();
    postR.position.x = 1.7;
    const boardMat = new THREE.MeshStandardMaterial({
      map: textures.heritageSign,
      emissive: 0xffffff,
      emissiveMap: textures.heritageSign,
      emissiveIntensity: 0.14,
      roughness: 0.42,
    });
    emissiveMats.push(boardMat);
    const board = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.2, 0.14), [
      postMat,
      postMat,
      postMat,
      postMat,
      boardMat,
      postMat,
    ]);
    board.position.set(0, 3.35, 0.06);
    root.add(postL, postR, board);
  } else if (kind === 'parking_bay') {
    // Dedicated Heritage / Scenic Visitor Parking Bay extending cleanly from shoulder into Band 2
    const padMat = new THREE.MeshStandardMaterial({ color: 0x3f444d, roughness: 0.9 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(16, 0.36, 32), padMat);
    pad.position.set(0, -0.14, 0);
    pad.receiveShadow = true;
    root.add(pad);

    // Painted yellow stall dividers
    [-10, -3.5, 3.5, 10].forEach((pz) => {
      const line = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.02, 0.16), stripeMat);
      line.position.set(1.5, 0.05, pz);
      root.add(line);
    });
    // Sandstone perimeter bollards & shade pavilion
    [-14, -7, 0, 7, 14].forEach((bz) => {
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.0, 8), stoneMat);
      bol.position.set(7.2, 0.45, bz);
      root.add(bol);
    });
    const pergolaRoof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.26, 9.5), woodMat);
    pergolaRoof.position.set(5.2, 3.4, 0);
    pergolaRoof.castShadow = true;
    [-3.8, 3.8].forEach((pz) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.4, 0.32), stoneMat);
      col.position.set(5.2, 1.7, pz);
      root.add(col);
    });
    // 2 Parked Visitor Cars & Tour Coach inside stalls
    const carCols = [0xe2e8f0, 0x0ea5e9];
    [-6.8, 6.8].forEach((cz, idx) => {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 1.15, 1.85),
        new THREE.MeshStandardMaterial({ color: carCols[idx], roughness: 0.42 })
      );
      body.position.set(1.2, 0.62, cz);
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.72, 1.6),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 })
      );
      cabin.position.set(1.35, 1.4, cz);
      root.add(body, cabin);
    });
    root.add(pergolaRoof);
  } else if (kind === 'boundary_wall') {
    const concMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 });
    const baseWall = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.35, 24.0), concMat);
    baseWall.position.y = 1.05;
    baseWall.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 24.0), trimMat);
    stripe.position.y = 2.15;
    for (let z = -10; z <= 10; z += 5) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.65, 0.75), concMat);
      pillar.position.set(0, 1.25, z);
      root.add(pillar);
    }
    root.add(baseWall, stripe);
  } else if (kind === 'runway_lights') {
    // Airport Sequenced Runway Approach & Edge Light Bar across Band 2
    const postMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 });
    const blueLampMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.6,
    });
    const amberLampMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.75,
    });
    emissiveMats.push(blueLampMat, amberLampMat);
    for (let i = 0; i < 5; i++) {
      const lx = (i - 2) * 3.8;
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.45, 6), postMat);
      pylon.position.set(lx, 0.65, 0);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 8, 8),
        i % 2 === 0 ? amberLampMat : blueLampMat
      );
      bulb.position.set(lx, 1.45, 0);
      root.add(pylon, bulb);
    }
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
