import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltNH: THREE.CanvasTexture;
  asphaltSH: THREE.CanvasTexture;
  asphaltDistrict: THREE.CanvasTexture;
  asphaltMarket: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  terrainFields: THREE.CanvasTexture;
  terrainJungle: THREE.CanvasTexture;
  terrainDesert: THREE.CanvasTexture;
  terrainSnow: THREE.CanvasTexture;
  terrainBeach: THREE.CanvasTexture;
  terrainTea: THREE.CanvasTexture;
  terrainPaddy: THREE.CanvasTexture;
  terrainCity: THREE.CanvasTexture;
  terrainNormal: THREE.CanvasTexture;
  terrainRoughness: THREE.CanvasTexture;
  riverWater: THREE.CanvasTexture;
  oceanWater: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  stoneNormal: THREE.CanvasTexture;
  snowPeakTex: THREE.CanvasTexture;
  foliageLeafTex: THREE.CanvasTexture;
  pineNeedleTex: THREE.CanvasTexture;
  palmFrondTex: THREE.CanvasTexture;
  grassTuftTex: THREE.CanvasTexture;
  sakuraBlossomTex: THREE.CanvasTexture;
  autumnCanopyTex: THREE.CanvasTexture;
  snowSprite: THREE.CanvasTexture;
  leafSprite: THREE.CanvasTexture;
  sakuraSprite: THREE.CanvasTexture;
  headlightSpreadTex: THREE.CanvasTexture;
  vehicleLightSpreadTex: THREE.CanvasTexture;
  taillightRoadGlowTex: THREE.CanvasTexture;
  streetlampPoolTex: THREE.CanvasTexture;
  medianBarrier: THREE.CanvasTexture;
  busBody: THREE.CanvasTexture;
  busRear: THREE.CanvasTexture;
  truckTailgate: THREE.CanvasTexture;
  nhGantrySign: THREE.CanvasTexture;
  airportGantrySign: THREE.CanvasTexture;
  heritageSign: THREE.CanvasTexture;
  nhMilestoneStone: THREE.CanvasTexture;
  accidentProneSign: THREE.CanvasTexture;
  speedLimitSign: THREE.CanvasTexture;
  curveSign: THREE.CanvasTexture;
  slipperySign: THREE.CanvasTexture;
  directionSign: THREE.CanvasTexture;
  dhabaSign: THREE.CanvasTexture;
  fuelSign: THREE.CanvasTexture;
  billboardA: THREE.CanvasTexture;
  billboardB: THREE.CanvasTexture;
  ledBillboardWideA: THREE.CanvasTexture;
  ledBillboardWideB: THREE.CanvasTexture;
  ledBillboardVertA: THREE.CanvasTexture;
  ledBillboardVertB: THREE.CanvasTexture;
  airportRunwayTex: THREE.CanvasTexture;
  metroFacade: THREE.CanvasTexture;
  templeStone: THREE.CanvasTexture;
  containerTex: THREE.CanvasTexture;
  trainCoach: THREE.CanvasTexture;
  marketAwningA: THREE.CanvasTexture;
  marketAwningB: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  cockpitCanvas: HTMLCanvasElement;
  cockpitTexture: THREE.CanvasTexture;
  updateCockpitDash: (
    speedKmh: number,
    gear: number,
    rpmRatio: number,
    highBeam: boolean,
    isNight: boolean,
    maxSpeedKmh?: number
  ) => void;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function makeAsphaltCanvas(
  baseHex: string,
  grainAlpha: number,
  drawMarkings: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle longitudinal asphalt sheen & worn tire tracks per lane
  const tracks = [68, 178, 334, 444];
  for (const tx of tracks) {
    const grad = ctx.createLinearGradient(tx - 32, 0, tx + 32, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(8,10,14,0.28)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(tx - 32, 0, 64, 512);
  }

  // Dense multi-scale mineral aggregate & tarmac grain for crisp high-speed optical flow
  for (let i = 0; i < 12500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const roll = Math.random();
    const size = roll > 0.92 ? 2.8 : roll > 0.65 ? 1.8 : 1.1;
    const shade = roll > 0.48 ? 226 : 12;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},${grainAlpha * (0.28 + Math.random() * 0.72)})`;
    ctx.fillRect(x, y, size, size);
  }

  // Fine weathered tar seam cracks
  ctx.strokeStyle = 'rgba(10, 12, 16, 0.5)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(42, 162);
  ctx.lineTo(148, 178);
  ctx.lineTo(222, 170);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(310, 386);
  ctx.lineTo(418, 374);
  ctx.lineTo(476, 388);
  ctx.stroke();

  drawMarkings(ctx, 512, 512);
  return canvas;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const created: THREE.CanvasTexture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // 1. NH 4-Lane Asphalt (Crisp shoulder borders, rumble notches, lane dashes, dual median lines & cat's-eyes)
  const nhCanvas = makeAsphaltCanvas('#23272f', 0.15, (ctx) => {
    // Darkened shoulder verge strip outside edge line
    ctx.fillStyle = 'rgba(15, 18, 24, 0.55)';
    ctx.fillRect(0, 0, 14, 512);
    ctx.fillRect(498, 0, 14, 512);
    // Bold crisp white shoulder borders
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(14, 0, 10, 512);
    ctx.fillRect(488, 0, 10, 512);
    // Subtle shoulder rumble strip blocks
    ctx.fillStyle = 'rgba(15, 23, 42, 0.6)';
    for (let y = 0; y < 512; y += 32) {
      ctx.fillRect(4, y, 7, 14);
      ctx.fillRect(501, y, 7, 14);
    }
    // Dashed lane dividers (4 lanes) + raised reflective cat's-eye studs
    for (let y = 10; y < 512; y += 128) {
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(130, y, 9, 74);
      ctx.fillRect(373, y, 9, 74);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(131, y + 88, 7, 9);
      ctx.fillRect(374, y + 88, 7, 9);
    }
    // Dual amber median edge borders
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(236, 0, 7, 512);
    ctx.fillRect(269, 0, 7, 512);
  });
  const asphaltNH = reg(finalizeTexture(nhCanvas, aniso, 1, 1));

  // 2. State Highway 2-Lane Asphalt (Crisp white shoulders + yellow center dashed)
  const shCanvas = makeAsphaltCanvas('#2a2d35', 0.17, (ctx) => {
    ctx.fillStyle = 'rgba(15, 18, 24, 0.45)';
    ctx.fillRect(0, 0, 12, 512);
    ctx.fillRect(500, 0, 12, 512);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(12, 0, 9, 512);
    ctx.fillRect(491, 0, 9, 512);
    for (let y = 16; y < 512; y += 128) {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(249, y, 13, 76);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(251, y + 90, 9, 9);
    }
  });
  const asphaltSH = reg(finalizeTexture(shCanvas, aniso, 1, 1));

  // 3. District Road (Weathered dusty asphalt with worn shoulder edge)
  const distCanvas = makeAsphaltCanvas('#3a3632', 0.21, (ctx) => {
    const leftGrad = ctx.createLinearGradient(0, 0, 66, 0);
    leftGrad.addColorStop(0, 'rgba(146, 112, 74, 0.88)');
    leftGrad.addColorStop(1, 'rgba(146, 112, 74, 0)');
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, 66, 512);

    const rightGrad = ctx.createLinearGradient(512, 0, 446, 0);
    rightGrad.addColorStop(0, 'rgba(146, 112, 74, 0.88)');
    rightGrad.addColorStop(1, 'rgba(146, 112, 74, 0)');
    ctx.fillStyle = rightGrad;
    ctx.fillRect(446, 0, 66, 512);

    ctx.fillStyle = 'rgba(241, 245, 249, 0.42)';
    for (let y = 24; y < 512; y += 140) {
      ctx.fillRect(252, y, 8, 56);
    }
  });
  const asphaltDistrict = reg(finalizeTexture(distCanvas, aniso, 1, 1));

  // 4. Crowded Marketplace (Patchwork tarmac + painted curb borders)
  const mktCanvas = makeAsphaltCanvas('#2f2b2a', 0.19, (ctx) => {
    ctx.fillStyle = '#786b5f';
    ctx.fillRect(0, 0, 34, 512);
    ctx.fillRect(478, 0, 34, 512);
    for (let y = 0; y < 512; y += 64) {
      ctx.fillStyle = (y / 64) % 2 === 0 ? 'rgba(248,250,252,0.5)' : 'rgba(250,204,21,0.45)';
      ctx.fillRect(26, y, 8, 32);
      ctx.fillRect(478, y, 8, 32);
    }
  });
  const asphaltMarket = reg(finalizeTexture(mktCanvas, aniso, 1, 1));

  // 4b. Asphalt Micro-Grain Bump Map (Linear NoColorSpace for crisp oblique PBR specular highlights)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bmp = bumpCanvas.getContext('2d')!;
  bmp.fillStyle = '#808080';
  bmp.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = Math.floor(55 + Math.random() * 175);
    bmp.fillStyle = `rgb(${v},${v},${v})`;
    bmp.fillRect(x, y, 1.8, 1.8);
  }
  const asphaltBump = reg(new THREE.CanvasTexture(bumpCanvas));
  asphaltBump.colorSpace = THREE.NoColorSpace;
  asphaltBump.anisotropy = aniso;
  asphaltBump.wrapS = THREE.RepeatWrapping;
  asphaltBump.wrapT = THREE.RepeatWrapping;
  asphaltBump.needsUpdate = true;

  // 4c. Asphalt Roughness Map (Linear NoColorSpace: slightly smoother polished tire paths + rougher shoulders)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rmp = roughCanvas.getContext('2d')!;
  rmp.fillStyle = '#d4d4d4';
  rmp.fillRect(0, 0, 256, 256);
  for (const tx of [34, 89, 167, 222]) {
    const g = rmp.createLinearGradient(tx - 16, 0, tx + 16, 0);
    g.addColorStop(0, 'rgba(145,145,145,0)');
    g.addColorStop(0.5, 'rgba(130,130,130,0.65)');
    g.addColorStop(1, 'rgba(145,145,145,0)');
    rmp.fillStyle = g;
    rmp.fillRect(tx - 16, 0, 32, 256);
  }
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = Math.floor(170 + Math.random() * 75);
    rmp.fillStyle = `rgba(${v},${v},${v},0.45)`;
    rmp.fillRect(x, y, 2, 2);
  }
  const asphaltRoughness = reg(new THREE.CanvasTexture(roughCanvas));
  asphaltRoughness.colorSpace = THREE.NoColorSpace;
  asphaltRoughness.anisotropy = aniso;
  asphaltRoughness.wrapS = THREE.RepeatWrapping;
  asphaltRoughness.wrapT = THREE.RepeatWrapping;
  asphaltRoughness.needsUpdate = true;

  // Helper: tileable Sobel height-canvas -> linear tangent-space RGB normal map
  const heightCanvasToNormalTex = (
    src: HTMLCanvasElement,
    strength: number,
    repX = 1,
    repY = 1
  ): THREE.CanvasTexture => {
    const w = src.width;
    const h = src.height;
    const sCtx = src.getContext('2d')!;
    const srcData = sCtx.getImageData(0, 0, w, h).data;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = w;
    outCanvas.height = h;
    const oCtx = outCanvas.getContext('2d')!;
    const outImg = oCtx.createImageData(w, h);
    const dst = outImg.data;
    const lum = (x: number, y: number): number => {
      const wx = (x + w) % w;
      const wy = (y + h) % h;
      const i = (wy * w + wx) * 4;
      return (srcData[i] * 0.299 + srcData[i + 1] * 0.587 + srcData[i + 2] * 0.114) / 255;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tl = lum(x - 1, y - 1);
        const t = lum(x, y - 1);
        const tr = lum(x + 1, y - 1);
        const l = lum(x - 1, y);
        const r = lum(x + 1, y);
        const bl = lum(x - 1, y + 1);
        const b = lum(x, y + 1);
        const br = lum(x + 1, y + 1);
        const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
        const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
        const nx = -dx * strength;
        const ny = -dy * strength;
        const nz = 1.0;
        const inv = 1 / Math.hypot(nx, ny, nz);
        const di = (y * w + x) * 4;
        dst[di] = Math.round((nx * inv * 0.5 + 0.5) * 255);
        dst[di + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
        dst[di + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
        dst[di + 3] = 255;
      }
    }
    oCtx.putImageData(outImg, 0, 0);
    const tex = reg(new THREE.CanvasTexture(outCanvas));
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = aniso;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.needsUpdate = true;
    return tex;
  };

  // 4d. Tangent-space Asphalt Normal Map derived from aggregate bump canvas
  const asphaltNormal = heightCanvasToNormalTex(bumpCanvas, 2.5);

  // 4e. Organic Terrain Height -> Normal Map + Linear Roughness Variation Map
  const tHeightCanvas = document.createElement('canvas');
  tHeightCanvas.width = 256;
  tHeightCanvas.height = 256;
  const thc = tHeightCanvas.getContext('2d')!;
  thc.fillStyle = '#808080';
  thc.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 4 + Math.random() * 14;
    const v = Math.floor(85 + Math.random() * 95);
    const g = thc.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${v},${v},${v},0.35)`);
    g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    thc.fillStyle = g;
    thc.beginPath();
    thc.arc(x, y, r, 0, Math.PI * 2);
    thc.fill();
  }
  for (let i = 0; i < 3200; i++) {
    const v = Math.floor(70 + Math.random() * 135);
    thc.fillStyle = `rgba(${v},${v},${v},0.55)`;
    thc.fillRect(Math.random() * 256, Math.random() * 256, 2.2, 2.2);
  }
  const terrainNormal = heightCanvasToNormalTex(tHeightCanvas, 1.9, 1, 2);

  const tRoughCanvas = document.createElement('canvas');
  tRoughCanvas.width = 256;
  tRoughCanvas.height = 256;
  const tRoughCtx = tRoughCanvas.getContext('2d')!;
  tRoughCtx.fillStyle = '#e0e0e0';
  tRoughCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 380; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 8 + Math.random() * 22;
    const v = Math.floor(175 + Math.random() * 72);
    const g = tRoughCtx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${v},${v},${v},0.45)`);
    g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    tRoughCtx.fillStyle = g;
    tRoughCtx.beginPath();
    tRoughCtx.arc(x, y, r, 0, Math.PI * 2);
    tRoughCtx.fill();
  }
  const terrainRoughness = reg(new THREE.CanvasTexture(tRoughCanvas));
  terrainRoughness.colorSpace = THREE.NoColorSpace;
  terrainRoughness.anisotropy = aniso;
  terrainRoughness.wrapS = THREE.RepeatWrapping;
  terrainRoughness.wrapT = THREE.RepeatWrapping;
  terrainRoughness.repeat.set(1, 2);
  terrainRoughness.needsUpdate = true;

  // 4f. Tileable Capillary Water Wave Normal Map for secondary micro-sparkles on moving 3D swells
  const wHeightCanvas = document.createElement('canvas');
  wHeightCanvas.width = 256;
  wHeightCanvas.height = 256;
  const whc = wHeightCanvas.getContext('2d')!;
  const whImg = whc.createImageData(256, 256);
  const whd = whImg.data;
  for (let y = 0; y < 256; y++) {
    const v = (y / 256) * Math.PI * 2;
    for (let x = 0; x < 256; x++) {
      const u = (x / 256) * Math.PI * 2;
      const hVal =
        Math.sin(u * 3 + v * 2) * 0.3 +
        Math.sin(u * 5 - v * 4 + 1.1) * 0.22 +
        Math.cos(u * 7 + v * 9 - 0.7) * 0.16 +
        Math.sin(u * 11 - v * 8 + 2.3) * 0.1 +
        Math.cos(u * 2 - v * 6) * 0.22;
      const byte = Math.max(0, Math.min(255, Math.round(128 + hVal * 115)));
      const i = (y * 256 + x) * 4;
      whd[i] = byte;
      whd[i + 1] = byte;
      whd[i + 2] = byte;
      whd[i + 3] = 255;
    }
  }
  whc.putImageData(whImg, 0, 0);
  const waterNormal = heightCanvasToNormalTex(wHeightCanvas, 2.3, 2, 4);

  // 5. Lush Indian Roadside Terrain (Gravel verge transitioning to green fields & crops)
  const terrainCanvas = document.createElement('canvas');
  terrainCanvas.width = 512;
  terrainCanvas.height = 512;
  const gctx = terrainCanvas.getContext('2d')!;
  const earthGrad = gctx.createLinearGradient(0, 0, 512, 0);
  earthGrad.addColorStop(0, '#4f6d31');
  earthGrad.addColorStop(0.55, '#5d7c37');
  earthGrad.addColorStop(0.84, '#7d6342');
  earthGrad.addColorStop(1, '#947451');
  gctx.fillStyle = earthGrad;
  gctx.fillRect(0, 0, 512, 512);

  // Crop furrow stripes & grass tufts
  for (let y = 0; y < 512; y += 32) {
    gctx.fillStyle = y % 64 === 0 ? 'rgba(63, 98, 18, 0.28)' : 'rgba(132, 204, 22, 0.12)';
    gctx.fillRect(0, y, 360, 14);
  }
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    gctx.fillStyle =
      x > 400
        ? Math.random() > 0.5
          ? 'rgba(120, 88, 56, 0.45)'
          : 'rgba(65, 48, 32, 0.35)'
        : Math.random() > 0.5
        ? 'rgba(54, 83, 20, 0.4)'
        : 'rgba(163, 198, 92, 0.25)';
    gctx.fillRect(x, y, 3, 3);
  }
  const terrainFields = reg(finalizeTexture(terrainCanvas, aniso, 2, 1));

  // 5b. Dense Jungle Terrain (Deep moss, forest floor litter, shaded earth verge)
  const jungleCanvas = document.createElement('canvas');
  jungleCanvas.width = 512;
  jungleCanvas.height = 512;
  const jctx = jungleCanvas.getContext('2d')!;
  const jGrad = jctx.createLinearGradient(0, 0, 512, 0);
  jGrad.addColorStop(0, '#1e3a1a');
  jGrad.addColorStop(0.6, '#2b4d23');
  jGrad.addColorStop(0.86, '#573c26');
  jGrad.addColorStop(1, '#6b4d33');
  jctx.fillStyle = jGrad;
  jctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    jctx.fillStyle =
      x > 410
        ? Math.random() > 0.5
          ? 'rgba(92, 60, 36, 0.5)'
          : 'rgba(46, 30, 18, 0.4)'
        : Math.random() > 0.45
        ? 'rgba(22, 64, 24, 0.55)'
        : 'rgba(101, 163, 46, 0.28)';
    jctx.fillRect(x, y, 3, 3);
  }
  const terrainJungle = reg(finalizeTexture(jungleCanvas, aniso, 2, 1));

  // 5c. Thar Desert Terrain (Wind-rippled ochre sand & rocky shoulder)
  const desertCanvas = document.createElement('canvas');
  desertCanvas.width = 512;
  desertCanvas.height = 512;
  const dsc = desertCanvas.getContext('2d')!;
  const dGrad = dsc.createLinearGradient(0, 0, 512, 0);
  dGrad.addColorStop(0, '#d6a461');
  dGrad.addColorStop(0.65, '#dfb374');
  dGrad.addColorStop(0.88, '#c29054');
  dGrad.addColorStop(1, '#a97a46');
  dsc.fillStyle = dGrad;
  dsc.fillRect(0, 0, 512, 512);
  // Wind-blown sand ripples
  for (let y = 0; y < 512; y += 20) {
    dsc.fillStyle = 'rgba(156, 102, 46, 0.22)';
    dsc.beginPath();
    dsc.moveTo(0, y);
    dsc.quadraticCurveTo(180, y + 7, 390, y - 4);
    dsc.lineTo(390, y + 3);
    dsc.quadraticCurveTo(180, y + 14, 0, y + 7);
    dsc.fill();
  }
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    dsc.fillStyle = Math.random() > 0.5 ? 'rgba(255, 240, 200, 0.26)' : 'rgba(140, 92, 44, 0.24)';
    dsc.fillRect(x, y, 2.2, 2.2);
  }
  const terrainDesert = reg(finalizeTexture(desertCanvas, aniso, 2, 1));

  // 5d. Himalayan Snow Terrain (Packed snowfield, frost drifts & slate gravel shoulder)
  const snowCanvas = document.createElement('canvas');
  snowCanvas.width = 512;
  snowCanvas.height = 512;
  const snc = snowCanvas.getContext('2d')!;
  const sGrad = snc.createLinearGradient(0, 0, 512, 0);
  sGrad.addColorStop(0, '#e2eef8');
  sGrad.addColorStop(0.66, '#d4e4f4');
  sGrad.addColorStop(0.86, '#94a3b8');
  sGrad.addColorStop(1, '#64748b');
  snc.fillStyle = sGrad;
  snc.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 48) {
    snc.fillStyle = 'rgba(148, 179, 214, 0.22)';
    snc.fillRect(0, y, 360, 14);
  }
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    snc.fillStyle =
      x > 410
        ? 'rgba(71, 85, 105, 0.42)'
        : Math.random() > 0.5
        ? 'rgba(255, 255, 255, 0.55)'
        : 'rgba(148, 178, 210, 0.3)';
    snc.fillRect(x, y, 2.5, 2.5);
  }
  const terrainSnow = reg(finalizeTexture(snowCanvas, aniso, 2, 1));

  // 5e. Konkan Sea Beach Terrain (Golden-cream sand, coastal verge & palm shade)
  const beachCanvas = document.createElement('canvas');
  beachCanvas.width = 512;
  beachCanvas.height = 512;
  const bch = beachCanvas.getContext('2d')!;
  const bGrad = bch.createLinearGradient(0, 0, 512, 0);
  bGrad.addColorStop(0, '#c8a875');
  bGrad.addColorStop(0.55, '#e7d0a4');
  bGrad.addColorStop(0.85, '#b6905e');
  bGrad.addColorStop(1, '#8b6f47');
  bch.fillStyle = bGrad;
  bch.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    bch.fillStyle = Math.random() > 0.55 ? 'rgba(255,248,225,0.32)' : 'rgba(130,98,58,0.28)';
    bch.fillRect(x, y, 2.2, 2.2);
  }
  const terrainBeach = reg(finalizeTexture(beachCanvas, aniso, 2, 1));

  // 5f. Flowing River Water Texture (Sparkling teal river currents)
  const riverCanvas = document.createElement('canvas');
  riverCanvas.width = 256;
  riverCanvas.height = 512;
  const rvc = riverCanvas.getContext('2d')!;
  const rGrad = rvc.createLinearGradient(0, 0, 256, 0);
  rGrad.addColorStop(0, '#0f5e74');
  rGrad.addColorStop(0.5, '#0e7490');
  rGrad.addColorStop(0.92, '#155e75');
  rGrad.addColorStop(1, '#78716c');
  rvc.fillStyle = rGrad;
  rvc.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * 230;
    const y = Math.random() * 512;
    const len = 28 + Math.random() * 48;
    rvc.fillStyle = Math.random() > 0.45 ? 'rgba(165, 243, 252, 0.34)' : 'rgba(14, 165, 233, 0.25)';
    rvc.fillRect(x, y, 2 + Math.random() * 3, len);
  }
  const riverWater = reg(finalizeTexture(riverCanvas, aniso, 1, 3));

  // 5g. Arabian Sea / Coastal Ocean Texture with White Shoreline Foam Edge
  const oceanCanvas = document.createElement('canvas');
  oceanCanvas.width = 512;
  oceanCanvas.height = 512;
  const occ = oceanCanvas.getContext('2d')!;
  const oGrad = occ.createLinearGradient(0, 0, 512, 0);
  oGrad.addColorStop(0, '#e2e8f0'); // surf foam edge near beach
  oGrad.addColorStop(0.06, '#7dd3fc');
  oGrad.addColorStop(0.24, '#0284c7');
  oGrad.addColorStop(0.65, '#0369a1');
  oGrad.addColorStop(1, '#0c4a6e');
  occ.fillStyle = oGrad;
  occ.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 22) {
    occ.fillStyle = 'rgba(255, 255, 255, 0.45)';
    occ.fillRect(4 + Math.sin(y * 0.08) * 6, y, 18, 12);
    occ.fillStyle = 'rgba(186, 230, 253, 0.22)';
    occ.fillRect(48 + Math.cos(y * 0.05) * 14, y + 6, 12, 14);
  }
  for (let i = 0; i < 240; i++) {
    const x = 60 + Math.random() * 440;
    const y = Math.random() * 512;
    occ.fillStyle = 'rgba(224, 242, 254, 0.24)';
    occ.fillRect(x, y, 3, 22 + Math.random() * 28);
  }
  const oceanWater = reg(finalizeTexture(oceanCanvas, aniso, 1, 3));

  // 5h. Himalayan Snow-Capped Mountain Peak Texture (Granite ridges -> Ice & Snow cap)
  const peakCanvas = document.createElement('canvas');
  peakCanvas.width = 256;
  peakCanvas.height = 256;
  const pkc = peakCanvas.getContext('2d')!;
  const pGrad = pkc.createLinearGradient(0, 0, 0, 256);
  pGrad.addColorStop(0, '#f8fafc');
  pGrad.addColorStop(0.32, '#e2e8f0');
  pGrad.addColorStop(0.46, '#94a3b8');
  pGrad.addColorStop(0.75, '#475569');
  pGrad.addColorStop(1, '#334155');
  pkc.fillStyle = pGrad;
  pkc.fillRect(0, 0, 256, 256);
  // Jagged snow gullies reaching down the rock face
  pkc.fillStyle = '#f1f5f9';
  for (let x = 0; x < 256; x += 28) {
    pkc.beginPath();
    pkc.moveTo(x, 76);
    pkc.lineTo(x + 14, 128 + (x % 3) * 18);
    pkc.lineTo(x + 28, 76);
    pkc.closePath();
    pkc.fill();
  }
  const snowPeakTex = reg(finalizeTexture(peakCanvas, aniso, 1, 1));
  snowPeakTex.wrapS = THREE.ClampToEdgeWrapping;
  snowPeakTex.wrapT = THREE.ClampToEdgeWrapping;

  // 6. Concrete Median Barrier (Yellow & Black Reflective Chevrons)
  const medCanvas = document.createElement('canvas');
  medCanvas.width = 256;
  medCanvas.height = 128;
  const mctx = medCanvas.getContext('2d')!;
  mctx.fillStyle = '#cbd5e1';
  mctx.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 256; x += 64) {
    mctx.fillStyle = (x / 64) % 2 === 0 ? '#eab308' : '#0f172a';
    mctx.fillRect(x, 0, 64, 128);
  }
  const medianBarrier = reg(finalizeTexture(medCanvas, aniso, 1, 1));

  // 7. Indian State Express Bus Side & Window Texture
  const busCanvas = document.createElement('canvas');
  busCanvas.width = 512;
  busCanvas.height = 256;
  const bctx = busCanvas.getContext('2d')!;
  bctx.fillStyle = '#dc2626';
  bctx.fillRect(0, 0, 512, 256);
  bctx.fillStyle = '#fef3c7';
  bctx.fillRect(0, 108, 512, 34);
  bctx.fillStyle = '#1e293b';
  for (let x = 28; x < 460; x += 72) {
    bctx.fillRect(x, 32, 54, 62);
  }
  bctx.fillStyle = '#991b1b';
  bctx.font = 'bold 24px sans-serif';
  bctx.textAlign = 'center';
  bctx.fillText('STATE EXPRESS  ·  SUPERFAST', 256, 133);
  const busBody = reg(finalizeTexture(busCanvas, aniso));
  busBody.wrapS = THREE.ClampToEdgeWrapping;
  busBody.wrapT = THREE.ClampToEdgeWrapping;

  // 7b. Realistic Indian Express Bus Rear Face
  const busRearCanvas = document.createElement('canvas');
  busRearCanvas.width = 256;
  busRearCanvas.height = 256;
  const brx = busRearCanvas.getContext('2d')!;
  brx.fillStyle = '#b91c1c';
  brx.fillRect(0, 0, 256, 256);
  brx.fillStyle = '#fef3c7';
  brx.fillRect(0, 108, 256, 36);
  brx.fillStyle = '#0f172a';
  brx.fillRect(28, 28, 200, 68);
  brx.strokeStyle = '#94a3b8';
  brx.lineWidth = 4;
  brx.strokeRect(28, 28, 200, 68);
  brx.fillStyle = '#7f1d1d';
  brx.font = 'bold 20px sans-serif';
  brx.textAlign = 'center';
  brx.fillText('STATE EXPRESS', 128, 132);
  // Engine ventilation grille & yellow license plate
  brx.fillStyle = '#1e293b';
  for (let gy = 160; gy < 204; gy += 9) {
    brx.fillRect(54, gy, 148, 4);
  }
  brx.fillStyle = '#facc15';
  brx.fillRect(88, 214, 80, 22);
  brx.fillStyle = '#0f172a';
  brx.font = 'bold 13px monospace';
  brx.fillText('MH 12 HR', 128, 229);
  const busRear = reg(finalizeTexture(busRearCanvas, aniso));
  busRear.wrapS = THREE.ClampToEdgeWrapping;
  busRear.wrapT = THREE.ClampToEdgeWrapping;

  // 8. Decorated Indian Truck Tailgate ("HORN OK PLEASE / Use Dipper at Night")
  const truckCanvas = document.createElement('canvas');
  truckCanvas.width = 512;
  truckCanvas.height = 384;
  const tctx = truckCanvas.getContext('2d')!;
  tctx.fillStyle = '#c2410c';
  tctx.fillRect(0, 0, 512, 384);
  tctx.strokeStyle = '#facc15';
  tctx.lineWidth = 14;
  tctx.strokeRect(14, 14, 484, 356);
  tctx.strokeStyle = '#15803d';
  tctx.lineWidth = 6;
  tctx.strokeRect(28, 28, 456, 328);

  tctx.fillStyle = '#fef08a';
  tctx.fillRect(42, 44, 428, 66);
  tctx.fillStyle = '#991b1b';
  tctx.font = 'bold 34px sans-serif';
  tctx.textAlign = 'center';
  tctx.fillText('BLOW HORN', 256, 89);

  tctx.fillStyle = '#0f172a';
  tctx.fillRect(46, 126, 420, 122);
  tctx.strokeStyle = '#f59e0b';
  tctx.lineWidth = 5;
  tctx.strokeRect(46, 126, 420, 122);

  tctx.fillStyle = '#facc15';
  tctx.font = 'bold 42px sans-serif';
  tctx.fillText('HORN   OK   PLEASE', 256, 174);

  tctx.fillStyle = '#22c55e';
  tctx.beginPath();
  tctx.arc(256, 212, 22, 0, Math.PI * 2);
  tctx.fill();
  tctx.fillStyle = '#ffffff';
  tctx.font = 'bold 20px sans-serif';
  tctx.fillText('OK', 256, 219);

  tctx.fillStyle = '#fefce8';
  tctx.fillRect(46, 264, 420, 48);
  tctx.fillStyle = '#b91c1c';
  tctx.font = 'bold 25px sans-serif';
  tctx.fillText('USE DIPPER AT NIGHT', 256, 297);

  for (let x = 24; x < 488; x += 32) {
    tctx.fillStyle = (x / 32) % 2 === 0 ? '#ef4444' : '#f8fafc';
    tctx.fillRect(x, 326, 32, 28);
  }
  const truckTailgate = reg(finalizeTexture(truckCanvas, aniso));
  truckTailgate.wrapS = THREE.ClampToEdgeWrapping;
  truckTailgate.wrapT = THREE.ClampToEdgeWrapping;

  // 9. NH Overhead Green Gantry Signboard
  const gantryCanvas = document.createElement('canvas');
  gantryCanvas.width = 512;
  gantryCanvas.height = 160;
  const gnctx = gantryCanvas.getContext('2d')!;
  gnctx.fillStyle = '#0f6b3e';
  gnctx.fillRect(0, 0, 512, 160);
  gnctx.strokeStyle = '#f8fafc';
  gnctx.lineWidth = 8;
  gnctx.strokeRect(8, 8, 496, 144);
  gnctx.fillStyle = '#ffffff';
  gnctx.font = 'bold 34px sans-serif';
  gnctx.textAlign = 'left';
  gnctx.fillText('NH-48   PUNE  142 KM', 34, 62);
  gnctx.fillStyle = '#fde047';
  gnctx.font = 'bold 28px sans-serif';
  gnctx.fillText('MUMBAI  28 KM   ↑  ↑', 34, 114);
  const nhGantrySign = reg(finalizeTexture(gantryCanvas, aniso));
  nhGantrySign.wrapS = THREE.ClampToEdgeWrapping;
  nhGantrySign.wrapT = THREE.ClampToEdgeWrapping;

  // 9b. International Airport Expressway Gantry Sign (500m Ahead)
  const apGantryCanvas = document.createElement('canvas');
  apGantryCanvas.width = 512;
  apGantryCanvas.height = 160;
  const agctx = apGantryCanvas.getContext('2d')!;
  agctx.fillStyle = '#0c4a6e';
  agctx.fillRect(0, 0, 512, 160);
  agctx.strokeStyle = '#facc15';
  agctx.lineWidth = 8;
  agctx.strokeRect(8, 8, 496, 144);
  agctx.fillStyle = '#facc15';
  agctx.font = 'bold 31px sans-serif';
  agctx.textAlign = 'left';
  agctx.fillText('INTL AIRPORT   500 M', 30, 58);
  agctx.fillStyle = '#ffffff';
  agctx.font = 'bold 25px sans-serif';
  agctx.fillText('T3 TERMINAL · ATC · RUNWAY  ↑', 30, 112);
  const airportGantrySign = reg(finalizeTexture(apGantryCanvas, aniso));
  airportGantrySign.wrapS = THREE.ClampToEdgeWrapping;
  airportGantrySign.wrapT = THREE.ClampToEdgeWrapping;

  // 9c. Heritage & Monument Tourist Approach Signboard
  const herCanvas = document.createElement('canvas');
  herCanvas.width = 384;
  herCanvas.height = 192;
  const hctx = herCanvas.getContext('2d')!;
  hctx.fillStyle = '#5c2d16';
  hctx.fillRect(0, 0, 384, 192);
  hctx.strokeStyle = '#fbbf24';
  hctx.lineWidth = 8;
  hctx.strokeRect(8, 8, 368, 176);
  hctx.fillStyle = '#fde68a';
  hctx.font = 'bold 26px sans-serif';
  hctx.textAlign = 'center';
  hctx.fillText('HERITAGE CORRIDOR', 192, 54);
  hctx.fillStyle = '#ffffff';
  hctx.font = 'bold 24px sans-serif';
  hctx.fillText('KONARK / MONUMENT ZONE', 192, 102);
  hctx.fillStyle = '#fbbf24';
  hctx.font = 'bold 22px sans-serif';
  hctx.fillText('PARKING BAY AHEAD  →', 192, 150);
  const heritageSign = reg(finalizeTexture(herCanvas, aniso));
  heritageSign.wrapS = THREE.ClampToEdgeWrapping;
  heritageSign.wrapT = THREE.ClampToEdgeWrapping;

  // 10. Yellow-top NH Kilometer Stone
  const kmCanvas = document.createElement('canvas');
  kmCanvas.width = 256;
  kmCanvas.height = 384;
  const kctx = kmCanvas.getContext('2d')!;
  kctx.fillStyle = '#f1f5f9';
  kctx.fillRect(0, 0, 256, 384);
  kctx.fillStyle = '#eab308';
  kctx.fillRect(0, 0, 256, 136);
  kctx.fillStyle = '#0f172a';
  kctx.font = 'bold 44px sans-serif';
  kctx.textAlign = 'center';
  kctx.fillText('NH 48', 128, 84);
  kctx.font = 'bold 40px sans-serif';
  kctx.fillText('PUNE', 128, 224);
  kctx.font = 'bold 64px sans-serif';
  kctx.fillText('142', 128, 310);
  const nhMilestoneStone = reg(finalizeTexture(kmCanvas, aniso));
  nhMilestoneStone.wrapS = THREE.ClampToEdgeWrapping;
  nhMilestoneStone.wrapT = THREE.ClampToEdgeWrapping;

  // 11. Accident Prone Zone Warning Board
  const accCanvas = document.createElement('canvas');
  accCanvas.width = 256;
  accCanvas.height = 256;
  const actx = accCanvas.getContext('2d')!;
  actx.fillStyle = '#facc15';
  actx.fillRect(0, 0, 256, 256);
  actx.strokeStyle = '#b91c1c';
  actx.lineWidth = 14;
  actx.strokeRect(10, 10, 236, 236);
  actx.fillStyle = '#dc2626';
  actx.beginPath();
  actx.moveTo(128, 28);
  actx.lineTo(182, 114);
  actx.lineTo(74, 114);
  actx.closePath();
  actx.fill();
  actx.fillStyle = '#ffffff';
  actx.beginPath();
  actx.moveTo(128, 48);
  actx.lineTo(164, 104);
  actx.lineTo(92, 104);
  actx.closePath();
  actx.fill();
  actx.fillStyle = '#0f172a';
  actx.font = 'bold 34px sans-serif';
  actx.textAlign = 'center';
  actx.fillText('!', 128, 98);
  actx.font = 'bold 26px sans-serif';
  actx.fillText('ACCIDENT', 128, 152);
  actx.fillText('PRONE ZONE', 128, 186);
  actx.fillStyle = '#b91c1c';
  actx.font = 'bold 20px sans-serif';
  actx.fillText('CHOWK AHEAD', 128, 222);
  const accidentProneSign = reg(finalizeTexture(accCanvas, aniso));
  accidentProneSign.wrapS = THREE.ClampToEdgeWrapping;
  accidentProneSign.wrapT = THREE.ClampToEdgeWrapping;

  // 11b. Indian Circular Speed Limit Sign (80 / 60)
  const spdCanvas = document.createElement('canvas');
  spdCanvas.width = 256;
  spdCanvas.height = 256;
  const spc = spdCanvas.getContext('2d')!;
  spc.fillStyle = '#f8fafc';
  spc.fillRect(0, 0, 256, 256);
  spc.strokeStyle = '#dc2626';
  spc.lineWidth = 24;
  spc.beginPath();
  spc.arc(128, 128, 102, 0, Math.PI * 2);
  spc.stroke();
  spc.fillStyle = '#0f172a';
  spc.font = 'bold 96px sans-serif';
  spc.textAlign = 'center';
  spc.fillText('80', 128, 152);
  spc.font = 'bold 24px sans-serif';
  spc.fillText('MAX KM/H', 128, 194);
  const speedLimitSign = reg(finalizeTexture(spdCanvas, aniso));
  speedLimitSign.wrapS = THREE.ClampToEdgeWrapping;
  speedLimitSign.wrapT = THREE.ClampToEdgeWrapping;

  // 11c. Indian Sharp Curve / Hairpin Warning Sign
  const crvCanvas = document.createElement('canvas');
  crvCanvas.width = 256;
  crvCanvas.height = 256;
  const crc = crvCanvas.getContext('2d')!;
  crc.fillStyle = '#facc15';
  crc.fillRect(0, 0, 256, 256);
  crc.strokeStyle = '#dc2626';
  crc.lineWidth = 14;
  crc.strokeRect(10, 10, 236, 236);
  crc.strokeStyle = '#0f172a';
  crc.lineWidth = 20;
  crc.lineCap = 'round';
  crc.beginPath();
  crc.moveTo(86, 178);
  crc.lineTo(86, 112);
  crc.quadraticCurveTo(86, 66, 158, 66);
  crc.stroke();
  crc.fillStyle = '#0f172a';
  crc.beginPath();
  crc.moveTo(186, 66);
  crc.lineTo(148, 42);
  crc.lineTo(148, 90);
  crc.closePath();
  crc.fill();
  crc.font = 'bold 24px sans-serif';
  crc.textAlign = 'center';
  crc.fillText('SHARP TURN', 128, 224);
  const curveSign = reg(finalizeTexture(crvCanvas, aniso));
  curveSign.wrapS = THREE.ClampToEdgeWrapping;
  curveSign.wrapT = THREE.ClampToEdgeWrapping;

  // 11d. Slippery / Snow / Sand Drift Warning Sign
  const slpCanvas = document.createElement('canvas');
  slpCanvas.width = 256;
  slpCanvas.height = 256;
  const slc = slpCanvas.getContext('2d')!;
  slc.fillStyle = '#fef08a';
  slc.fillRect(0, 0, 256, 256);
  slc.strokeStyle = '#b91c1c';
  slc.lineWidth = 14;
  slc.strokeRect(10, 10, 236, 236);
  slc.fillStyle = '#0f172a';
  slc.font = 'bold 30px sans-serif';
  slc.textAlign = 'center';
  slc.fillText('CAUTION', 128, 70);
  slc.fillStyle = '#b91c1c';
  slc.font = 'bold 26px sans-serif';
  slc.fillText('LOOSE SAND', 128, 128);
  slc.fillText('/ SLIPPERY', 128, 166);
  slc.fillStyle = '#0f172a';
  slc.font = 'bold 22px sans-serif';
  slc.fillText('RIDE SLOW', 128, 214);
  const slipperySign = reg(finalizeTexture(slpCanvas, aniso));
  slipperySign.wrapS = THREE.ClampToEdgeWrapping;
  slipperySign.wrapT = THREE.ClampToEdgeWrapping;

  // 11e. Indian Highway Direction Signboard (Real Indian Place Names)
  const dirCanvas = document.createElement('canvas');
  dirCanvas.width = 384;
  dirCanvas.height = 192;
  const drc = dirCanvas.getContext('2d')!;
  drc.fillStyle = '#0f6b3e';
  drc.fillRect(0, 0, 384, 192);
  drc.strokeStyle = '#f8fafc';
  drc.lineWidth = 8;
  drc.strokeRect(8, 8, 368, 176);
  drc.fillStyle = '#ffffff';
  drc.font = 'bold 28px sans-serif';
  drc.textAlign = 'left';
  drc.fillText('↑ JAIPUR       84 KM', 26, 62);
  drc.fillText('← AJMER        32 KM', 26, 110);
  drc.fillStyle = '#fde047';
  drc.fillText('→ CHOWK / GAON  1 KM', 26, 158);
  const directionSign = reg(finalizeTexture(dirCanvas, aniso));
  directionSign.wrapS = THREE.ClampToEdgeWrapping;
  directionSign.wrapT = THREE.ClampToEdgeWrapping;

  // 12. Dhaba Signboard
  const dhabaCanvas = document.createElement('canvas');
  dhabaCanvas.width = 384;
  dhabaCanvas.height = 128;
  const dctx = dhabaCanvas.getContext('2d')!;
  dctx.fillStyle = '#7c2d12';
  dctx.fillRect(0, 0, 384, 128);
  dctx.strokeStyle = '#fbbf24';
  dctx.lineWidth = 8;
  dctx.strokeRect(6, 6, 372, 116);
  dctx.fillStyle = '#fef08a';
  dctx.font = 'bold 34px sans-serif';
  dctx.textAlign = 'center';
  dctx.fillText('HIGHWAY DHABA', 192, 58);
  dctx.fillStyle = '#f8fafc';
  dctx.font = 'bold 22px sans-serif';
  dctx.fillText('CHAI  ·  PARATHA  ·  24 HRS', 192, 98);
  const dhabaSign = reg(finalizeTexture(dhabaCanvas, aniso));
  dhabaSign.wrapS = THREE.ClampToEdgeWrapping;
  dhabaSign.wrapT = THREE.ClampToEdgeWrapping;

  // 12b. Indian Highway Petrol Pump Canopy Fascia
  const fuelCanvas = document.createElement('canvas');
  fuelCanvas.width = 512;
  fuelCanvas.height = 128;
  const fcx = fuelCanvas.getContext('2d')!;
  fcx.fillStyle = '#0f3d7a';
  fcx.fillRect(0, 0, 512, 128);
  fcx.fillStyle = '#f97316';
  fcx.fillRect(0, 92, 512, 36);
  fcx.fillStyle = '#ffffff';
  fcx.font = 'bold 34px sans-serif';
  fcx.textAlign = 'center';
  fcx.fillText('BHARAT HIGHWAY FUEL', 256, 56);
  fcx.fillStyle = '#0f172a';
  fcx.font = 'bold 20px sans-serif';
  fcx.fillText('PETROL  ·  DIESEL  ·  AIR  ·  24 HRS', 256, 117);
  const fuelSign = reg(finalizeTexture(fuelCanvas, aniso));
  fuelSign.wrapS = THREE.ClampToEdgeWrapping;
  fuelSign.wrapT = THREE.ClampToEdgeWrapping;

  // 13. Market Awning Textures
  const mkAwning = (c1: string, c2: string) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    for (let x = 0; x < 256; x += 32) {
      ctx.fillStyle = (x / 32) % 2 === 0 ? c1 : c2;
      ctx.fillRect(x, 0, 32, 128);
    }
    return reg(finalizeTexture(c, aniso));
  };
  const marketAwningA = mkAwning('#dc2626', '#fef3c7');
  const marketAwningB = mkAwning('#0284c7', '#f8fafc');

  // 14. Radial Contact Shadow
  const shdCanvas = document.createElement('canvas');
  shdCanvas.width = 128;
  shdCanvas.height = 128;
  const sdc = shdCanvas.getContext('2d')!;
  const rad = sdc.createRadialGradient(64, 64, 6, 64, 64, 60);
  rad.addColorStop(0, 'rgba(0,0,0,0.68)');
  rad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  sdc.fillStyle = rad;
  sdc.fillRect(0, 0, 128, 128);
  const contactShadow = reg(finalizeTexture(shdCanvas, aniso));
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // 14b. Alpha-Cutout Botanical Foliage, Pine Bough, Palm Frond & Grass Tuft Textures
  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = 256;
  leafCanvas.height = 256;
  const lfc = leafCanvas.getContext('2d')!;
  lfc.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 155; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = Math.pow(Math.random(), 0.55) * 98;
    const lx = 128 + Math.cos(ang) * rad;
    const ly = 128 + Math.sin(ang) * rad;
    const lr = 10 + Math.random() * 15;
    const tones = ['#234f1e', '#2f6b27', '#3f7d2e', '#1e4219', '#4c8b37'];
    lfc.fillStyle = tones[i % tones.length];
    lfc.save();
    lfc.translate(lx, ly);
    lfc.rotate(Math.random() * Math.PI);
    lfc.beginPath();
    lfc.ellipse(0, 0, lr * 1.15, lr * 0.68, 0, 0, Math.PI * 2);
    lfc.fill();
    lfc.restore();
  }
  const foliageLeafTex = reg(finalizeTexture(leafCanvas, aniso));
  foliageLeafTex.wrapS = THREE.ClampToEdgeWrapping;
  foliageLeafTex.wrapT = THREE.ClampToEdgeWrapping;

  const pineCanvas = document.createElement('canvas');
  pineCanvas.width = 256;
  pineCanvas.height = 256;
  const pnc = pineCanvas.getContext('2d')!;
  pnc.clearRect(0, 0, 256, 256);
  pnc.strokeStyle = '#3b2718';
  pnc.lineWidth = 8;
  pnc.beginPath();
  pnc.moveTo(128, 250);
  pnc.lineTo(128, 36);
  pnc.stroke();
  for (let y = 32; y < 236; y += 9) {
    const spread = (y / 240) * 112;
    for (let s = -1; s <= 1; s += 2) {
      pnc.strokeStyle = y % 18 === 0 ? '#1b4322' : '#285e2e';
      pnc.lineWidth = 4;
      pnc.beginPath();
      pnc.moveTo(128, y);
      pnc.quadraticCurveTo(128 + s * spread * 0.5, y + 6, 128 + s * spread, y + 18);
      pnc.stroke();
      for (let k = 0.25; k <= 0.95; k += 0.16) {
        pnc.beginPath();
        pnc.moveTo(128 + s * spread * k, y + k * 14);
        pnc.lineTo(128 + s * (spread * k + 8), y + k * 14 + 12);
        pnc.stroke();
      }
    }
  }
  const pineNeedleTex = reg(finalizeTexture(pineCanvas, aniso));
  pineNeedleTex.wrapS = THREE.ClampToEdgeWrapping;
  pineNeedleTex.wrapT = THREE.ClampToEdgeWrapping;

  const palmCanvas = document.createElement('canvas');
  palmCanvas.width = 256;
  palmCanvas.height = 256;
  const pmc = palmCanvas.getContext('2d')!;
  pmc.clearRect(0, 0, 256, 256);
  pmc.strokeStyle = '#5c7c29';
  pmc.lineWidth = 6;
  pmc.beginPath();
  pmc.moveTo(128, 254);
  pmc.lineTo(128, 12);
  pmc.stroke();
  for (let y = 18; y < 246; y += 7) {
    const w = Math.sin((y / 256) * Math.PI) * 105;
    pmc.strokeStyle = y % 14 === 0 ? '#3f7a24' : '#4d8d2d';
    pmc.lineWidth = 3.2;
    pmc.beginPath();
    pmc.moveTo(128, y);
    pmc.quadraticCurveTo(128 - w * 0.55, y - 6, 128 - w, y + 14);
    pmc.moveTo(128, y);
    pmc.quadraticCurveTo(128 + w * 0.55, y - 6, 128 + w, y + 14);
    pmc.stroke();
  }
  const palmFrondTex = reg(finalizeTexture(palmCanvas, aniso));
  palmFrondTex.wrapS = THREE.ClampToEdgeWrapping;
  palmFrondTex.wrapT = THREE.ClampToEdgeWrapping;

  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 256;
  grassCanvas.height = 256;
  const grc = grassCanvas.getContext('2d')!;
  grc.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 64; i++) {
    const bx = 28 + Math.random() * 200;
    const h = 95 + Math.random() * 140;
    const lean = (Math.random() - 0.5) * 68;
    grc.strokeStyle = i % 3 === 0 ? '#3f6e24' : i % 3 === 1 ? '#57872e' : '#2f591c';
    grc.lineWidth = 3 + Math.random() * 3;
    grc.beginPath();
    grc.moveTo(bx, 256);
    grc.quadraticCurveTo(bx + lean * 0.4, 256 - h * 0.55, bx + lean, 256 - h);
    grc.stroke();
  }
  const grassTuftTex = reg(finalizeTexture(grassCanvas, aniso));
  grassTuftTex.wrapS = THREE.ClampToEdgeWrapping;
  grassTuftTex.wrapT = THREE.ClampToEdgeWrapping;

  // 14c. Directional Headlight Spread Textures (Wedge/Fan Beam across Road, NOT circular glow)
  const mkSpreadTex = (twinBeam: boolean, w: number, h: number) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);

    // Crisp projector beam wedge (warm-white core fading smoothly along asphalt)
    const longGrad = ctx.createLinearGradient(0, h, 0, 0);
    longGrad.addColorStop(0.0, 'rgba(255, 252, 236, 0.98)');
    longGrad.addColorStop(0.24, 'rgba(255, 247, 214, 0.78)');
    longGrad.addColorStop(0.62, 'rgba(254, 240, 185, 0.34)');
    longGrad.addColorStop(1.0, 'rgba(254, 240, 185, 0.0)');

    const drawWedge = (cx: number, nearW: number, farW: number, yTop: number, alpha: number, blurPx = 10) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(cx - nearW, h);
      ctx.lineTo(cx - farW, yTop);
      ctx.quadraticCurveTo(cx, Math.max(0, yTop - 22), cx + farW, yTop);
      ctx.lineTo(cx + nearW, h);
      ctx.closePath();
      ctx.fillStyle = longGrad;
      ctx.filter = `blur(${blurPx}px)`;
      ctx.fill();
      ctx.restore();
    };

    if (twinBeam) {
      drawWedge(w * 0.32, w * 0.06, w * 0.31, h * 0.05, 0.86, 8);
      drawWedge(w * 0.68, w * 0.06, w * 0.31, h * 0.05, 0.86, 8);
      drawWedge(w * 0.5, w * 0.14, w * 0.44, h * 0.15, 0.46, 13);
    } else {
      // Bike asymmetric LED projector beam: wide shoulder fill + bright crisp center hotspot
      drawWedge(w * 0.47, w * 0.05, w * 0.41, h * 0.06, 0.72, 11);
      drawWedge(w * 0.5, w * 0.032, w * 0.21, h * 0.01, 0.96, 6);
    }

    const tex = reg(finalizeTexture(c, aniso));
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };
  const headlightSpreadTex = mkSpreadTex(false, 512, 512);
  const vehicleLightSpreadTex = mkSpreadTex(true, 256, 512);

  // Red taillight asphalt wash behind vehicles
  const tlGlowCanvas = document.createElement('canvas');
  tlGlowCanvas.width = 256;
  tlGlowCanvas.height = 256;
  const tgc = tlGlowCanvas.getContext('2d')!;
  const drawRedPool = (cx: number) => {
    const g = tgc.createRadialGradient(cx, 66, 3, cx, 108, 78);
    g.addColorStop(0, 'rgba(255, 58, 48, 0.92)');
    g.addColorStop(0.45, 'rgba(220, 38, 38, 0.38)');
    g.addColorStop(1, 'rgba(185, 28, 28, 0)');
    tgc.fillStyle = g;
    tgc.fillRect(0, 0, 256, 256);
  };
  drawRedPool(76);
  drawRedPool(180);
  const taillightRoadGlowTex = reg(finalizeTexture(tlGlowCanvas, aniso));
  taillightRoadGlowTex.wrapS = THREE.ClampToEdgeWrapping;
  taillightRoadGlowTex.wrapT = THREE.ClampToEdgeWrapping;

  // Warm overhead streetlamp ground pool texture for dusk/night
  const slCanvas = document.createElement('canvas');
  slCanvas.width = 128;
  slCanvas.height = 128;
  const slPoolCtx = slCanvas.getContext('2d')!;
  const slg = slPoolCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  slg.addColorStop(0, 'rgba(255, 232, 165, 0.85)');
  slg.addColorStop(0.45, 'rgba(251, 191, 36, 0.32)');
  slg.addColorStop(1, 'rgba(245, 158, 11, 0)');
  slPoolCtx.fillStyle = slg;
  slPoolCtx.fillRect(0, 0, 128, 128);
  const streetlampPoolTex = reg(finalizeTexture(slCanvas, aniso));
  streetlampPoolTex.wrapS = THREE.ClampToEdgeWrapping;
  streetlampPoolTex.wrapT = THREE.ClampToEdgeWrapping;

  // 15. Dynamic 3D Handlebar Analog + Digital Speedometer Cockpit Cluster (512x256)
  const cockpitCanvas = document.createElement('canvas');
  cockpitCanvas.width = 512;
  cockpitCanvas.height = 256;
  const cockpitTexture = reg(finalizeTexture(cockpitCanvas, aniso));
  cockpitTexture.wrapS = THREE.ClampToEdgeWrapping;
  cockpitTexture.wrapT = THREE.ClampToEdgeWrapping;

  const updateCockpitDash = (
    speedKmh: number,
    gear: number,
    rpmRatio: number,
    highBeam: boolean,
    isNight: boolean,
    maxSpeedKmh = 200
  ) => {
    const c = cockpitCanvas.getContext('2d');
    if (!c) return;

    // Matte instrument backing with metallic bezel
    c.fillStyle = isNight ? '#050912' : '#0b1322';
    c.fillRect(0, 0, 512, 256);
    c.strokeStyle = '#64748b';
    c.lineWidth = 8;
    c.strokeRect(4, 4, 504, 248);

    // Left Half: Classic Swept Analog Speedometer Dial with Rotating Needle
    const cx = 148;
    const cy = 140;
    const radius = 104;
    const dialMax = Math.max(160, Math.ceil(maxSpeedKmh / 20) * 20 + 20);
    const startAng = Math.PI * 0.78;
    const sweepAng = Math.PI * 1.44;

    c.fillStyle = '#090f1d';
    c.beginPath();
    c.arc(cx, cy, radius + 6, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#475569';
    c.lineWidth = 5;
    c.stroke();

    // Tick marks & numbers around speedometer arc
    const steps = dialMax / 20;
    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const ang = startAng + frac * sweepAng;
      const isMajor = true;
      const rIn = radius - (isMajor ? 16 : 9);
      const rOut = radius - 3;
      c.strokeStyle = frac > 0.8 ? '#ef4444' : '#e2e8f0';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
      c.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
      c.stroke();

      // Speed label inside major tick
      const tx = cx + Math.cos(ang) * (radius - 34);
      const ty = cy + Math.sin(ang) * (radius - 34);
      c.fillStyle = frac > 0.8 ? '#fca5a5' : '#cbd5e1';
      c.font = 'bold 14px monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(i * 20), tx, ty);
    }

    c.fillStyle = '#94a3b8';
    c.font = 'bold 13px sans-serif';
    c.textAlign = 'center';
    c.fillText('KM/H', cx, cy + 44);

    // Sweeping illuminated red/orange needle
    const needleFrac = Math.max(0, Math.min(1, speedKmh / dialMax));
    const needleAng = startAng + needleFrac * sweepAng;
    c.strokeStyle = '#f97316';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(cx - Math.cos(needleAng) * 18, cy - Math.sin(needleAng) * 18);
    c.lineTo(cx + Math.cos(needleAng) * (radius - 12), cy + Math.sin(needleAng) * (radius - 12));
    c.stroke();

    c.fillStyle = '#e2e8f0';
    c.beginPath();
    c.arc(cx, cy, 11, 0, Math.PI * 2);
    c.fill();

    // Right Half: Digital Speed Readout + RPM Bar + Gear Indicator + Telltale Lights
    c.textBaseline = 'alphabetic';
    const bars = 12;
    const filled = Math.round(rpmRatio * bars);
    for (let i = 0; i < bars; i++) {
      c.fillStyle = i < filled ? (i >= 10 ? '#ef4444' : '#f59e0b') : '#1e293b';
      c.fillRect(284 + i * 17, 26, 13, 22);
    }

    c.fillStyle = '#94a3b8';
    c.font = 'bold 14px sans-serif';
    c.textAlign = 'left';
    c.fillText('RPM', 284, 66);

    // Large glowing digital speed
    c.fillStyle = '#f8fafc';
    c.font = 'bold 78px monospace';
    c.textAlign = 'left';
    c.fillText(String(Math.round(speedKmh)).padStart(3, ' '), 278, 146);

    // Gear Indicator Box
    c.fillStyle = '#111827';
    c.fillRect(284, 166, 98, 66);
    c.strokeStyle = '#f59e0b';
    c.lineWidth = 3;
    c.strokeRect(284, 166, 98, 66);
    c.fillStyle = '#fbbf24';
    c.font = 'bold 46px monospace';
    c.textAlign = 'center';
    c.fillText(`G${gear}`, 333, 214);

    // High-beam & Headlamp status telltales
    c.fillStyle = highBeam ? '#38bdf8' : '#1e293b';
    c.beginPath();
    c.arc(418, 198, 15, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = highBeam ? '#e0f2fe' : '#64748b';
    c.font = 'bold 12px sans-serif';
    c.fillText('HI', 418, 202);

    c.fillStyle = isNight ? '#22c55e' : '#1e293b';
    c.beginPath();
    c.arc(466, 198, 15, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = isNight ? '#dcfce7' : '#64748b';
    c.fillText('LT', 466, 202);

    cockpitTexture.needsUpdate = true;
  };
  updateCockpitDash(0, 1, 0, false, false, 150);

  // 16. Expanded World Landmarks & Phenomena Particle Textures
  const teaCanvas = document.createElement('canvas');
  teaCanvas.width = 512;
  teaCanvas.height = 512;
  const ttc = teaCanvas.getContext('2d')!;
  ttc.fillStyle = '#2d5a27';
  ttc.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    ttc.fillStyle = y % 64 === 0 ? '#3d7c30' : '#4a8f3a';
    ttc.fillRect(0, y, 512, 22);
    ttc.fillStyle = '#21451c';
    ttc.fillRect(0, y + 22, 512, 10);
  }
  const terrainTea = reg(finalizeTexture(teaCanvas, aniso, 16, 4));

  const paddyCanvas = document.createElement('canvas');
  paddyCanvas.width = 512;
  paddyCanvas.height = 512;
  const pdc = paddyCanvas.getContext('2d')!;
  pdc.fillStyle = '#65a30d';
  pdc.fillRect(0, 0, 256, 256);
  pdc.fillStyle = '#ca8a04';
  pdc.fillRect(256, 0, 256, 256);
  pdc.fillStyle = '#eab308';
  pdc.fillRect(0, 256, 256, 256);
  pdc.fillStyle = '#4d7c0f';
  pdc.fillRect(256, 256, 256, 256);
  pdc.strokeStyle = '#785a3c';
  pdc.lineWidth = 10;
  pdc.strokeRect(4, 4, 248, 248);
  pdc.strokeRect(260, 4, 248, 248);
  pdc.strokeRect(4, 260, 248, 248);
  pdc.strokeRect(260, 260, 248, 248);
  const terrainPaddy = reg(finalizeTexture(paddyCanvas, aniso, 10, 3));

  const cityGroundCanvas = document.createElement('canvas');
  cityGroundCanvas.width = 256;
  cityGroundCanvas.height = 256;
  const cgc = cityGroundCanvas.getContext('2d')!;
  cgc.fillStyle = '#334155';
  cgc.fillRect(0, 0, 256, 256);
  cgc.strokeStyle = '#475569';
  cgc.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    cgc.beginPath();
    cgc.moveTo(i, 0);
    cgc.lineTo(i, 256);
    cgc.moveTo(0, i);
    cgc.lineTo(256, i);
    cgc.stroke();
  }
  const terrainCity = reg(finalizeTexture(cityGroundCanvas, aniso, 18, 4));

  const mkBillboard = (bgA: string, bgB: string, headline: string, sub: string, tag: string) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 512, 256);
    g.addColorStop(0, bgA);
    g.addColorStop(1, bgB);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 240);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(headline, 256, 102);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(sub, 256, 154);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(140, 178, 232, 44);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(tag, 256, 208);
    // Subtle LED matrix pixel grid overlay so building screens read like crisp outdoor LED displays
    ctx.fillStyle = 'rgba(2, 6, 23, 0.22)';
    for (let y = 0; y < 256; y += 6) {
      ctx.fillRect(0, y, 512, 2);
    }
    const tex = reg(finalizeTexture(c, aniso));
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };
  const billboardA = mkBillboard('#0f172a', '#1d4ed8', 'BHARAT EXPRESS', 'NON-STOP METRO CORRIDOR', 'NHAI SMART WAY');
  const billboardB = mkBillboard('#7c2d12', '#c2410c', 'CHAI & MOTORS', 'TURBO TUNING · 24x7 HUB', 'MUMBAI - PUNE');

  const mkLedWide = (
    bgA: string,
    bgB: string,
    accent: string,
    glow: string,
    headline: string,
    sub: string,
    badge: string
  ) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 512, 256);
    g.addColorStop(0, bgA);
    g.addColorStop(0.55, bgB);
    g.addColorStop(1, '#090d1a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);

    // Dynamic diagonal neon graphic bars (Times Square / Shibuya energy)
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.moveTo(310, 0);
    ctx.lineTo(512, 0);
    ctx.lineTo(430, 256);
    ctx.lineTo(230, 256);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = glow;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 240);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, 476, 220);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(headline, 256, 98);

    ctx.fillStyle = glow;
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(sub, 256, 146);

    ctx.fillStyle = accent;
    ctx.fillRect(126, 174, 260, 42);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(badge, 256, 203);

    // LED pixel dot-matrix scanlines
    ctx.fillStyle = 'rgba(2, 6, 23, 0.25)';
    for (let y = 0; y < 256; y += 5) {
      ctx.fillRect(0, y, 512, 2);
    }
    const tex = reg(finalizeTexture(c, aniso));
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };
  const ledBillboardWideA = mkLedWide(
    '#0f172a',
    '#3b0764',
    '#ec4899',
    '#22d3ee',
    'HYPER GT · 24H',
    'SKYLINE CYBER DISTRICT',
    'SHIBUYA · BKC LIVE'
  );
  const ledBillboardWideB = mkLedWide(
    '#090d1a',
    '#0c4a6e',
    '#facc15',
    '#38bdf8',
    'NEON MOTORS',
    'ELECTRIC TURBO EDITION',
    'TIMES SQUARE · MUMBAI'
  );

  const mkLedVert = (bg: string, border: string, textCol: string, lines: string[]) => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 128, 512);
    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 116, 500);
    ctx.fillStyle = textCol;
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    const stepY = 440 / Math.max(1, lines.length);
    lines.forEach((ln, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : textCol;
      ctx.fillText(ln, 64, 68 + idx * stepY);
    });
    ctx.fillStyle = 'rgba(2, 6, 23, 0.28)';
    for (let y = 0; y < 512; y += 5) {
      ctx.fillRect(0, y, 128, 2);
    }
    const tex = reg(finalizeTexture(c, aniso));
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };
  const ledBillboardVertA = mkLedVert('#090d1a', '#22d3ee', '#ec4899', ['TO', 'KY', 'O', '24H', 'GT', 'LED']);
  const ledBillboardVertB = mkLedVert('#1c0b16', '#facc15', '#38bdf8', ['NY', 'C', 'ME', 'TR', 'O', 'HUB']);

  // Airport tarmac apron & taxiway edge strip texture
  const apCanvas = document.createElement('canvas');
  apCanvas.width = 256;
  apCanvas.height = 256;
  const apc = apCanvas.getContext('2d')!;
  apc.fillStyle = '#334155';
  apc.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    apc.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.09)';
    apc.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Yellow taxiway edge lines + concrete joint seams
  apc.fillStyle = '#eab308';
  apc.fillRect(16, 0, 7, 256);
  apc.fillRect(26, 0, 4, 256);
  apc.fillStyle = 'rgba(248, 250, 252, 0.75)';
  for (let y = 10; y < 256; y += 56) {
    apc.fillRect(168, y, 10, 32);
  }
  apc.fillStyle = 'rgba(15, 23, 42, 0.25)';
  apc.fillRect(0, 126, 256, 3);
  const airportRunwayTex = reg(finalizeTexture(apCanvas, aniso));

  const metroCanvas = document.createElement('canvas');
  metroCanvas.width = 256;
  metroCanvas.height = 512;
  const mtc = metroCanvas.getContext('2d')!;
  mtc.fillStyle = '#0f172a';
  mtc.fillRect(0, 0, 256, 512);
  for (let y = 14; y < 500; y += 22) {
    for (let x = 14; x < 242; x += 28) {
      const lit = Math.random() > 0.34;
      mtc.fillStyle = lit ? (Math.random() > 0.7 ? '#fef08a' : '#7dd3fc') : '#1e293b';
      mtc.fillRect(x, y, 18, 13);
    }
  }
  const metroFacade = reg(finalizeTexture(metroCanvas, aniso));

  const templeCanvas = document.createElement('canvas');
  templeCanvas.width = 256;
  templeCanvas.height = 256;
  const tmc = templeCanvas.getContext('2d')!;
  tmc.fillStyle = '#d99b66';
  tmc.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 24) {
    tmc.fillStyle = y % 48 === 0 ? '#c27d48' : '#e0ab78';
    tmc.fillRect(0, y, 256, 18);
    tmc.fillStyle = '#8b4c24';
    tmc.fillRect(0, y + 18, 256, 4);
    for (let x = (y % 48 === 0 ? 0 : 16); x < 256; x += 32) {
      tmc.fillRect(x, y, 3, 18);
    }
  }
  const templeStone = reg(finalizeTexture(templeCanvas, aniso, 2, 2));
  const stoneNormal = heightCanvasToNormalTex(templeCanvas, 2.8, 2, 2);

  const contCanvas = document.createElement('canvas');
  contCanvas.width = 256;
  contCanvas.height = 128;
  const ctc = contCanvas.getContext('2d')!;
  ctc.fillStyle = '#b91c1c';
  ctc.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 256; x += 14) {
    ctc.fillStyle = (x / 14) % 2 === 0 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.12)';
    ctc.fillRect(x, 0, 7, 128);
  }
  const containerTex = reg(finalizeTexture(contCanvas, aniso));

  const trainCanvas = document.createElement('canvas');
  trainCanvas.width = 512;
  trainCanvas.height = 128;
  const trc = trainCanvas.getContext('2d')!;
  trc.fillStyle = '#1d4ed8';
  trc.fillRect(0, 0, 512, 128);
  trc.fillStyle = '#f8fafc';
  trc.fillRect(0, 36, 512, 48);
  trc.fillStyle = '#f97316';
  trc.fillRect(0, 84, 512, 14);
  for (let wx = 26; wx < 480; wx += 44) {
    trc.fillStyle = '#0f172a';
    trc.fillRect(wx, 44, 28, 28);
    trc.fillStyle = '#fef08a';
    trc.fillRect(wx + 4, 48, 20, 18);
  }
  const trainCoach = reg(finalizeTexture(trainCanvas, aniso));
  trainCoach.wrapS = THREE.ClampToEdgeWrapping;
  trainCoach.wrapT = THREE.ClampToEdgeWrapping;

  const mkBlossomCanopy = (palette: string[]) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 145; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.pow(Math.random(), 0.55) * 96;
      const lx = 128 + Math.cos(ang) * rad;
      const ly = 128 + Math.sin(ang) * rad;
      const lr = 10 + Math.random() * 14;
      ctx.fillStyle = palette[i % palette.length];
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(Math.random() * Math.PI);
      ctx.beginPath();
      ctx.ellipse(0, 0, lr * 1.1, lr * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const tex = reg(finalizeTexture(c, aniso));
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };
  const sakuraBlossomTex = mkBlossomCanopy(['#f9a8d4', '#f472b6', '#fbcfe8', '#ec4899', '#fdf2f8']);
  const autumnCanopyTex = mkBlossomCanopy(['#f59e0b', '#ea580c', '#dc2626', '#fbbf24', '#b45309']);

  const mkParticleSprite = (draw: (ctx: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 64, 64);
    draw(ctx);
    const tex = reg(finalizeTexture(c, aniso));
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };
  const snowSprite = mkParticleSprite((ctx) => {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.5, 'rgba(226,232,240,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });
  const leafSprite = mkParticleSprite((ctx) => {
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.moveTo(32, 6);
    ctx.quadraticCurveTo(54, 24, 32, 58);
    ctx.quadraticCurveTo(10, 24, 32, 6);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(32, 12);
    ctx.lineTo(32, 54);
    ctx.stroke();
  });
  const sakuraSprite = mkParticleSprite((ctx) => {
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.moveTo(32, 10);
    ctx.bezierCurveTo(50, 14, 52, 42, 32, 54);
    ctx.bezierCurveTo(12, 42, 14, 14, 32, 10);
    ctx.fill();
    ctx.fillStyle = '#fdf2f8';
    ctx.beginPath();
    ctx.arc(32, 36, 7, 0, Math.PI * 2);
    ctx.fill();
  });

  return {
    asphaltNH,
    asphaltSH,
    asphaltDistrict,
    asphaltMarket,
    asphaltBump,
    asphaltNormal,
    asphaltRoughness,
    terrainFields,
    terrainJungle,
    terrainDesert,
    terrainSnow,
    terrainBeach,
    terrainTea,
    terrainPaddy,
    terrainCity,
    terrainNormal,
    terrainRoughness,
    riverWater,
    oceanWater,
    waterNormal,
    stoneNormal,
    snowPeakTex,
    foliageLeafTex,
    pineNeedleTex,
    palmFrondTex,
    grassTuftTex,
    sakuraBlossomTex,
    autumnCanopyTex,
    snowSprite,
    leafSprite,
    sakuraSprite,
    headlightSpreadTex,
    vehicleLightSpreadTex,
    taillightRoadGlowTex,
    streetlampPoolTex,
    medianBarrier,
    busBody,
    busRear,
    truckTailgate,
    nhGantrySign,
    airportGantrySign,
    heritageSign,
    nhMilestoneStone,
    accidentProneSign,
    speedLimitSign,
    curveSign,
    slipperySign,
    directionSign,
    dhabaSign,
    fuelSign,
    billboardA,
    billboardB,
    ledBillboardWideA,
    ledBillboardWideB,
    ledBillboardVertA,
    ledBillboardVertB,
    airportRunwayTex,
    metroFacade,
    templeStone,
    containerTex,
    trainCoach,
    marketAwningA,
    marketAwningB,
    contactShadow,
    cockpitCanvas,
    cockpitTexture,
    updateCockpitDash,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
