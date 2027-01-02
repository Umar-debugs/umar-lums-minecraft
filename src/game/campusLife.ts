import * as THREE from 'three';

interface CatEntity {
  group: THREE.Group;
  tail: THREE.Mesh;
  legs: THREE.Mesh[];
  waypoints: Array<[number, number]>;
  wpIdx: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  state: 'walk' | 'idle';
  timer: number;
  phase: number;
}

interface RoadCarEntity {
  group: THREE.Group;
  waypoints: Array<[number, number]>;
  wpIdx: number;
  x: number;
  z: number;
  yaw: number;
  baseSpeed: number;
  curSpeed: number;
  wheels: THREE.Mesh[];
  headlightMat: THREE.MeshStandardMaterial;
}

interface NpcEntity {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  waypoints: Array<[number, number]>;
  wpIdx: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  state: 'walk' | 'idle';
  idleTask: 'chai' | 'phone' | 'wave' | 'stand';
  timer: number;
  phase: number;
}

interface AirplaneEntity {
  group: THREE.Group;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  altitude: number;
  speed: number;
  progress: number;
  yaw: number;
  beacon: THREE.Mesh;
}

export interface CampusLifeSystem {
  group: THREE.Group;
  update: (dt: number, elapsed: number, playerX: number, playerZ: number, nightFactor: number) => void;
  dispose: () => void;
}

/**
 * Lightweight, zero-GC ambient campus life:
 * - Wandering campus cats (concentrated around Khokha / LUMS Square)
 * - Slow, relaxed cars cruising along the real A-Z road loops (yields to player!)
 * - Students & staff walking between landmarks, jogging, and sipping chai
 */
