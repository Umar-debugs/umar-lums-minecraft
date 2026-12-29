import * as THREE from 'three';
import type { MaterialLibrary } from './textures.ts';
import { LANDMARKS } from './campusData.ts';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
}

export interface CampusBuildResult {
  group: THREE.Group;
  colliders: ColliderBox[];
  lanternLights: THREE.Mesh[];
  waterMeshes: THREE.Mesh[];
  landmarkBeacons: Map<string, THREE.Group>;
  flagMeshes: THREE.Mesh[];
  dispose: () => void;
}

function makeSignTexture(title: string, subtitle?: string, bg = '#8c2f23'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f5e6d3';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, subtitle ? 50 : 66);

  if (subtitle) {
    ctx.fillStyle = '#fde68a';
    ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(subtitle, 256, 94);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildLumsCampus(mats: MaterialLibrary): CampusBuildResult {
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const lanternLights: THREE.Mesh[] = [];
  const waterMeshes: THREE.Mesh[] = [];
  const flagMeshes: THREE.Mesh[] = [];
  const landmarkBeacons = new Map<string, THREE.Group>();
  const geometries: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];
  const extraTextures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const unitBox = trackGeo(new THREE.BoxGeometry(1, 1, 1));

  function addBox(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    options?: {
      castShadow?: boolean;
      receiveShadow?: boolean;
      collide?: boolean;
      worldOffsetX?: number;
      worldOffsetZ?: number;
    },
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(unitBox, mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = options?.castShadow ?? h >= 0.6;
    mesh.receiveShadow = options?.receiveShadow ?? true;
    parent.add(mesh);
    if (options?.collide) {
      const wx = (options.worldOffsetX ?? 0) + x;
      const wz = (options.worldOffsetZ ?? 0) + z;
      colliders.push({
        minX: wx - w / 2,
        maxX: wx + w / 2,
        minZ: wz - d / 2,
        maxZ: wz + d / 2,
        topY: y + h,
      });
    }
    return mesh;
  }

  function addSign(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    title: string,
    subtitle?: string,
    rotY = 0,
    bg = '#8c2f23',
  ) {
    const tex = makeSignTexture(title, subtitle, bg);
    extraTextures.push(tex);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.5,
      metalness: 0.05,
    });
    extraMaterials.push(mat);
    const mesh = new THREE.Mesh(unitBox, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, 0.28);
    mesh.rotation.y = rotY;
    parent.add(mesh);
  }

  // Helper: authentic LUMS modernist red-brick + concrete horizontal band block
  function addBrickWing(
    parent: THREE.Object3D,
    wx: number,
    wz: number,
    w: number,
    h: number,
    d: number,
    floors = 2,
    windowFaces: { n?: boolean; s?: boolean; e?: boolean; w?: boolean } = {
      n: true,
      s: true,
      e: true,
      w: true,
    },
    solarRoof = false,
  ) {
    const wing = new THREE.Group();
    wing.position.set(wx, 0, wz);
    parent.add(wing);

    addBox(wing, 0, 0, 0, w + 0.8, 0.45, d + 0.8, mats.concrete, { castShadow: true });
    addBox(wing, 0, 0.45, 0, w, h, d, mats.redBrick, {
      castShadow: true,
      collide: true,
      worldOffsetX: wx,
      worldOffsetZ: wz,
    });
    for (let f = 1; f <= floors; f++) {
      const bandY = 0.45 + (h / floors) * f;
      addBox(wing, 0, bandY - 0.25, 0, w + 0.45, 0.42, d + 0.45, mats.concrete);
    }
    const roofY = 0.45 + h;
    addBox(wing, 0, roofY + 0.17, -d / 2 + 0.25, w + 0.2, 0.7, 0.5, mats.redBrickDark);
    addBox(wing, 0, roofY + 0.17, d / 2 - 0.25, w + 0.2, 0.7, 0.5, mats.redBrickDark);
    addBox(wing, -w / 2 + 0.25, roofY + 0.17, 0, 0.5, 0.7, d - 0.6, mats.redBrickDark);
    addBox(wing, w / 2 - 0.25, roofY + 0.17, 0, 0.5, 0.7, d - 0.6, mats.redBrickDark);

    const addWindowRow = (axis: 'x' | 'z', side: 1 | -1, length: number, offset: number) => {
      const count = Math.max(2, Math.floor(length / 4.2));
      const spacing = length / (count + 0.4);
      for (let f = 0; f < floors; f++) {
        const wy = 0.45 + (h / floors) * (f + 0.5) - 0.9;
        const winH = Math.min(2.1, (h / floors) * 0.55);
        for (let i = 0; i < count; i++) {
          const p = -((count - 1) * spacing) / 2 + i * spacing;
          if (axis === 'x') {
            addBox(wing, p, wy, side * (offset + 0.08), 2.1, winH, 0.22, mats.windowGlass, {
              castShadow: false,
            });
            addBox(wing, p, wy + 0.08, side * (offset + 0.02), 1.85, winH - 0.2, 0.06, mats.windowGlow, {
              castShadow: false,
            });
            addBox(wing, p, wy + winH, side * (offset + 0.26), 2.45, 0.22, 0.55, mats.concrete, {
              castShadow: false,
            });
          } else {
            addBox(wing, side * (offset + 0.08), wy, p, 0.22, winH, 2.1, mats.windowGlass, {
              castShadow: false,
            });
            addBox(wing, side * (offset + 0.02), wy + 0.08, p, 0.06, winH - 0.2, 1.85, mats.windowGlow, {
              castShadow: false,
            });
            addBox(wing, side * (offset + 0.26), wy + winH, p, 0.55, 0.22, 2.45, mats.concrete, {
              castShadow: false,
            });
          }
        }
      }
    };

    if (windowFaces.n) addWindowRow('x', -1, w - 1.6, d / 2);
    if (windowFaces.s) addWindowRow('x', 1, w - 1.6, d / 2);
    if (windowFaces.w) addWindowRow('z', -1, d - 1.6, w / 2);
    if (windowFaces.e) addWindowRow('z', 1, d - 1.6, w / 2);

    if (solarRoof) {
      const cols = Math.max(1, Math.floor((w - 4) / 4.2));
      const rows = Math.max(1, Math.floor((d - 4) / 3.8));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const sx = -((cols - 1) * 4) / 2 + c * 4;
          const sz = -((rows - 1) * 3.5) / 2 + r * 3.5;
          const panel = new THREE.Mesh(unitBox, mats.solarPanel);
          panel.position.set(sx, roofY + 0.72, sz);
          panel.scale.set(3.2, 0.16, 2.2);
          panel.rotation.x = -0.22;
          wing.add(panel);
        }
      }
    } else {
      addBox(wing, -w * 0.25, roofY + 0.2, -d * 0.2, 2.6, 1.3, 2.4, mats.concrete);
    }
  }

  // 1. EXPANSIVE GROUND PLANE
  const groundGeo = trackGeo(new THREE.PlaneGeometry(420, 420));
  const ground = new THREE.Mesh(groundGeo, mats.grass);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  group.add(ground);

  const perim = 96;
  addBox(group, 0, 0, -perim, perim * 2, 2.2, 1.2, mats.redBrickDark);
  addBox(group, 0, 0, perim, perim * 2, 2.2, 1.2, mats.redBrickDark);
  addBox(group, -perim, 0, 0, 1.2, 2.2, perim * 2, mats.redBrickDark);
  addBox(group, perim, 0, 0, 1.2, 2.2, perim * 2, mats.redBrickDark);
  addBox(group, 60, 0.02, -108, 18, 0.04, 24, mats.asphalt, { castShadow: false });

  // 2. CAMPUS RING ROAD & PEDESTRIAN TERRACOTTA WALKWAYS
  const roadW = 8.5;
  addBox(group, 0, 0.03, -72, 160, 0.04, roadW, mats.asphalt, { castShadow: false });
  addBox(group, 0, 0.03, 82, 160, 0.04, roadW, mats.asphalt, { castShadow: false });
  addBox(group, -78, 0.03, 5, roadW, 0.04, 162, mats.asphalt, { castShadow: false });
  addBox(group, 82, 0.03, 5, roadW, 0.04, 162, mats.asphalt, { castShadow: false });
  addBox(group, 60, 0.03, -46, roadW, 0.04, 52, mats.asphalt, { castShadow: false });

  for (let x = -72; x <= 72; x += 8) {
    addBox(group, x, 0.072, -72, 3.6, 0.02, 0.32, mats.roadStripe, { castShadow: false });
    addBox(group, x, 0.072, 82, 3.6, 0.02, 0.32, mats.roadStripe, { castShadow: false });
  }
  for (let z = -66; z <= 76; z += 8) {
    addBox(group, -78, 0.072, z, 0.32, 0.02, 3.6, mats.roadStripe, { castShadow: false });
    addBox(group, 82, 0.072, z, 0.32, 0.02, 3.6, mats.roadStripe, { castShadow: false });
  }
  for (let i = -3; i <= 3; i++) {
    addBox(group, 60 + i * 1.1, 0.072, -55, 0.55, 0.02, 2.8, mats.roadStripe, { castShadow: false });
  }

  // Terracotta walkways
  addBox(group, 14, 0.04, -18, 92, 0.06, 6.2, mats.terracotta, { castShadow: false });
  addBox(group, 0, 0.04, 16, 8.2, 0.06, 98, mats.terracotta, { castShadow: false });
  addBox(group, -30, 0.04, 12, 54, 0.06, 5.4, mats.terracotta, { castShadow: false });
  addBox(group, 22, 0.04, -34, 34, 0.06, 16, mats.terracotta, { castShadow: false });
  addBox(group, 0, 0.04, 18, 28, 0.06, 22, mats.terracotta, { castShadow: false });
  addBox(group, 24, 0.04, 22, 24, 0.06, 22, mats.creamStone, { castShadow: false });
  addBox(group, -44, 0.04, -28, 10, 0.06, 44, mats.terracotta, { castShadow: false });
  addBox(group, -2, 0.04, 48, 86, 0.06, 5, mats.terracotta, { castShadow: false });

  // Main Gate Parking Lot
  addBox(group, 52, 0.03, -24, 26, 0.04, 18, mats.asphalt, { castShadow: false });
  for (let i = -3; i <= 3; i++) {
    addBox(group, 52 + i * 3.4, 0.072, -24, 0.16, 0.02, 10, mats.roadStripe, { castShadow: false });
  }

  // 3. MAIN ENTRANCE GATE
  const gateGroup = new THREE.Group();
  gateGroup.position.set(60, 0, -68);
  group.add(gateGroup);
  addBox(gateGroup, -9.5, 0, 0, 3.6, 8.2, 4.4, mats.redBrick, {
    collide: true,
    worldOffsetX: 60,
    worldOffsetZ: -68,
  });
  addBox(gateGroup, 9.5, 0, 0, 3.6, 8.2, 4.4, mats.redBrick, {
    collide: true,
    worldOffsetX: 60,
    worldOffsetZ: -68,
  });
  addBox(gateGroup, 0, 6.4, 0, 23, 2.2, 4.8, mats.concrete);
  addBox(gateGroup, 0, 8.6, 0, 21.6, 1.3, 4.2, mats.redBrickDark);
  addBox(gateGroup, -5.2, 0, 1.4, 2.6, 2.9, 2.8, mats.creamStone, {
    collide: true,
    worldOffsetX: 60,
    worldOffsetZ: -68,
  });
  addBox(gateGroup, -5.2, 1.4, 1.4, 2.8, 0.9, 2.2, mats.windowGlass);
  addBox(gateGroup, 5.2, 0, 1.4, 2.6, 2.9, 2.8, mats.creamStone, {
    collide: true,
    worldOffsetX: 60,
    worldOffsetZ: -68,
  });
  addBox(gateGroup, 5.2, 1.4, 1.4, 2.8, 0.9, 2.2, mats.windowGlass);
  addSign(gateGroup, 0, 7.6, -2.55, 11.5, 2.4, 'LUMS', 'SECTOR U · LAHORE', Math.PI);
  addSign(gateGroup, 0, 7.6, 2.55, 11.5, 2.4, 'LUMS', 'WELCOME TO CAMPUS', 0);

  const flagGeo = trackGeo(new THREE.BoxGeometry(2.8, 1.7, 0.14));
  const pakMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.7 });
  const lumsFlagMat = new THREE.MeshStandardMaterial({ color: 0xb44332, roughness: 0.7 });
  extraMaterials.push(pakMat, lumsFlagMat);
  [-14, 14].forEach((fx, i) => {
    addBox(gateGroup, fx, 0, -2, 0.24, 12.5, 0.24, mats.darkSteel);
    addBox(gateGroup, fx, 12.5, -2, 0.48, 0.48, 0.48, mats.gold);
    const flag = new THREE.Mesh(flagGeo, i === 0 ? pakMat : lumsFlagMat);
    flag.position.set(fx + 1.5, 11.2, -2);
    gateGroup.add(flag);
    flagMeshes.push(flag);
  });

  // 4. PDC & KHOKHA
  addBrickWing(group, 34, -48, 22, 7.8, 12, 2, { n: true, s: true, e: true, w: true }, false);
  addBox(group, 34, 3.8, -39.5, 20, 0.45, 5.2, mats.concrete);
  [-8, -3, 3, 8].forEach((px) => {
    addBox(group, 34 + px, 0, -37.5, 0.45, 3.8, 0.45, mats.darkSteel);
  });
  addSign(group, 34, 6.2, -41.7, 9, 2.0, 'PDC', 'DINING CENTRE', 0, '#92400e');
  [27, 32, 37, 42].forEach((tx, idx) => {
    addBox(group, tx, 0, -36.5, 1.8, 0.85, 1.8, mats.wood, { castShadow: false });
    addBox(group, tx, 0.85, -36.5, 0.16, 2.2, 0.16, mats.darkSteel, { castShadow: false });
    addBox(
      group,
      tx,
      2.9,
      -36.5,
      3.1,
      0.28,
      3.1,
      idx % 2 === 0 ? mats.awningRed : mats.awningAmber,
    );
  });

  const khokha = new THREE.Group();
  khokha.position.set(17, 0, -33);
  group.add(khokha);
  const stalls = [
    { x: -7, z: -4.2, awning: mats.awningAmber },
    { x: 0, z: -4.2, awning: mats.awningRed },
    { x: 7, z: -4.2, awning: mats.awningTeal },
  ];
  stalls.forEach((st) => {
    addBox(khokha, st.x, 0, st.z, 5.4, 3.6, 4.2, mats.redBrickDark, {
      collide: true,
      worldOffsetX: 17,
      worldOffsetZ: -33,
    });
    addBox(khokha, st.x, 1.0, st.z + 2.35, 5.0, 0.28, 0.85, mats.wood);
    addBox(khokha, st.x, 1.25, st.z + 2.15, 4.2, 1.5, 0.12, mats.lanternEmissive, {
      castShadow: false,
    });
    const awning = new THREE.Mesh(unitBox, st.awning);
    awning.position.set(st.x, 3.15, st.z + 2.65);
    awning.scale.set(5.8, 0.22, 2.2);
    awning.rotation.x = 0.24;
    khokha.add(awning);
  });
  [
    [-8, 3],
    [0, 3],
    [8, 3],
  ].forEach(([lx, lz]) => {
    addBox(khokha, lx, 0, lz, 0.26, 4.2, 0.26, mats.darkSteel);
    const bulb = addBox(khokha, lx, 4.2, lz, 0.72, 0.72, 0.72, mats.lanternEmissive, {
      castShadow: false,
    });
    lanternLights.push(bulb);
  });
  for (let i = -8; i <= 8; i += 2.6) {
    const orb = addBox(khokha, i, 4.05, 0.6, 0.42, 0.42, 0.42, mats.lanternEmissive, {
      castShadow: false,
    });
    lanternLights.push(orb);
  }
  addBox(khokha, 0, 4.35, 0.6, 17, 0.08, 0.08, mats.darkSteel, { castShadow: false });
  addSign(khokha, 0, 5.2, -2.0, 9.2, 2.0, 'KHOKHA', 'CHAI · SNACKS · HANGOUT', 0, '#b45309');
  [-5, 2, 7].forEach((bx) => {
    addBox(khokha, bx, 0, 1.5, 2.8, 0.55, 0.9, mats.wood, { castShadow: false });
  });

  // 5. ACADEMIC BLOCK
  addBrickWing(group, -2, -16, 36, 9.5, 9, 3, { n: true, s: true, e: true, w: true }, false);
  addBrickWing(group, -14, 0, 14, 9.5, 9, 3, { n: true, s: true, e: false, w: true }, false);
  addBrickWing(group, 12, 0, 14, 9.5, 9, 3, { n: true, s: true, e: true, w: false }, false);
  addBox(group, -1, 5.8, 0, 12.5, 3.8, 7.6, mats.redBrick);
  addBox(group, -1, 9.6, 0, 13.0, 0.45, 8.1, mats.concrete);
  addBox(group, -1, 6.4, 3.85, 9.6, 2.2, 0.25, mats.windowGlass);
  addBox(group, -1, 6.4, -3.85, 9.6, 2.2, 0.25, mats.windowGlass);
  addSign(group, -1, 8.1, -4.2, 11.2, 1.8, 'ACADEMIC BLOCK', 'HSS · SOE · LECTURES', Math.PI);
  addSign(group, -1, 8.1, 4.2, 11.2, 1.8, 'ACADEMIC BLOCK', 'CENTRAL COURTYARD', 0);

  addBox(group, -2, 0.05, -8, 22, 0.08, 6.5, mats.terracotta, { castShadow: false });
  addBox(group, -2, 0.13, -8, 6.5, 0.5, 3.5, mats.concrete);
  const acadWater = addBox(group, -2, 0.52, -8, 5.4, 0.2, 2.5, mats.water, { castShadow: false });
  waterMeshes.push(acadWater);

  // 6. GAD & BIRGIT RAUSING LIBRARY
  const lib = new THREE.Group();
  lib.position.set(0, 0, 18);
  group.add(lib);
  addBox(lib, 0, 0, 0, 20, 1.1, 16, mats.concrete, {
    collide: true,
    worldOffsetX: 0,
    worldOffsetZ: 18,
  });
  addBox(lib, 0, 0, 9.1, 11, 0.45, 2.4, mats.creamStone, { castShadow: false });
  addBox(lib, 0, 0, 10.3, 11, 0.22, 1.4, mats.creamStone, { castShadow: false });
  addBox(lib, 0, 1.1, 0, 18, 12.2, 14, mats.redBrick, {
    collide: true,
    worldOffsetX: 0,
    worldOffsetZ: 18,
  });
  addBox(lib, 0, 2.0, 7.05, 11.5, 9.8, 0.3, mats.windowGlass);
  addBox(lib, 0, 2.0, -7.05, 11.5, 9.8, 0.3, mats.windowGlass);
  for (let fx = -7.5; fx <= 7.5; fx += 2.5) {
    addBox(lib, fx, 1.1, 7.45, 0.45, 12.0, 1.1, mats.concrete);
    addBox(lib, fx, 1.1, -7.45, 0.45, 12.0, 1.1, mats.concrete);
  }
  addBox(lib, 0, 13.3, 0, 20.4, 0.9, 16.4, mats.concrete);
  addBox(lib, 0, 14.2, 0, 10.5, 1.4, 7.5, mats.windowGlass);
  addBox(lib, 0, 15.6, 0, 11.2, 0.3, 8.2, mats.darkSteel);
  addSign(lib, 0, 12.1, -7.8, 11.8, 2.0, 'RAUSING LIBRARY', 'KHALID ISHAQUE WING', Math.PI, '#0369a1');
  addSign(lib, 0, 12.1, 7.8, 11.8, 2.0, 'RAUSING LIBRARY', 'STUDY COMMONS', 0, '#0369a1');

  addBox(group, 0, 0.08, 33, 14, 0.36, 5.2, mats.concrete);
  const libPool = addBox(group, 0, 0.34, 33, 12.6, 0.16, 4.0, mats.water, { castShadow: false });
  waterMeshes.push(libPool);

  // 7. SDSB (Business School)
  addBrickWing(group, -48, -14, 22, 11.5, 11, 3, { n: true, s: true, e: true, w: true }, false);
  addBrickWing(group, -48, 2, 22, 11.5, 10, 3, { n: true, s: true, e: true, w: true }, false);
  addBox(group, -48, 0.45, -6, 18, 13.2, 9.5, mats.windowGlass, {
    collide: true,
    worldOffsetX: -48,
    worldOffsetZ: -6,
  });
  addBox(group, -48, 13.65, -6, 20.5, 0.85, 11.2, mats.concrete);
  addBox(group, -36.5, 7.2, -6, 4.2, 0.65, 10.5, mats.concrete);
  addBox(group, -35.0, 0, -10.5, 0.65, 7.2, 0.65, mats.darkSteel);
  addBox(group, -35.0, 0, -1.5, 0.65, 7.2, 0.65, mats.darkSteel);
  addSign(group, -36.2, 9.1, -6, 10.4, 2.2, 'SDSB', 'SCHOOL OF BUSINESS', Math.PI * 0.5, '#7f1d1d');

  // 8. SBASSE / SSE (Science & Engineering)
  addBrickWing(group, -42, -56, 36, 12.2, 11, 3, { n: true, s: true, e: true, w: true }, true);
  addBrickWing(group, -55, -40, 11, 10.5, 22, 3, { n: true, s: true, e: true, w: true }, true);
  addBrickWing(group, -29, -40, 11, 10.5, 22, 3, { n: true, s: true, e: true, w: true }, true);
  addBox(group, -42, 7.6, -34, 16, 3.6, 5.2, mats.windowGlass);
  addBox(group, -42, 11.2, -34, 17, 0.5, 5.8, mats.concrete);
  addBox(group, -30, 11.5, -56, 0.4, 7.5, 0.4, mats.darkSteel);
  addBox(group, -30, 19.0, -56, 0.9, 0.9, 0.9, mats.lanternEmissive, { castShadow: false });
  addSign(group, -42, 9.4, -31.2, 11.6, 2.1, 'SBASSE / SSE', 'SCIENCE & ENGINEERING', 0, '#0e7490');
  addSign(group, -49.2, 6.2, -40, 7.6, 1.5, 'KAARGAH', 'MAKERSPACE', Math.PI * 0.5, '#155e75');

  // 9. SAHSOL (Law School)
  addBrickWing(group, -28, 28, 22, 8.8, 12, 2, { n: true, s: true, e: true, w: true }, false);
  addBox(group, -28, 0, 21.2, 10, 8.2, 2.2, mats.creamStone);
  [-32, -29.5, -26.5, -24].forEach((cx) => {
    addBox(group, cx, 0, 20.1, 0.75, 7.4, 0.75, mats.marbleWhite);
  });
  const rotundaGeo = trackGeo(new THREE.CylinderGeometry(4.2, 4.6, 2.6, 8));
  const rotunda = new THREE.Mesh(rotundaGeo, mats.creamStone);
  rotunda.position.set(-28, 10.6, 28);
  rotunda.castShadow = true;
  group.add(rotunda);
  const lawDomeGeo = trackGeo(new THREE.SphereGeometry(3.9, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2));
  const lawDome = new THREE.Mesh(lawDomeGeo, mats.redBrickDark);
  lawDome.position.set(-28, 11.8, 28);
  group.add(lawDome);
  addSign(group, -28, 7.4, 19.9, 10.6, 2.0, 'SAHSOL', 'SCHOOL OF LAW', Math.PI, '#7c2d12');

  // 10. CAMPUS MOSQUE
  const mosque = new THREE.Group();
  mosque.position.set(24, 0, 22);
  group.add(mosque);
  addBox(mosque, 0, 0, 0, 20, 0.65, 18, mats.marbleWhite, { castShadow: false });
  addBox(mosque, 0, 0.65, 1, 14, 7.2, 12, mats.marbleWhite, {
    collide: true,
    worldOffsetX: 24,
    worldOffsetZ: 22,
  });
  addBox(mosque, 0, 0.65, 1, 14.3, 1.8, 12.3, mats.redBrick);
  [-4.2, -1.4, 1.4, 4.2].forEach((wx) => {
    addBox(mosque, wx, 2.8, -5.05, 1.5, 3.8, 0.25, mats.windowGlass);
  });
  const drumGeo = trackGeo(new THREE.CylinderGeometry(4.4, 4.6, 1.8, 10));
  const drum = new THREE.Mesh(drumGeo, mats.creamStone);
  drum.position.set(0, 8.75, 1);
  drum.castShadow = true;
  mosque.add(drum);
  const mDomeGeo = trackGeo(new THREE.SphereGeometry(4.3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2));
  const mDome = new THREE.Mesh(mDomeGeo, mats.marbleWhite);
  mDome.position.set(0, 9.5, 1);
  mDome.castShadow = true;
  mosque.add(mDome);
  addBox(mosque, 0, 13.7, 1, 0.22, 2.1, 0.22, mats.gold);
  addBox(mosque, 0, 15.6, 1, 0.72, 0.72, 0.22, mats.gold);
  addBox(mosque, 8.2, 0.65, -5.5, 2.6, 18.5, 2.6, mats.redBrick, {
    collide: true,
    worldOffsetX: 24,
    worldOffsetZ: 22,
  });
  addBox(mosque, 8.2, 13.5, -5.5, 3.4, 0.65, 3.4, mats.marbleWhite);
  addBox(mosque, 8.2, 19.1, -5.5, 2.2, 3.2, 2.2, mats.marbleWhite);
  const minCapGeo = trackGeo(new THREE.ConeGeometry(1.5, 2.6, 8));
  const minCap = new THREE.Mesh(minCapGeo, mats.gold);
  minCap.position.set(8.2, 23.6, -5.5);
  mosque.add(minCap);
  addBox(mosque, -2, 0.65, -7.2, 8.5, 0.35, 3.2, mats.creamStone);
  const mPool = addBox(mosque, -2, 0.92, -7.2, 7.6, 0.16, 2.4, mats.water, { castShadow: false });
  waterMeshes.push(mPool);
  addSign(mosque, 0, 6.8, -5.25, 8.6, 1.8, 'MOSQUE', 'MASJID-E-LUMS', Math.PI, '#0f766e');

  // 11. REDC
  addBrickWing(group, -58, 36, 22, 8.4, 14, 2, { n: true, s: true, e: true, w: true }, false);
  addBrickWing(group, -58, 52, 22, 6.8, 10, 2, { n: true, s: true, e: true, w: true }, false);
  addBox(group, -46.5, 0.05, 42, 8, 0.08, 16, mats.terracotta, { castShadow: false });
  addSign(group, -46.8, 6.8, 36, 8.8, 2.0, 'REDC', 'EXECUTIVE CENTRE', Math.PI * 0.5, '#713f12');

  // 12. STUDENT HOSTELS
  const hostelPositions = [
    { x: -16, z: 62, label: 'M1' },
    { x: 0, z: 62, label: 'M2' },
    { x: 16, z: 62, label: 'M3' },
    { x: -24, z: 75, label: 'F1' },
    { x: -8, z: 75, label: 'F2' },
    { x: 8, z: 75, label: 'F3' },
    { x: 24, z: 75, label: 'F4' },
  ];
  hostelPositions.forEach((h) => {
    addBrickWing(group, h.x, h.z, 12.5, 8.6, 7.6, 3, { n: true, s: true, e: false, w: false }, false);
    addBox(group, h.x, 3.2, h.z - 4.05, 10.6, 0.45, 0.35, mats.concrete, { castShadow: false });
    addBox(group, h.x, 6.1, h.z - 4.05, 10.6, 0.45, 0.35, mats.concrete, { castShadow: false });
    addSign(group, h.x, 8.1, h.z - 4.1, 4.2, 1.3, h.label, 'HOSTEL', Math.PI, '#3730a3');
  });

  // 13. SPORTS COMPLEX
  const cricketGeo = trackGeo(new THREE.CylinderGeometry(23, 23, 0.08, 32));
  const cricketOval = new THREE.Mesh(cricketGeo, mats.cricketTurf);
  cricketOval.position.set(56, 0.04, 14);
  cricketOval.receiveShadow = true;
  group.add(cricketOval);

  const ropeGeo = trackGeo(new THREE.TorusGeometry(21.4, 0.14, 6, 40));
  const rope = new THREE.Mesh(ropeGeo, mats.roadStripe);
  rope.rotation.x = Math.PI / 2;
  rope.position.set(56, 0.12, 14);
  group.add(rope);

  addBox(group, 56, 0.09, 14, 2.8, 0.06, 13.5, mats.pitchClay, { castShadow: false });
  [8.2, 19.8].forEach((wz) => {
    [-0.3, 0, 0.3].forEach((wx) => {
      addBox(group, 56 + wx, 0.15, wz, 0.1, 0.95, 0.1, mats.wood, { castShadow: false });
    });
  });

  [
    [35, -4],
    [77, -4],
    [35, 32],
    [77, 32],
  ].forEach(([fx, fz]) => {
    addBox(group, fx, 0, fz, 0.6, 18, 0.6, mats.darkSteel);
    const flood = addBox(group, fx, 17.5, fz, 3.6, 1.8, 0.8, mats.lanternEmissive, {
      castShadow: false,
    });
    lanternLights.push(flood);
  });

  addBox(group, 60, 0.035, 56, 30, 0.06, 19, mats.cricketTurf, { castShadow: false });
  addBox(group, 60, 0.105, 56, 28, 0.02, 0.25, mats.roadStripe, { castShadow: false });
  addBox(group, 60, 0.105, 47.5, 28, 0.02, 0.25, mats.roadStripe, { castShadow: false });
  addBox(group, 60, 0.105, 64.5, 28, 0.02, 0.25, mats.roadStripe, { castShadow: false });
  addBox(group, 46, 0.105, 56, 0.25, 0.02, 17, mats.roadStripe, { castShadow: false });
  addBox(group, 74, 0.105, 56, 0.25, 0.02, 17, mats.roadStripe, { castShadow: false });
  [45.6, 74.4].forEach((gx) => {
    addBox(group, gx, 0, 53.5, 0.22, 2.5, 0.22, mats.marbleWhite);
    addBox(group, gx, 0, 58.5, 0.22, 2.5, 0.22, mats.marbleWhite);
    addBox(group, gx, 2.4, 56, 0.22, 0.22, 5.2, mats.marbleWhite);
  });

  addBox(group, 42, 0.04, 62, 12, 0.07, 16, mats.courtBlue, { castShadow: false });
  addBox(group, 42, 0.115, 62, 10.6, 0.02, 0.2, mats.roadStripe, { castShadow: false });
  [54.4, 69.6].forEach((hz) => {
    addBox(group, 42, 0, hz, 0.28, 3.6, 0.28, mats.darkSteel);
    addBox(group, 42, 2.8, hz, 2.2, 1.4, 0.15, mats.marbleWhite);
  });

  addBox(group, 42, 0, 42, 12, 6.2, 14, mats.redBrick, {
    collide: true,
    worldOffsetX: 42,
    worldOffsetZ: 42,
  });
  const domeRoofGeo = trackGeo(new THREE.CylinderGeometry(6.2, 6.2, 14.4, 16, 1, false, 0, Math.PI));
  const domeRoof = new THREE.Mesh(domeRoofGeo, mats.marbleWhite);
  domeRoof.rotation.z = Math.PI / 2;
  domeRoof.rotation.y = Math.PI / 2;
  domeRoof.position.set(42, 6.2, 42);
  domeRoof.castShadow = true;
  group.add(domeRoof);
  addBox(group, 42, 0.08, 31, 10.5, 0.4, 6.2, mats.concrete);
  const aquaPool = addBox(group, 42, 0.38, 31, 9.2, 0.16, 5.0, mats.bluePool, {
    castShadow: false,
  });
  waterMeshes.push(aquaPool);
  addSign(group, 42, 5.6, 34.8, 9.6, 1.8, 'SPORTS COMPLEX', 'AQUATIC · CRICKET', Math.PI, '#065f46');

  // Parked voxel cars
  const carColors = [0xdc2626, 0xf8fafc, 0x2563eb, 0xf59e0b, 0x334155];
  [44, 48, 52, 56, 60].forEach((cx, idx) => {
    const carMat = new THREE.MeshStandardMaterial({
      color: carColors[idx % carColors.length],
      roughness: 0.35,
      metalness: 0.4,
    });
    extraMaterials.push(carMat);
    const cz = idx % 2 === 0 ? -27 : -21;
    addBox(group, cx, 0.25, cz, 2.1, 0.85, 4.1, carMat);
    addBox(group, cx, 1.1, cz - 0.15, 1.75, 0.65, 2.2, carMat);
    addBox(group, cx, 1.18, cz - 0.15, 1.82, 0.42, 1.7, mats.windowGlass, { castShadow: false });
  });

  // 14. INSTANCED VOXEL TREES
  const treeCoords: Array<[number, number, number, boolean]> = [];
  const addTree = (x: number, z: number, scale = 1, cypress = false) => {
    treeCoords.push([x, z, scale, cypress]);
  };
  [-24, -14, 14, 24].forEach((z) => {
    addTree(-20, z, 1.05);
    addTree(18, z, 1.0);
  });
  [-12, 12].forEach((x) => {
    addTree(x, 28, 1.05);
    addTree(x, 38, 1.1);
    addTree(x, 45, 0.95);
  });
  [14, 17, 31, 34].forEach((x) => {
    addTree(x, 14, 1.1, true);
    addTree(x, 29, 1.05, true);
  });
  addTree(10, -44, 1.15);
  addTree(46, -42, 1.05);
  addTree(28, -56, 1.1);
  [-64, -32, -22, 14, 24].forEach((z) => {
    addTree(-68, z, 1.12);
  });
  for (let i = 0; i < 64; i++) {
    const angle = (i / 64) * Math.PI * 2;
    const dist = 104 + (i % 4) * 9;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;
    if (Math.abs(tx - 60) < 16 && tz < -80) continue;
    addTree(tx, tz, 1.2 + (i % 3) * 0.25, i % 5 === 0);
  }

  const normalTrees = treeCoords.filter((t) => !t[3]);
  const cypressTrees = treeCoords.filter((t) => t[3]);

  const trunkGeo = trackGeo(new THREE.BoxGeometry(0.7, 3.2, 0.7));
  const crownGeo = trackGeo(new THREE.BoxGeometry(3.4, 2.8, 3.4));
  const crownTopGeo = trackGeo(new THREE.BoxGeometry(2.2, 1.5, 2.2));
  const cypGeo = trackGeo(new THREE.BoxGeometry(1.5, 6.2, 1.5));

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.trunk, treeCoords.length);
  const crownInst = new THREE.InstancedMesh(crownGeo, mats.foliageDark, normalTrees.length);
  const crownTopInst = new THREE.InstancedMesh(crownTopGeo, mats.foliageLight, normalTrees.length);
  const cypInst = new THREE.InstancedMesh(cypGeo, mats.foliageCypress, cypressTrees.length);
  trunkInst.castShadow = true;
  crownInst.castShadow = true;
  cypInst.castShadow = true;

  let nIdx = 0;
  let cIdx = 0;
  treeCoords.forEach(([tx, tz, sc, isCyp], i) => {
    dummy.position.set(tx, 1.6 * sc, tz);
    dummy.scale.setScalar(sc);
    dummy.rotation.y = (i * 0.7) % Math.PI;
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    if (isCyp) {
      dummy.position.set(tx, 4.4 * sc, tz);
      dummy.scale.set(sc * 0.9, sc, sc * 0.9);
      dummy.updateMatrix();
      cypInst.setMatrixAt(cIdx, dummy.matrix);
      color.setHSL(0.36 + ((i % 3) - 1) * 0.015, 0.38, 0.32 + (i % 2) * 0.04);
      cypInst.setColorAt(cIdx, color);
      cIdx++;
    } else {
      dummy.position.set(tx, 4.1 * sc, tz);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      crownInst.setMatrixAt(nIdx, dummy.matrix);
      color.setHSL(0.28 + ((i % 4) - 1.5) * 0.015, 0.42, 0.56 + (i % 3) * 0.04);
      crownInst.setColorAt(nIdx, color);

      dummy.position.set(tx, 5.9 * sc, tz);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      crownTopInst.setMatrixAt(nIdx, dummy.matrix);
      nIdx++;
    }
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  crownTopInst.instanceMatrix.needsUpdate = true;
  cypInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  if (cypInst.instanceColor) cypInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  crownTopInst.computeBoundingSphere();
  cypInst.computeBoundingSphere();
  group.add(trunkInst, crownInst, crownTopInst, cypInst);

  // 15. LANDMARK DISCOVERY BEACONS
  const beaconBeamGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.65, 16, 8, 1, true));
  const beaconRingGeo = trackGeo(new THREE.TorusGeometry(2.2, 0.12, 8, 24));
  LANDMARKS.forEach((lm) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(lm.x, 0.18, lm.z);
    const beamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(lm.accent),
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(lm.accent),
      transparent: true,
      opacity: 0.65,
    });
    extraMaterials.push(beamMat, ringMat);
    const beam = new THREE.Mesh(beaconBeamGeo, beamMat);
    beam.position.y = 8;
    const ring = new THREE.Mesh(beaconRingGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    bGroup.add(beam, ring);
    group.add(bGroup);
    landmarkBeacons.set(lm.id, bGroup);
  });

  // Campus Walkway Streetlamps
  const lampPosts = [
    [-20, -18],
    [0, -18],
    [20, -18],
    [38, -18],
    [0, 6],
    [0, 42],
    [-24, 12],
    [-40, -24],
    [60, -56],
    [60, -34],
    [4, 50],
    [24, 48],
  ];
  lampPosts.forEach(([lx, lz]) => {
    addBox(group, lx, 0, lz, 0.24, 4.4, 0.24, mats.darkSteel);
    const lamp = addBox(group, lx, 4.4, lz, 0.65, 0.55, 0.65, mats.lanternEmissive, {
      castShadow: false,
    });
    lanternLights.push(lamp);
  });

  return {
    group,
    colliders,
    lanternLights,
    waterMeshes,
    landmarkBeacons,
    flagMeshes,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      extraMaterials.forEach((m) => m.dispose());
      extraTextures.forEach((t) => t.dispose());
    },
  };
}
