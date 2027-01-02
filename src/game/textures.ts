import * as THREE from 'three';

function hash(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function makeCanvas(size = 64): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = Math.max(1, Math.min(4, maxAnisotropy));
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface MaterialLibrary {
  redBrick: THREE.MeshStandardMaterial;
  redBrickDark: THREE.MeshStandardMaterial;
  redBrickIvy: THREE.MeshStandardMaterial;
  ivyDense: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  limestone: THREE.MeshStandardMaterial;
  blackGranite: THREE.MeshStandardMaterial;
  creamStone: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  plazaPaver: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  grassAlt: THREE.MeshStandardMaterial;
  cricketTurf: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  roadStripe: THREE.MeshStandardMaterial;
  windowGlass: THREE.MeshStandardMaterial;
  windowDark: THREE.MeshStandardMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  water: THREE.MeshPhysicalMaterial;
  marbleWhite: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  benchTeal: THREE.MeshStandardMaterial;
  foliageLight: THREE.MeshStandardMaterial;
  foliageDark: THREE.MeshStandardMaterial;
  foliageCypress: THREE.MeshStandardMaterial;
  hedgeGreen: THREE.MeshStandardMaterial;
  flowerRed: THREE.MeshStandardMaterial;
  flowerPink: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
  solarPanel: THREE.MeshStandardMaterial;
  pitchClay: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  brassLettering: THREE.MeshStandardMaterial;
  lanternEmissive: THREE.MeshStandardMaterial;
  portalGlow: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  bluePool: THREE.MeshPhysicalMaterial;
  courtBlue: THREE.MeshStandardMaterial;
  courtClay: THREE.MeshStandardMaterial;
  awningRed: THREE.MeshStandardMaterial;
  awningAmber: THREE.MeshStandardMaterial;
  awningTeal: THREE.MeshStandardMaterial;
  roofBrown: THREE.MeshStandardMaterial;
  roofGreen: THREE.MeshStandardMaterial;
  foliageTinted: THREE.MeshStandardMaterial;
  blossomCluster: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createVoxelMaterialLibrary(maxAnisotropy: number): MaterialLibrary {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const trackTex = (t: THREE.Texture) => {
    textures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // 1. Classic LUMS Habib Fida Ali Warm Terracotta-Red Brick
  const [brickC, bCtx] = makeCanvas(64);
  bCtx.fillStyle = '#d1beae'; // subtle warm mortar
  bCtx.fillRect(0, 0, 64, 64);
  const brickPalette = ['#b8543d', '#ab4934', '#c15d44', '#a0422f', '#c6674c', '#b24e38'];
  for (let row = 0; row < 10; row++) {
    const h = 6;
    const y = Math.floor(row * 6.4);
    const offset = row % 2 === 0 ? 0 : 8;
    for (let col = -1; col < 5; col++) {
      const idx = Math.floor(hash(col + 10, row * 3) * brickPalette.length);
      bCtx.fillStyle = brickPalette[idx];
      bCtx.fillRect(col * 16 + offset + 1, y + 1, 14, h - 1);
      bCtx.fillStyle = 'rgba(255,226,200,0.14)';
      bCtx.fillRect(col * 16 + offset + 1, y + 1, 14, 1);
      bCtx.fillStyle = 'rgba(42,14,6,0.16)';
      bCtx.fillRect(col * 16 + offset + 1, y + h - 1, 14, 1);
    }
  }
  const brickTex = trackTex(finalizeTexture(brickC, 2, 2, maxAnisotropy));

  // Darker brick variant for plinths, cornices & parapets
  const brickDarkTex = trackTex(brickTex.clone());
  brickDarkTex.needsUpdate = true;

  // 1b. Lush Creeping-Fig Ivy-Covered Red Brick (iconic LUMS look!)
  const [ivyBrickC, ibCtx] = makeCanvas(64);
  ibCtx.drawImage(brickC, 0, 0);
  const ivyPalette = ['#2d5e27', '#3a7531', '#488839', '#234c1e', '#559942', '#356c2d'];
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      // Dense creeping coverage with tiny glimpses of brick peeking through
      const r = hash(x * 1.3 + 5, y * 1.7 + 9);
      if (r > 0.14) {
        const idx = Math.floor(hash(x * 3.1, y * 2.3) * ivyPalette.length);
        ibCtx.fillStyle = ivyPalette[idx];
        ibCtx.fillRect(x, y, 2, 2);
      }
      if (r > 0.78) {
        ibCtx.fillStyle = 'rgba(130, 200, 95, 0.35)';
        ibCtx.fillRect(x, y, 1, 1);
      }
    }
  }
  const ivyBrickTex = trackTex(finalizeTexture(ivyBrickC, 2, 2, maxAnisotropy));

  // 1c. Pure Dense Climbing Ivy Mat (for wrapping lower stories & trim)
  const [ivyC, ivCtx] = makeCanvas(64);
  ivCtx.fillStyle = '#244d1f';
  ivCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const idx = Math.floor(hash(x * 5, y * 7) * ivyPalette.length);
      ivCtx.fillStyle = ivyPalette[idx];
      ivCtx.fillRect(x, y, 2, 2);
      if (hash(x + 11, y + 19) > 0.72) {
        ivCtx.fillStyle = '#62a84a';
        ivCtx.fillRect(x, y, 1, 1);
      }
    }
  }
  const ivyTex = trackTex(finalizeTexture(ivyC, 2, 2, maxAnisotropy));

  // 2. Exposed Board-Formed Concrete
  const [concC, cCtx] = makeCanvas(64);
  cCtx.fillStyle = '#c9c4ba';
  cCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const v = (hash(x, y) - 0.5) * 16;
      const g = Math.floor(200 + v);
      cCtx.fillStyle = `rgb(${g}, ${g - 3}, ${g - 10})`;
      cCtx.fillRect(x, y, 2, 2);
    }
  }
  cCtx.fillStyle = 'rgba(85,82,76,0.18)';
  cCtx.fillRect(0, 31, 64, 1);
  cCtx.fillRect(31, 0, 1, 64);
  const concreteTex = trackTex(finalizeTexture(concC, 2, 2, maxAnisotropy));

  // 2b. Monumental Cream-White Limestone Ashlar (for SSE facade & colonnade!)
  const [limeC, lCtx] = makeCanvas(64);
  lCtx.fillStyle = '#ece6d8';
  lCtx.fillRect(0, 0, 64, 64);
  for (let row = 0; row < 4; row++) {
    const off = (row % 2) * 16;
    for (let col = -1; col < 3; col++) {
      const tone = 228 + Math.floor((hash(col + 8, row * 5) - 0.5) * 14);
      lCtx.fillStyle = `rgb(${tone}, ${tone - 5}, ${tone - 16})`;
      lCtx.fillRect(col * 32 + off + 1, row * 16 + 1, 30, 14);
    }
  }
  lCtx.fillStyle = 'rgba(130, 120, 102, 0.28)';
  for (let row = 0; row < 4; row++) lCtx.fillRect(0, row * 16, 64, 1);
  const limestoneTex = trackTex(finalizeTexture(limeC, 2, 2, maxAnisotropy));

  // 3. Terracotta Courtyard Paver
  const [pavC, pCtx] = makeCanvas(64);
  pCtx.fillStyle = '#8e5a44';
  pCtx.fillRect(0, 0, 64, 64);
  const paverCols = ['#bf7253', '#b8684b', '#c67d5d', '#b06043'];
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      pCtx.fillStyle = paverCols[Math.floor(hash(x * 7, y * 13) * paverCols.length)];
      const ox = (y % 2) * 8;
      pCtx.fillRect((x * 16 + ox) % 64, y * 16 + 1, 14, 14);
      pCtx.fillRect(((x * 16 + ox) % 64) - 64, y * 16 + 1, 14, 14);
    }
  }
  const terracottaTex = trackTex(finalizeTexture(pavC, 1, 1, maxAnisotropy));

  // 3b. Pale Grey/Beige Interlocking Plaza Pavers (seen at SSE & SAHSOL!)
  const [plazaC, plCtx] = makeCanvas(64);
  plCtx.fillStyle = '#9ca3af';
  plCtx.fillRect(0, 0, 64, 64);
  const plCols = ['#d4cfc4', '#ccc6ba', '#dad5ca', '#c5bfb2'];
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      plCtx.fillStyle = plCols[Math.floor(hash(x * 3, y * 9) * plCols.length)];
      const ox = (y % 2) * 8;
      plCtx.fillRect((x * 16 + ox) % 64, y * 16 + 1, 14, 14);
      plCtx.fillRect(((x * 16 + ox) % 64) - 64, y * 16 + 1, 14, 14);
    }
  }
  const plazaTex = trackTex(finalizeTexture(plazaC, 2, 2, maxAnisotropy));

  // 4. Manicured LUMS Voxel Grass Lawn (vibrant sunlit emerald green!)
  const [grassC, gCtx] = makeCanvas(64);
  const gPalette = ['#5e9d40', '#549238', '#68a648', '#4e8934', '#6ead4d'];
  for (let y = 0; y < 64; y += 4) {
    for (let x = 0; x < 64; x += 4) {
      gCtx.fillStyle = gPalette[Math.floor(hash(x + 3, y + 7) * gPalette.length)];
      gCtx.fillRect(x, y, 4, 4);
    }
  }
  const grassTex = trackTex(finalizeTexture(grassC, 24, 24, maxAnisotropy));

  // 5. Striped Cricket Ground Turf
  const [turfC, tCtx] = makeCanvas(64);
  for (let x = 0; x < 64; x += 4) {
    const stripe = Math.floor(x / 16) % 2 === 0;
    for (let y = 0; y < 64; y += 4) {
      const jitter = (hash(x, y) - 0.5) * 14;
      const r = Math.floor((stripe ? 86 : 70) + jitter);
      const g = Math.floor((stripe ? 158 : 138) + jitter);
      const b = Math.floor((stripe ? 64 : 52) + jitter);
      tCtx.fillStyle = `rgb(${r},${g},${b})`;
      tCtx.fillRect(x, y, 4, 4);
    }
  }
  const turfTex = trackTex(finalizeTexture(turfC, 8, 8, maxAnisotropy));

  // 6. Asphalt Road
  const [aspC, aCtx] = makeCanvas(64);
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const v = Math.floor(54 + (hash(x * 3, y * 5) - 0.5) * 16);
      aCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
      aCtx.fillRect(x, y, 2, 2);
    }
  }
  const asphaltTex = trackTex(finalizeTexture(aspC, 1, 1, maxAnisotropy));

  // 7. Recessed Glass Window Grid (cyan tint for skylights/atrium)
  const [winC, wCtx] = makeCanvas(64);
  wCtx.fillStyle = '#2d3748';
  wCtx.fillRect(0, 0, 64, 64);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const gx = c * 32 + 3;
      const gy = r * 32 + 3;
      const grad = wCtx.createLinearGradient(gx, gy, gx + 26, gy + 26);
      grad.addColorStop(0, '#4f8da8');
      grad.addColorStop(0.5, '#2f5f7a');
      grad.addColorStop(1, '#1e3a4c');
      wCtx.fillStyle = grad;
      wCtx.fillRect(gx, gy, 26, 26);
      wCtx.fillStyle = 'rgba(224,242,254,0.28)';
      wCtx.fillRect(gx + 3, gy + 3, 6, 3);
      wCtx.fillRect(gx + 3, gy + 6, 3, 6);
    }
  }
  const windowTex = trackTex(finalizeTexture(winC, 1, 1, maxAnisotropy));

  // 7b. Authentic Dark Bronze/Charcoal Mullioned Window (matches all 8 LUMS photos!)
  const [dwinC, dwCtx] = makeCanvas(64);
  dwCtx.fillStyle = '#1f1c19'; // dark bronze outer frame
  dwCtx.fillRect(0, 0, 64, 64);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 2; c++) {
      const gx = c * 30 + 4;
      const gy = r * 20 + 4;
      const grad = dwCtx.createLinearGradient(gx, gy, gx + 24, gy + 15);
      grad.addColorStop(0, '#3a424c');
      grad.addColorStop(0.5, '#222830');
      grad.addColorStop(1, '#151920');
      dwCtx.fillStyle = grad;
      dwCtx.fillRect(gx, gy, 24, 15);
      dwCtx.fillStyle = 'rgba(210, 225, 240, 0.16)';
      dwCtx.fillRect(gx + 2, gy + 2, 5, 2);
    }
  }
  const darkWindowTex = trackTex(finalizeTexture(dwinC, 1, 1, maxAnisotropy));

  // 8. Wood planks
  const [woodC, wdCtx] = makeCanvas(64);
  for (let row = 0; row < 4; row++) {
    const shade = row % 2 === 0 ? '#8e6238' : '#7d542f';
    wdCtx.fillStyle = shade;
    wdCtx.fillRect(0, row * 16, 64, 15);
    wdCtx.fillStyle = '#5c3b1e';
    wdCtx.fillRect(0, row * 16 + 15, 64, 1);
    for (let x = 0; x < 64; x += 4) {
      if (hash(x, row * 11) > 0.7) {
        wdCtx.fillStyle = 'rgba(40,22,8,0.22)';
        wdCtx.fillRect(x, row * 16 + 4, 8, 2);
      }
    }
  }
  const woodTex = trackTex(finalizeTexture(woodC, 1, 1, maxAnisotropy));

  // 9. Foliage pixel pattern
  const [folC, fCtx] = makeCanvas(32);
  const fPal = ['#3b7d31', '#4a8e3d', '#316a29', '#579e47', '#295b23'];
  for (let y = 0; y < 32; y += 4) {
    for (let x = 0; x < 32; x += 4) {
      fCtx.fillStyle = fPal[Math.floor(hash(x + 9, y + 2) * fPal.length)];
      fCtx.fillRect(x, y, 4, 4);
    }
  }
  const foliageTex = trackTex(finalizeTexture(folC, 1, 1, maxAnisotropy));

  // 9b. Neutral grayscale leaf-dither texture (lets instanceColor tint vibrant greens & flowers cleanly!)
  const [leafTintC, ltCtx] = makeCanvas(32);
  const ltPal = ['#d6d6d6', '#e8e8e8', '#c6c6c6', '#f4f4f4', '#bebebe'];
  for (let y = 0; y < 32; y += 4) {
    for (let x = 0; x < 32; x += 4) {
      ltCtx.fillStyle = ltPal[Math.floor(hash(x + 17, y + 5) * ltPal.length)];
      ltCtx.fillRect(x, y, 4, 4);
    }
  }
  const leafTintTex = trackTex(finalizeTexture(leafTintC, 1, 1, maxAnisotropy));

  // 9c. Matte Architectural Brown Roof & Green Sports Roof textures
  const [rBrownC, rbCtx] = makeCanvas(64);
  const rbPal = ['#6e462b', '#633e25', '#784e31', '#5a3821'];
  for (let y = 0; y < 64; y += 4) {
    for (let x = 0; x < 64; x += 4) {
      rbCtx.fillStyle = rbPal[Math.floor(hash(x + 4, y + 13) * rbPal.length)];
      rbCtx.fillRect(x, y, 4, 4);
    }
  }
  const roofBrownTex = trackTex(finalizeTexture(rBrownC, 2, 2, maxAnisotropy));

  const [rGreenC, rgCtx] = makeCanvas(64);
  const rgPal = ['#1f6e44', '#1b633c', '#25794c', '#185936'];
  for (let y = 0; y < 64; y += 4) {
    for (let x = 0; x < 64; x += 4) {
      rgCtx.fillStyle = rgPal[Math.floor(hash(x + 11, y + 3) * rgPal.length)];
      rgCtx.fillRect(x, y, 4, 4);
    }
  }
  const roofGreenTex = trackTex(finalizeTexture(rGreenC, 2, 2, maxAnisotropy));

  // 10. Solar Panel grid
  const [solC, sCtx] = makeCanvas(64);
  sCtx.fillStyle = '#cbd5e1';
  sCtx.fillRect(0, 0, 64, 64);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      sCtx.fillStyle = (r + c) % 2 === 0 ? '#172554' : '#1e3a8a';
      sCtx.fillRect(c * 16 + 1, r * 16 + 1, 14, 14);
    }
  }
  const solarTex = trackTex(finalizeTexture(solC, 1, 1, maxAnisotropy));

  const redBrick = trackMat(
    new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88, metalness: 0.02 }),
  );
  const redBrickDark = trackMat(
    new THREE.MeshStandardMaterial({
      map: brickDarkTex,
      color: new THREE.Color('#c28779'),
      roughness: 0.9,
      metalness: 0.03,
    }),
  );
  const redBrickIvy = trackMat(
    new THREE.MeshStandardMaterial({ map: ivyBrickTex, roughness: 0.92, metalness: 0.01 }),
  );
  const ivyDense = trackMat(
    new THREE.MeshStandardMaterial({ map: ivyTex, roughness: 0.94, metalness: 0 }),
  );
  const concrete = trackMat(
    new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.85, metalness: 0.04 }),
  );
  const limestone = trackMat(
    new THREE.MeshStandardMaterial({ map: limestoneTex, roughness: 0.78, metalness: 0.03 }),
  );
  const blackGranite = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e2126, roughness: 0.25, metalness: 0.45 }),
  );
  const creamStone = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.82, metalness: 0.03 }),
  );
  const terracotta = trackMat(
    new THREE.MeshStandardMaterial({ map: terracottaTex, roughness: 0.88, metalness: 0.02 }),
  );
  const plazaPaver = trackMat(
    new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.86, metalness: 0.02 }),
  );
  const grass = trackMat(
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96, metalness: 0 }),
  );
  const grassAlt = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4f893b, roughness: 0.95, metalness: 0 }),
  );
  const cricketTurf = trackMat(
    new THREE.MeshStandardMaterial({ map: turfTex, roughness: 0.94, metalness: 0 }),
  );
  const asphalt = trackMat(
    new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.92, metalness: 0.04 }),
  );
  const roadStripe = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.8,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const windowGlass = trackMat(
    new THREE.MeshStandardMaterial({
      map: windowTex,
      roughness: 0.14,
      metalness: 0.55,
    }),
  );
  const windowDark = trackMat(
    new THREE.MeshStandardMaterial({
      map: darkWindowTex,
      roughness: 0.16,
      metalness: 0.5,
    }),
  );
  const windowGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4f6170,
      emissive: new THREE.Color(0xffb85c),
      emissiveIntensity: 0.08,
      roughness: 0.22,
      metalness: 0.25,
    }),
  );
  const water = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1ea3c4,
      roughness: 0.12,
      metalness: 0.15,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    }),
  );
  const marbleWhite = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf5f2eb, roughness: 0.35, metalness: 0.06 }),
  );
  const wood = trackMat(
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85, metalness: 0.02 }),
  );
  const benchTeal = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x155d52, roughness: 0.65, metalness: 0.12 }),
  );
  const foliageLight = trackMat(
    new THREE.MeshStandardMaterial({
      map: foliageTex,
      color: 0xcff0b8,
      roughness: 0.9,
      metalness: 0,
    }),
  );
  const foliageDark = trackMat(
    new THREE.MeshStandardMaterial({
      map: foliageTex,
      color: 0x8abf7a,
      roughness: 0.92,
      metalness: 0,
    }),
  );
  const foliageCypress = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2d5e37, roughness: 0.92, metalness: 0 }),
  );
  const hedgeGreen = trackMat(
    new THREE.MeshStandardMaterial({
      map: ivyTex,
      color: 0xaad996,
      roughness: 0.95,
      metalness: 0,
    }),
  );
  const flowerRed = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc92a3e, roughness: 0.88, metalness: 0 }),
  );
  const flowerPink = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc22575, roughness: 0.88, metalness: 0 }),
  );
  const trunk = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.95, metalness: 0 }),
  );
  const solarPanel = trackMat(
    new THREE.MeshStandardMaterial({ map: solarTex, roughness: 0.24, metalness: 0.55 }),
  );
  const pitchClay = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc8aa74, roughness: 0.94, metalness: 0 }),
  );
  const gold = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.25, metalness: 0.88 }),
  );
  const brassLettering = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc9a054, roughness: 0.3, metalness: 0.72 }),
  );
  const lanternEmissive = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe49a,
      emissive: new THREE.Color(0xff9d2e),
      emissiveIntensity: 0.85,
      roughness: 0.3,
      metalness: 0.1,
    }),
  );
  const portalGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: new THREE.Color(0xffa938),
      emissiveIntensity: 1.15,
      roughness: 0.4,
    }),
  );
  const darkSteel = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x263142, roughness: 0.42, metalness: 0.78 }),
  );
  const bluePool = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x06b6d4,
      roughness: 0.1,
      metalness: 0.1,
      clearcoat: 1,
    }),
  );
  const courtBlue = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1d4e89, roughness: 0.85, metalness: 0.02 }),
  );
  const courtClay = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xbe5a3c, roughness: 0.88, metalness: 0.02 }),
  );
  const awningRed = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.78, metalness: 0 }),
  );
  const awningAmber = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.78, metalness: 0 }),
  );
  const awningTeal = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.78, metalness: 0 }),
  );
  const roofBrown = trackMat(
    new THREE.MeshStandardMaterial({ map: roofBrownTex, roughness: 0.9, metalness: 0.04 }),
  );
  const roofGreen = trackMat(
    new THREE.MeshStandardMaterial({ map: roofGreenTex, roughness: 0.76, metalness: 0.1 }),
  );
  const foliageTinted = trackMat(
    new THREE.MeshStandardMaterial({
      map: leafTintTex,
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0,
    }),
  );
  const blossomCluster = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.8,
      metalness: 0,
    }),
  );

  return {
    redBrick,
    redBrickDark,
    redBrickIvy,
    ivyDense,
    concrete,
    limestone,
    blackGranite,
    creamStone,
    terracotta,
    plazaPaver,
    grass,
    grassAlt,
    cricketTurf,
    asphalt,
    roadStripe,
    windowGlass,
    windowDark,
    windowGlow,
    water,
    marbleWhite,
    wood,
    benchTeal,
    foliageLight,
    foliageDark,
    foliageCypress,
    hedgeGreen,
    flowerRed,
    flowerPink,
    trunk,
    solarPanel,
    pitchClay,
    gold,
    brassLettering,
    lanternEmissive,
    portalGlow,
    darkSteel,
    bluePool,
    courtBlue,
    courtClay,
    awningRed,
    awningAmber,
    awningTeal,
    roofBrown,
    roofGreen,
    foliageTinted,
    blossomCluster,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