export function buildCampusLife(): CampusLifeSystem {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Shared contact shadow (cheap, zero shadow-map cost on MacBook)
  const shadowGeo = trackGeo(new THREE.CircleGeometry(0.45, 10));
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );

  // =========================================================================
  // 1. CAMPUS CATS (Iconic LUMS cats around Khokha, Baradari & Courtyards!)
  // =========================================================================
  const catBodyGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.28, 0.62));
  const catHeadGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.28, 0.3));
  const catEarGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.12, 0.08));
  const catLegGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.2, 0.09));
  const catTailGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.07, 0.42));
  const catEyeGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.05, 0.04));
  const catEyeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x111827 }));

  const catSpecs: Array<{
    coat: number;
    belly: number;
    waypoints: Array<[number, number]>;
    speed: number;
  }> = [
    // Khokha / LUMS Square regulars (right where players spawn!)
    { coat: 0xe68a2e, belly: 0xfef3c7, speed: 1.55, waypoints: [[-45, 76], [-41, 79], [-44, 83], [-48, 81]] },
    { coat: 0xf5f0e6, belly: 0xd97706, speed: 1.35, waypoints: [[-40, 72], [-44, 70], [-48, 71], [-43, 75]] },
    { coat: 0x374151, belly: 0xf8fafc, speed: 1.45, waypoints: [[-42, 86], [-46, 89], [-49, 85], [-44, 84]] },
    { coat: 0x9ca3af, belly: 0xe5e7eb, speed: 1.25, waypoints: [[-36, 78], [-32, 76], [-32, 83], [-36, 82]] },
    { coat: 0xb45309, belly: 0xfde68a, speed: 1.6, waypoints: [[-47, 94], [-42, 95], [-38, 91], [-44, 90]] },
    // Academic Block West Portal & Courtyard
    { coat: 0xd97706, belly: 0xfef3c7, speed: 1.4, waypoints: [[-20, 78], [-15, 76], [-15, 84], [-20, 82]] },
    { coat: 0x1f2937, belly: 0xf1f5f9, speed: 1.35, waypoints: [[18, 72], [30, 72], [30, 88], [18, 88]] },
    // Library / New SoE Plaza
    { coat: 0xeadbc8, belly: 0x92400e, speed: 1.3, waypoints: [[86, 84], [92, 86], [90, 96], [85, 92]] },
  ];

  const cats: CatEntity[] = catSpecs.map((spec, idx) => {
    const g = new THREE.Group();
    const coatMat = trackMat(new THREE.MeshStandardMaterial({ color: spec.coat, roughness: 0.85 }));
    const bellyMat = trackMat(new THREE.MeshStandardMaterial({ color: spec.belly, roughness: 0.88 }));

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(0.85, 1.1, 1);
    shadow.position.y = 0.03;
    g.add(shadow);

    const body = new THREE.Mesh(catBodyGeo, coatMat);
    body.position.set(0, 0.28, 0);
    g.add(body);

    const chest = new THREE.Mesh(catHeadGeo, bellyMat);
    chest.scale.set(0.86, 0.72, 0.35);
    chest.position.set(0, 0.25, 0.28);
    g.add(chest);

    const head = new THREE.Mesh(catHeadGeo, coatMat);
    head.position.set(0, 0.44, 0.36);
    g.add(head);

    const earL = new THREE.Mesh(catEarGeo, coatMat);
    earL.position.set(-0.1, 0.61, 0.36);
    const earR = new THREE.Mesh(catEarGeo, coatMat);
    earR.position.set(0.1, 0.61, 0.36);
    g.add(earL, earR);

    const eyeL = new THREE.Mesh(catEyeGeo, catEyeMat);
    eyeL.position.set(-0.08, 0.46, 0.51);
    const eyeR = new THREE.Mesh(catEyeGeo, catEyeMat);
    eyeR.position.set(0.08, 0.46, 0.51);
    g.add(eyeL, eyeR);

    const tail = new THREE.Mesh(catTailGeo, coatMat);
    tail.position.set(0, 0.4, -0.45);
    tail.rotation.x = 0.55;
    g.add(tail);

    const legCoords: Array<[number, number]> = [
      [-0.12, 0.2],
      [0.12, 0.2],
      [-0.12, -0.2],
      [0.12, -0.2],
    ];
    const legs = legCoords.map(([lx, lz]) => {
      const leg = new THREE.Mesh(catLegGeo, bellyMat);
      leg.position.set(lx, 0.1, lz);
      g.add(leg);
      return leg;
    });

    const [sx, sz] = spec.waypoints[0];
    g.position.set(sx, 0, sz);
    group.add(g);

    return {
      group: g,
      tail,
      legs,
      waypoints: spec.waypoints,
      wpIdx: 1 % spec.waypoints.length,
      x: sx,
      z: sz,
      yaw: (idx * 1.1) % (Math.PI * 2),
      speed: spec.speed,
      state: idx % 3 === 0 ? 'idle' : 'walk',
      timer: 1.5 + (idx % 4) * 1.2,
      phase: idx * 1.3,
    };
  });

  // =========================================================================
  // 2. CALM, SLOW-MOVING CAMPUS CARS (Yields politely if player stands ahead!)
  // =========================================================================
  const carChassisGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.78, 4.3));
  const carCabinGeo = trackGeo(new THREE.BoxGeometry(1.78, 0.62, 2.25));
  const carGlassGeo = trackGeo(new THREE.BoxGeometry(1.82, 0.42, 1.9));
  const wheelGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.56, 0.56));
  const lightGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.18, 0.12));

  const tireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 }));
  const carGlassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x263547, roughness: 0.18, metalness: 0.55 }),
  );
  const tailLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.65,
      roughness: 0.3,
    }),
  );

  // Outer campus ring road (right-hand gentle lanes!)
  const outerLoopCW: Array<[number, number]> = [
    [-108, 126],
    [76, 126],
    [76, -42],
    [-108, -42],
  ];
  const outerLoopCCW: Array<[number, number]> = [
    [80, 130],
    [-104, 130],
    [-104, -46],
    [80, -46],
  ];
  const centralLoopEast: Array<[number, number]> = [
    [-102, 34],
    [176, 34],
    [176, 30],
    [-102, 30],
  ];

  const carSpecs: Array<{
    color: number;
    waypoints: Array<[number, number]>;
    startIdx: number;
    speed: number;
  }> = [
    { color: 0xf8fafc, waypoints: outerLoopCW, startIdx: 0, speed: 5.2 },
    { color: 0x94a3b8, waypoints: outerLoopCW, startIdx: 2, speed: 4.8 },
    { color: 0x1d4ed8, waypoints: outerLoopCCW, startIdx: 1, speed: 4.6 },
    { color: 0x991b1b, waypoints: outerLoopCCW, startIdx: 3, speed: 5.0 },
    { color: 0xe2e8f0, waypoints: centralLoopEast, startIdx: 0, speed: 4.4 },
    { color: 0x0f766e, waypoints: centralLoopEast, startIdx: 2, speed: 4.2 },
  ];

  const roadCars: RoadCarEntity[] = carSpecs.map((spec) => {
    const g = new THREE.Group();
    const paintMat = trackMat(
      new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.34, metalness: 0.38 }),
    );
    const headlightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        emissive: 0xfde68a,
        emissiveIntensity: 0.55,
        roughness: 0.25,
      }),
    );

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(2.9, 5.4, 1);
    shadow.position.y = 0.095;
    g.add(shadow);

    const body = new THREE.Mesh(carChassisGeo, paintMat);
    body.position.set(0, 0.68, 0);
    g.add(body);

    const cabin = new THREE.Mesh(carCabinGeo, paintMat);
    cabin.position.set(0, 1.36, -0.18);
    g.add(cabin);

    const glass = new THREE.Mesh(carGlassGeo, carGlassMat);
    glass.position.set(0, 1.34, -0.18);
    g.add(glass);

    const wheelCoords: Array<[number, number]> = [
      [-1.02, 1.32],
      [1.02, 1.32],
      [-1.02, -1.32],
      [1.02, -1.32],
    ];
    const wheels = wheelCoords.map(([wx, wz]) => {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.28, wz);
      g.add(w);
      return w;
    });

    [-0.68, 0.68].forEach((lx) => {
      const hl = new THREE.Mesh(lightGeo, headlightMat);
      hl.position.set(lx, 0.72, 2.16);
      g.add(hl);
      const tl = new THREE.Mesh(lightGeo, tailLightMat);
      tl.position.set(lx, 0.72, -2.16);
      g.add(tl);
    });

    const [sx, sz] = spec.waypoints[spec.startIdx];
    const nextIdx = (spec.startIdx + 1) % spec.waypoints.length;
    const [nx, nz] = spec.waypoints[nextIdx];
    const yaw = Math.atan2(nx - sx, nz - sz);
    g.position.set(sx, 0, sz);
    g.rotation.y = yaw;
    group.add(g);

    return {
      group: g,
      waypoints: spec.waypoints,
      wpIdx: nextIdx,
      x: sx,
      z: sz,
      yaw,
      baseSpeed: spec.speed,
      curSpeed: spec.speed,
      wheels,
      headlightMat,
    };
  });

  // =========================================================================
  // 3. CAMPUS NPCs (Students, staff & joggers walking, sipping chai, studying!)
  // =========================================================================
  const legGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.62, 0.22));
  const armGeo = trackGeo(new THREE.BoxGeometry(0.2, 0.56, 0.2));
  const bodyGeo = trackGeo(new THREE.BoxGeometry(0.54, 0.64, 0.28));
  const bagGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.44, 0.16));
  const headGeo = trackGeo(new THREE.BoxGeometry(0.48, 0.48, 0.48));
  const hairGeo = trackGeo(new THREE.BoxGeometry(0.52, 0.18, 0.52));
  const propCupGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.08, 0.18, 6));
  const propBookGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.06, 0.34));

  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdfb088, roughness: 0.8 }));
  const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x261c17, roughness: 0.9 }));
  const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }));
  const bagMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }));
  const cupMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 }));
  const bookMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.6 }));

  const npcSpecs: Array<{
    shirt: number;
    waypoints: Array<[number, number]>;
    speed: number;
    idleTask: NpcEntity['idleTask'];
    prop?: 'chai' | 'book';
  }> = [
    // Khokha & LUMS Square social crowd
    { shirt: 0xb44332, speed: 2.3, idleTask: 'chai', prop: 'chai', waypoints: [[-45, 70], [-43, 76], [-45, 86], [-41, 88]] },
    { shirt: 0x0284c7, speed: 2.1, idleTask: 'phone', prop: 'book', waypoints: [[-34, 62], [-34, 80], [-34, 96], [-42, 92]] },
    { shirt: 0x059669, speed: 2.2, idleTask: 'wave', waypoints: [[-48, 72], [-47, 82], [-52, 82], [-52, 72]] },
    { shirt: 0xd97706, speed: 2.0, idleTask: 'chai', prop: 'chai', waypoints: [[-42, 66], [-46, 62], [-42, 58], [-39, 64]] },
    // Brick Spine walkers (between Khokha & Academic Block)
    { shirt: 0x4f46e5, speed: 2.9, idleTask: 'stand', prop: 'book', waypoints: [[-32, 42], [-32, 80], [-32, 118]] },
    { shirt: 0x0f766e, speed: 2.8, idleTask: 'phone', waypoints: [[-30, 112], [-30, 74], [-30, 42]] },
    { shirt: 0x9a3412, speed: 2.6, idleTask: 'wave', waypoints: [[-24, 78], [-12, 78], [-12, 82], [-24, 82]] },
    // Academic Block courtyard strollers
    { shirt: 0x7c3aed, speed: 2.1, idleTask: 'stand', prop: 'book', waypoints: [[14, 70], [34, 70], [34, 90], [14, 90]] },
    // Library & New School of Education plaza
    { shirt: 0x0369a1, speed: 2.4, idleTask: 'phone', prop: 'book', waypoints: [[84, 52], [84, 88], [94, 88], [84, 108]] },
    { shirt: 0xbe123c, speed: 2.2, idleTask: 'chai', prop: 'chai', waypoints: [[92, 92], [84, 92], [84, 118], [94, 118]] },
    // SSE Lawn & Colonnade
    { shirt: 0x0891b2, speed: 2.5, idleTask: 'stand', prop: 'book', waypoints: [[-134, 58], [-134, 106], [-116, 98], [-116, 70]] },
    // SAHSOL forecourt
    { shirt: 0x374151, speed: 2.2, idleTask: 'phone', prop: 'book', waypoints: [[36, 136], [68, 136], [62, 133], [42, 133]] },
    // Mosque & SDSB Lawn peaceful walkers
    { shirt: 0xf8fafc, speed: 2.0, idleTask: 'stand', waypoints: [[96, -24], [128, -24], [128, -42], [96, -42]] },
    // Cricket Oval joggers!
    { shirt: 0x10b981, speed: 4.5, idleTask: 'stand', waypoints: [[-60, -136], [-20, -158], [20, -136], [-20, -114]] },
    { shirt: 0xf59e0b, speed: 4.2, idleTask: 'stand', waypoints: [[20, -136], [-20, -114], [-60, -136], [-20, -158]] },
  ];

  const npcs: NpcEntity[] = npcSpecs.map((spec, idx) => {
    const g = new THREE.Group();
    const shirtMat = trackMat(new THREE.MeshStandardMaterial({ color: spec.shirt, roughness: 0.75 }));

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.setScalar(1.1);
    shadow.position.y = 0.03;
    g.add(shadow);

    const makeLeg = (ox: number) => {
      const lg = new THREE.Group();
      lg.position.set(ox, 0.68, 0);
      const mesh = new THREE.Mesh(legGeo, pantsMat);
      mesh.position.y = -0.31;
      lg.add(mesh);
      g.add(lg);
      return lg;
    };
    const leftLeg = makeLeg(-0.14);
    const rightLeg = makeLeg(0.14);

    const body = new THREE.Mesh(bodyGeo, shirtMat);
    body.position.y = 1.0;
    g.add(body);

    const bag = new THREE.Mesh(bagGeo, bagMat);
    bag.position.set(0, 1.02, -0.2);
    g.add(bag);

    const makeArm = (ox: number, withProp?: 'chai' | 'book') => {
      const ag = new THREE.Group();
      ag.position.set(ox, 1.28, 0);
      const mesh = new THREE.Mesh(armGeo, shirtMat);
      mesh.position.y = -0.26;
      ag.add(mesh);
      if (withProp === 'chai') {
        const cup = new THREE.Mesh(propCupGeo, cupMat);
        cup.position.set(0, -0.52, 0.14);
        ag.add(cup);
      } else if (withProp === 'book') {
        const book = new THREE.Mesh(propBookGeo, bookMat);
        book.position.set(0, -0.48, 0.18);
        ag.add(book);
      }
      g.add(ag);
      return ag;
    };
    const leftArm = makeArm(-0.37, spec.prop === 'book' ? 'book' : undefined);
    const rightArm = makeArm(0.37, spec.prop === 'chai' ? 'chai' : undefined);

    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 1.62;
    const hair = new THREE.Mesh(hairGeo, hairMat);
    hair.position.y = 1.84;
    g.add(head, hair);

    const [sx, sz] = spec.waypoints[0];
    g.position.set(sx, 0, sz);
    group.add(g);

    return {
      group: g,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      waypoints: spec.waypoints,
      wpIdx: 1 % spec.waypoints.length,
      x: sx,
      z: sz,
      yaw: 0,
      speed: spec.speed,
      state: 'walk',
      idleTask: spec.idleTask,
      timer: 1.8 + (idx % 5) * 1.1,
      phase: idx * 0.9,
    };
  });

  // =========================================================================
  // 4. AIRPLANES OVERHEAD (Allama Iqbal International Airport is next to LUMS!)
  // =========================================================================
  const fuseGeo = trackGeo(new THREE.BoxGeometry(2.2, 2.2, 16.5));
  const noseGeo = trackGeo(new THREE.BoxGeometry(1.7, 1.6, 2.6));
  const wingGeo = trackGeo(new THREE.BoxGeometry(18.5, 0.35, 3.6));
  const tailWingGeo = trackGeo(new THREE.BoxGeometry(6.8, 0.28, 2.1));
  const tailFinGeo = trackGeo(new THREE.BoxGeometry(0.38, 4.2, 3.2));
  const engineGeo = trackGeo(new THREE.BoxGeometry(1.25, 1.15, 3.2));
  const contrailGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.14, 34));
  const navGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.55, 0.55));

  const planeWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.25 }));
  const planeStripeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.4, metalness: 0.2 }));
  const planeBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.38, metalness: 0.25 }));
  const planeRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38, metalness: 0.25 }));
  const planeGoldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.38, metalness: 0.28 }));
  const planeTealMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.38, metalness: 0.22 }));
  const engineMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.6 }));
  const contrailMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.34, depthWrite: false }));
  const redNavMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  const greenNavMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));

  const planeSpecs: Array<{
    startX: number;
    startZ: number;
    endX: number;
    endZ: number;
    altitude: number;
    speed: number;
    initialProgress: number;
    tailMat: THREE.Material;
    scale?: number;
  }> = [
    // Lower/mid approach planes clearly visible right across the intro aerial view (cam y ≈ 62)
    { startX: -280, startZ: 95, endX: 300, endZ: -85, altitude: 44, speed: 0.036, initialProgress: 0.38, tailMat: planeStripeMat, scale: 1.05 },
    { startX: 290, startZ: -120, endX: -290, endZ: 120, altitude: 51, speed: 0.032, initialProgress: 0.44, tailMat: planeBlueMat, scale: 1.0 },
    { startX: -240, startZ: -165, endX: 270, endZ: 195, altitude: 56, speed: 0.029, initialProgress: 0.36, tailMat: planeRedMat, scale: 0.96 },
    { startX: 260, startZ: 175, endX: -250, endZ: -155, altitude: 48, speed: 0.034, initialProgress: 0.56, tailMat: planeGoldMat, scale: 1.02 },
    // Higher cruising planes layered above the campus horizon
    { startX: -320, startZ: -25, endX: 340, endZ: 25, altitude: 68, speed: 0.026, initialProgress: 0.62, tailMat: planeTealMat, scale: 1.12 },
    { startX: 310, startZ: -200, endX: -310, endZ: 175, altitude: 78, speed: 0.024, initialProgress: 0.28, tailMat: planeStripeMat, scale: 1.15 },
  ];

  const airplanes: AirplaneEntity[] = planeSpecs.map((spec) => {
    const g = new THREE.Group();
    if (spec.scale) g.scale.setScalar(spec.scale);
    const fuse = new THREE.Mesh(fuseGeo, planeWhiteMat);
    const nose = new THREE.Mesh(noseGeo, planeWhiteMat);
    nose.position.set(0, -0.15, 9.2);
    const wings = new THREE.Mesh(wingGeo, planeWhiteMat);
    wings.position.set(0, -0.35, 0.8);
    const tailWing = new THREE.Mesh(tailWingGeo, planeWhiteMat);
    tailWing.position.set(0, 0.5, -7.2);
    const tailFin = new THREE.Mesh(tailFinGeo, spec.tailMat);
    tailFin.position.set(0, 2.3, -6.9);

    [-4.2, 4.2].forEach((ex) => {
      const eng = new THREE.Mesh(engineGeo, engineMat);
      eng.position.set(ex, -0.95, 1.4);
      g.add(eng);
      // Soft faint contrails behind engines
      const trail = new THREE.Mesh(contrailGeo, contrailMat);
      trail.position.set(ex, -0.8, -18);
      g.add(trail);
    });

    const navL = new THREE.Mesh(navGeo, redNavMat);
    navL.position.set(-9.2, -0.2, 0.6);
    const navR = new THREE.Mesh(navGeo, greenNavMat);
    navR.position.set(9.2, -0.2, 0.6);
    const beacon = new THREE.Mesh(navGeo, beaconMat);
    beacon.position.set(0, 1.35, 0.2);

    g.add(fuse, nose, wings, tailWing, tailFin, navL, navR, beacon);
    const yaw = Math.atan2(spec.endX - spec.startX, spec.endZ - spec.startZ);
    g.rotation.y = yaw;
    g.position.set(
      THREE.MathUtils.lerp(spec.startX, spec.endX, spec.initialProgress),
      spec.altitude,
      THREE.MathUtils.lerp(spec.startZ, spec.endZ, spec.initialProgress),
    );
    group.add(g);

    return {
      group: g,
      startX: spec.startX,
      startZ: spec.startZ,
      endX: spec.endX,
      endZ: spec.endZ,
      altitude: spec.altitude,
      speed: spec.speed,
      progress: spec.initialProgress,
      yaw,
      beacon,
    };
  });

  const turnTowards = (cur: number, target: number, rate: number, dt: number): number => {
    let diff = target - cur;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return cur + diff * (1 - Math.exp(-rate * dt));
  };

  return {
    group,
    update: (dt: number, elapsed: number, playerX: number, playerZ: number, nightFactor: number) => {
      // 1. Update Campus Cats
      for (let i = 0; i < cats.length; i++) {
        const c = cats[i];
        c.tail.rotation.y = Math.sin(elapsed * 4.2 + i) * 0.48;
        if (c.state === 'idle') {
          c.timer -= dt;
          for (let l = 0; l < 4; l++) c.legs[l].rotation.x = 0;
          if (c.timer <= 0) {
            c.state = 'walk';
            c.timer = 3 + ((i * 7) % 4);
          }
          continue;
        }
        const [tx, tz] = c.waypoints[c.wpIdx];
        const dx = tx - c.x;
        const dz = tz - c.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.45) {
          c.wpIdx = (c.wpIdx + 1) % c.waypoints.length;
          c.state = 'idle';
          c.timer = 1.6 + ((i * 5 + Math.floor(elapsed)) % 4);
        } else {
          const step = Math.min(dist, c.speed * dt);
          c.x += (dx / dist) * step;
          c.z += (dz / dist) * step;
          c.yaw = turnTowards(c.yaw, Math.atan2(dx, dz), 8, dt);
          c.phase += dt * 11;
          const sw = Math.sin(c.phase) * 0.48;
          c.legs[0].rotation.x = sw;
          c.legs[3].rotation.x = sw;
          c.legs[1].rotation.x = -sw;
          c.legs[2].rotation.x = -sw;
          c.group.position.set(c.x, 0, c.z);
          c.group.rotation.y = c.yaw;
        }
      }

      // 2. Update Calm Road Cars (slow & polite — stops if player is right ahead!)
      const hlIntensity = 0.35 + nightFactor * 2.2;
      for (let i = 0; i < roadCars.length; i++) {
        const car = roadCars[i];
        car.headlightMat.emissiveIntensity = hlIntensity;
        const [tx, tz] = car.waypoints[car.wpIdx];
        const dx = tx - car.x;
        const dz = tz - car.z;
        const dist = Math.hypot(dx, dz);

        // Polite yield check if player is within 7.5m in front of the car
        const fwdX = Math.sin(car.yaw);
        const fwdZ = Math.cos(car.yaw);
        const px = playerX - car.x;
        const pz = playerZ - car.z;
        const ahead = px * fwdX + pz * fwdZ;
        const side = Math.abs(px * fwdZ - pz * fwdX);
        const yielding = ahead > 0.5 && ahead < 7.8 && side < 2.2;

        const targetSpeed = yielding ? 0 : car.baseSpeed;
        car.curSpeed = THREE.MathUtils.damp(car.curSpeed, targetSpeed, yielding ? 6 : 2.5, dt);

        if (dist < 1.2) {
          car.wpIdx = (car.wpIdx + 1) % car.waypoints.length;
        } else if (car.curSpeed > 0.05) {
          const step = Math.min(dist, car.curSpeed * dt);
          car.x += (dx / dist) * step;
          car.z += (dz / dist) * step;
          car.yaw = turnTowards(car.yaw, Math.atan2(dx, dz), 4.2, dt);
          car.group.position.set(car.x, 0, car.z);
          car.group.rotation.y = car.yaw;
          for (let w = 0; w < car.wheels.length; w++) {
            car.wheels[w].rotation.x += step * 1.8;
          }
        }
      }

      // 3. Update Campus NPCs
      for (let i = 0; i < npcs.length; i++) {
        const n = npcs[i];
        if (n.state === 'idle') {
          n.timer -= dt;
          n.leftLeg.rotation.x = THREE.MathUtils.damp(n.leftLeg.rotation.x, 0, 10, dt);
          n.rightLeg.rotation.x = THREE.MathUtils.damp(n.rightLeg.rotation.x, 0, 10, dt);
          if (n.idleTask === 'chai') {
            n.rightArm.rotation.x = -1.15 + Math.sin(elapsed * 3.2 + i) * 0.16;
            n.leftArm.rotation.x = THREE.MathUtils.damp(n.leftArm.rotation.x, 0, 8, dt);
          } else if (n.idleTask === 'phone') {
            n.leftArm.rotation.x = -0.85;
            n.rightArm.rotation.x = -0.65 + Math.sin(elapsed * 4 + i) * 0.08;
          } else if (n.idleTask === 'wave') {
            n.rightArm.rotation.z = -2.2 + Math.sin(elapsed * 7 + i) * 0.32;
          }
          if (n.timer <= 0) {
            n.rightArm.rotation.z = 0;
            n.state = 'walk';
          }
          continue;
        }

        const [tx, tz] = n.waypoints[n.wpIdx];
        const dx = tx - n.x;
        const dz = tz - n.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.7) {
          n.wpIdx = (n.wpIdx + 1) % n.waypoints.length;
          // Joggers keep moving continuously; others pause briefly to sip chai / check notes!
          if (n.speed < 3.8 && (i + Math.floor(elapsed)) % 2 === 0) {
            n.state = 'idle';
            n.timer = 2.2 + (i % 4) * 1.1;
          }
        } else {
          const step = Math.min(dist, n.speed * dt);
          n.x += (dx / dist) * step;
          n.z += (dz / dist) * step;
          n.yaw = turnTowards(n.yaw, Math.atan2(dx, dz), 7, dt);
          n.phase += dt * (n.speed * 3.8);
          const sw = Math.sin(n.phase) * 0.56;
          n.leftLeg.rotation.x = sw;
          n.rightLeg.rotation.x = -sw;
          n.leftArm.rotation.x = -sw * 0.75;
          n.rightArm.rotation.x = sw * 0.75;
          n.rightArm.rotation.z = 0;
          n.group.position.set(n.x, 0, n.z);
          n.group.rotation.y = n.yaw;
        }
      }

      // 4. Update Airplanes flying gracefully across the sky
      for (let i = 0; i < airplanes.length; i++) {
        const p = airplanes[i];
        p.progress += p.speed * dt;
        if (p.progress > 1) p.progress -= 1;
        const px = THREE.MathUtils.lerp(p.startX, p.endX, p.progress);
        const pz = THREE.MathUtils.lerp(p.startZ, p.endZ, p.progress);
        const bob = Math.sin(elapsed * 0.45 + i * 2.1) * 0.9;
        p.group.position.set(px, p.altitude + bob, pz);
        p.beacon.visible = Math.sin(elapsed * 4.5 + i * 1.9) > 0.3;
      }
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
