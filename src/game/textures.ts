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
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface MaterialLibrary {
  redBrick: THREE.MeshStandardMaterial;
  redBrickDark: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  creamStone: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  grassAlt: THREE.MeshStandardMaterial;
  cricketTurf: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  roadStripe: THREE.MeshStandardMaterial;
  windowGlass: THREE.MeshPhysicalMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  water: THREE.MeshPhysicalMaterial;
  marbleWhite: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  foliageLight: THREE.MeshStandardMaterial;
  foliageDark: THREE.MeshStandardMaterial;
  foliageCypress: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
  solarPanel: THREE.MeshStandardMaterial;
  pitchClay: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  lanternEmissive: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  bluePool: THREE.MeshStandardMaterial;
  courtBlue: THREE.MeshStandardMaterial;
  courtClay: THREE.MeshStandardMaterial;
  awningRed: THREE.MeshStandardMaterial;
  awningAmber: THREE.MeshStandardMaterial;
  awningTeal: THREE.MeshStandardMaterial;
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

  // 1. Classic LUMS Habib Fida Ali Red Brick
  const [brickC, bCtx] = makeCanvas(64);
  bCtx.fillStyle = '#c5b8ac'; // mortar
  bCtx.fillRect(0, 0, 64, 64);
  const brickPalette = ['#a23b2c', '#963426', '#ad4534', '#8e3024', '#b44c38'];
  for (let row = 0; row < 8; row++) {
    const offset = row % 2 === 0 ? 0 : 8;
    for (let col = -1; col < 5; col++) {
      const idx = Math.floor(hash(col + 10, row * 3) * brickPalette.length);
      bCtx.fillStyle = brickPalette[idx];
      bCtx.fillRect(col * 16 + offset + 1, row * 8 + 1, 14, 6);
      // slight sunlit top pixel edge
      bCtx.fillStyle = 'rgba(255,220,200,0.12)';
      bCtx.fillRect(col * 16 + offset + 1, row * 8 + 1, 14, 1);
      // slight shadow bottom edge
      bCtx.fillStyle = 'rgba(30,10,5,0.16)';
      bCtx.fillRect(col * 16 + offset + 1, row * 8 + 6, 14, 1);
    }
  }
  const brickTex = trackTex(finalizeTexture(brickC, 2, 2, maxAnisotropy));

  // Darker brick variant for plinths & trim
  const brickDarkTex = trackTex(brickTex.clone());
  brickDarkTex.needsUpdate = true;

  // 2. Exposed Board-Formed Concrete
  const [concC, cCtx] = makeCanvas(64);
  cCtx.fillStyle = '#c7c3ba';
  cCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const v = (hash(x, y) - 0.5) * 18;
      const g = Math.floor(197 + v);
      cCtx.fillStyle = `rgb(${g}, ${g - 3}, ${g - 10})`;
      cCtx.fillRect(x, y, 2, 2);
    }
  }
  cCtx.fillStyle = 'rgba(85,82,76,0.22)';
  cCtx.fillRect(0, 31, 64, 1);
  cCtx.fillRect(31, 0, 1, 64);
  cCtx.fillRect(6, 14, 2, 2);
  cCtx.fillRect(54, 14, 2, 2);
  cCtx.fillRect(6, 46, 2, 2);
  cCtx.fillRect(54, 46, 2, 2);
  const concreteTex = trackTex(finalizeTexture(concC, 2, 2, maxAnisotropy));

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

  // 4. Voxel Grass Lawn
  const [grassC, gCtx] = makeCanvas(64);
  const gPalette = ['#5e9545', '#558c3e', '#669d4c', '#4f8239', '#6ba350'];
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
      const g = Math.floor((stripe ? 156 : 138) + jitter);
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

  // 7. Recessed Window Grid (Classic Minecraft glass curtain)
  const [winC, wCtx] = makeCanvas(64);
  wCtx.fillStyle = '#334155'; // dark aluminum mullion frame
  wCtx.fillRect(0, 0, 64, 64);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const gx = c * 32 + 3;
      const gy = r * 32 + 3;
      const grad = wCtx.createLinearGradient(gx, gy, gx + 26, gy + 26);
      grad.addColorStop(0, '#5a99b8');
      grad.addColorStop(0.5, '#3b7491');
      grad.addColorStop(1, '#264f69');
      wCtx.fillStyle = grad;
      wCtx.fillRect(gx, gy, 26, 26);
      // crisp diagonal reflection pixel
      wCtx.fillStyle = 'rgba(224,242,254,0.35)';
      wCtx.fillRect(gx + 3, gy + 3, 6, 3);
      wCtx.fillRect(gx + 3, gy + 6, 3, 6);
    }
  }
  const windowTex = trackTex(finalizeTexture(winC, 1, 1, maxAnisotropy));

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
  const fPal = ['#3d7a36', '#4a8c3f', '#34692e', '#569c48', '#2d5c28'];
  for (let y = 0; y < 32; y += 4) {
    for (let x = 0; x < 32; x += 4) {
      fCtx.fillStyle = fPal[Math.floor(hash(x + 9, y + 2) * fPal.length)];
      fCtx.fillRect(x, y, 4, 4);
    }
  }
  const foliageTex = trackTex(finalizeTexture(folC, 1, 1, maxAnisotropy));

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
    new THREE.MeshStandardMaterial({
      map: brickTex,
      roughness: 0.9,
      metalness: 0.02,
    }),
  );
  const redBrickDark = trackMat(
    new THREE.MeshStandardMaterial({
      map: brickDarkTex,
      color: new THREE.Color('#c88b82'),
      roughness: 0.92,
      metalness: 0.04,
    }),
  );
  const concrete = trackMat(
    new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.86,
      metalness: 0.05,
    }),
  );
  const creamStone = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6dcc8,
      roughness: 0.82,
      metalness: 0.03,
    }),
  );
  const terracotta = trackMat(
    new THREE.MeshStandardMaterial({
      map: terracottaTex,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const grass = trackMat(
    new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.96,
      metalness: 0,
    }),
  );
  const grassAlt = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4f893b,
      roughness: 0.95,
      metalness: 0,
    }),
  );
  const cricketTurf = trackMat(
    new THREE.MeshStandardMaterial({
      map: turfTex,
      roughness: 0.94,
      metalness: 0,
    }),
  );
  const asphalt = trackMat(
    new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.92,
      metalness: 0.04,
    }),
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
    new THREE.MeshPhysicalMaterial({
      map: windowTex,
      roughness: 0.14,
      metalness: 0.35,
      reflectivity: 0.9,
      clearcoat: 0.85,
      clearcoatRoughness: 0.15,
    }),
  );
  const windowGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x90c8df,
      emissive: new THREE.Color(0xffb85c),
      emissiveIntensity: 0.05,
      roughness: 0.18,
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
    new THREE.MeshStandardMaterial({
      color: 0xf5f2eb,
      roughness: 0.35,
      metalness: 0.06,
    }),
  );
  const wood = trackMat(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.85,
      metalness: 0.02,
    }),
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
    new THREE.MeshStandardMaterial({
      color: 0x2d5e37,
      roughness: 0.92,
      metalness: 0,
    }),
  );
  const trunk = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b4a2f,
      roughness: 0.95,
      metalness: 0,
    }),
  );
  const solarPanel = trackMat(
    new THREE.MeshStandardMaterial({
      map: solarTex,
      roughness: 0.24,
      metalness: 0.55,
    }),
  );
  const pitchClay = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc8aa74,
      roughness: 0.94,
      metalness: 0,
    }),
  );
  const gold = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf5b82e,
      roughness: 0.25,
      metalness: 0.88,
    }),
  );
  const lanternEmissive = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe49a,
      emissive: new THREE.Color(0xff9d2e),
      emissiveIntensity: 0.8,
      roughness: 0.3,
      metalness: 0.1,
    }),
  );
  const darkSteel = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x293548,
      roughness: 0.42,
      metalness: 0.78,
    }),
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
    new THREE.MeshStandardMaterial({
      color: 0x1d4e89,
      roughness: 0.85,
      metalness: 0.02,
    }),
  );
  const courtClay = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbe5a3c,
      roughness: 0.88,
      metalness: 0.02,
    }),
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

  return {
    redBrick,
    redBrickDark,
    concrete,
    creamStone,
    terracotta,
    grass,
    grassAlt,
    cricketTurf,
    asphalt,
    roadStripe,
    windowGlass,
    windowGlow,
    water,
    marbleWhite,
    wood,
    foliageLight,
    foliageDark,
    foliageCypress,
    trunk,
    solarPanel,
    pitchClay,
    gold,
    lanternEmissive,
    darkSteel,
    bluePool,
    courtBlue,
    courtClay,
    awningRed,
    awningAmber,
    awningTeal,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
