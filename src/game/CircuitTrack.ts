import * as THREE from 'three';
import { TRACKS } from './gameConfig';
import { ProceduralTextureSet } from './textures';
import { TrackConfig } from './types';

export interface TrackSample {
  s: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  rx: number;
  ry: number;
  rz: number;
  ux: number;
  uy: number;
  uz: number;
  kappa: number;
  bankRad: number;
  idealLineX: number;
  curbLeft: number;
  curbRight: number;
  cornerLimitMs: number;
  sector: 1 | 2 | 3;
}

export function createTrackSample(): TrackSample {
  return {
    s: 0,
    x: 0,
    y: 0,
    z: 0,
    tx: 0,
    ty: 0,
    tz: -1,
    rx: 1,
    ry: 0,
    rz: 0,
    ux: 0,
    uy: 1,
    uz: 0,
    kappa: 0,
    bankRad: 0,
    idealLineX: 0,
    curbLeft: 0,
    curbRight: 0,
    cornerLimitMs: 95,
    sector: 1,
  };
}

const LUT_N = 2048;
const CURVE_SAMPLES = 4096;

function makeCheckeredDecalTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const cols = 16;
  const rows = 4;
  const cw = c.width / cols;
  const ch = c.height / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#f8fafc' : '#111827';
      ctx.fillRect(col * cw, r * ch, cw, ch);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeSponsorBannerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 0, 512, 18);
  ctx.fillRect(0, 110, 512, 18);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(22, 32, 16, 64);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('APEX GP INDIA', 56, 64);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('PRO CIRCUIT', 355, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function mergeSimpleBufferGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const indices: number[] = [];
  let vOff = 0;
  for (const g of geos) {
    const pAttr = g.attributes.position;
    const nAttr = g.attributes.normal;
    pos.set(pAttr.array as Float32Array, vOff * 3);
    if (nAttr) {
      norm.set(nAttr.array as Float32Array, vOff * 3);
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) {
        indices.push(g.index.getX(i) + vOff);
      }
    } else {
      for (let i = 0; i < pAttr.count; i++) {
        indices.push(vOff + i);
      }
    }
    vOff += pAttr.count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  merged.setIndex(indices);
  return merged;
}

export class CircuitTrack {
  public readonly trackConfig: TrackConfig;
  public readonly trackLength: number;
  public readonly roadHalfWidth: number;
  public readonly barrierHalfWidth: number;
  public readonly startLineS = 44;
  public readonly sector1End: number;
  public readonly sector2End: number;
  public readonly minimapPath: string;
  public readonly startMinimapX: number;
  public readonly startMinimapY: number;

  private readonly lutX = new Float32Array(LUT_N);
  private readonly lutY = new Float32Array(LUT_N);
  private readonly lutZ = new Float32Array(LUT_N);
  private readonly lutTx = new Float32Array(LUT_N);
  private readonly lutTy = new Float32Array(LUT_N);
  private readonly lutTz = new Float32Array(LUT_N);
  private readonly lutRx = new Float32Array(LUT_N);
  private readonly lutRy = new Float32Array(LUT_N);
  private readonly lutRz = new Float32Array(LUT_N);
  private readonly lutUx = new Float32Array(LUT_N);
  private readonly lutUy = new Float32Array(LUT_N);
  private readonly lutUz = new Float32Array(LUT_N);
  private readonly lutKappa = new Float32Array(LUT_N);
  private readonly lutBank = new Float32Array(LUT_N);
  private readonly lutIdealX = new Float32Array(LUT_N);
  private readonly lutCurbLeft = new Float32Array(LUT_N);
  private readonly lutCurbRight = new Float32Array(LUT_N);
  private readonly lutCornerLimitMs = new Float32Array(LUT_N);

  private readonly ds: number;
  private minWorldX = 0;
  private maxWorldX = 1;
  private minWorldZ = 0;
  private maxWorldZ = 1;
  private circuitGroup: THREE.Group | null = null;
  private crowdTimeUniform = { value: 0 };
  private crowdEnergyUniform = { value: 0.15 };
  private startLightMats: THREE.MeshStandardMaterial[] = [];
  private ownedTextures: THREE.Texture[] = [];

