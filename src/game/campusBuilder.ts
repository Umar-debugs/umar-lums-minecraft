import * as THREE from 'three';
import type { MaterialLibrary } from './textures.ts';
import { LANDMARKS } from './campusData.ts';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  topY: number;
  cameraCollide?: boolean;
}

export interface CircleCollider {
  x: number;
  z: number;
  r: number;
  minY?: number;
  topY: number;
  cameraCollide?: boolean;
}

export interface CampusBuildResult {
  group: THREE.Group;
  colliders: ColliderBox[];
  circleColliders: CircleCollider[];
  lanternLights: THREE.Mesh[];
  waterMeshes: THREE.Mesh[];
  landmarkBeacons: Map<string, THREE.Group>;
  flagMeshes: THREE.Mesh[];
  dispose: () => void;
}

function makeSignTexture(
  title: string,
  subtitle?: string,
  bg = '#8c2f23',
  textColor = '#ffffff',
  subColor = '#fde68a',
  borderColor = '#f5e6d3',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  if (borderColor !== 'none') {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);
  }

  ctx.fillStyle = textColor;
  ctx.font = 'bold 42px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, subtitle ? 48 : 66);

  if (subtitle) {
    ctx.fillStyle = subColor;
    ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(subtitle, 256, 92);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeMedallionTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fillStyle = '#c7a45e';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(128, 128, 104, 0, Math.PI * 2);
  ctx.fillStyle = '#151c2e';
  ctx.fill();

  ctx.strokeStyle = '#e7d09b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 128, 88, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#f8f0dc';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(64, 148);
  ctx.quadraticCurveTo(100, 96, 134, 144);
  ctx.quadraticCurveTo(164, 100, 194, 142);
  ctx.stroke();

  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(96, 86);
  ctx.quadraticCurveTo(128, 62, 160, 88);
  ctx.moveTo(128, 72);
  ctx.lineTo(128, 168);
  ctx.stroke();

  ctx.fillStyle = '#f5d07a';
  [
    [88, 112],
    [168, 112],
    [104, 178],
    [152, 178],
  ].forEach(([dx, dy]) => {
    ctx.beginPath();
    ctx.arc(dx, dy, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildLumsCampus(mats: MaterialLibrary): CampusBuildResult {
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const circleColliders: CircleCollider[] = [];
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
  const trackMat = <T extends THREE.Material>(m: T): T => {
    extraMaterials.push(m);
    return m;
  };

  const unitBox = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const portholeRingGeo = trackGeo(new THREE.TorusGeometry(0.95, 0.2, 8, 20));
  const portholeGlassGeo = trackGeo(new THREE.CylinderGeometry(0.85, 0.85, 0.22, 18));

  // Static box batching buckets: slashes ~1,200+ draw calls down to ~35 InstancedMeshes!
  interface BatchedEntry {
    parent: THREE.Object3D;
    localMatrix: THREE.Matrix4;
    mat: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
  }
  const batchedBoxes: BatchedEntry[] = [];
  const _batchPos = new THREE.Vector3();
  const _batchQuat = new THREE.Quaternion();
  const _batchEuler = new THREE.Euler();
  const _batchScale = new THREE.Vector3();
  const _worldQuat = new THREE.Quaternion();

  // Compute exact world-space AABB for a box sitting inside a (possibly rotated) parent group
  function addLocalBoxCollider(
    parent: THREE.Object3D,
    lx: number,
    ly: number,
    lz: number,
    w: number,
    h: number,
    d: number,
    cameraCollide?: boolean,
  ) {
    parent.updateMatrixWorld(true);
    _batchPos.set(lx, ly, lz);
    _batchPos.applyMatrix4(parent.matrixWorld);
    parent.getWorldQuaternion(_worldQuat);
    _batchEuler.setFromQuaternion(_worldQuat, 'YXZ');
    const cos = Math.abs(Math.cos(_batchEuler.y));
    const sin = Math.abs(Math.sin(_batchEuler.y));
    const bw = w * cos + d * sin;
    const bd = w * sin + d * cos;
    colliders.push({
      minX: _batchPos.x - bw / 2,
      maxX: _batchPos.x + bw / 2,
      minZ: _batchPos.z - bd / 2,
      maxZ: _batchPos.z + bd / 2,
      minY: ly,
      topY: ly + h,
      cameraCollide: cameraCollide ?? ly + h >= 2.2,
    });
  }

  function addLocalCircleCollider(
    parent: THREE.Object3D,
    lx: number,
    ly: number,
    lz: number,
    r: number,
    h: number,
    cameraCollide = false,
  ) {
    parent.updateMatrixWorld(true);
    _batchPos.set(lx, ly, lz);
    _batchPos.applyMatrix4(parent.matrixWorld);
    circleColliders.push({
      x: _batchPos.x,
      z: _batchPos.z,
      r,
      minY: ly,
      topY: ly + h,
      cameraCollide,
    });
  }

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
      cameraCollide?: boolean;
      keepMesh?: boolean;
      worldOffsetX?: number;
      worldOffsetZ?: number;
      rotY?: number;
      rotX?: number;
      rotZ?: number;
    },
  ): THREE.Mesh {
    const castShadow = options?.castShadow ?? h >= 0.6;
    const receiveShadow = options?.receiveShadow ?? true;
    const shouldKeep = options?.keepMesh === true || mat === mats.water;

    if (options?.collide) {
      if (options.worldOffsetX !== undefined || options.worldOffsetZ !== undefined) {
        const wx = (options.worldOffsetX ?? 0) + x;
        const wz = (options.worldOffsetZ ?? 0) + z;
        const rotY = options.rotY ?? 0;
        const cos = Math.abs(Math.cos(rotY));
        const sin = Math.abs(Math.sin(rotY));
        const bw = w * cos + d * sin;
        const bd = w * sin + d * cos;
        colliders.push({
          minX: wx - bw / 2,
          maxX: wx + bw / 2,
          minZ: wz - bd / 2,
          maxZ: wz + bd / 2,
          minY: y,
          topY: y + h,
          cameraCollide: options.cameraCollide ?? y + h >= 2.2,
        });
      } else {
        addLocalBoxCollider(parent, x, y, z, w, h, d, options.cameraCollide);
      }
    }

    if (shouldKeep) {
      const mesh = new THREE.Mesh(unitBox, mat);
      mesh.position.set(x, y + h / 2, z);
      mesh.scale.set(w, h, d);
      if (options?.rotY) mesh.rotation.y = options.rotY;
      if (options?.rotX) mesh.rotation.x = options.rotX;
      if (options?.rotZ) mesh.rotation.z = options.rotZ;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      parent.add(mesh);
      return mesh;
    }

    _batchPos.set(x, y + h / 2, z);
    _batchEuler.set(options?.rotX ?? 0, options?.rotY ?? 0, options?.rotZ ?? 0, 'XYZ');
    _batchQuat.setFromEuler(_batchEuler);
    _batchScale.set(w, h, d);
    const localMatrix = new THREE.Matrix4().compose(_batchPos, _batchQuat, _batchScale);
    batchedBoxes.push({ parent, localMatrix, mat, castShadow, receiveShadow });
    return undefined as unknown as THREE.Mesh;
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
    textColor = '#ffffff',
    subColor = '#fde68a',
    borderColor = '#f5e6d3',
  ) {
    const tex = makeSignTexture(title, subtitle, bg, textColor, subColor, borderColor);
    extraTextures.push(tex);
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.45,
        metalness: 0.08,
      }),
    );
    const mesh = new THREE.Mesh(unitBox, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, 0.24);
    mesh.rotation.y = rotY;
    parent.add(mesh);
  }

  // Enlarged signature green/teal campus benches with solid collider
  function addTealBench(parent: THREE.Object3D, x: number, z: number, rotY = 0) {
    const b = new THREE.Group();
    b.position.set(x, 0, z);
    b.rotation.y = rotY;
    parent.add(b);
    // Sturdy dark-steel end legs & side armrests
    addBox(b, -1.52, 0, 0, 0.2, 0.64, 0.82, mats.darkSteel, { castShadow: true });
    addBox(b, 1.52, 0, 0, 0.2, 0.64, 0.82, mats.darkSteel, { castShadow: true });
    addBox(b, 0, 0, 0, 0.16, 0.58, 0.72, mats.darkSteel, { castShadow: false });
    addBox(b, -1.62, 0.64, 0.04, 0.18, 0.26, 0.78, mats.darkSteel, { castShadow: false });
    addBox(b, 1.62, 0.64, 0.04, 0.18, 0.26, 0.78, mats.darkSteel, { castShadow: false });
    // Generous teal-green slatted seat & tall backrest
    addBox(b, 0, 0.58, 0.06, 3.6, 0.14, 0.76, mats.benchTeal, { castShadow: true });
    addBox(b, 0, 0.88, -0.34, 3.6, 0.18, 0.12, mats.benchTeal, { castShadow: true });
    addBox(b, 0, 1.12, -0.38, 3.6, 0.18, 0.12, mats.benchTeal, { castShadow: true });
    addLocalBoxCollider(b, 0, 0, 0, 3.7, 1.32, 0.92, false);
  }

  function addBikeRack(parent: THREE.Object3D, x: number, z: number, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    parent.add(g);
    addBox(g, 0, 0.05, 0, 5.2, 0.08, 1.4, mats.concrete, { castShadow: false });
    for (let i = -2; i <= 2; i++) {
      addBox(g, i * 1.0, 0.1, 0, 0.09, 0.72, 0.9, mats.darkSteel, { castShadow: false });
    }
    addLocalBoxCollider(g, 0, 0, 0, 5.3, 0.9, 1.5, false);
  }

  function addFanPalm(parent: THREE.Object3D, x: number, z: number, height = 6.2) {
    const p = new THREE.Group();
    p.position.set(x, 0, z);
    parent.add(p);
    addBox(p, 0, 0, 0, 0.58, height, 0.58, mats.trunk);
    for (let y = 1.4; y < height - 0.5; y += 1.4) {
      addBox(p, 0, y, 0, 0.68, 0.16, 0.68, mats.wood, { castShadow: false });
    }
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      addBox(
        p,
        Math.sin(ang) * 1.5,
        height + 0.05 - (i % 2) * 0.28,
        Math.cos(ang) * 1.5,
        0.95,
        0.2,
        2.7,
        i % 2 === 0 ? mats.foliageLight : mats.foliageDark,
        { rotY: ang, rotX: 0.28 + (i % 2) * 0.14, castShadow: true },
      );
    }
    addBox(p, 0, height - 0.1, 0, 1.35, 0.85, 1.35, mats.foliageDark, { castShadow: false });
    addLocalCircleCollider(p, 0, 0, 0, 0.45, height, false);
  }

  function addHedge(
    parent: THREE.Object3D,
    x: number,
    z: number,
    w: number,
    d: number,
    h = 0.95,
    flowers?: 'red' | 'pink',
  ) {
    addBox(parent, x, 0, z, w, h, d, mats.hedgeGreen, {
      castShadow: false,
      collide: true,
      cameraCollide: false,
    });
    if (flowers) {
      const fMat = flowers === 'red' ? mats.flowerRed : mats.flowerPink;
      const count = Math.max(2, Math.floor(Math.max(w, d) / 1.5));
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0 : (i / (count - 1) - 0.5) * (Math.max(w, d) - 0.9);
        const fx = w >= d ? x + t : x;
        const fz = w >= d ? z : z + t;
        addBox(parent, fx, h * 0.72, fz, 0.44, 0.36, 0.44, fMat, { castShadow: false });
      }
    }
  }

  function addPortholeWindow(parent: THREE.Object3D, x: number, y: number, z: number, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    parent.add(g);
    const glass = new THREE.Mesh(portholeGlassGeo, mats.windowDark);
    glass.rotation.x = Math.PI / 2;
    g.add(glass);
    addBox(g, 0, -0.78, 0.12, 0.11, 1.56, 0.08, mats.darkSteel, { castShadow: false });
    addBox(g, 0, -0.05, 0.12, 1.56, 0.11, 0.08, mats.darkSteel, { castShadow: false });
    const ring = new THREE.Mesh(portholeRingGeo, mats.redBrickDark);
    ring.position.z = 0.08;
    g.add(ring);
  }

  function addSolarArray(parent: THREE.Object3D, cx: number, roofY: number, cz: number, w: number, d: number, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(cx, roofY, cz);
    g.rotation.y = rotY;
    parent.add(g);
    const cols = Math.max(1, Math.floor((w - 3) / 4.2));
    const rows = Math.max(1, Math.floor((d - 3) / 3.6));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const sx = -((cols - 1) * 4.0) / 2 + c * 4.0;
        const sz = -((rows - 1) * 3.4) / 2 + r * 3.4;
        const panel = new THREE.Mesh(unitBox, mats.solarPanel);
        panel.position.set(sx, 0.72, sz);
        panel.scale.set(3.2, 0.15, 2.2);
        panel.rotation.x = -0.22;
        g.add(panel);
      }
    }
  }

  function addBrickWing(
    parent: THREE.Object3D,
    wx: number,
    wz: number,
    w: number,
    h: number,
    d: number,
    floors = 3,
    windowFaces: { n?: boolean; s?: boolean; e?: boolean; w?: boolean } = {
      n: true,
      s: true,
      e: true,
      w: true,
    },
    opts?: { solarRoof?: boolean; ivyFloors?: number; pairedWindows?: boolean; skipCollide?: boolean },
  ) {
    const wing = new THREE.Group();
    wing.position.set(wx, 0, wz);
    parent.add(wing);

    const ivyFloors = opts?.ivyFloors ?? 0;
    const ivyH = ivyFloors > 0 ? Math.min(h * 0.62, (h / floors) * ivyFloors) : 0;

    addBox(wing, 0, 0, 0, w + 0.5, 0.4, 0.5 + d, mats.concrete);
    if (ivyH > 0) {
      addBox(wing, 0, 0.4, 0, w, ivyH, d, mats.redBrickIvy, {
        collide: !opts?.skipCollide,
        worldOffsetX: wx,
        worldOffsetZ: wz,
      });
      addBox(wing, 0, 0.4 + ivyH, 0, w, h - ivyH, d, mats.redBrick);
    } else {
      addBox(wing, 0, 0.4, 0, w, h, d, mats.redBrick, {
        collide: !opts?.skipCollide,
        worldOffsetX: wx,
        worldOffsetZ: wz,
      });
    }

    for (let f = 1; f <= floors; f++) {
      const bandY = 0.4 + (h / floors) * f;
      addBox(wing, 0, bandY - 0.2, 0, w + 0.28, 0.26, d + 0.28, mats.redBrickDark, { castShadow: false });
    }
    const roofY = 0.4 + h;
    // Uniform architectural brown rooftop slab inside parapets
    addBox(wing, 0, roofY, 0, w - 0.36, 0.24, d - 0.36, mats.roofBrown, { castShadow: false });
    addBox(wing, 0, roofY, -d / 2 + 0.22, w + 0.16, 0.65, 0.44, mats.redBrickDark, { castShadow: false });
    addBox(wing, 0, roofY, d / 2 - 0.22, w + 0.16, 0.65, 0.44, mats.redBrickDark, { castShadow: false });
    addBox(wing, -w / 2 + 0.22, roofY, 0, 0.44, 0.65, d - 0.48, mats.redBrickDark, { castShadow: false });
    addBox(wing, w / 2 - 0.22, roofY, 0, 0.44, 0.65, d - 0.48, mats.redBrickDark, { castShadow: false });

    const addWindowRow = (axis: 'x' | 'z', side: 1 | -1, length: number, offset: number) => {
      const step = opts?.pairedWindows ? 3.8 : 4.6;
      const count = Math.max(2, Math.floor(length / step));
      const spacing = length / (count + 0.35);
      for (let f = 0; f < floors; f++) {
        const floorH = h / floors;
        const wy = 0.4 + floorH * (f + 0.48) - Math.min(1.0, floorH * 0.28);
        const winH = Math.min(2.2, floorH * 0.56);
        for (let i = 0; i < count; i++) {
          const p = -((count - 1) * spacing) / 2 + i * spacing;
          const ww = opts?.pairedWindows ? 0.68 : 1.7;
          const offsets = opts?.pairedWindows ? [-0.48, 0.48] : [0];
          offsets.forEach((po) => {
            if (axis === 'x') {
              addBox(wing, p + po, wy, side * (offset + 0.05), ww, winH, 0.18, mats.windowDark, { castShadow: false });
              addBox(wing, p + po, wy + 0.1, side * (offset + 0.01), ww - 0.16, winH - 0.18, 0.05, mats.windowGlow, { castShadow: false });
            } else {
              addBox(wing, side * (offset + 0.05), wy, p + po, 0.18, winH, ww, mats.windowDark, { castShadow: false });
              addBox(wing, side * (offset + 0.01), wy + 0.1, p + po, 0.05, winH - 0.18, ww - 0.16, mats.windowGlow, { castShadow: false });
            }
          });
        }
      }
    };

    if (windowFaces.n) addWindowRow('x', -1, w - 2.2, d / 2);
    if (windowFaces.s) addWindowRow('x', 1, w - 2.2, d / 2);
    if (windowFaces.w) addWindowRow('z', -1, d - 2.2, w / 2);
    if (windowFaces.e) addWindowRow('z', 1, d - 2.2, w / 2);

    if (opts?.solarRoof) {
      addSolarArray(wing, 0, roofY, 0, w, d);
    }
  }

  // =========================================================================
  // 1. EXPANSIVE MANICURED GROUND PLANE & BOUNDARY
  // =========================================================================
  const groundGeo = trackGeo(new THREE.PlaneGeometry(780, 780));
  const ground = new THREE.Mesh(groundGeo, mats.grass);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(16, 0, -10);
  ground.receiveShadow = true;
  group.add(ground);

  // Subtle lush alternate-green signature campus lawns (exact official map lawns)
  addBox(group, 22, 0.015, -20, 96, 0.03, 52, mats.grassAlt, { castShadow: false }); // Sports/REDC lawn
  addBox(group, 126, 0.015, -24, 84, 0.03, 58, mats.grassAlt, { castShadow: false }); // SDSB–Mosque lawn
  addBox(group, -120, 0.015, 82, 36, 0.03, 86, mats.grassAlt, { castShadow: false }); // SSE east lawn

  // Perimeter brick walls (solid colliders so players & camera stay inside)
  addBox(group, 22, 0, -216, 464, 2.5, 1.4, mats.redBrickDark, { collide: true, cameraCollide: true });
  addBox(group, 22, 0, 174, 464, 2.5, 1.4, mats.redBrickDark, { collide: true, cameraCollide: true });
  addBox(group, -206, 0, -21, 1.4, 2.5, 392, mats.redBrickDark, { collide: true, cameraCollide: true });
  addBox(group, 250, 0, -21, 1.4, 2.5, 392, mats.redBrickDark, { collide: true, cameraCollide: true });

  // =========================================================================
  // 2. EXACT OFFICIAL A–Z ROAD & PEDESTRIAN NETWORK (ZERO Z-FIGHTING LAYERS)
  // =========================================================================
  const roadH = 0.04;
  // West N–S Avenue (x = -106, topY = 0.070)
  addBox(group, -106, 0.03, -8, 9.5, roadH, 286, mats.asphalt, { castShadow: false });
  // East N–S Avenue (x = 78, topY = 0.070)
  addBox(group, 78, 0.03, -10, 9.5, roadH, 276, mats.asphalt, { castShadow: false });
  // Far-East Residential Road (x = 180, topY = 0.070)
  addBox(group, 180, 0.03, 18, 7.5, roadH, 260, mats.asphalt, { castShadow: false });
  // Upper E–W Road (z = -44, topY = 0.082 so intersections never shimmer!)
  addBox(group, 36, 0.032, -44, 288, 0.05, 7.5, mats.asphalt, { castShadow: false });
  // Grand Central E–W Avenue (z = 32, topY = 0.082)
  addBox(group, 22, 0.032, 32, 328, 0.05, 10.5, mats.asphalt, { castShadow: false });
  // South Main Road (z = 128, topY = 0.082)
  addBox(group, 26, 0.032, 128, 390, 0.05, 10.5, mats.asphalt, { castShadow: false });

  // Centerline stripes (sit cleanly above asphalt at 0.09)
  for (let x = -140; x <= 170; x += 12) {
    addBox(group, x, 0.086, 32, 4.5, 0.02, 0.3, mats.roadStripe, { castShadow: false });
    addBox(group, x, 0.086, 128, 4.5, 0.02, 0.3, mats.roadStripe, { castShadow: false });
  }
  for (let z = -120; z <= 120; z += 12) {
    if (Math.abs(z - 32) < 7 || Math.abs(z + 44) < 6) continue;
    addBox(group, -106, 0.078, z, 0.3, 0.02, 4.5, mats.roadStripe, { castShadow: false });
    addBox(group, 78, 0.078, z, 0.3, 0.02, 4.5, mats.roadStripe, { castShadow: false });
  }

  // Academic Block South Cul-de-Sac Drop-Off (iconic loop at 24, 128!)
  const culGeo = trackGeo(new THREE.CylinderGeometry(16, 16, 0.05, 28, 1, false, Math.PI * 0.5, Math.PI));
  const culMesh = new THREE.Mesh(culGeo, mats.asphalt);
  culMesh.position.set(24, 0.035, 124);
  culMesh.receiveShadow = true;
  group.add(culMesh);
  const culIslandGeo = trackGeo(new THREE.CylinderGeometry(8.5, 8.5, 0.14, 24));
  const culIsland = new THREE.Mesh(culIslandGeo, mats.grassAlt);
  culIsland.position.set(24, 0.095, 124);
  group.add(culIsland);
  addFanPalm(group, 24, 124, 5.2);

  // Shaded terracotta pedestrian spine (x: -35.8..-28.2, topY = 0.13 — crisp step above plaza & roads!)
  addBox(group, -32, 0.05, 46, 7.6, 0.08, 172, mats.terracotta, { castShadow: false });
  // Khokha east plaza (trimmed to x: -59.0..-35.8, topY = 0.095 — ZERO overlap with terracotta spine!)
  addBox(group, -47.4, 0.035, 80, 23.2, 0.06, 48, mats.plazaPaver, { castShadow: false });
  // East walkway connecting Academic Block -> New SoE / Library Ext -> Library (non-overlapping heights)
  addBox(group, 82, 0.04, 88, 34, 0.065, 10, mats.plazaPaver, { castShadow: false });
  addBox(group, 108, 0.05, 88, 16, 0.065, 28, mats.plazaPaver, { castShadow: false });
  // SSE east lawn walkways toward LUMS Square (sit cleanly above road at topY = 0.115)
  addBox(group, -120, 0.05, 72, 34, 0.065, 5.2, mats.plazaPaver, { castShadow: false });
  addBox(group, -120, 0.05, 96, 34, 0.065, 4.6, mats.plazaPaver, { castShadow: false });

  // =========================================================================
  // 3. LUMS SQUARE — KHOKHA SPAWN (-70, 80) [EDC (H) + PDC + KHOKHA + BARADARI + SUPER STORE (L)]
  // =========================================================================
  const sq = new THREE.Group();
  sq.position.set(-70, 0, 80);
  group.add(sq);

  // Main north wing: Executive Dining Centre (EDC - H)
  addBrickWing(group, -70, 50, 38, 8.6, 20, 2, { n: true, s: true, e: true, w: true }, { ivyFloors: 1, solarRoof: true });
  addSign(group, -50.6, 6.4, 50, 10.5, 2.0, 'EDC · H', 'EXECUTIVE DINING CENTRE', Math.PI * 0.5, '#92400e');

  // Center-west wing: PDC (Pepsi Dining Centre) + Baradari
  addBrickWing(group, -78, 80, 24, 8.2, 34, 2, { n: false, s: false, e: true, w: true }, { ivyFloors: 1, solarRoof: true });
  // Elevated canopy roof slab (camera collides, players walk freely underneath!)
  addBox(group, -61, 4.0, 80, 10, 0.45, 30, mats.roofBrown, { collide: true, cameraCollide: true });
  [-12, -4, 4, 12].forEach((pz) => {
    addBox(group, -56.5, 0, 80 + pz, 0.48, 4.0, 0.48, mats.darkSteel, { collide: true, cameraCollide: true });
  });
  addSign(group, -65.5, 6.8, 70, 9.6, 2.0, 'LUMS SQUARE', 'PDC · KHOKHA · BARADARI', Math.PI * 0.5, '#b45309');

  // Bustling KHOKHA chai stalls right along the open East Plaza where players spawn!
  const stalls = [
    { z: 68, awning: mats.awningAmber, name: 'CHAI · PARATHA' },
    { z: 80, awning: mats.awningRed, name: 'KHOKHA' },
    { z: 92, awning: mats.awningTeal, name: 'JUICE · SNACKS' },
  ];
  stalls.forEach((st) => {
    addBox(group, -58, 0, st.z, 5.4, 3.6, 7.6, mats.redBrickDark, { collide: true, cameraCollide: true });
    addBox(group, -54.9, 1.0, st.z, 0.9, 0.28, 7.0, mats.wood, { collide: true, cameraCollide: false });
    addBox(group, -55.2, 1.25, st.z, 0.14, 1.6, 6.4, mats.lanternEmissive, { castShadow: false });
    addBox(group, -54.2, 3.14, st.z, 2.8, 0.22, 8.2, st.awning, { rotZ: -0.24, castShadow: true });
  });

  // Warm overhead festooned Khokha string lanterns + larger teal benches + umbrellas!
  // Re-spaced symmetrically leaving a wide unobstructed central walkway at z = 80 for spawn camera
  [-52.0, -40.5].forEach((lx) => {
    [65, 74.2, 85.8, 95].forEach((lz) => {
      addBox(group, lx, 0, lz, 0.28, 4.7, 0.28, mats.darkSteel);
      circleColliders.push({ x: lx, z: lz, r: 0.34, topY: 4.7, cameraCollide: false });
      lanternLights.push(
        addBox(group, lx, 4.7, lz, 0.65, 0.65, 0.65, mats.lanternEmissive, {
          castShadow: false,
          keepMesh: true,
        }),
      );
    });
  });
  for (let lz = 66; lz <= 96; lz += 3.0) {
    lanternLights.push(
      addBox(group, -46.2, 4.55, lz, 0.34, 0.34, 0.34, mats.lanternEmissive, {
        castShadow: false,
        keepMesh: true,
      }),
    );
  }
  addBox(group, -46.2, 4.82, 80.5, 0.08, 0.08, 30, mats.darkSteel, { castShadow: false });
  [68, 74.5, 85.5, 92].forEach((bz, idx) => {
    addTealBench(group, -38.5, bz, -Math.PI * 0.5);
    addBox(group, -49.5, 0, bz, 1.6, 0.85, 1.6, mats.wood, { castShadow: false });
    addBox(group, -49.5, 0.85, bz, 0.14, 2.1, 0.14, mats.darkSteel, { castShadow: false });
    addBox(group, -49.5, 2.85, bz, 2.8, 0.24, 2.8, idx % 2 === 0 ? mats.awningAmber : mats.awningRed, { castShadow: false });
    circleColliders.push({ x: -49.5, z: bz, r: 1.02, topY: 3.1, cameraCollide: false });
  });
  addBikeRack(group, -37.5, 62.5, Math.PI * 0.5);

  // South wing: Super Store / ATM (L) & Baradari courtyard
  addBrickWing(group, -70, 108, 38, 7.6, 18, 2, { n: true, s: true, e: true, w: true }, { ivyFloors: 1 });
  addSign(group, -50.6, 5.4, 108, 9.2, 1.8, 'SUPER STORE · L', 'ATM · BARADARI · SHOPS', Math.PI * 0.5, '#9a3412');

  // =========================================================================
  // 4. ACADEMIC BLOCK (B — 24, 80): ICONIC GIANT OCTAGONAL COURTYARD CLUSTER!
  // =========================================================================
  const acad = new THREE.Group();
  acad.position.set(24, 0, 80);
  group.add(acad);

  // 4 cardinal red-brick wings forming the grand Habib Fida Ali cross
  addBrickWing(group, 24, 52, 26, 9.8, 18, 2, { n: true, s: false, e: true, w: true }, { ivyFloors: 1, solarRoof: true }); // North
  addBrickWing(group, 24, 108, 26, 9.8, 18, 2, { n: false, s: true, e: true, w: true }, { ivyFloors: 1, solarRoof: true }); // South
  addBrickWing(group, -4, 80, 18, 9.8, 24, 2, { n: true, s: true, e: false, w: false }, { ivyFloors: 1, solarRoof: true }); // West (portal side!)
  addBrickWing(group, 52, 80, 18, 9.8, 24, 2, { n: true, s: true, e: true, w: false }, { ivyFloors: 1, solarRoof: true }); // East

  // 4 diagonal corner octagon wings with rooftop solar panels!
  [
    [-16, -16],
    [16, -16],
    [-16, 16],
    [16, 16],
  ].forEach(([dx, dz]) => {
    const corner = new THREE.Group();
    corner.position.set(dx, 0, dz);
    corner.rotation.y = Math.PI * 0.25;
    acad.add(corner);
    addBox(corner, 0, 0, 0, 18, 9.4, 18, mats.redBrickIvy);
    addBox(corner, 0, 5.2, 0, 18.2, 4.4, 18.2, mats.redBrick);
    addBox(corner, 0, 9.6, 0, 18.5, 0.35, 18.5, mats.redBrickDark, { castShadow: false });
    addBox(corner, 0, 9.75, 0, 17.6, 0.24, 17.6, mats.roofBrown, { castShadow: false });
    addSolarArray(corner, 0, 9.99, 0, 14, 14);
  });
  // Explicit world colliders for the 4 diagonal corner bays (approximated cleanly)
  [
    [8, 64],
    [40, 64],
    [8, 96],
    [40, 96],
  ].forEach(([cx, cz]) => {
    colliders.push({ minX: cx - 10, maxX: cx + 10, minZ: cz - 10, maxZ: cz + 10, topY: 9.6 });
  });

  // Grand central open octagonal courtyard (matching aerial photos!)
  const courtFloorGeo = trackGeo(new THREE.CylinderGeometry(16, 16, 0.22, 8));
  const courtFloor = new THREE.Mesh(courtFloorGeo, mats.plazaPaver);
  courtFloor.position.set(0, 0.11, 0);
  courtFloor.receiveShadow = true;
  acad.add(courtFloor);
  // Central reflection basin inside the octagonal courtyard
  const octPoolGeo = trackGeo(new THREE.CylinderGeometry(5.2, 5.2, 0.38, 8));
  const octPoolBase = new THREE.Mesh(octPoolGeo, mats.concrete);
  octPoolBase.position.set(0, 0.22, 0);
  acad.add(octPoolBase);
  const octWaterGeo = trackGeo(new THREE.CylinderGeometry(4.4, 4.4, 0.18, 8));
  const octWater = new THREE.Mesh(octWaterGeo, mats.water);
  octWater.position.set(0, 0.42, 0);
  acad.add(octWater);
  waterMeshes.push(octWater);
  circleColliders.push({ x: 24, z: 80, r: 5.4, topY: 0.75, cameraCollide: false });

  // Iconic tall projecting ENTRANCE TOWER facing West straight at Khokha (Photo 6!)
  const portal = new THREE.Group();
  portal.position.set(-15.5, 0, 0);
  portal.rotation.y = -Math.PI * 0.5;
  acad.add(portal);
  addBox(portal, -4.0, 0, 0, 2.4, 14.5, 4.8, mats.redBrick, { collide: true, cameraCollide: true });
  addBox(portal, 4.0, 0, 0, 2.4, 14.5, 4.8, mats.redBrick, { collide: true, cameraCollide: true });
  addBox(portal, 0, 9.6, 0, 10.6, 4.9, 5.0, mats.redBrick, { collide: true, cameraCollide: true });
  addBox(portal, 0, 14.5, 0, 11.0, 0.4, 5.4, mats.roofBrown);
  // Glowing golden twilight uplight inside the deep portal!
  addBox(portal, 0, 9.2, -0.4, 5.4, 0.35, 3.8, mats.portalGlow, { castShadow: false });
  lanternLights.push(
    addBox(portal, 0, 8.9, -0.2, 4.6, 0.22, 2.2, mats.lanternEmissive, {
      castShadow: false,
      keepMesh: true,
    }),
  );
  addBox(portal, -2.4, 0, -1.8, 0.7, 9.2, 0.8, mats.creamStone, { castShadow: false });
  addBox(portal, 2.4, 0, -1.8, 0.7, 9.2, 0.8, mats.creamStone, { castShadow: false });
  addBox(portal, 0, 0, -2.0, 4.2, 4.8, 0.4, mats.windowDark, { castShadow: false });
  addBox(portal, 0, 0, 1.8, 6.2, 0.28, 2.4, mats.creamStone, { castShadow: false });
  addBox(portal, 0, 0.28, 1.0, 6.2, 0.28, 1.8, mats.creamStone, { castShadow: false });

  // Circular navy & gold Arabic calligraphy crest medallion!
  const medTex = makeMedallionTexture();
  extraTextures.push(medTex);
  const medMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: medTex,
      transparent: true,
      roughness: 0.35,
      metalness: 0.45,
      emissive: new THREE.Color(0x7c5a18),
      emissiveIntensity: 0.36,
    }),
  );
  const medGeo = trackGeo(new THREE.CylinderGeometry(1.75, 1.75, 0.22, 24));
  const med = new THREE.Mesh(medGeo, medMat);
  med.rotation.x = Math.PI / 2;
  med.position.set(0, 6.2, 0.8);
  portal.add(med);

  addSign(group, 6, 12.2, 80, 12.2, 2.0, 'ACADEMIC BLOCK · B', 'HSS · VC OFFICE', -Math.PI * 0.5);
  addSign(group, 24, 10.6, 117.5, 11.4, 1.8, 'ACADEMIC BLOCK · B', 'SOUTH ENTRANCE', 0);
  addHedge(group, -17.5, 70, 1.4, 8.2, 0.95);
  addHedge(group, -17.5, 90, 1.4, 8.2, 0.95);
  addFanPalm(group, -19.5, 68, 6.4);
  addFanPalm(group, -19.5, 92, 6.0);

  // =========================================================================
  // 5. RAUSING LIBRARY & SCHOOL OF EDUCATION (G/E — 108, 66) [PORTHOLE TOWER + IVY!]
  // =========================================================================
  const lib = new THREE.Group();
  lib.position.set(108, 0, 66);
  group.add(lib);

  // Octagonal brick base draped in thick creeping-fig ivy on bottom 2 floors
  const libOctLowGeo = trackGeo(new THREE.CylinderGeometry(16.5, 16.5, 6.6, 8));
  const libOctLow = new THREE.Mesh(libOctLowGeo, mats.redBrickIvy);
  libOctLow.position.y = 3.3;
  libOctLow.castShadow = true;
  libOctLow.receiveShadow = true;
  lib.add(libOctLow);
  const libOctHighGeo = trackGeo(new THREE.CylinderGeometry(16.5, 16.5, 8.2, 8));
  const libOctHigh = new THREE.Mesh(libOctHighGeo, mats.redBrick);
  libOctHigh.position.y = 10.7;
  libOctHigh.castShadow = true;
  libOctHigh.receiveShadow = true;
  lib.add(libOctHigh);
  const libCopingGeo = trackGeo(new THREE.CylinderGeometry(17.1, 17.1, 0.55, 8));
  const libCoping = new THREE.Mesh(libCopingGeo, mats.roofBrown);
  libCoping.position.y = 14.95;
  lib.add(libCoping);
  colliders.push({ minX: 108 - 15.2, maxX: 108 + 15.2, minZ: 66 - 15.2, maxZ: 66 + 15.2, topY: 15 });

  // Vertical stack of 4 iconic circular porthole windows on West & South & North faces!
  [3.0, 6.2, 9.6, 12.8].forEach((py) => {
    addPortholeWindow(lib, -15.4, py, 0, -Math.PI * 0.5);
    addPortholeWindow(lib, 0, py, 15.4, 0);
    addPortholeWindow(lib, 0, py, -15.4, Math.PI);
  });
  // Diagonal rooftop solar panels (matching aerial Photo 1!)
  addSolarArray(lib, 0, 14.8, 0, 18, 18, Math.PI * 0.25);
  addSign(lib, -15.8, 15.8, 0, 12.0, 1.9, 'RAUSING LIBRARY · G/E', 'SCHOOL OF EDUCATION', -Math.PI * 0.5, '#0369a1');
  addFanPalm(group, 89, 54, 6.0);
  addFanPalm(group, 89, 78, 6.5);

  // =========================================================================
  // 6. NEW COMPLETED SCHOOL OF EDUCATION / LIBRARY EXTENSION (108, 106) [PHOTOS 5 & 6!]
  // =========================================================================
  const nsoe = new THREE.Group();
  nsoe.position.set(108, 0, 106);
  group.add(nsoe);

  // Elevated terraced courtyard plaza connecting Academic Block -> New SoE -> Library
  addBox(nsoe, -8, 0, 0, 34, 0.35, 30, mats.plazaPaver, { castShadow: false });
  // Main 4-story stepped terracotta red-brick rear volume
  addBox(nsoe, 4, 0.35, -2, 22, 14.2, 24, mats.redBrick, {
    collide: true,
    worldOffsetX: 108,
    worldOffsetZ: 106,
  });
  addBox(nsoe, 4, 14.55, -2, 22.4, 0.5, 24.4, mats.roofBrown);
  // Signature raised skylight clerestory box on brown roof
  addBox(nsoe, 2, 15.05, -2, 8.5, 2.2, 5.2, mats.creamStone);
  addBox(nsoe, 2, 17.25, -2, 8.8, 0.28, 5.5, mats.roofBrown, { castShadow: false });
  addBox(nsoe, 2, 15.35, 0.65, 7.6, 1.4, 0.22, mats.windowDark, { castShadow: false });
  // Sweeping cream-limestone cantilevered front frame & ribbon glass facade
  addBox(nsoe, -8, 9.2, -3, 14, 5.2, 18, mats.limestone, {
    collide: true,
    worldOffsetX: 108,
    worldOffsetZ: 106,
  });
  addBox(nsoe, -8, 14.4, -3, 14.2, 0.28, 18.2, mats.roofBrown, { castShadow: false });
  addBox(nsoe, -15.1, 9.6, -3, 0.25, 3.6, 15.5, mats.windowDark, { castShadow: false });
  // Stepped rooftop terrace facing Academic Block (brown slab with flowering hedges)
  addBox(nsoe, -12, 4.6, 2, 14, 4.6, 16, mats.redBrick, { collide: true, cameraCollide: true });
  addBox(nsoe, -12, 9.2, 2, 13.6, 0.32, 15.6, mats.roofBrown, { castShadow: false });
  addHedge(nsoe, -18.2, 2, 1.1, 14, 1.0, 'red');
  addBox(nsoe, -19.1, 5.0, 2, 0.25, 3.4, 13.5, mats.windowDark, { castShadow: false });
  // Grand sunlit ground-floor double-height atrium + warm interior uplight
  addBox(nsoe, -10, 0.35, 4, 12, 4.2, 14, mats.windowDark, {
    castShadow: false,
    collide: true,
    cameraCollide: true,
  });
  addBox(nsoe, -14, 4.3, 4, 8, 0.22, 10, mats.portalGlow, { castShadow: false });
  // Vertical narrow red-brick window fins along south & east walls (Photo 6!)
  [-4, 0, 4, 8, 12].forEach((wx) => {
    addBox(nsoe, wx, 2.0, 10.1, 1.1, 10.8, 0.3, mats.windowDark, { castShadow: false });
  });
  // Elevated concrete pedestrian bridge linking straight to Library (G/E)
  addBox(nsoe, 0, 4.2, -19, 6.2, 0.65, 16, mats.limestone, { collide: true, cameraCollide: true });
  addBox(nsoe, -3.0, 4.85, -19, 0.22, 1.0, 16, mats.darkSteel, { castShadow: false });
  addBox(nsoe, 3.0, 4.85, -19, 0.22, 1.0, 16, mats.darkSteel, { castShadow: false });
  addSign(nsoe, -16.2, 8.6, 8, 11.2, 1.8, 'SCHOOL OF EDUCATION', 'NEW LIBRARY EXTENSION', -Math.PI * 0.5, '#0f766e');
  // Small potted rooftop terrace trees
  addFanPalm(nsoe, -11, -3, 3.2);
  addTealBench(group, 86, 108, -Math.PI * 0.5);

  // =========================================================================
  // 7. SAHSOL — SCHOOL OF LAW (D — 52, 148) [NO DOME, PAIRED WINDOWS, SLANTED SIGN!]
  // =========================================================================
  const law = new THREE.Group();
  law.position.set(52, 0, 148);
  group.add(law);
  addBox(law, -4, 0, 0, 48, 10.2, 16, mats.redBrick, {
    collide: true,
    worldOffsetX: 52,
    worldOffsetZ: 148,
  });
  addBox(law, -4, 10.2, 0, 48.6, 0.45, 16.6, mats.redBrickDark);
  addBox(law, -4, 10.65, 0, 48.4, 0.22, 16.4, mats.roofBrown, { castShadow: false });
  // Deep right-side cantilevered breezeway recess
  addBox(law, 24, 0, -4, 8, 10.2, 8, mats.redBrick, { collide: true, worldOffsetX: 52, worldOffsetZ: 148, cameraCollide: true });
  addBox(law, 24, 6.6, 4, 8, 3.6, 8, mats.redBrick, { collide: true, cameraCollide: true });
  addBox(law, 24, 10.2, 0, 8.4, 0.55, 16.6, mats.roofBrown);
  // Signature tight pairs of tall narrow vertical dark windows!
  [-22, -16, -10, -4, 2, 8, 14].forEach((gx) => {
    [-0.6, 0.6].forEach((po) => {
      [1.4, 4.4, 7.3].forEach((wy) => {
        addBox(law, gx + po, wy, -8.1, 0.62, 2.2, 0.24, mats.windowDark, { castShadow: false });
        addBox(law, gx + po, wy, 8.1, 0.62, 2.2, 0.24, mats.windowDark, { castShadow: false });
      });
    });
  });
  addBox(law, 0, 0.04, -12, 52, 0.06, 9, mats.plazaPaver, { castShadow: false });
  addHedge(law, -6, -9, 26, 1.3, 0.72, 'pink');
  [-12, 0, 12].forEach((bx) => addTealBench(law, bx, -11.4, 0));
  const lawSign = new THREE.Mesh(unitBox, mats.concrete);
  lawSign.position.set(2, 1.0, -16.5);
  lawSign.scale.set(11.5, 2.0, 0.6);
  lawSign.rotation.x = -0.14;
  law.add(lawSign);
  addLocalBoxCollider(law, 2, 0, -16.5, 11.6, 2.2, 1.2, false);
  addSign(law, 2, 1.05, -16.9, 11.1, 1.75, 'SHAIKH AHMAD HASSAN', 'SCHOOL OF LAW · D', Math.PI, '#d2cec4', '#1f2937', '#1f2937', 'none');
  addFanPalm(law, -24, -12, 6.0);

  // =========================================================================
  // 8. SBASSE / SSE (C — -156, 82) [CREAM LIMESTONE COLONNADE FACING EAST!]
  // =========================================================================
  addBrickWing(group, -162, 82, 24, 13.8, 86, 3, { n: true, s: true, e: false, w: true }, { solarRoof: true });
  const sseF = new THREE.Group();
  sseF.position.set(-144, 0, 82);
  sseF.rotation.y = Math.PI * 0.5; // Faces East across lawn toward LUMS Square!
  group.add(sseF);

  addBox(sseF, 0, 0, -3.5, 62, 4.6, 5, mats.windowDark, { collide: true, cameraCollide: true });
  addBox(sseF, 0, 0, -0.5, 66, 0.35, 8, mats.plazaPaver, { castShadow: false });
  // 10 monumental cream-limestone colonnade pillars (solid colliders!)
  for (let i = -4.5; i <= 4.5; i += 1) {
    addBox(sseF, i * 6.2, 0, 3.0, 1.2, 14.2, 1.2, mats.limestone, { collide: true, cameraCollide: true });
  }
  addBox(sseF, 0, 4.5, 2.9, 60, 1.5, 1.4, mats.limestone, { collide: true, cameraCollide: true });
  addBox(sseF, 0, 12.6, 2.9, 60.4, 1.8, 1.5, mats.limestone, { collide: true, cameraCollide: true });
  addBox(sseF, 0, 14.4, -0.5, 62, 0.25, 8.2, mats.roofBrown, { castShadow: false });
  addSign(sseF, 0, 5.25, 3.68, 22, 1.15, 'SCHOOL OF SCIENCE & ENGINEERING', undefined, 0, '#e8e1d2', '#6a5534', '#6a5534', 'none');
  // Recessed red-brick vertical panels inside limestone grid
  for (let i = -4; i <= 4; i += 1) {
    addBox(sseF, i * 6.2, 6.0, 2.3, 4.4, 6.6, 1.1, mats.redBrick);
    [6.6, 8.8, 11.0].forEach((wy) => {
      addBox(sseF, i * 6.2 + 3.1, wy, 2.2, 1.1, 1.8, 0.45, mats.windowDark, { castShadow: false });
    });
  }
  addHedge(sseF, -12, 8.8, 20, 2.2, 0.72, 'red');
  addHedge(sseF, 12, 8.8, 20, 2.2, 0.72, 'red');
  [-18, -6, 6, 18].forEach((bx) => {
    addBox(sseF, bx, 0, 7.2, 0.24, 1.0, 0.24, mats.darkSteel, { castShadow: false });
    addLocalCircleCollider(sseF, bx, 0, 7.2, 0.36, 1.25, false);
    lanternLights.push(
      addBox(sseF, bx, 0.96, 7.2, 0.28, 0.22, 0.28, mats.lanternEmissive, {
        castShadow: false,
        keepMesh: true,
      }),
    );
  });

  // =========================================================================
  // 9. REDC (F — 24, 2) [CROSS WINGS + OCTAGONAL NORTH PAVILION!]
  // =========================================================================
  addBrickWing(group, 24, 10, 68, 9.0, 14, 2, { n: true, s: true, e: true, w: true }, { ivyFloors: 1, solarRoof: true });
  addBrickWing(group, 24, 2, 18, 9.4, 26, 2, { n: false, s: true, e: false, w: false }, { ivyFloors: 1 });
  const redcOctGeo = trackGeo(new THREE.CylinderGeometry(12, 12, 9.6, 8));
  const redcOct = new THREE.Mesh(redcOctGeo, mats.redBrick);
  redcOct.position.set(24, 4.8, -14);
  redcOct.castShadow = true;
  redcOct.receiveShadow = true;
  group.add(redcOct);
  const redcRoofGeo = trackGeo(new THREE.CylinderGeometry(12.4, 12.4, 0.6, 8));
  const redcRoof = new THREE.Mesh(redcRoofGeo, mats.roofBrown);
  redcRoof.position.set(24, 9.8, -14);
  group.add(redcRoof);
  colliders.push({ minX: 13, maxX: 35, minZ: -25, maxZ: -3, topY: 9.8 });
  addSign(group, 24, 7.6, 17.6, 12.0, 1.9, 'REDC · F', 'EXECUTIVE DEVELOPMENT CENTRE', 0, '#713f12');
  addFanPalm(group, 8, 20, 5.8);
  addFanPalm(group, 40, 20, 6.2);

  // =========================================================================
  // 10. SDSB (A — 112, -74) [CURVED TOWER FACING SOUTH + BLACK GRANITE SIGN!]
  // =========================================================================
  const sdsb = new THREE.Group();
  sdsb.position.set(112, 0, -74);
  group.add(sdsb); // Front faces South (+Z) toward Mosque lawn!

  [
    { w: 50, d: 24, h: 3.6, y: 0 },
    { w: 48, d: 22.8, h: 3.6, y: 3.6 },
    { w: 46, d: 21.6, h: 3.6, y: 7.2 },
    { w: 44, d: 20.4, h: 3.6, y: 10.8 },
  ].forEach((lv) => {
    addBox(sdsb, 0, lv.y, 0, lv.w, lv.h, lv.d, mats.redBrick);
    addBox(sdsb, 0, lv.y + lv.h - 0.18, 0, lv.w + 0.2, 0.22, lv.d + 0.2, mats.redBrickDark, { castShadow: false });
  });
  addBox(sdsb, 0, 14.35, 0, 44.0, 0.24, 20.4, mats.roofBrown, { castShadow: false });
  addSolarArray(sdsb, 0, 14.6, 0, 40, 16);
  [-9.5, 9.5].forEach((sx) => {
    addBox(sdsb, sx, 0.2, 10.8, 1.8, 14.0, 2.2, mats.windowDark, { castShadow: false });
  });
  [-19, -14.5, 14.5, 19].forEach((wx) => {
    [1.2, 4.8, 8.4, 12.0].forEach((wy) => {
      addBox(sdsb, wx, wy, 11.4 - wy * 0.08, 1.9, 2.2, 0.45, mats.windowDark, { castShadow: false });
      addBox(sdsb, wx, wy, -11.4 + wy * 0.08, 1.9, 2.2, 0.45, mats.windowDark, { castShadow: false });
    });
  });
  const sTowerGeo = trackGeo(new THREE.CylinderGeometry(8.2, 8.8, 16.5, 22, 1, false, -Math.PI * 0.5, Math.PI));
  const sTower = new THREE.Mesh(sTowerGeo, mats.redBrick);
  sTower.position.set(0, 8.25, 7.6);
  sTower.castShadow = true;
  sdsb.add(sTower);
  const sTowerCapGeo = trackGeo(new THREE.CylinderGeometry(8.35, 8.35, 0.35, 22, 1, false, -Math.PI * 0.5, Math.PI));
  const sTowerCap = new THREE.Mesh(sTowerCapGeo, mats.roofBrown);
  sTowerCap.position.set(0, 16.55, 7.6);
  sdsb.add(sTowerCap);
  addBox(sdsb, 0, 0, 13.8, 7.2, 4.8, 4.2, mats.windowDark, { castShadow: false });
  lanternLights.push(
    addBox(sdsb, 0, 4.6, 14.2, 5.4, 0.22, 2.4, mats.portalGlow, {
      castShadow: false,
      keepMesh: true,
    }),
  );
  [-5.2, -1.8, 1.8, 5.2].forEach((dx) => {
    const dz = Math.sqrt(Math.max(0, 8.4 * 8.4 - dx * dx)) * 0.96 + 7.5;
    const ry = Math.atan2(dx, dz - 7.6);
    [5.8, 9.2, 12.6].forEach((wy) => {
      addBox(sdsb, dx, wy, dz, 1.6, 2.1, 0.4, mats.windowDark, { castShadow: false, rotY: ry });
    });
  });
  addBox(sdsb, 0, 14.6, 15.6, 1.8, 1.4, 0.55, mats.windowGlass, { castShadow: false });
  addBox(sdsb, 0, 0, 21.0, 9.2, 2.4, 0.75, mats.blackGranite);
  addSign(sdsb, 0, 1.25, 21.42, 8.8, 2.0, 'SULEMAN DAWOOD', 'SCHOOL OF BUSINESS · A', 0, '#1b1e23', '#f1f5f9', '#cbd5e1', 'none');
  colliders.push(
    { minX: 112 - 25.2, maxX: 112 + 25.2, minZ: -74 - 12.2, maxZ: -74 + 12.2, topY: 14.4 },
    { minX: 112 - 8.6, maxX: 112 + 8.6, minZ: -74 + 8, maxZ: -74 + 16.5, topY: 16.5 },
    { minX: 112 - 4.7, maxX: 112 + 4.7, minZ: -74 + 20.5, maxZ: -74 + 21.5, topY: 2.4 },
  );

  // =========================================================================
  // 11. MASJID-E-LUMS (I — 112, -4) [TILTED 20° TOWARD QIBLA, WHITE DOME & TWIN MINARETS!]
  // =========================================================================
  const mosque = new THREE.Group();
  mosque.position.set(112, 0, -4);
  mosque.rotation.y = -0.35; // Authentic Qibla tilt!
  group.add(mosque);
  addBox(mosque, 0, 0, 0, 28, 0.7, 20, mats.marbleWhite, { castShadow: false });
  addBox(mosque, 0, 0.7, 1, 20, 7.6, 14, mats.marbleWhite);
  addBox(mosque, 0, 0.7, 1, 20.4, 2.1, 14.4, mats.redBrick);
  // Golden roof slab & iconic golden dome on clean white marble walls!
  addBox(mosque, 0, 8.3, 1, 20.4, 0.35, 14.4, mats.gold, { castShadow: false });
  const drumGeo = trackGeo(new THREE.CylinderGeometry(5.0, 5.2, 2.0, 14));
  const drum = new THREE.Mesh(drumGeo, mats.creamStone);
  drum.position.set(2, 9.2, 1);
  mosque.add(drum);
  const mDomeGeo = trackGeo(new THREE.SphereGeometry(4.9, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2));
  const mDome = new THREE.Mesh(mDomeGeo, mats.gold);
  mDome.position.set(2, 10.1, 1);
  mDome.castShadow = true;
  mosque.add(mDome);
  addBox(mosque, 2, 14.9, 1, 0.25, 2.3, 0.25, mats.gold);
  // Twin slender minarets (solid colliders!)
  [-10.2, 10.2].forEach((mx) => {
    addBox(mosque, mx, 0.7, -7.2, 2.4, 19.5, 2.4, mats.redBrick, { collide: true, cameraCollide: true });
    addBox(mosque, mx, 14.6, -7.2, 3.2, 0.7, 3.2, mats.marbleWhite);
    addBox(mosque, mx, 20.2, -7.2, 2.0, 3.2, 2.0, mats.marbleWhite);
    const capGeo = trackGeo(new THREE.ConeGeometry(1.4, 2.8, 8));
    const cap = new THREE.Mesh(capGeo, mats.gold);
    cap.position.set(mx, 24.8, -7.2);
    mosque.add(cap);
  });
  addBox(mosque, -2, 0.7, -9.2, 9.2, 0.35, 3.2, mats.creamStone, { collide: true, cameraCollide: false });
  const mPool = addBox(mosque, -2, 0.96, -9.2, 8.2, 0.16, 2.4, mats.water, { castShadow: false, keepMesh: true });
  waterMeshes.push(mPool);
  addSign(mosque, 0, 7.2, -6.2, 9.6, 1.8, 'MOSQUE · I', 'MASJID-E-LUMS', Math.PI, '#0f766e');
  colliders.push({ minX: 112 - 12, maxX: 112 + 12, minZ: -4 - 9, maxZ: -4 + 9, topY: 9 });

  // =========================================================================
  // 12. SPORTS COMPLEX (O), AQUATIC CENTRE (Q), CRICKET (P), FOOTBALL (U), HOCKEY (V), COURTS (M, N)
  // =========================================================================
  // Giant octagonal Sports Complex (O — 24, -74)
  const spOct = new THREE.Group();
  spOct.position.set(24, 0, -74);
  group.add(spOct);
  const oBaseGeo = trackGeo(new THREE.CylinderGeometry(20, 21, 9.0, 8));
  const oBase = new THREE.Mesh(oBaseGeo, mats.redBrick);
  oBase.position.y = 4.5;
  oBase.castShadow = true;
  oBase.receiveShadow = true;
  spOct.add(oBase);
  const oRoofGeo = trackGeo(new THREE.ConeGeometry(21.5, 4.6, 8));
  const oRoof = new THREE.Mesh(oRoofGeo, mats.roofGreen);
  oRoof.position.y = 11.3;
  oRoof.rotation.y = Math.PI / 8;
  spOct.add(oRoof);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const arm = new THREE.Mesh(unitBox, mats.redBrickDark);
    arm.position.set(Math.sin(a) * 21, 3.8, Math.cos(a) * 21);
    arm.scale.set(9.5, 7.6, 12.5);
    arm.rotation.y = a;
    arm.castShadow = true;
    spOct.add(arm);
  }
  addSign(spOct, 0, 7.2, 26.8, 12.0, 1.9, 'SPORTS COMPLEX · O', 'GYMS & INDOOR COURTS', 0, '#065f46');
  colliders.push({ minX: 24 - 22, maxX: 24 + 22, minZ: -74 - 22, maxZ: -74 + 22, topY: 11 });

  // Coca-Cola Aquatic Centre (Q — 24, -112): bright white pyramidal roof!
  addBox(group, 24, 0, -112, 34, 7.2, 22, mats.redBrick, { collide: true });
  const qRoofGeo = trackGeo(new THREE.ConeGeometry(22.5, 6.2, 4));
  const qRoof = new THREE.Mesh(qRoofGeo, mats.roofBrown);
  qRoof.position.set(24, 10.3, -112);
  qRoof.rotation.y = Math.PI * 0.25;
  qRoof.scale.set(1.12, 1, 0.72);
  qRoof.castShadow = true;
  group.add(qRoof);
  addSign(group, 24, 5.4, -100.8, 12.0, 1.8, 'AQUATIC CENTRE · Q', 'COCA-COLA POOL', 0, '#0284c7');

  // Cricket Oval (P — -20, -136)
  const crGeo = trackGeo(new THREE.CylinderGeometry(36, 36, 0.08, 36));
  const crOval = new THREE.Mesh(crGeo, mats.cricketTurf);
  crOval.position.set(-20, 0.04, -136);
  crOval.scale.set(1.32, 1, 0.65);
  crOval.receiveShadow = true;
  group.add(crOval);
  const ropeGeo = trackGeo(new THREE.TorusGeometry(33, 0.18, 6, 40));
  const rope = new THREE.Mesh(ropeGeo, mats.roadStripe);
  rope.rotation.x = Math.PI / 2;
  rope.scale.set(1.32, 0.65, 1);
  rope.position.set(-20, 0.14, -136);
  group.add(rope);
  addBox(group, -20, 0.09, -136, 3.2, 0.06, 16, mats.pitchClay, { castShadow: false });
  [
    [-64, -148],
    [22, -148],
    [-64, -120],
    [22, -120],
  ].forEach(([fx, fz]) => {
    addBox(group, fx, 0, fz, 0.7, 20, 0.7, mats.darkSteel);
    circleColliders.push({ x: fx, z: fz, r: 0.55, topY: 20, cameraCollide: false });
    lanternLights.push(
      addBox(group, fx, 19.5, fz, 3.8, 1.8, 0.9, mats.lanternEmissive, {
        castShadow: false,
        keepMesh: true,
      }),
    );
  });

  // Football Ground (U — -44, -182) & Hockey Ground (V — 78, -176)
  addBox(group, -44, 0.03, -182, 88, 0.06, 38, mats.cricketTurf, { castShadow: false });
  addBox(group, -44, 0.1, -182, 82, 0.02, 0.35, mats.roadStripe, { castShadow: false });
  addBox(group, 78, 0.03, -176, 76, 0.06, 36, mats.cricketTurf, { castShadow: false });
  addBox(group, 78, 0.1, -176, 70, 0.02, 0.35, mats.roadStripe, { castShadow: false });

  // Relocated Courts (100% clear of all roads & trees!)
  // Volleyball Court (N) — behind/right of Male Hostel I-tower (-48, -76), 22m clear of road!
  addBox(group, -48, 0.05, -76, 18, 0.06, 12, mats.pitchClay, { castShadow: false });
  addBox(group, -48, 0.115, -81.5, 17, 0.015, 0.2, mats.roadStripe, { castShadow: false });
  addBox(group, -48, 0.115, -70.5, 17, 0.015, 0.2, mats.roadStripe, { castShadow: false });
  addBox(group, -56.5, 0.115, -76, 0.2, 0.015, 11.2, mats.roadStripe, { castShadow: false });
  addBox(group, -39.5, 0.115, -76, 0.2, 0.015, 11.2, mats.roadStripe, { castShadow: false });
  // Volleyball net posts & net mesh
  [-81.8, -70.2].forEach((nz) => {
    addBox(group, -48, 0, nz, 0.24, 2.5, 0.24, mats.darkSteel);
    circleColliders.push({ x: -48, z: nz, r: 0.28, topY: 2.5, cameraCollide: false });
  });
  addBox(group, -48, 1.45, -76, 0.08, 0.95, 11.4, mats.roadStripe, { castShadow: false });

  // Full Basketball Court with twin hoops & backboards (-18, -76), 14m clear of road!
  addBox(group, -18, 0.05, -76, 18, 0.06, 28, mats.courtBlue, { castShadow: false });
  addBox(group, -18, 0.115, -76, 16.5, 0.015, 0.22, mats.roadStripe, { castShadow: false }); // center line
  addBox(group, -18, 0.115, -85.5, 5.2, 0.015, 6.2, mats.courtClay, { castShadow: false }); // north paint
  addBox(group, -18, 0.115, -66.5, 5.2, 0.015, 6.2, mats.courtClay, { castShadow: false }); // south paint
  addBox(group, -26.2, 0.115, -76, 0.2, 0.015, 26.8, mats.roadStripe, { castShadow: false });
  addBox(group, -9.8, 0.115, -76, 0.2, 0.015, 26.8, mats.roadStripe, { castShadow: false });
  addBox(group, -18, 0.115, -89.4, 16.6, 0.015, 0.2, mats.roadStripe, { castShadow: false });
  addBox(group, -18, 0.115, -62.6, 16.6, 0.015, 0.2, mats.roadStripe, { castShadow: false });
  // Twin Basketball hoop poles, glass backboards & orange rims
  [-1, 1].forEach((dir) => {
    const hz = -76 + dir * 13.8;
    addBox(group, -18, 0, hz, 0.34, 3.6, 0.34, mats.darkSteel);
    circleColliders.push({ x: -18, z: hz, r: 0.36, topY: 3.6, cameraCollide: false });
    addBox(group, -18, 3.1, hz - dir * 0.65, 2.2, 1.35, 0.14, mats.marbleWhite, { castShadow: true });
    addBox(group, -18, 3.35, hz - dir * 0.74, 0.8, 0.62, 0.06, mats.awningRed, { castShadow: false });
    addBox(group, -18, 3.02, hz - dir * 1.15, 0.72, 0.1, 0.72, mats.awningAmber, { castShadow: false });
  });

  // Blue Tennis Courts (M — moved cleanly to east sports lawn beside SDSB: 158, -76)
  addBox(group, 158, 0.045, -76, 25, 0.055, 34, mats.grassAlt, { castShadow: false });
  [-84, -68].forEach((tz) => {
    addBox(group, 158, 0.105, tz, 22, 0.04, 13.2, mats.courtBlue, { castShadow: false });
    addBox(group, 158, 0.15, tz, 0.16, 0.95, 13.0, mats.roadStripe, { castShadow: false });
    [-6.6, 6.6].forEach((nz) => {
      addBox(group, 158, 0, tz + nz, 0.2, 1.2, 0.2, mats.darkSteel);
      circleColliders.push({ x: 158, z: tz + nz, r: 0.24, topY: 1.2, cameraCollide: false });
    });
  });

  // =========================================================================
  // 13. MALE HOSTELS (J), POWER GRID, FEMALE HOSTELS (K), VC HOUSE (W), DAYCARE (X)
  // =========================================================================
  // Male Hostels M1–M4 quad (-146, -74)
  addBrickWing(group, -162, -92, 22, 9.6, 18, 3, { n: true, s: true, e: true, w: true }, { ivyFloors: 1, solarRoof: true });
  addBrickWing(group, -130, -92, 22, 9.6, 18, 3, { n: true, s: true, e: true, w: true }, { ivyFloors: 1, solarRoof: true });
  addBrickWing(group, -162, -56, 22, 9.6, 18, 3, { n: true, s: true, e: true, w: true }, { ivyFloors: 1, solarRoof: true });
  addBrickWing(group, -130, -56, 22, 9.6, 18, 3, { n: true, s: true, e: true, w: true }, { ivyFloors: 1, solarRoof: true });
  // Twin H-shaped Male Hostels (-146, -8)
  addBrickWing(group, -160, -8, 22, 10.2, 42, 3, { n: true, s: true, e: true, w: true }, { ivyFloors: 1, solarRoof: true });
  addBrickWing(group, -132, -8, 22, 10.2, 42, 3, { n: true, s: true, e: true, w: true }, { ivyFloors: 1, solarRoof: true });
  // Tall 5-story I-shaped Male Hostel Tower (-74, -74)
  addBrickWing(group, -74, -74, 24, 15.6, 42, 5, { n: true, s: true, e: true, w: true }, { ivyFloors: 1, solarRoof: true });
  addSign(group, -74, 12.2, -52.6, 10.5, 1.9, 'MALE HOSTELS · J', 'M1 – M7 QUADS', 0, '#3730a3');

  // Campus Electricity Grid & Facilities Management (-66, -6)
  addBrickWing(group, -66, -6, 30, 6.8, 38, 2, { n: true, s: true, e: true, w: true }, { solarRoof: true });
  addBox(group, -66, 7.2, -12, 8, 2.2, 6, mats.darkSteel);
  addBox(group, -66, 7.2, 0, 6, 1.8, 8, mats.concrete);
  addSign(group, -50.6, 5.4, -6, 11.2, 1.8, 'POWER GRID & MGMT', 'FACILITIES STATION', Math.PI * 0.5, '#475569');

  // Female Hostels (K) — entire east & southeast belt!
  addBrickWing(group, 164, 70, 30, 10.4, 42, 3, { n: true, s: true, e: true, w: true }, { ivyFloors: 1, solarRoof: true });
  addBrickWing(group, 136, 146, 52, 10.0, 22, 3, { n: true, s: true, e: true, w: true }, { ivyFloors: 1, solarRoof: true });
  addBrickWing(group, 214, 102, 32, 10.4, 40, 3, { n: true, s: true, e: true, w: true }, { ivyFloors: 1, solarRoof: true });
  addSign(group, 148.6, 7.6, 70, 11.2, 1.8, 'FEMALE HOSTELS · K', 'RESIDENTIAL QUADS', -Math.PI * 0.5, '#4f46e5');

  // VC House (W — 198, 54) & Daycare Centre (X — 204, -12)
  addBrickWing(group, 198, 54, 22, 7.2, 16, 2, { n: true, s: true, e: true, w: true }, { ivyFloors: 1 });
  addSign(group, 198, 5.4, 62.6, 7.8, 1.5, 'VC HOUSE · W', undefined, 0, '#7c2d12');
  addBrickWing(group, 204, -12, 24, 6.2, 18, 1, { n: true, s: true, e: true, w: true });
  addSign(group, 191.5, 4.8, -12, 8.2, 1.5, 'DAYCARE · X', undefined, -Math.PI * 0.5, '#0f766e');

  // =========================================================================
  // 14. PARKING (S, T), VIGILANCE (R), IN GATE (Y) & OUT GATE (Z)
  // =========================================================================
  // Free Parking (S) shifted cleanly west of West N–S Ave with short driveway connector!
  addBox(group, -142, 0.03, -140, 54, 0.05, 24, mats.asphalt, { castShadow: false }); // Free Parking (S)
  addBox(group, -112.9, 0.03, -140, 4.4, 0.05, 10, mats.asphalt, { castShadow: false }); // Driveway to West N-S Ave
  addBox(group, -120, 0.03, 144, 52, 0.05, 18, mats.asphalt, { castShadow: false }); // Visitor Parking (T)
  addBrickWing(group, -168, 152, 18, 5.4, 14, 1, { n: true, s: true, e: true, w: true }); // Vigilance (R)
  addSign(group, -168, 4.6, 144.6, 7.6, 1.4, 'VIGILANCE · R', undefined, Math.PI, '#475569');

  const addGate = (gx: number, gz: number, label: string, sub: string) => {
    addBox(group, gx - 8, 0, gz, 3.2, 7.8, 4.0, mats.redBrickIvy, { collide: true, cameraCollide: true });
    addBox(group, gx + 8, 0, gz, 3.2, 7.8, 4.0, mats.redBrickIvy, { collide: true, cameraCollide: true });
    addBox(group, gx, 6.2, gz, 19.6, 2.1, 4.4, mats.redBrick, { collide: true, cameraCollide: true });
    addBox(group, gx, 8.3, gz, 19.8, 0.28, 4.6, mats.roofBrown, { castShadow: false });
    addSign(group, gx, 7.3, gz - 2.35, 10.5, 2.0, label, sub, Math.PI);
    addSign(group, gx, 7.3, gz + 2.35, 10.5, 2.0, label, sub, 0);
  };
  addGate(-138, 166, 'IN GATE · Y', 'LUMS SECTOR U');
  addGate(-10, 166, 'OUT GATE · Z', 'LUMS LAHORE');

  // Flags at In Gate (Y)
  const flagGeo = trackGeo(new THREE.BoxGeometry(2.8, 1.7, 0.14));
  const pakMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.7 }));
  const lumsFlagMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb44332, roughness: 0.7 }));
  [-152, -124].forEach((fx, i) => {
    addBox(group, fx, 0, 162, 0.24, 12.5, 0.24, mats.darkSteel);
    circleColliders.push({ x: fx, z: 162, r: 0.34, topY: 12.5, cameraCollide: false });
    const flag = new THREE.Mesh(flagGeo, i === 0 ? pakMat : lumsFlagMat);
    flag.position.set(fx + 1.5, 11.2, 162);
    group.add(flag);
    flagMeshes.push(flag);
  });

  // Detailed batched parked cars in Free Parking (S) & Visitor Parking (T) with stall stripes!
  const freeLotX = -142;
  const freeLotZ = -140;
  const visLotX = -120;
  const visLotZ = 144;
  addSign(group, freeLotX, 3.2, freeLotZ + 12.6, 9.6, 1.5, 'FREE PARKING · S', 'STUDENT & FACULTY LOT', 0, '#1e293b');
  addSign(group, visLotX, 3.2, visLotZ - 9.6, 9.6, 1.5, 'VISITOR PARKING · T', 'IN GATE BOULEVARD', Math.PI, '#1e293b');

  // Crisp painted parking stall lines
  for (let i = 0; i <= 10; i++) {
    const sx = freeLotX - 27.5 + i * 5.5;
    addBox(group, sx, 0.085, freeLotZ - 6.8, 0.18, 0.015, 5.8, mats.roadStripe, { castShadow: false });
    addBox(group, sx, 0.085, freeLotZ + 6.8, 0.18, 0.015, 5.8, mats.roadStripe, { castShadow: false });
  }
  for (let i = 0; i <= 8; i++) {
    const sx = visLotX - 22 + i * 5.5;
    addBox(group, sx, 0.085, visLotZ - 4.2, 0.18, 0.015, 5.4, mats.roadStripe, { castShadow: false });
    addBox(group, sx, 0.085, visLotZ + 4.2, 0.18, 0.015, 5.4, mats.roadStripe, { castShadow: false });
  }

  const carPaintMats = [
    trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.35 })), // White
    trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.5 })), // Silver
    trackMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.34, metalness: 0.35 })), // Red
    trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.34, metalness: 0.4 })), // Blue
    trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.45 })), // Charcoal
    trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.36, metalness: 0.3 })), // Amber
  ];
  const carTireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 }));
  const addParkedCar = (cx: number, cz: number, colorIdx: number, facingNorth: boolean) => {
    const cm = carPaintMats[colorIdx % carPaintMats.length];
    const dir = facingNorth ? -1 : 1;
    // Chassis + cabin + tinted glass + 4 wheels + headlights/taillights (all batched via addBox!)
    addBox(group, cx, 0.28, cz, 2.1, 0.78, 4.2, cm, { collide: true, cameraCollide: false });
    addBox(group, cx, 1.06, cz - dir * 0.15, 1.78, 0.62, 2.2, cm);
    addBox(group, cx, 1.12, cz - dir * 0.15, 1.84, 0.42, 1.9, mats.windowDark, { castShadow: false });
    [-0.98, 0.98].forEach((wx) => {
      [-1.3, 1.3].forEach((wz) => {
        addBox(group, cx + wx, 0.08, cz + wz, 0.3, 0.52, 0.54, carTireMat, { castShadow: false });
      });
    });
    [-0.65, 0.65].forEach((lx) => {
      addBox(group, cx + lx, 0.58, cz + dir * 2.11, 0.36, 0.18, 0.08, mats.lanternEmissive, { castShadow: false });
    });
  };

  // Free Parking (S): 12 realistic parked cars in double rows
  [-24.75, -19.25, -13.75, -8.25, 2.75, 8.25, 19.25, 24.75].forEach((dx, idx) => {
    addParkedCar(freeLotX + dx, freeLotZ - 6.8, idx, false);
  });
  [-24.75, -13.75, -2.75, 8.25, 13.75, 24.75].forEach((dx, idx) => {
    addParkedCar(freeLotX + dx, freeLotZ + 6.8, idx + 2, true);
  });
  // Visitor Parking (T): 10 realistic parked cars in double rows
  [-19.25, -13.75, -8.25, 2.75, 13.75, 19.25].forEach((dx, idx) => {
    addParkedCar(visLotX + dx, visLotZ - 4.2, idx + 1, false);
  });
  [-19.25, -2.75, 8.25, 19.25].forEach((dx, idx) => {
    addParkedCar(visLotX + dx, visLotZ + 4.2, idx + 4, true);
  });

  // =========================================================================
  // 15. LUSH DIVERSE & FLOWERING TREES, CYPRESSES, BENCH WALKS & STREETLAMPS
  // =========================================================================
  // Centralized road-clearance check: ZERO trees, canopies, or lamps on any road or cul-de-sac!
  const isOnAnyRoad = (x: number, z: number, pad = 2.0): boolean => {
    if (x > -110.75 - pad && x < -101.25 + pad && z > -151 - pad && z < 135 + pad) return true; // West N-S
    if (x > 73.25 - pad && x < 82.75 + pad && z > -148 - pad && z < 128 + pad) return true; // East N-S
    if (x > 176.25 - pad && x < 183.75 + pad && z > -112 - pad && z < 148 + pad) return true; // Far-East N-S
    if (z > -47.75 - pad && z < -40.25 + pad && x > -108 - pad && x < 180 + pad) return true; // Upper E-W
    if (z > 26.75 - pad && z < 37.25 + pad && x > -142 - pad && x < 186 + pad) return true; // Central E-W
    if (z > 122.75 - pad && z < 133.25 + pad && x > -169 - pad && x < 221 + pad) return true; // South Main E-W
    if (Math.hypot(x - 24, z - 124) < 16.5 + pad) return true; // Academic Block South cul-de-sac
    return false;
  };

  // Automatic exclusion filter: keeps entire tree trunks AND rotated wide canopies off every road/lot/court/building!
  const isClearForTree = (x: number, z: number): boolean => {
    // 1. All 6 asphalt roads + cul-de-sac with wide canopy overhang clearance (4.8m!)
    if (isOnAnyRoad(x, z, 4.8)) return false;
    // 2. Parking lots (Free S shifted west & Visitor T)
    if (x > -173 && x < -111 && z > -156 && z < -124) return false;
    if (x > -150 && x < -90 && z > 131 && z < 157) return false;
    // 3. All sports fields & relocated courts
    const cdx = (x + 20) / 53;
    const cdz = (z + 136) / 29;
    if (cdx * cdx + cdz * cdz < 1) return false; // Cricket oval
    if (x > -92 && x < 4 && z > -205 && z < -159) return false; // Football
    if (x > 36 && x < 120 && z > -198 && z < -154) return false; // Hockey
    if (x > -62 && x < -34 && z > -87 && z < -65) return false; // Volleyball (N)
    if (x > -32 && x < -4 && z > -95 && z < -57) return false; // Basketball
    if (x > 141 && x < 175 && z > -97 && z < -55) return false; // Tennis (M)
    // 4. Khokha plaza & terracotta pedestrian spine
    if (x > -62 && x < -26 && z > 54 && z < 106) return false;
    if (x > -38 && x < -26 && z > -42 && z < 134) return false;
    // 5. All existing building / wall colliders (generous canopy clearance)
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if ((c.minY ?? 0) > 1.5) continue;
      if (x > c.minX - 3.6 && x < c.maxX + 3.6 && z > c.minZ - 3.6 && z < c.maxZ + 3.6) return false;
    }
    return true;
  };

  const treeCoords: Array<[number, number, number, boolean]> = [];
  const addTree = (x: number, z: number, sc = 1, cyp = false) => {
    if (isClearForTree(x, z)) treeCoords.push([x, z, sc, cyp]);
  };

  // Iconic tree-lined Central E–W Avenue (z = 32) — pulled cleanly onto grassy verges!
  for (let x = -118; x <= 168; x += 22) {
    if (Math.abs(x - 24) < 20) continue;
    addTree(x, 20.5, 1.25);
    addTree(x, 43.5, 1.25);
  }
  // West N–S Avenue & Shaded Khokha–Acad Brick Spine
  for (let z = -110; z <= 116; z += 22) {
    addTree(-95.5, z, 1.2);
    if (z < 52 || z > 106) addTree(-21, z, 1.28);
  }
  // East N–S Avenue (SDSB -> Mosque -> Library)
  for (let z = -100; z <= 114; z += 22) {
    addTree(67.5, z, 1.22);
    addTree(88.5, z, 1.2);
  }
  // Cypresses framing Mosque (I)
  [92, 98, 126, 132].forEach((cx) => {
    addTree(cx, -18, 1.3, true);
    addTree(cx, 12, 1.25, true);
  });
  // Lush lawn canopy & flowering accent trees
  [
    [-8, -18], [58, -18], [134, -34], [150, -34], [-118, 56], [-118, 108],
    [164, 18], [166, 114], [218, 30], [216, 148], [6, 110], [42, 46],
    [98, 16], [132, 14], [148, 2], [-86, 18], [-126, 20], [-82, 114],
  ].forEach(([tx, tz]) => addTree(tx, tz, 1.38));

  // Perimeter tree ring
  for (let i = 0; i < 92; i++) {
    const a = (i / 92) * Math.PI * 2;
    const tx = 22 + Math.cos(a) * 218;
    const tz = -18 + Math.sin(a) * 188;
    if (tz > 148 && Math.abs(tx + 74) < 88) continue;
    addTree(tx, tz, 1.3 + (i % 3) * 0.22, i % 5 === 0);
  }

  // Diverse Lahore foliage & flowering tree palette!
  // Mix of rich greens (banyan, neem, olive, spring lime) + Jacaranda purple, Amaltas gold, Gulmohar coral, Kachnar pink
  const treeSpecies: Array<{ base: number; top: number; blossom?: number }> = [
    { base: 0x2e6f32, top: 0x4b9445 }, // Deep Banyan green
    { base: 0x3b8434, top: 0x67b34c }, // Lush Neem green
    { base: 0x558b2f, top: 0x8bc34a }, // Bright Spring lime
    { base: 0x4f6d2f, top: 0x899b38 }, // Sunlit Olive-gold green
    { base: 0x2a6041, top: 0x478c62 }, // Cool Forest emerald
    { base: 0x6d4aa3, top: 0x9b72e8, blossom: 0xc4b5fd }, // Jacaranda (purple!)
    { base: 0x4d7c2f, top: 0xeab308, blossom: 0xfef08a }, // Amaltas (golden rain!)
    { base: 0x3d6e2d, top: 0xea580c, blossom: 0xfd8b4a }, // Gulmohar (flame coral!)
    { base: 0x5f7d3a, top: 0xec4899, blossom: 0xf9a8d4 }, // Kachnar / Pink blossom!
    { base: 0x3f7d2f, top: 0x5ea83c, blossom: 0xfef9c3 }, // White-gold flowering neem
  ];
  // Weighted cycle so campus stays lush green (~62%) with joyful bursts of purple/gold/coral/pink flowering trees (~38%)!
  const speciesOrder = [0, 1, 5, 2, 3, 6, 4, 0, 7, 1, 2, 8, 3, 9, 4, 6];

  const normalTrees = treeCoords.filter((t) => !t[3]);
  const cypressTrees = treeCoords.filter((t) => t[3]);
  const trunkGeo = trackGeo(new THREE.BoxGeometry(0.85, 3.8, 0.85));
  const crownGeo = trackGeo(new THREE.BoxGeometry(4.4, 3.3, 4.4));
  const crownTopGeo = trackGeo(new THREE.BoxGeometry(2.9, 2.0, 2.9));
  const cypGeo = trackGeo(new THREE.BoxGeometry(1.7, 7.6, 1.7));
  const blossomGeo = trackGeo(new THREE.BoxGeometry(0.75, 0.65, 0.75));

  // Count how many blossom dots we'll place
  let blossomCount = 0;
  let tmpN = 0;
  treeCoords.forEach(([, , , isCyp]) => {
    if (!isCyp) {
      const sp = treeSpecies[speciesOrder[tmpN % speciesOrder.length]];
      if (sp.blossom !== undefined) blossomCount += 6;
      tmpN++;
    }
  });

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.trunk, treeCoords.length);
  const crownInst = new THREE.InstancedMesh(crownGeo, mats.foliageTinted, normalTrees.length);
  const crownTopInst = new THREE.InstancedMesh(crownTopGeo, mats.foliageTinted, normalTrees.length);
  const cypInst = new THREE.InstancedMesh(cypGeo, mats.foliageTinted, cypressTrees.length);
  const blossomInst = new THREE.InstancedMesh(
    blossomGeo,
    mats.blossomCluster,
    Math.max(1, blossomCount),
  );
  trunkInst.castShadow = true;
  crownInst.castShadow = true;
  cypInst.castShadow = true;

  let nIdx = 0;
  let cIdx = 0;
  let bIdx = 0;
  const blossomOffsets: Array<[number, number, number]> = [
    [1.8, 5.4, 1.5],
    [-1.7, 5.8, -1.6],
    [1.6, 6.2, -1.7],
    [-1.8, 5.1, 1.4],
    [0.9, 7.6, 1.1],
    [-0.9, 7.4, -1.0],
  ];

  treeCoords.forEach(([tx, tz, sc, isCyp], i) => {
    dummy.position.set(tx, 1.9 * sc, tz);
    dummy.scale.setScalar(sc);
    dummy.rotation.y = (i * 0.7) % Math.PI;
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    circleColliders.push({
      x: tx,
      z: tz,
      r: (isCyp ? 0.56 : 0.48) * sc,
      topY: 4.5 * sc,
      cameraCollide: false,
    });

    if (isCyp) {
      dummy.position.set(tx, 5.2 * sc, tz);
      dummy.scale.set(sc * 0.9, sc, sc * 0.9);
      dummy.updateMatrix();
      cypInst.setMatrixAt(cIdx, dummy.matrix);
      const cypPalette = [0x1f5c3a, 0x2a6e44, 0x366d2e, 0x245549];
      color.setHex(cypPalette[cIdx % cypPalette.length]);
      cypInst.setColorAt(cIdx, color);
      cIdx++;
    } else {
      const sp = treeSpecies[speciesOrder[nIdx % speciesOrder.length]];
      dummy.position.set(tx, 4.9 * sc, tz);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      crownInst.setMatrixAt(nIdx, dummy.matrix);
      color.setHex(sp.base);
      crownInst.setColorAt(nIdx, color);

      dummy.position.set(tx, 7.0 * sc, tz);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      crownTopInst.setMatrixAt(nIdx, dummy.matrix);
      color.setHex(sp.top);
      crownTopInst.setColorAt(nIdx, color);

      if (sp.blossom !== undefined) {
        color.setHex(sp.blossom);
        const rot = (i * 0.7) % Math.PI;
        const cosR = Math.cos(rot);
        const sinR = Math.sin(rot);
        for (let k = 0; k < blossomOffsets.length; k++) {
          const [ox, oy, oz] = blossomOffsets[k];
          dummy.position.set(
            tx + (ox * cosR - oz * sinR) * sc,
            oy * sc,
            tz + (ox * sinR + oz * cosR) * sc,
          );
          dummy.scale.setScalar(sc * (0.85 + ((i + k) % 3) * 0.16));
          dummy.updateMatrix();
          blossomInst.setMatrixAt(bIdx, dummy.matrix);
          blossomInst.setColorAt(bIdx, color);
          bIdx++;
        }
      }
      nIdx++;
    }
  });
  if (blossomCount === 0) {
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    blossomInst.setMatrixAt(0, dummy.matrix);
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  crownTopInst.instanceMatrix.needsUpdate = true;
  cypInst.instanceMatrix.needsUpdate = true;
  blossomInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  if (crownTopInst.instanceColor) crownTopInst.instanceColor.needsUpdate = true;
  if (cypInst.instanceColor) cypInst.instanceColor.needsUpdate = true;
  if (blossomInst.instanceColor) blossomInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  crownTopInst.computeBoundingSphere();
  cypInst.computeBoundingSphere();
  blossomInst.computeBoundingSphere();
  group.add(trunkInst, crownInst, crownTopInst, cypInst, blossomInst);

  // Larger teal benches along walkways (curb-aligned, strictly off roads!)
  [
    [-26, 62, -Math.PI * 0.5],
    [-26, 98, -Math.PI * 0.5],
    [85.2, 48, -Math.PI * 0.5],
    [85.2, 92, -Math.PI * 0.5],
    [4, 23, 0],
    [44, 23, 0],
    [104, -36, 0],
    [120, -36, 0],
  ].forEach(([bx, bz, rot]) => {
    if (!isOnAnyRoad(bx, bz, 1.5)) addTealBench(group, bx, bz, rot);
  });

  // Avenue streetlamps strictly on grassy verges & sidewalks (guarded by isOnAnyRoad!)
  [
    [-38, 22.5], [-37, 60], [-37, 100], [24, 22.5], [69.5, 22], [69.5, 86],
    [69.5, -36.5], [112, -36.5], [-97.5, 22], [-97.5, 82], [-97.5, 119], [2, 118],
  ].forEach(([lx, lz]) => {
    if (isOnAnyRoad(lx, lz, 2.6)) return;
    addBox(group, lx, 0, lz, 0.3, 5.2, 0.3, mats.darkSteel);
    circleColliders.push({ x: lx, z: lz, r: 0.34, topY: 5.2, cameraCollide: false });
    lanternLights.push(
      addBox(group, lx, 5.2, lz, 0.72, 0.62, 0.72, mats.lanternEmissive, {
        castShadow: false,
        keepMesh: true,
      }),
    );
  });

  // Landmark discovery beacons
  const beaconBeamGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.75, 19, 8, 1, true));
  const beaconRingGeo = trackGeo(new THREE.TorusGeometry(2.6, 0.14, 8, 24));
  LANDMARKS.forEach((lm) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(lm.x, 0.18, lm.z);
    const beamMat = trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(lm.accent), transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }));
    const ringMat = trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(lm.accent), transparent: true, opacity: 0.62 }));
    const beam = new THREE.Mesh(beaconBeamGeo, beamMat);
    beam.position.y = 9.5;
    const ring = new THREE.Mesh(beaconRingGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    bGroup.add(beam, ring);
    group.add(bGroup);
    landmarkBeacons.set(lm.id, bGroup);
  });

  // Flush all static addBox entries into InstancedMeshes grouped by (material, castShadow, receiveShadow)
  group.updateMatrixWorld(true);
  const buckets = new Map<
    string,
    { mat: THREE.Material; castShadow: boolean; receiveShadow: boolean; entries: BatchedEntry[] }
  >();
  for (let i = 0; i < batchedBoxes.length; i++) {
    const entry = batchedBoxes[i];
    const key = `${entry.mat.uuid}|${entry.castShadow ? 1 : 0}|${entry.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        mat: entry.mat,
        castShadow: entry.castShadow,
        receiveShadow: entry.receiveShadow,
        entries: [],
      };
      buckets.set(key, bucket);
    }
    bucket.entries.push(entry);
  }
  const _composedWorld = new THREE.Matrix4();
  buckets.forEach((bucket) => {
    const inst = new THREE.InstancedMesh(unitBox, bucket.mat, bucket.entries.length);
    inst.castShadow = bucket.castShadow;
    inst.receiveShadow = bucket.receiveShadow;
    for (let i = 0; i < bucket.entries.length; i++) {
      const e = bucket.entries[i];
      _composedWorld.multiplyMatrices(e.parent.matrixWorld, e.localMatrix);
      inst.setMatrixAt(i, _composedWorld);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  });

  return {
    group,
    colliders,
    circleColliders,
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
