import * as THREE from 'three';
import type { PlayerCosmetics } from '../shared/types.ts';

export interface VoxelAvatarRig {
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  headGroup: THREE.Group;
  bodyMesh: THREE.Mesh;
  nameSprite?: THREE.Sprite;
  cosmeticGroup: THREE.Group;
  auraGroup: THREE.Group;
  applyCosmetics: (cosmetics: PlayerCosmetics) => void;
  setLabel: (name: string, title?: string) => void;
  dispose: () => void;
}

function makeNameplateTexture(name: string, title?: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 68;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 68);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.beginPath();
  ctx.roundRect(12, 8, 232, 52, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 16), 128, title ? 26 : 35);

  if (title) {
    ctx.fillStyle = '#fcd34d';
    ctx.font = '600 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(title.slice(0, 20), 128, 47);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createVoxelAvatar(
  initialCosmetics: PlayerCosmetics,
  options?: { showLabel?: boolean; name?: string; title?: string },
): VoxelAvatarRig {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe3b18a, roughness: 0.78 }));
  const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x261c17, roughness: 0.9 }));
  const eyeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 }));
  const shirtMat = trackMat(
    new THREE.MeshStandardMaterial({ color: initialCosmetics.shirtColor || '#B44332', roughness: 0.72 }),
  );
  const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }));
  const shoeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }));
  const bagMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 }));
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.22, metalness: 0.9 }),
  );
  const capBlackMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 }));
  const visorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.7,
    }),
  );
  const yellowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 }));

  const shadowGeo = trackGeo(new THREE.CircleGeometry(0.56, 16));
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;
  root.add(contactShadow);

  const legGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.64, 0.24));
  const shoeGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.14, 0.32));

  const makeLeg = (offsetX: number) => {
    const g = new THREE.Group();
    g.position.set(offsetX, 0.72, 0);
    const leg = new THREE.Mesh(legGeo, pantsMat);
    leg.position.y = -0.32;
    leg.castShadow = true;
    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.65, 0.04);
    g.add(leg, shoe);
    root.add(g);
    return g;
  };
  const leftLeg = makeLeg(-0.15);
  const rightLeg = makeLeg(0.15);

  const bodyGeo = trackGeo(new THREE.BoxGeometry(0.58, 0.68, 0.3));
  const bodyMesh = new THREE.Mesh(bodyGeo, shirtMat);
  bodyMesh.position.y = 1.06;
  bodyMesh.castShadow = true;
  root.add(bodyMesh);

  const stripeGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.1, 0.32));
  const stripeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 }));
  const stripe = new THREE.Mesh(stripeGeo, stripeMat);
  stripe.position.set(0, 1.15, 0);
  root.add(stripe);

  const bagGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.48, 0.18));
  const bag = new THREE.Mesh(bagGeo, bagMat);
  bag.position.set(0, 1.08, -0.22);
  bag.castShadow = true;
  root.add(bag);

  const armGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.6, 0.22));
  const handGeo = trackGeo(new THREE.BoxGeometry(0.2, 0.18, 0.2));
  const makeArm = (offsetX: number) => {
    const g = new THREE.Group();
    g.position.set(offsetX, 1.36, 0);
    const arm = new THREE.Mesh(armGeo, shirtMat);
    arm.position.y = -0.28;
    arm.castShadow = true;
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.58;
    g.add(arm, hand);
    root.add(g);
    return g;
  };
  const leftArm = makeArm(-0.4);
  const rightArm = makeArm(0.4);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.42, 0);
  root.add(headGroup);

  const headGeo = trackGeo(new THREE.BoxGeometry(0.54, 0.54, 0.54));
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.y = 0.27;
  head.castShadow = true;
  headGroup.add(head);

  const hairGeo = trackGeo(new THREE.BoxGeometry(0.58, 0.18, 0.58));
  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.y = 0.5;
  headGroup.add(hair);

  const eyeGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.08, 0.05));
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.13, 0.28, 0.27);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.13, 0.28, 0.27);
  headGroup.add(eyeL, eyeR);

  const cosmeticGroup = new THREE.Group();
  headGroup.add(cosmeticGroup);

  const backGroup = new THREE.Group();
  backGroup.position.set(0, 1.18, -0.32);
  root.add(backGroup);

  const auraGroup = new THREE.Group();
  auraGroup.position.y = 0.12;
  root.add(auraGroup);

  // Hats
  const crownGroup = new THREE.Group();
  const cBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.16, 0.56)), goldMat);
  cBase.position.y = 0.62;
  crownGroup.add(cBase);
  [
    [-0.22, -0.22],
    [0.22, -0.22],
    [-0.22, 0.22],
    [0.22, 0.22],
    [0, 0.22],
  ].forEach(([sx, sz]) => {
    const spike = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.18, 0.12)), goldMat);
    spike.position.set(sx, 0.78, sz);
    crownGroup.add(spike);
  });

  const gradGroup = new THREE.Group();
  const gCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.14, 0.5)), capBlackMat);
  gCap.position.y = 0.58;
  const gBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.06, 0.84)), capBlackMat);
  gBoard.position.y = 0.67;
  const gTassel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.32, 0.06)), goldMat);
  gTassel.position.set(0.38, 0.52, 0.1);
  gradGroup.add(gCap, gBoard, gTassel);

  const visorMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.14, 0.14)), visorMat);
  visorMesh.position.set(0, 0.3, 0.28);

  const hardHatGroup = new THREE.Group();
  const hDome = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 0.24, 0.6)), yellowMat);
  hDome.position.y = 0.62;
  const hBrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.64, 0.06, 0.78)), yellowMat);
  hBrim.position.set(0, 0.52, 0.06);
  hardHatGroup.add(hDome, hBrim);

  cosmeticGroup.add(crownGroup, gradGroup, visorMesh, hardHatGroup);

  // Golden Champion Wings
  const wingGeo = trackGeo(new THREE.BoxGeometry(0.75, 0.36, 0.08));
  const wingTopGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.24, 0.08));
  const wingsGroup = new THREE.Group();
  const wL1 = new THREE.Mesh(wingGeo, goldMat);
  wL1.position.set(-0.56, 0.12, 0);
  wL1.rotation.z = 0.25;
  const wL2 = new THREE.Mesh(wingTopGeo, goldMat);
  wL2.position.set(-0.72, 0.32, 0);
  wL2.rotation.z = 0.42;
  const wR1 = new THREE.Mesh(wingGeo, goldMat);
  wR1.position.set(0.56, 0.12, 0);
  wR1.rotation.z = -0.25;
  const wR2 = new THREE.Mesh(wingTopGeo, goldMat);
  wR2.position.set(0.72, 0.32, 0);
  wR2.rotation.z = -0.42;
  wingsGroup.add(wL1, wL2, wR1, wR2);
  backGroup.add(wingsGroup);

  // Aura Rings
  const auraRingGeo = trackGeo(new THREE.TorusGeometry(0.72, 0.045, 6, 20));
  const emeraldAuraMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.75 }),
  );
  const lanternAuraMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.78 }),
  );
  const emeraldRing = new THREE.Mesh(auraRingGeo, emeraldAuraMat);
  emeraldRing.rotation.x = Math.PI / 2;
  const lanternRing = new THREE.Mesh(auraRingGeo, lanternAuraMat);
  lanternRing.rotation.x = Math.PI / 2;
  lanternRing.position.y = 0.6;
  auraGroup.add(emeraldRing, lanternRing);

  let nameSprite: THREE.Sprite | undefined;
  let spriteMat: THREE.SpriteMaterial | undefined;
  let currentTex: THREE.Texture | undefined;

  const setLabel = (name: string, title?: string) => {
    if (!options?.showLabel) return;
    if (currentTex) currentTex.dispose();
    currentTex = makeNameplateTexture(name, title);
    texs.push(currentTex);
    if (!spriteMat) {
      spriteMat = new THREE.SpriteMaterial({ map: currentTex, depthTest: false });
      mats.push(spriteMat);
      nameSprite = new THREE.Sprite(spriteMat);
      nameSprite.position.set(0, 2.55, 0);
      nameSprite.scale.set(2.4, 0.64, 1);
      root.add(nameSprite);
    } else {
      spriteMat.map = currentTex;
      spriteMat.needsUpdate = true;
    }
  };

  if (options?.showLabel && options?.name) {
    setLabel(options.name, options.title);
  }

  const applyCosmetics = (c: PlayerCosmetics) => {
    shirtMat.color.set(c.shirtColor || '#B44332');
    crownGroup.visible = c.hat === 'chai_crown';
    gradGroup.visible = c.hat === 'grad_cap';
    visorMesh.visible = c.hat === 'cyber_visor';
    hardHatGroup.visible = c.hat === 'hard_hat';
    wingsGroup.visible = c.back === 'champion_wings';
    emeraldRing.visible = c.aura === 'emerald_trail';
    lanternRing.visible = c.aura === 'lantern_aura';
  };

  applyCosmetics(initialCosmetics);

  return {
    root,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    headGroup,
    bodyMesh,
    nameSprite,
    cosmeticGroup,
    auraGroup,
    applyCosmetics,
    setLabel,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