  constructor(trackConfig: TrackConfig = TRACKS[0]) {
    this.trackConfig = trackConfig;
    this.roadHalfWidth = trackConfig.roadHalfWidth;
    this.barrierHalfWidth = trackConfig.barrierHalfWidth;

    const controlPoints = trackConfig.controlPoints.map(
      ([x, y, z]) => new THREE.Vector3(x, y, z)
    );
    const curve = new THREE.CatmullRomCurve3(controlPoints, true, 'centripetal', 0.5);

    const rawPts = new Array<THREE.Vector3>(CURVE_SAMPLES);
    const rawS = new Float64Array(CURVE_SAMPLES + 1);
    rawS[0] = 0;
    for (let i = 0; i < CURVE_SAMPLES; i++) {
      rawPts[i] = curve.getPointAt(i / CURVE_SAMPLES);
      if (i > 0) {
        rawS[i] = rawS[i - 1] + rawPts[i].distanceTo(rawPts[i - 1]);
      }
    }
    const totalLen = rawS[CURVE_SAMPLES - 1] + rawPts[0].distanceTo(rawPts[CURVE_SAMPLES - 1]);
    rawS[CURVE_SAMPLES] = totalLen;
    this.trackLength = totalLen;
    this.ds = totalLen / LUT_N;
    this.sector1End = this.wrapS(this.startLineS + totalLen * 0.3333);
    this.sector2End = this.wrapS(this.startLineS + totalLen * 0.6667);

    const tmpX = new Float32Array(LUT_N);
    const tmpY = new Float32Array(LUT_N);
    const tmpZ = new Float32Array(LUT_N);

    let rawIdx = 0;
    for (let i = 0; i < LUT_N; i++) {
      const targetS = i * this.ds;
      while (rawIdx < CURVE_SAMPLES - 1 && rawS[rawIdx + 1] < targetS) {
        rawIdx++;
      }
      const s0 = rawS[rawIdx];
      const s1 = rawS[rawIdx + 1];
      const alpha = s1 > s0 ? (targetS - s0) / (s1 - s0) : 0;
      const p0 = rawPts[rawIdx];
      const p1 = rawPts[(rawIdx + 1) % CURVE_SAMPLES];
      tmpX[i] = THREE.MathUtils.lerp(p0.x, p1.x, alpha);
      tmpY[i] = THREE.MathUtils.lerp(p0.y, p1.y, alpha);
      tmpZ[i] = THREE.MathUtils.lerp(p0.z, p1.z, alpha);
    }

    let startIdx = 0;
    let bestD2 = Infinity;
    for (let i = 0; i < LUT_N; i++) {
      const next = (i + 1) % LUT_N;
      const dz = tmpZ[next] - tmpZ[i];
      if (dz < 0) {
        const d2 = tmpX[i] * tmpX[i] + tmpZ[i] * tmpZ[i];
        if (d2 < bestD2) {
          bestD2 = d2;
          startIdx = i;
        }
      }
    }

    const originX = tmpX[startIdx];
    const originY = tmpY[startIdx];
    const originZ = tmpZ[startIdx];

    for (let i = 0; i < LUT_N; i++) {
      const src = (startIdx + i) % LUT_N;
      this.lutX[i] = tmpX[src] - originX;
      this.lutY[i] = tmpY[src] - originY;
      this.lutZ[i] = tmpZ[src] - originZ;
    }

    const rawKappa = new Float32Array(LUT_N);
    for (let i = 0; i < LUT_N; i++) {
      const prev = (i - 1 + LUT_N) % LUT_N;
      const next = (i + 1) % LUT_N;
      const dx = this.lutX[next] - this.lutX[prev];
      const dy = this.lutY[next] - this.lutY[prev];
      const dz = this.lutZ[next] - this.lutZ[prev];
      const len = Math.hypot(dx, dy, dz) || 1;
      this.lutTx[i] = dx / len;
      this.lutTy[i] = dy / len;
      this.lutTz[i] = dz / len;
    }

    const spanSteps = 4;
    for (let i = 0; i < LUT_N; i++) {
      const prev = (i - spanSteps + LUT_N) % LUT_N;
      const next = (i + spanSteps) % LUT_N;
      const t0x = this.lutTx[prev];
      const t0z = this.lutTz[prev];
      const t1x = this.lutTx[next];
      const t1z = this.lutTz[next];
      const dTheta = Math.atan2(t0x * t1z - t0z * t1x, t0x * t1x + t0z * t1z);
      rawKappa[i] = -dTheta / (2 * spanSteps * this.ds);
    }

    const kSmooth = new Float32Array(rawKappa);
    const kTmp = new Float32Array(LUT_N);
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 0; i < LUT_N; i++) {
        const p2 = (i - 2 + LUT_N) % LUT_N;
        const p1 = (i - 1 + LUT_N) % LUT_N;
        const n1 = (i + 1) % LUT_N;
        const n2 = (i + 2) % LUT_N;
        kTmp[i] =
          kSmooth[p2] * 0.1 +
          kSmooth[p1] * 0.22 +
          kSmooth[i] * 0.36 +
          kSmooth[n1] * 0.22 +
          kSmooth[n2] * 0.1;
      }
      kSmooth.set(kTmp);
    }

    for (let i = 0; i < LUT_N; i++) {
      const k = kSmooth[i];
      this.lutKappa[i] = k;

      const targetBank = THREE.MathUtils.clamp(-k * 9.5, -0.145, 0.145);
      this.lutBank[i] = targetBank;

      const tx = this.lutTx[i];
      const ty = this.lutTy[i];
      const tz = this.lutTz[i];

      const hLen = Math.hypot(tz, tx) || 1;
      const flatRx = -tz / hLen;
      const flatRz = tx / hLen;

      const flatUx = -flatRz * ty;
      const flatUy = flatRz * tx - flatRx * tz;
      const flatUz = flatRx * ty;
      const uLen = Math.hypot(flatUx, flatUy, flatUz) || 1;
      const ux0 = flatUx / uLen;
      const uy0 = flatUy / uLen;
      const uz0 = flatUz / uLen;

      const cosB = Math.cos(targetBank);
      const sinB = Math.sin(targetBank);

      this.lutRx[i] = flatRx * cosB + ux0 * sinB;
      this.lutRy[i] = uy0 * sinB;
      this.lutRz[i] = flatRz * cosB + uz0 * sinB;

      this.lutUx[i] = ux0 * cosB - flatRx * sinB;
      this.lutUy[i] = uy0 * cosB;
      this.lutUz[i] = uz0 * cosB - flatRz * sinB;

      const absK = Math.abs(k);
      const curbStrength = THREE.MathUtils.smoothstep(absK, 0.0022, 0.0065);
      if (k > 0) {
        this.lutCurbRight[i] = curbStrength;
        this.lutCurbLeft[i] = THREE.MathUtils.smoothstep(absK, 0.0038, 0.0085) * 0.85;
      } else {
        this.lutCurbLeft[i] = curbStrength;
        this.lutCurbRight[i] = THREE.MathUtils.smoothstep(absK, 0.0038, 0.0085) * 0.85;
      }
    }

    const lookSteps = Math.round(62 / this.ds);
    const prevSteps = Math.round(45 / this.ds);
    const idealRaw = new Float32Array(LUT_N);
    for (let i = 0; i < LUT_N; i++) {
      const kNow = this.lutKappa[i];
      const kAhead = this.lutKappa[(i + lookSteps) % LUT_N];
      const kBehind = this.lutKappa[(i - prevSteps + LUT_N) % LUT_N];
      const maxOffset = this.roadHalfWidth - 1.55;
      const apexBias = Math.tanh(kNow * 145) * maxOffset * 0.95;
      const entrySweep = -Math.tanh(kAhead * 135) * maxOffset * 0.72;
      const exitSweep = -Math.tanh(kBehind * 115) * maxOffset * 0.58;
      const cornerWeight = Math.min(1, Math.abs(kNow) * 240);
      idealRaw[i] = THREE.MathUtils.clamp(
        apexBias * (0.65 + 0.35 * cornerWeight) +
          entrySweep * (1 - cornerWeight * 0.78) +
          exitSweep * (1 - cornerWeight * 0.65) * 0.45,
        -maxOffset,
        maxOffset
      );
    }

    const idealTmp = new Float32Array(LUT_N);
    for (let pass = 0; pass < 14; pass++) {
      for (let i = 0; i < LUT_N; i++) {
        const p2 = (i - 2 + LUT_N) % LUT_N;
        const p1 = (i - 1 + LUT_N) % LUT_N;
        const n1 = (i + 1) % LUT_N;
        const n2 = (i + 2) % LUT_N;
        idealTmp[i] =
          idealRaw[p2] * 0.1 +
          idealRaw[p1] * 0.22 +
          idealRaw[i] * 0.36 +
          idealRaw[n1] * 0.22 +
          idealRaw[n2] * 0.1;
      }
      idealRaw.set(idealTmp);
    }
    this.lutIdealX.set(idealRaw);

    const topMaxMs = 96;
    const latMuG = 14.5;
    for (let i = 0; i < LUT_N; i++) {
      const kAbs = Math.max(0.0005, Math.abs(this.lutKappa[i]));
      this.lutCornerLimitMs[i] = Math.min(topMaxMs, Math.sqrt(latMuG / kAbs));
    }
    const maxBrakeDecel = 19.0;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = LUT_N - 1; i >= 0; i--) {
        const next = (i + 1) % LUT_N;
        const vNext = this.lutCornerLimitMs[next];
        const vBrakeAllowed = Math.sqrt(vNext * vNext + 2 * maxBrakeDecel * this.ds);
        if (this.lutCornerLimitMs[i] > vBrakeAllowed) {
          this.lutCornerLimitMs[i] = vBrakeAllowed;
        }
      }
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < LUT_N; i++) {
      if (this.lutX[i] < minX) minX = this.lutX[i];
      if (this.lutX[i] > maxX) maxX = this.lutX[i];
      if (this.lutZ[i] < minZ) minZ = this.lutZ[i];
      if (this.lutZ[i] > maxZ) maxZ = this.lutZ[i];
    }
    this.minWorldX = minX;
    this.maxWorldX = maxX;
    this.minWorldZ = minZ;
    this.maxWorldZ = maxZ;

    const pts: string[] = [];
    const stride = 16;
    for (let i = 0; i < LUT_N; i += stride) {
      const mx = this.projectX(this.lutX[i]);
      const my = this.projectY(this.lutZ[i]);
      pts.push(`${i === 0 ? 'M' : 'L'}${mx.toFixed(1)},${my.toFixed(1)}`);
    }
    pts.push('Z');
    this.minimapPath = pts.join(' ');
    const startMarkIdx = Math.round(this.startLineS / this.ds) % LUT_N;
    this.startMinimapX = this.projectX(this.lutX[startMarkIdx]);
    this.startMinimapY = this.projectY(this.lutZ[startMarkIdx]);
  }

  private projectX(wx: number): number {
    const spanX = Math.max(1, this.maxWorldX - this.minWorldX);
    const spanZ = Math.max(1, this.maxWorldZ - this.minWorldZ);
    const scale = 82 / Math.max(spanX, spanZ);
    const offsetX = 50 - ((this.minWorldX + this.maxWorldX) * 0.5) * scale;
    return offsetX + wx * scale;
  }

  private projectY(wz: number): number {
    const spanX = Math.max(1, this.maxWorldX - this.minWorldX);
    const spanZ = Math.max(1, this.maxWorldZ - this.minWorldZ);
    const scale = 82 / Math.max(spanX, spanZ);
    const offsetY = 50 - ((this.minWorldZ + this.maxWorldZ) * 0.5) * scale;
    return offsetY + wz * scale;
  }

  public worldToMinimap(wx: number, wz: number): { x: number; y: number } {
    return { x: this.projectX(wx), y: this.projectY(wz) };
  }

  public wrapS(s: number): number {
    const L = this.trackLength;
    return ((s % L) + L) % L;
  }

  public wrapDeltaS(fromS: number, toS: number): number {
    const L = this.trackLength;
    let d = ((toS - fromS) % L + L) % L;
    if (d > L * 0.5) d -= L;
    return d;
  }

  public sampleAt(s: number, out: TrackSample): void {
    const sw = this.wrapS(s);
    const f = sw / this.ds;
    const i0 = Math.floor(f) % LUT_N;
    const i1 = (i0 + 1) % LUT_N;
    const t = f - Math.floor(f);

    out.s = sw;
    out.x = this.lutX[i0] + (this.lutX[i1] - this.lutX[i0]) * t;
    out.y = this.lutY[i0] + (this.lutY[i1] - this.lutY[i0]) * t;
    out.z = this.lutZ[i0] + (this.lutZ[i1] - this.lutZ[i0]) * t;

    const tx = this.lutTx[i0] + (this.lutTx[i1] - this.lutTx[i0]) * t;
    const ty = this.lutTy[i0] + (this.lutTy[i1] - this.lutTy[i0]) * t;
    const tz = this.lutTz[i0] + (this.lutTz[i1] - this.lutTz[i0]) * t;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    out.tx = tx / tLen;
    out.ty = ty / tLen;
    out.tz = tz / tLen;

    const rx = this.lutRx[i0] + (this.lutRx[i1] - this.lutRx[i0]) * t;
    const ry = this.lutRy[i0] + (this.lutRy[i1] - this.lutRy[i0]) * t;
    const rz = this.lutRz[i0] + (this.lutRz[i1] - this.lutRz[i0]) * t;
    const rLen = Math.hypot(rx, ry, rz) || 1;
    out.rx = rx / rLen;
    out.ry = ry / rLen;
    out.rz = rz / rLen;

    const ux = this.lutUx[i0] + (this.lutUx[i1] - this.lutUx[i0]) * t;
    const uy = this.lutUy[i0] + (this.lutUy[i1] - this.lutUy[i0]) * t;
    const uz = this.lutUz[i0] + (this.lutUz[i1] - this.lutUz[i0]) * t;
    const uLen = Math.hypot(ux, uy, uz) || 1;
    out.ux = ux / uLen;
    out.uy = uy / uLen;
    out.uz = uz / uLen;

    out.kappa = this.lutKappa[i0] + (this.lutKappa[i1] - this.lutKappa[i0]) * t;
    out.bankRad = this.lutBank[i0] + (this.lutBank[i1] - this.lutBank[i0]) * t;
    out.idealLineX = this.lutIdealX[i0] + (this.lutIdealX[i1] - this.lutIdealX[i0]) * t;
    out.curbLeft = this.lutCurbLeft[i0] + (this.lutCurbLeft[i1] - this.lutCurbLeft[i0]) * t;
    out.curbRight = this.lutCurbRight[i0] + (this.lutCurbRight[i1] - this.lutCurbRight[i0]) * t;
    out.cornerLimitMs =
      this.lutCornerLimitMs[i0] + (this.lutCornerLimitMs[i1] - this.lutCornerLimitMs[i0]) * t;

    const relS = this.wrapS(sw - this.startLineS);
    const third = this.trackLength * 0.3333;
    out.sector = relS < third ? 1 : relS < third * 2 ? 2 : 3;
  }

  public updateCrowd(timeSec: number, energy: number): void {
    this.crowdTimeUniform.value = timeSec;
    this.crowdEnergyUniform.value = THREE.MathUtils.clamp(energy, 0.08, 1.0);
  }

  public setStartLights(litRedCount: number, isGoGreen: boolean): void {
    for (let i = 0; i < this.startLightMats.length; i++) {
      const m = this.startLightMats[i];
      if (isGoGreen) {
        m.color.setHex(0x22c55e);
        m.emissive.setHex(0x16a34a);
        m.emissiveIntensity = 1.6;
      } else if (i < litRedCount) {
        m.color.setHex(0xef4444);
        m.emissive.setHex(0xdc2626);
        m.emissiveIntensity = 1.7;
      } else {
        m.color.setHex(0x1f2937);
        m.emissive.setHex(0x111827);
        m.emissiveIntensity = 0.05;
      }
    }
  }

  public buildCircuitGroup(
    textures: ProceduralTextureSet,
    quality: 'low' | 'medium' | 'high' = 'medium'
  ): THREE.Group {
    if (this.circuitGroup) return this.circuitGroup;

    const group = new THREE.Group();
    const isLow = quality === 'low';
    const isMed = quality === 'medium';
    const RING_STEPS = 720;
    const stepStride = LUT_N / RING_STEPS;
    const hw = this.roadHalfWidth;
    const bhw = this.barrierHalfWidth;
    const samp = createTrackSample();

    const curbColorA = new THREE.Color(this.trackConfig.curbPrimaryHex);
    const curbColorB = new THREE.Color(this.trackConfig.curbSecondaryHex);

    // 1. Closed-Loop Asphalt Ribbon with Dynamic Rubber Groove Shader Extension
    const roadVerts = (RING_STEPS + 1) * 2;
    const roadPos = new Float32Array(roadVerts * 3);
    const roadNorm = new Float32Array(roadVerts * 3);
    const roadUv = new Float32Array(roadVerts * 2);
    const roadIdealDist = new Float32Array(roadVerts);
    const roadTrackS = new Float32Array(roadVerts);
    const roadIndices: number[] = [];

    for (let i = 0; i <= RING_STEPS; i++) {
      const idx = i % RING_STEPS;
      const s = idx * stepStride * this.ds;
      this.sampleAt(s, samp);

      const vCoord = (i / RING_STEPS) * (this.trackLength / 10);
      const baseV = i * 2;

      roadPos[baseV * 3] = samp.x - samp.rx * hw;
      roadPos[baseV * 3 + 1] = samp.y - samp.ry * hw;
      roadPos[baseV * 3 + 2] = samp.z - samp.rz * hw;
      roadNorm[baseV * 3] = samp.ux;
      roadNorm[baseV * 3 + 1] = samp.uy;
      roadNorm[baseV * 3 + 2] = samp.uz;
      roadUv[baseV * 2] = 0;
      roadUv[baseV * 2 + 1] = vCoord;
      roadIdealDist[baseV] = -hw - samp.idealLineX;
      roadTrackS[baseV] = i === RING_STEPS ? this.trackLength : s;

      roadPos[(baseV + 1) * 3] = samp.x + samp.rx * hw;
      roadPos[(baseV + 1) * 3 + 1] = samp.y + samp.ry * hw;
      roadPos[(baseV + 1) * 3 + 2] = samp.z + samp.rz * hw;
      roadNorm[(baseV + 1) * 3] = samp.ux;
      roadNorm[(baseV + 1) * 3 + 1] = samp.uy;
      roadNorm[(baseV + 1) * 3 + 2] = samp.uz;
      roadUv[(baseV + 1) * 2] = 1;
      roadUv[(baseV + 1) * 2 + 1] = vCoord;
      roadIdealDist[baseV + 1] = hw - samp.idealLineX;
      roadTrackS[baseV + 1] = i === RING_STEPS ? this.trackLength : s;

      if (i < RING_STEPS) {
        const a = baseV;
        const b = baseV + 1;
        const c = baseV + 2;
        const d = baseV + 3;
        roadIndices.push(a, b, c, b, d, c);
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.BufferAttribute(roadPos, 3));
    roadGeo.setAttribute('normal', new THREE.BufferAttribute(roadNorm, 3));
    roadGeo.setAttribute('uv', new THREE.BufferAttribute(roadUv, 2));
    roadGeo.setAttribute('aIdealDist', new THREE.BufferAttribute(roadIdealDist, 1));
    roadGeo.setAttribute('aTrackS', new THREE.BufferAttribute(roadTrackS, 1));
    roadGeo.setIndex(roadIndices);

    const tarmacCanvas = document.createElement('canvas');
    tarmacCanvas.width = 256;
    tarmacCanvas.height = 256;
    const tCtx = tarmacCanvas.getContext('2d')!;
    const baseAsph = new THREE.Color(this.trackConfig.asphaltHex);
    const br = Math.round(baseAsph.r * 255);
    const bg = Math.round(baseAsph.g * 255);
    const bb = Math.round(baseAsph.b * 255);
    tCtx.fillStyle = `rgb(${br},${bg},${bb})`;
    tCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8500; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const d = Math.floor(Math.random() * 24) - 8;
      tCtx.fillStyle = `rgb(${Math.max(12, br + d)},${Math.max(12, bg + d)},${Math.max(14, bb + d)})`;
      tCtx.fillRect(x, y, 1.6, 1.6);
    }
    const circuitTarmacTex = new THREE.CanvasTexture(tarmacCanvas);
    circuitTarmacTex.colorSpace = THREE.SRGBColorSpace;
    circuitTarmacTex.wrapS = THREE.RepeatWrapping;
    circuitTarmacTex.wrapT = THREE.RepeatWrapping;
    circuitTarmacTex.anisotropy = 4;
    circuitTarmacTex.needsUpdate = true;
    this.ownedTextures.push(circuitTarmacTex);

    const asphaltMat = new THREE.MeshStandardMaterial({
      map: circuitTarmacTex,
      normalMap: textures.asphaltNormal,
      normalScale: new THREE.Vector2(0.48, 0.48),
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.06,
    });
    const trackLenStr = this.trackLength.toFixed(2);
    const startSStr = this.startLineS.toFixed(2);
    const s1Str = this.sector1End.toFixed(2);
    const s2Str = this.sector2End.toFixed(2);

    asphaltMat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        `attribute float aIdealDist;
attribute float aTrackS;
varying float vIdealDist;
varying float vTrackS;
varying vec2 vRoadUv;\n` + shader.vertexShader;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vIdealDist = aIdealDist;
        vTrackS = aTrackS;
        vRoadUv = uv;`
      );

      shader.fragmentShader =
        `varying float vIdealDist;
varying float vTrackS;
varying vec2 vRoadUv;\n` + shader.fragmentShader;

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float grooveBand = exp(-pow(vIdealDist / 1.5, 2.0));
        float grooveWisp = 0.86 + 0.14 * sin(vTrackS * 0.45 + vIdealDist * 2.1);
        float groove = clamp(grooveBand * grooveWisp, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.62, groove * 0.82);

        float edgeL = smoothstep(0.032, 0.044, vRoadUv.x) * (1.0 - smoothstep(0.048, 0.06, vRoadUv.x));
        float edgeR = smoothstep(0.94, 0.952, vRoadUv.x) * (1.0 - smoothstep(0.956, 0.968, vRoadUv.x));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.94, 0.96), max(edgeL, edgeR) * 0.86);

        if (vTrackS >= 0.0 && vTrackS <= 38.0) {
          float slotIdx = floor((vTrackS + 1.2) / 7.0);
          float slotS = slotIdx * 7.0;
          if (slotIdx >= 0.0 && slotIdx <= 5.0) {
            float isOdd = mod(slotIdx, 2.0);
            float slotU = mix(0.351, 0.649, isOdd);
            float du = abs(vRoadUv.x - slotU);
            float ds = vTrackS - slotS;
            float frontBar = step(1.52, ds) * step(ds, 1.78) * step(du, 0.078);
            float sideArms = step(-0.25, ds) * step(ds, 1.78) * step(0.066, du) * step(du, 0.078);
            float gridPaint = max(frontBar, sideArms);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.97), gridPaint * 0.88);
          }
        }

        float dStart = min(abs(vTrackS - ${startSStr}), abs(vTrackS - (${trackLenStr} + ${startSStr})));
        if (dStart < 1.85) {
          float cx = floor(vRoadUv.x * 18.0);
          float cz = floor((vTrackS - ${startSStr}) * 1.9);
          float chk = mod(cx + cz, 2.0);
          vec3 chkCol = mix(vec3(0.07), vec3(0.94), chk);
          diffuseColor.rgb = mix(diffuseColor.rgb, chkCol, 0.9);
        }

        float dS1 = abs(vTrackS - ${s1Str});
        float dS2 = abs(vTrackS - ${s2Str});
        if (min(dS1, dS2) < 0.42) {
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.58, 0.08), 0.78);
        }`
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float rGroove = exp(-pow(vIdealDist / 1.5, 2.0));
        roughnessFactor = clamp(mix(0.95, 0.84, rGroove * 0.65), 0.82, 0.98);`
      );
    };

    const roadMesh = new THREE.Mesh(roadGeo, asphaltMat);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    // Explicit Flat Checkered Start/Finish Decal Mesh on Asphalt (y = +0.02 above surface, FrontSide)
    this.sampleAt(this.startLineS, samp);
    const checkeredTex = makeCheckeredDecalTexture();
    this.ownedTextures.push(checkeredTex);
    const finishDecalGeo = new THREE.PlaneGeometry(hw * 1.94, 3.6);
    finishDecalGeo.rotateX(-Math.PI / 2);
    const finishDecalMat = new THREE.MeshStandardMaterial({
      map: checkeredTex,
      roughness: 0.78,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      envMapIntensity: 0.08,
    });
    const finishDecal = new THREE.Mesh(finishDecalGeo, finishDecalMat);
    finishDecal.position.set(
      samp.x + samp.ux * 0.02,
      samp.y + samp.uy * 0.02,
      samp.z + samp.uz * 0.02
    );
    finishDecal.rotation.order = 'YXZ';
    finishDecal.rotation.set(
      Math.asin(THREE.MathUtils.clamp(samp.ty, -0.5, 0.5)),
      Math.atan2(-samp.tx, -samp.tz),
      samp.bankRad
    );
    finishDecal.receiveShadow = true;
    group.add(finishDecal);

    // 2. Banked Apex Curbs (FrontSide only)
    const buildCurbSide = (side: -1 | 1) => {
      const cVerts = (RING_STEPS + 1) * 2;
      const cPos = new Float32Array(cVerts * 3);
      const cNorm = new Float32Array(cVerts * 3);
      const cCol = new Float32Array(cVerts * 3);
      const cIndices: number[] = [];

      const innerW = hw - 0.15;
      const outerW = hw + 1.05;
      const curbStripeSpacing = 3.0;

      for (let i = 0; i <= RING_STEPS; i++) {
        const idx = i % RING_STEPS;
        const s = idx * stepStride * this.ds;
        this.sampleAt(s, samp);

        const curbVal = side === -1 ? samp.curbLeft : samp.curbRight;
        const onGridStraight = s < 135 || s > this.trackLength - 95;
        const isPrimary = Math.floor(s / curbStripeSpacing) % 2 === 0;
        const hasCurb = curbVal > 0.22 || onGridStraight;

        const rCol = hasCurb ? (isPrimary ? curbColorA.r : curbColorB.r) : 0.36;
        const gCol = hasCurb ? (isPrimary ? curbColorA.g : curbColorB.g) : 0.38;
        const bCol = hasCurb ? (isPrimary ? curbColorA.b : curbColorB.b) : 0.4;

        const riseInner = hasCurb ? 0.012 : 0.004;
        const riseOuter = curbVal > 0.22 ? 0.075 * curbVal : onGridStraight ? 0.025 : 0.004;
        const curOuterW = hasCurb ? outerW : hw + 0.35;

        const baseV = i * 2;
        cPos[baseV * 3] = samp.x + side * samp.rx * innerW + samp.ux * riseInner;
        cPos[baseV * 3 + 1] = samp.y + side * samp.ry * innerW + samp.uy * riseInner;
        cPos[baseV * 3 + 2] = samp.z + side * samp.rz * innerW + samp.uz * riseInner;
        cNorm[baseV * 3] = samp.ux;
        cNorm[baseV * 3 + 1] = samp.uy;
        cNorm[baseV * 3 + 2] = samp.uz;
        cCol[baseV * 3] = rCol;
        cCol[baseV * 3 + 1] = gCol;
        cCol[baseV * 3 + 2] = bCol;

        cPos[(baseV + 1) * 3] = samp.x + side * samp.rx * curOuterW + samp.ux * riseOuter;
        cPos[(baseV + 1) * 3 + 1] = samp.y + side * samp.ry * curOuterW + samp.uy * riseOuter;
        cPos[(baseV + 1) * 3 + 2] = samp.z + side * samp.rz * curOuterW + samp.uz * riseOuter;
        cNorm[(baseV + 1) * 3] = samp.ux;
        cNorm[(baseV + 1) * 3 + 1] = samp.uy;
        cNorm[(baseV + 1) * 3 + 2] = samp.uz;
        cCol[(baseV + 1) * 3] = rCol;
        cCol[(baseV + 1) * 3 + 1] = gCol;
        cCol[(baseV + 1) * 3 + 2] = bCol;

        if (i < RING_STEPS) {
          const a = baseV;
          const b = baseV + 1;
          const c = baseV + 2;
          const d = baseV + 3;
          if (side === 1) cIndices.push(a, b, c, b, d, c);
          else cIndices.push(a, c, b, b, c, d);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(cNorm, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(cCol, 3));
      geo.setIndex(cIndices);

      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.84,
        metalness: 0.0,
        envMapIntensity: 0.08,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      group.add(mesh);
    };
    buildCurbSide(-1);
    buildCurbSide(1);

    // 3. Gravel / Turf Verges + Solid 3-Face FrontSide Concrete FIA Barriers (ZERO DoubleSide)
    const runoffMat = new THREE.MeshStandardMaterial({
      color: this.trackConfig.groundHex,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.05,
    });
    const barrierMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.72,
      metalness: 0.14,
      envMapIntensity: 0.16,
      side: THREE.FrontSide,
    });

    const buildRunoffAndBarrier = (side: -1 | 1) => {
      const rVerts = (RING_STEPS + 1) * 2;
      const rPos = new Float32Array(rVerts * 3);
      const rNorm = new Float32Array(rVerts * 3);
      const rIndices: number[] = [];

      // Solid 3-face barrier: inner face (facing track), top cap, outer face (facing outside) -> 4 verts per step
      const bVerts = (RING_STEPS + 1) * 6;
      const bPos = new Float32Array(bVerts * 3);
      const bNorm = new Float32Array(bVerts * 3);
      const bIndices: number[] = [];
      const wallThick = 0.34;
      const wallHeight = 0.92;

      for (let i = 0; i <= RING_STEPS; i++) {
        const idx = i % RING_STEPS;
        const s = idx * stepStride * this.ds;
        this.sampleAt(s, samp);

        const baseV = i * 2;
        const inW = hw + 0.3;
        const outW = bhw + 14.0;

        rPos[baseV * 3] = samp.x + side * samp.rx * inW - samp.ux * 0.04;
        rPos[baseV * 3 + 1] = samp.y + side * samp.ry * inW - samp.uy * 0.04;
        rPos[baseV * 3 + 2] = samp.z + side * samp.rz * inW - samp.uz * 0.04;
        rNorm[baseV * 3] = samp.ux;
        rNorm[baseV * 3 + 1] = samp.uy;
        rNorm[baseV * 3 + 2] = samp.uz;

        rPos[(baseV + 1) * 3] = samp.x + side * samp.rx * outW - samp.ux * 0.12;
        rPos[(baseV + 1) * 3 + 1] = samp.y + side * samp.ry * outW - samp.uy * 0.12;
        rPos[(baseV + 1) * 3 + 2] = samp.z + side * samp.rz * outW - samp.uz * 0.12;
        rNorm[(baseV + 1) * 3] = samp.ux;
        rNorm[(baseV + 1) * 3 + 1] = samp.uy;
        rNorm[(baseV + 1) * 3 + 2] = samp.uz;

        const bv = i * 6;
        const ix = samp.x + side * samp.rx * bhw;
        const iy = samp.y + side * samp.ry * bhw;
        const iz = samp.z + side * samp.rz * bhw;
        const ox = samp.x + side * samp.rx * (bhw + wallThick);
        const oy = samp.y + side * samp.ry * (bhw + wallThick);
        const oz = samp.z + side * samp.rz * (bhw + wallThick);

        // 0: Inner Bottom, 1: Inner Top (Inner Face)
        bPos[bv * 3] = ix - samp.ux * 0.05;
        bPos[bv * 3 + 1] = iy - samp.uy * 0.05;
        bPos[bv * 3 + 2] = iz - samp.uz * 0.05;
        bNorm[bv * 3] = -side * samp.rx;
        bNorm[bv * 3 + 1] = -side * samp.ry;
        bNorm[bv * 3 + 2] = -side * samp.rz;

        bPos[(bv + 1) * 3] = ix + samp.ux * wallHeight;
        bPos[(bv + 1) * 3 + 1] = iy + samp.uy * wallHeight;
        bPos[(bv + 1) * 3 + 2] = iz + samp.uz * wallHeight;
        bNorm[(bv + 1) * 3] = -side * samp.rx;
        bNorm[(bv + 1) * 3 + 1] = -side * samp.ry;
        bNorm[(bv + 1) * 3 + 2] = -side * samp.rz;

        // 2: Top Inner, 3: Top Outer (Top Cap)
        bPos[(bv + 2) * 3] = ix + samp.ux * wallHeight;
        bPos[(bv + 2) * 3 + 1] = iy + samp.uy * wallHeight;
        bPos[(bv + 2) * 3 + 2] = iz + samp.uz * wallHeight;
        bNorm[(bv + 2) * 3] = samp.ux;
        bNorm[(bv + 2) * 3 + 1] = samp.uy;
        bNorm[(bv + 2) * 3 + 2] = samp.uz;

        bPos[(bv + 3) * 3] = ox + samp.ux * wallHeight;
        bPos[(bv + 3) * 3 + 1] = oy + samp.uy * wallHeight;
        bPos[(bv + 3) * 3 + 2] = oz + samp.uz * wallHeight;
        bNorm[(bv + 3) * 3] = samp.ux;
        bNorm[(bv + 3) * 3 + 1] = samp.uy;
        bNorm[(bv + 3) * 3 + 2] = samp.uz;

        // 4: Outer Top, 5: Outer Bottom (Outer Face)
        bPos[(bv + 4) * 3] = ox + samp.ux * wallHeight;
        bPos[(bv + 4) * 3 + 1] = oy + samp.uy * wallHeight;
        bPos[(bv + 4) * 3 + 2] = oz + samp.uz * wallHeight;
        bNorm[(bv + 4) * 3] = side * samp.rx;
        bNorm[(bv + 4) * 3 + 1] = side * samp.ry;
        bNorm[(bv + 4) * 3 + 2] = side * samp.rz;

        bPos[(bv + 5) * 3] = ox - samp.ux * 0.05;
        bPos[(bv + 5) * 3 + 1] = oy - samp.uy * 0.05;
        bPos[(bv + 5) * 3 + 2] = oz - samp.uz * 0.05;
        bNorm[(bv + 5) * 3] = side * samp.rx;
        bNorm[(bv + 5) * 3 + 1] = side * samp.ry;
        bNorm[(bv + 5) * 3 + 2] = side * samp.rz;

        if (i < RING_STEPS) {
          const a = baseV;
          const b = baseV + 1;
          const c = baseV + 2;
          const d = baseV + 3;
          if (side === 1) rIndices.push(a, b, c, b, d, c);
          else rIndices.push(a, c, b, b, c, d);

          const nbv = bv + 6;
          if (side === 1) {
            // Inner face faces -R (track)
            bIndices.push(bv, bv + 1, nbv, bv + 1, nbv + 1, nbv);
            // Top cap faces +U
            bIndices.push(bv + 2, bv + 3, nbv + 2, bv + 3, nbv + 3, nbv + 2);
            // Outer face faces +R
            bIndices.push(bv + 4, bv + 5, nbv + 4, bv + 5, nbv + 5, nbv + 4);
          } else {
            // Left barrier (side=-1): inner face faces +R (track)
            bIndices.push(bv, nbv, bv + 1, bv + 1, nbv, nbv + 1);
            bIndices.push(bv + 2, nbv + 2, bv + 3, bv + 3, nbv + 2, nbv + 3);
            bIndices.push(bv + 4, nbv + 4, bv + 5, bv + 5, nbv + 4, nbv + 5);
          }
        }
      }

      const rGeo = new THREE.BufferGeometry();
      rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
      rGeo.setAttribute('normal', new THREE.BufferAttribute(rNorm, 3));
      rGeo.setIndex(rIndices);
      const rMesh = new THREE.Mesh(rGeo, runoffMat);
      rMesh.receiveShadow = true;
      group.add(rMesh);

      const bGeo = new THREE.BufferGeometry();
      bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
      bGeo.setAttribute('normal', new THREE.BufferAttribute(bNorm, 3));
      bGeo.setIndex(bIndices);
      const bMesh = new THREE.Mesh(bGeo, barrierMat);
      bMesh.castShadow = true;
      bMesh.receiveShadow = true;
      group.add(bMesh);
    };
    buildRunoffAndBarrier(-1);
    buildRunoffAndBarrier(1);

    // 4. Broad Grounded Circuit Terrain Basin (+ Coastal Ocean if trackConfig.hasCoastalWater)
    const groundGeo = new THREE.PlaneGeometry(2400, 2400, 1, 1);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: this.trackConfig.groundHex,
      roughness: 0.98,
      metalness: 0.0,
      envMapIntensity: 0.04,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.set(220, -0.32, -90);
    ground.receiveShadow = true;
    group.add(ground);

    if (this.trackConfig.hasCoastalWater) {
      const seaGeo = new THREE.PlaneGeometry(1800, 1800, 1, 1);
      seaGeo.rotateX(-Math.PI / 2);
      const seaMat = new THREE.MeshStandardMaterial({
        color: 0x0c4a6e,
        roughness: 0.22,
        metalness: 0.12,
        envMapIntensity: 0.35,
      });
      const seaMesh = new THREE.Mesh(seaGeo, seaMat);
      seaMesh.position.set(780, -0.25, -40);
      group.add(seaMesh);
    }

    // 5. Overhead Start/Finish & Sector Timing Gantries (Clear >= 6.0m Overhead Span, Pillars OUTSIDE Barriers)
    const trussMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.45,
      roughness: 0.62,
      envMapIntensity: 0.22,
    });
    const gantryBannerMatStart = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.45,
      roughness: 0.45,
      envMapIntensity: 0.15,
    });
    const gantryBannerMatSector = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.42,
      roughness: 0.45,
      envMapIntensity: 0.15,
    });
    const lightPodHousingMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.65,
      metalness: 0.25,
      envMapIntensity: 0.15,
    });

    this.startLightMats = [];
    const addGantryAt = (s: number, isStart: boolean) => {
      this.sampleAt(s, samp);
      const gantry = new THREE.Group();
      const span = bhw * 2 + 2.8; // Pillars strictly outside barriers & shoulders
      const postGeo = new THREE.BoxGeometry(0.8, 8.6, 0.8);
      const postL = new THREE.Mesh(postGeo, trussMat);
      postL.position.set(-span * 0.5, 4.3, 0);
      const postR = new THREE.Mesh(postGeo, trussMat);
      postR.position.set(span * 0.5, 4.3, 0);
      // Clear overhead beam: center at y=7.9, height=1.2 => bottom edge at 7.3m (> 5.5m!)
      const beam = new THREE.Mesh(new THREE.BoxGeometry(span + 1.0, 1.2, 1.15), trussMat);
      beam.position.set(0, 7.9, 0);
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(span - 1.4, 0.48, 1.22),
        isStart ? gantryBannerMatStart : gantryBannerMatSector
      );
      strip.position.set(0, 7.9, 0);
      gantry.add(postL, postR, beam, strip);

      if (isStart) {
        // Suspended 5-pod GP Starting Lights at y=6.55m (bottom at 6.17m >= 5.5m)
        const podBar = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.76, 0.55), lightPodHousingMat);
        podBar.position.set(0, 6.55, 0.22);
        gantry.add(podBar);
        const bulbGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.58, 10);
        bulbGeo.rotateX(Math.PI / 2);
        for (let b = -2; b <= 2; b++) {
          const bMat = new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0xdc2626,
            emissiveIntensity: 1.4,
            roughness: 0.25,
          });
          this.startLightMats.push(bMat);
          const bulb = new THREE.Mesh(bulbGeo, bMat);
          bulb.position.set(b * 1.05, 6.55, 0.26);
          gantry.add(bulb);
        }
      }

      gantry.position.set(samp.x, samp.y, samp.z);
      gantry.rotation.order = 'YXZ';
      const yaw = Math.atan2(-samp.tx, -samp.tz);
      gantry.rotation.set(Math.asin(THREE.MathUtils.clamp(samp.ty, -0.5, 0.5)), yaw, samp.bankRad);
      group.add(gantry);
    };

    addGantryAt(this.startLineS, true);
    addGantryAt(this.sector1End, false);
    addGantryAt(this.sector2End, false);

    // Reusable matrix builders for instanced meshes
    const mMat4 = new THREE.Matrix4();
    const mPos = new THREE.Vector3();
    const mQuat = new THREE.Quaternion();
    const mScale = new THREE.Vector3(1, 1, 1);
    const mEuler = new THREE.Euler();

    // 6. Pit Lane Apron + Pit Wall + Pit Building + Instanced Pit Garage Doors & Bay Lights
    const pitApronMat = new THREE.MeshStandardMaterial({
      color: 0x323844,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.05,
    });
    const pitApron = new THREE.Mesh(new THREE.PlaneGeometry(16, 195), pitApronMat);
    pitApron.rotation.x = -Math.PI / 2;
    pitApron.position.set(17.5, -0.015, -52);
    pitApron.receiveShadow = true;
    group.add(pitApron);

    const pitWallWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.8,
      metalness: 0.05,
      envMapIntensity: 0.1,
    });
    const pitWallAccentMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.72,
      metalness: 0.08,
      envMapIntensity: 0.12,
    });
    const pitWallBody = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.05, 152), pitWallWhiteMat);
    pitWallBody.position.set(11.6, 0.52, -46);
    pitWallBody.receiveShadow = true;
    const pitWallCap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 152), pitWallAccentMat);
    pitWallCap.position.set(11.6, 1.12, -46);
    group.add(pitWallBody, pitWallCap);

    const garageWallMat = new THREE.MeshStandardMaterial({
      color: 0x1e2430,
      roughness: 0.84,
      metalness: 0.15,
      envMapIntensity: 0.12,
    });
    const pitBuilding = new THREE.Mesh(new THREE.BoxGeometry(10.5, 6.2, 138), garageWallMat);
    pitBuilding.position.set(28.5, 3.1, -48);
    pitBuilding.receiveShadow = true;
    const pitCanopy = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.45, 140), pitWallWhiteMat);
    pitCanopy.position.set(21.8, 4.6, -48);
    const pitCanopyFascia = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.72, 140), pitWallAccentMat);
    pitCanopyFascia.position.set(19.0, 4.55, -48);
    group.add(pitBuilding, pitCanopy, pitCanopyFascia);

    // Instanced Garage Doors & Strip Lights (6 bays -> 2 InstancedMeshes)
    const bayCount = 6;
    const garageDoorInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.4, 3.4, 14.5),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75, metalness: 0.2 }),
      bayCount
    );
    const garageLightInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.28, 0.22, 12.0),
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xfde68a,
        emissiveIntensity: 0.65,
        roughness: 0.3,
      }),
      bayCount
    );
    mQuat.identity();
    mScale.set(1, 1, 1);
    for (let p = 0; p < bayCount; p++) {
      const pz = 8 - p * 22;
      mPos.set(23.2, 1.7, pz);
      mMat4.compose(mPos, mQuat, mScale);
      garageDoorInst.setMatrixAt(p, mMat4);

      mPos.set(23.15, 3.65, pz);
      mMat4.compose(mPos, mQuat, mScale);
      garageLightInst.setMatrixAt(p, mMat4);
    }
    garageDoorInst.instanceMatrix.needsUpdate = true;
    garageLightInst.instanceMatrix.needsUpdate = true;
    garageDoorInst.computeBoundingSphere();
    garageLightInst.computeBoundingSphere();
    group.add(garageDoorInst, garageLightInst);

    // 7. Instanced Grandstands (Pit Straight + Trackside Viewing Complexes -> 3 InstancedMeshes)
    const standSpots: { x: number; y: number; z: number; yaw: number }[] = [];
    for (let gIdx = 0; gIdx < 3; gIdx++) {
      standSpots.push({ x: -22.0, y: 0, z: -16 - gIdx * 64, yaw: 0 });
    }
    // 2 additional trackside grandstands at key viewing corners
    for (const cs of [0.34, 0.72]) {
      this.sampleAt(this.trackLength * cs, samp);
      const side = -1;
      const out = bhw + 14.5;
      standSpots.push({
        x: samp.x + side * samp.rx * out,
        y: Math.max(-0.2, samp.y - 0.1),
        z: samp.z + side * samp.rz * out,
        yaw: Math.atan2(-samp.tx, -samp.tz),
      });
    }

    const totalTiers = standSpots.length * 4;
    const standTierInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(6.5, 1.4, 52),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.86, metalness: 0.1 }),
      totalTiers
    );
    const standSeatInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.15, 0.28, 50),
      new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.78, metalness: 0.05 }),
      totalTiers
    );
    const standRoofInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(11.0, 0.35, 54),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7, metalness: 0.18 }),
      standSpots.length
    );

    const localPos = new THREE.Vector3();
    const standQuat = new THREE.Quaternion();
    const roofQuat = new THREE.Quaternion();
    const roofOffsetQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.14));
    const seatPalette = [0xea580c, 0xf59e0b, 0x0284c7, 0xdc2626];
    const tmpCol = new THREE.Color();

    let tierCursor = 0;
    for (let sIdx = 0; sIdx < standSpots.length; sIdx++) {
      const sp = standSpots[sIdx];
      mEuler.set(0, sp.yaw, 0);
      standQuat.setFromEuler(mEuler);

      for (let tier = 0; tier < 4; tier++) {
        localPos.set(-tier * 1.4, 0.7 + tier * 1.25, 0).applyQuaternion(standQuat);
        mPos.set(sp.x + localPos.x, sp.y + localPos.y, sp.z + localPos.z);
        mScale.set(1, 1, 1);
        mMat4.compose(mPos, standQuat, mScale);
        standTierInst.setMatrixAt(tierCursor, mMat4);

        localPos.set(-tier * 1.4 + 2.2, 1.52 + tier * 1.25, 0).applyQuaternion(standQuat);
        mPos.set(sp.x + localPos.x, sp.y + localPos.y, sp.z + localPos.z);
        mMat4.compose(mPos, standQuat, mScale);
        standSeatInst.setMatrixAt(tierCursor, mMat4);
        tmpCol.setHex(seatPalette[(sIdx + tier) % seatPalette.length]);
        standSeatInst.setColorAt(tierCursor, tmpCol);
        tierCursor++;
      }

      localPos.set(-2.5, 7.6, 0).applyQuaternion(standQuat);
      mPos.set(sp.x + localPos.x, sp.y + localPos.y, sp.z + localPos.z);
      roofQuat.copy(standQuat).multiply(roofOffsetQuat);
      mMat4.compose(mPos, roofQuat, mScale);
      standRoofInst.setMatrixAt(sIdx, mMat4);
    }
    standTierInst.instanceMatrix.needsUpdate = true;
    standSeatInst.instanceMatrix.needsUpdate = true;
    if (standSeatInst.instanceColor) standSeatInst.instanceColor.needsUpdate = true;
    standRoofInst.instanceMatrix.needsUpdate = true;
    standTierInst.computeBoundingSphere();
    standSeatInst.computeBoundingSphere();
    standRoofInst.computeBoundingSphere();
    group.add(standTierInst, standSeatInst, standRoofInst);

    // 8. Instanced Layered Spectator Crowd with GPU Vertex Wave/Bounce (Zero CPU Per-Frame Loop!)
    const crowdGeoParts: THREE.BufferGeometry[] = [];
    const cTorso = new THREE.BoxGeometry(0.42, 0.56, 0.24);
    cTorso.translate(0, 0.28, 0);
    const cHead = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    cHead.translate(0, 0.72, 0);
    crowdGeoParts.push(cTorso, cHead);
    const crowdGeo = mergeSimpleBufferGeos(crowdGeoParts);

    const crowdPerTier = isLow ? 4 : isMed ? 10 : 16;
    const crowdCount = standSpots.length * 4 * crowdPerTier;
    const crowdPhase = new Float32Array(crowdCount);
    const crowdMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.76,
      metalness: 0.04,
      envMapIntensity: 0.08,
    });
    const crowdTimeU = this.crowdTimeUniform;
    const crowdEnergyU = this.crowdEnergyUniform;
    crowdMat.onBeforeCompile = (shader) => {
      shader.uniforms.uCrowdTime = crowdTimeU;
      shader.uniforms.uCrowdEnergy = crowdEnergyU;
      shader.vertexShader =
        `attribute float aCrowdPhase;
uniform float uCrowdTime;
uniform float uCrowdEnergy;\n` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float jumpFreq = 4.2 + uCrowdEnergy * 5.8;
        float hop = max(0.0, sin(uCrowdTime * jumpFreq + aCrowdPhase * 6.2831));
        float wave = sin(uCrowdTime * 2.4 + aCrowdPhase * 12.566) * (0.04 + uCrowdEnergy * 0.09);
        transformed.y += hop * (0.06 + uCrowdEnergy * 0.34);
        transformed.x += wave * clamp(position.y, 0.0, 1.0);`
      );
    };

    const crowdMesh = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);
    const jerseyColors = [0xf97316, 0xf8fafc, 0xef4444, 0xfacc15, 0x0ea5e9, 0x22c55e, 0xa855f7];
    let cIdx = 0;
    for (let sIdx = 0; sIdx < standSpots.length; sIdx++) {
      const sp = standSpots[sIdx];
      mEuler.set(0, sp.yaw, 0);
      standQuat.setFromEuler(mEuler);
      for (let tier = 0; tier < 4; tier++) {
        const zStep = crowdPerTier > 1 ? 47 / (crowdPerTier - 1) : 0;
        for (let k = 0; k < crowdPerTier; k++) {
          const zOff = -23.5 + k * zStep + ((k * 17 + tier) % 3) * 0.14;
          const xLocal = -tier * 1.4 + 2.15;
          const yLocal = 1.66 + tier * 1.25;
          localPos.set(xLocal, yLocal, zOff).applyQuaternion(standQuat);
          mPos.set(sp.x + localPos.x, sp.y + localPos.y, sp.z + localPos.z);
          const sRand = 0.88 + (((cIdx * 37) % 100) / 100) * 0.24;
          mScale.set(sRand, sRand, sRand);
          mMat4.compose(mPos, standQuat, mScale);
          crowdMesh.setMatrixAt(cIdx, mMat4);
          tmpCol.setHex(jerseyColors[(cIdx * 7 + tier * 3) % jerseyColors.length]);
          crowdMesh.setColorAt(cIdx, tmpCol);
          crowdPhase[cIdx] = ((cIdx * 0.6180339) % 1);
          cIdx++;
        }
      }
    }
    crowdGeo.setAttribute('aCrowdPhase', new THREE.InstancedBufferAttribute(crowdPhase, 1));
    crowdMesh.instanceMatrix.needsUpdate = true;
    if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
    crowdMesh.computeBoundingSphere();
    group.add(crowdMesh);

    // 9. Instanced Sponsor Hoardings around track straight & corners
    const hoardingCount = isLow ? 14 : isMed ? 20 : 28;
    const sponsorTex = makeSponsorBannerTexture();
    this.ownedTextures.push(sponsorTex);
    const hoardingGeo = new THREE.BoxGeometry(0.28, 1.35, 9.5);
    hoardingGeo.translate(0, 0.72, 0);
    const hoardingMat = new THREE.MeshStandardMaterial({
      map: sponsorTex,
      roughness: 0.55,
      metalness: 0.08,
      envMapIntensity: 0.12,
    });
    const hoardingMesh = new THREE.InstancedMesh(hoardingGeo, hoardingMat, hoardingCount);
    mScale.set(1, 1, 1);
    for (let i = 0; i < hoardingCount; i++) {
      const s = ((i + 0.3) / hoardingCount) * this.trackLength;
      this.sampleAt(s, samp);
      const side = i % 2 === 0 ? -1 : 1;
      const inPitZone = side === 1 && (s < 145 || s > this.trackLength - 75);
      const out = inPitZone ? bhw + 1.15 : bhw + 0.75;
      mPos.set(
        samp.x + side * samp.rx * out,
        samp.y + side * samp.ry * out,
        samp.z + side * samp.rz * out
      );
      const yaw = Math.atan2(-samp.tx, -samp.tz) + (side > 0 ? 0 : Math.PI);
      mEuler.set(0, yaw, 0);
      mQuat.setFromEuler(mEuler);
      mMat4.compose(mPos, mQuat, mScale);
      hoardingMesh.setMatrixAt(i, mMat4);
    }
    hoardingMesh.instanceMatrix.needsUpdate = true;
    hoardingMesh.computeBoundingSphere();
    group.add(hoardingMesh);

    // 10. Instanced Safety Barrier Posts / Corner Bollards along track perimeter
    const bollardCount = isLow ? 60 : isMed ? 100 : 140;
    const bollardGeo = new THREE.BoxGeometry(0.18, 1.04, 0.18);
    bollardGeo.translate(0, 0.52, 0);
    const bollardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.65,
      metalness: 0.1,
    });
    const bollardMesh = new THREE.InstancedMesh(bollardGeo, bollardMat, bollardCount);
    for (let i = 0; i < bollardCount; i++) {
      const pairIdx = Math.floor(i / 2);
      const s = (pairIdx / (bollardCount / 2)) * this.trackLength;
      this.sampleAt(s, samp);
      const side = i % 2 === 0 ? -1 : 1;
      const out = bhw + 0.42;
      mPos.set(
        samp.x + side * samp.rx * out,
        samp.y + side * samp.ry * out,
        samp.z + side * samp.rz * out
      );
      const yaw = Math.atan2(-samp.tx, -samp.tz);
      mEuler.set(0, yaw, 0);
      mQuat.setFromEuler(mEuler);
      mScale.set(1, 1, 1);
      mMat4.compose(mPos, mQuat, mScale);
      bollardMesh.setMatrixAt(i, mMat4);
      tmpCol.setHex(pairIdx % 2 === 0 ? this.trackConfig.curbPrimaryHex : 0x94a3b8);
      bollardMesh.setColorAt(i, tmpCol);
    }
    bollardMesh.instanceMatrix.needsUpdate = true;
    if (bollardMesh.instanceColor) bollardMesh.instanceColor.needsUpdate = true;
    bollardMesh.computeBoundingSphere();
    group.add(bollardMesh);

    // 11. Instanced Trackside Floodlight Masts
    const mastPoleGeo = new THREE.CylinderGeometry(0.14, 0.2, 10.5, 7);
    mastPoleGeo.translate(0, 5.25, 0);
    const mastHeadGeo = new THREE.BoxGeometry(1.5, 0.45, 0.55);
    const mastHeadMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.65,
      roughness: 0.35,
    });
    const mastCount = isLow ? 10 : isMed ? 16 : 24;
    const mastPoles = new THREE.InstancedMesh(mastPoleGeo, trussMat, mastCount);
    const mastHeads = new THREE.InstancedMesh(mastHeadGeo, mastHeadMat, mastCount);

    for (let i = 0; i < mastCount; i++) {
      const s = (i / mastCount) * this.trackLength;
      this.sampleAt(s, samp);
      const side = i % 2 === 0 ? 1 : -1;
      const inPitZone = s < 145 || s > this.trackLength - 75;
      const distOut = inPitZone ? (side === 1 ? 34.5 : 30.0) : bhw + 2.1;
      mPos.set(
        samp.x + side * samp.rx * distOut,
        samp.y + side * samp.ry * distOut,
        samp.z + side * samp.rz * distOut
      );
      const yaw = Math.atan2(-samp.tx, -samp.tz) + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      mEuler.set(0, yaw, 0);
      mQuat.setFromEuler(mEuler);
      mScale.set(1, 1, 1);
      mMat4.compose(mPos, mQuat, mScale);
      mastPoles.setMatrixAt(i, mMat4);

      mPos.y += 10.4;
      mMat4.compose(mPos, mQuat, mScale);
      mastHeads.setMatrixAt(i, mMat4);
    }
    mastPoles.instanceMatrix.needsUpdate = true;
    mastHeads.instanceMatrix.needsUpdate = true;
    mastPoles.computeBoundingSphere();
    mastHeads.computeBoundingSphere();
    group.add(mastPoles, mastHeads);

    // 12. Instanced Trees (Variation in scale & per-instance color tint)
    const treeCount = isLow ? 40 : isMed ? 75 : 110;
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 3.2, 6);
    trunkGeo.translate(0, 1.6, 0);
    const crownGeo = new THREE.ConeGeometry(2.1, 7.2, 7);
    crownGeo.translate(0, 5.4, 0);
    const trunkMesh = new THREE.InstancedMesh(
      trunkGeo,
      new THREE.MeshStandardMaterial({ color: 0x452e1d, roughness: 0.92 }),
      treeCount
    );
    const crownMesh = new THREE.InstancedMesh(
      crownGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 }),
      treeCount
    );
    const baseTreeCol = new THREE.Color(this.trackConfig.treeTintHex);
    for (let i = 0; i < treeCount; i++) {
      const s = ((i * 73.1) % 1) * this.trackLength;
      this.sampleAt(s, samp);
      const side = i % 2 === 0 ? 1 : -1;
      const inStandCorridor = (s < 165 || s > this.trackLength - 90) && side === -1;
      const minOut = inStandCorridor ? bhw + 32 : bhw + 14;
      const out = minOut + ((i * 19.7) % 1) * 44;
      const scl = 0.78 + ((i * 31.3) % 1) * 0.65;
      mPos.set(
        samp.x + side * samp.rx * out,
        Math.max(-0.2, samp.y - 0.15),
        samp.z + side * samp.rz * out
      );
      mEuler.set(0, ((i * 53) % 360) * 0.01745, 0);
      mQuat.setFromEuler(mEuler);
      mScale.set(scl, scl * (0.9 + ((i * 11) % 5) * 0.05), scl);
      mMat4.compose(mPos, mQuat, mScale);
      trunkMesh.setMatrixAt(i, mMat4);
      crownMesh.setMatrixAt(i, mMat4);

      const shade = 0.84 + ((i * 29) % 10) * 0.032;
      tmpCol.copy(baseTreeCol).multiplyScalar(shade);
      crownMesh.setColorAt(i, tmpCol);
    }
    trunkMesh.instanceMatrix.needsUpdate = true;
    crownMesh.instanceMatrix.needsUpdate = true;
    if (crownMesh.instanceColor) crownMesh.instanceColor.needsUpdate = true;
    trunkMesh.computeBoundingSphere();
    crownMesh.computeBoundingSphere();
    group.add(trunkMesh, crownMesh);

    // 13. Optional Instanced Distant Mountain Peaks for Mountain Ghat Switchbacks
    if (this.trackConfig.hasMountains) {
      const mtnCount = isLow ? 10 : isMed ? 16 : 22;
      const mtnGeo = new THREE.ConeGeometry(95, 130, 7);
      mtnGeo.translate(0, 60, 0);
      const mtnMat = new THREE.MeshStandardMaterial({
        color: 0x3f4e3c,
        roughness: 0.95,
        metalness: 0.0,
        envMapIntensity: 0.06,
      });
      const mtnMesh = new THREE.InstancedMesh(mtnGeo, mtnMat, mtnCount);
      for (let i = 0; i < mtnCount; i++) {
        const ang = (i / mtnCount) * Math.PI * 2;
        const rad = 540 + (i % 3) * 140;
        mPos.set(220 + Math.cos(ang) * rad, -8, -40 + Math.sin(ang) * rad);
        mEuler.set(0, i * 0.7, 0);
        mQuat.setFromEuler(mEuler);
        const sxz = 0.8 + (i % 4) * 0.25;
        const sy = 0.75 + (i % 5) * 0.28;
        mScale.set(sxz, sy, sxz);
        mMat4.compose(mPos, mQuat, mScale);
        mtnMesh.setMatrixAt(i, mMat4);
      }
      mtnMesh.instanceMatrix.needsUpdate = true;
      mtnMesh.computeBoundingSphere();
      group.add(mtnMesh);
    }

    this.circuitGroup = group;
    return group;
  }

  public dispose(): void {
    for (const tex of this.ownedTextures) {
      tex.dispose();
    }
    this.ownedTextures = [];
    if (this.circuitGroup) {
      this.circuitGroup.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh) {
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
      this.circuitGroup = null;
    }
    this.startLightMats = [];
  }
}
