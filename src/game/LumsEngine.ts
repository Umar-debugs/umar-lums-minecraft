import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  BlockType,
  CameraMode,
  EmoteType,
  PlacedBlock,
  PlayerCosmetics,
  RemotePlayer,
  TimeOfDay,
} from '../shared/types.ts';
import {
  CHAI_SPAWNS,
  CRYSTAL_SPAWNS,
  KHOKHA_SPAWN,
  LANDMARKS,
  SPRINT_RINGS,
} from './campusData.ts';
import { createVoxelMaterialLibrary, type MaterialLibrary } from './textures.ts';
import {
  buildLumsCampus,
  type CampusBuildResult,
  type CircleCollider,
  type ColliderBox,
} from './campusBuilder.ts';
import { createVoxelAvatar, type VoxelAvatarRig } from './characterBuilder.ts';
import { buildCampusLife, type CampusLifeSystem } from './campusLife.ts';
import { soundEngine } from './audio.ts';

export interface EngineCallbacks {
  onLandmarkEnter: (landmarkId: string) => void;
  onActiveZoneChange: (landmarkId: string | null) => void;
  onCollectChai: (id: string) => void;
  onCollectCrystal: (id: string) => void;
  onHitRing: (id: string) => void;
  onRequestPlaceBlock: (x: number, y: number, z: number, blockType: BlockType) => void;
  onRequestRemoveBlock: (blockId: string) => void;
  onLocalMove: (
    x: number,
    y: number,
    z: number,
    yaw: number,
    moving: boolean,
    jumping: boolean,
  ) => void;
  onContextLost?: () => void;
}

interface RemoteActor {
  rig: VoxelAvatarRig;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  moving: boolean;
  jumping: boolean;
  emote?: EmoteType | null;
  emoteAt: number;
  walkPhase: number;
  lastName: string;
  lastTitle: string;
  lastCosmeticKey: string;
}

const TIME_PRESETS: Record<
  TimeOfDay,
  {
    sky: number;
    fogDensity: number;
    sunColor: number;
    sunIntensity: number;
    sunPos: [number, number, number];
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    windowEmissive: number;
    lanternEmissive: number;
    portalEmissive: number;
  }
> = {
  morning: {
    sky: 0xcbe4f5,
    fogDensity: 0.0022,
    sunColor: 0xffe8c2,
    sunIntensity: 1.7,
    sunPos: [145, 68, -110],
    hemiSky: 0xdbeafe,
    hemiGround: 0x9b765b,
    hemiIntensity: 0.78,
    windowEmissive: 0.12,
    lanternEmissive: 0.75,
    portalEmissive: 0.3,
  },
  noon: {
    sky: 0x8bc9f2,
    fogDensity: 0.0018,
    sunColor: 0xfff6e0,
    sunIntensity: 2.1,
    sunPos: [110, 145, 85],
    hemiSky: 0xbae6fd,
    hemiGround: 0x8d6346,
    hemiIntensity: 0.85,
    windowEmissive: 0.05,
    lanternEmissive: 0.55,
    portalEmissive: 0.18,
  },
  sunset: {
    sky: 0xea9862,
    fogDensity: 0.0022,
    sunColor: 0xffa852,
    sunIntensity: 2.25,
    sunPos: [-175, 52, 95],
    hemiSky: 0xffd7b0,
    hemiGround: 0x5c362c,
    hemiIntensity: 0.72,
    windowEmissive: 0.65,
    lanternEmissive: 2.2,
    portalEmissive: 1.65,
  },
  night: {
    sky: 0x0f1a33,
    fogDensity: 0.0026,
    sunColor: 0x93c5fd,
    sunIntensity: 0.62,
    sunPos: [-95, 130, -110],
    hemiSky: 0x334155,
    hemiGround: 0x1e293b,
    hemiIntensity: 0.52,
    windowEmissive: 1.35,
    lanternEmissive: 2.9,
    portalEmissive: 2.5,
  },
};

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

// Module-level reusable math helpers (zero GC inside animation loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _colorTarget = new THREE.Color();
const _sunColorTarget = new THREE.Color();
const _hemiSkyTarget = new THREE.Color();
const _hemiGroundTarget = new THREE.Color();

export class LumsEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private fog: THREE.FogExp2;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private mats: MaterialLibrary;
  private campus: CampusBuildResult;
  private campusLife: CampusLifeSystem;
  private colliders: ColliderBox[];
  private circleColliders: CircleCollider[];
  private cameraColliders: ColliderBox[];
  private boxGrid = new Map<string, ColliderBox[]>();
  private circleGrid = new Map<string, CircleCollider[]>();
  private static readonly GRID_CELL = 24;

  private localAvatar: VoxelAvatarRig;
  private playerPos = new THREE.Vector3(KHOKHA_SPAWN.x, 0, KHOKHA_SPAWN.z);
  private playerVelY = 0;
  private onGround = true;
  private canDoubleJump = false;
  private playerYaw = KHOKHA_SPAWN.yaw;
  private camYaw = KHOKHA_SPAWN.yaw;
  private camPitch = 0.24;
  private camDist = 9.2;
  private currentCamDist = 9.2;
  private walkPhase = 0;
  private stepAccum = 0;
  private lastBroadcastAt = 0;
  private localEmote: EmoteType | null = null;
  private localEmoteAt = 0;
  private lastShadowSunPos = new THREE.Vector3();
  private chaiOffsets = new Map<string, number>();
  private crystalOffsets = new Map<string, number>();

  private started = false;
  private cameraMode: CameraMode = 'third-person';
  private timeOfDay: TimeOfDay = 'sunset';
  private buildMode = false;
  private selectedBlockType: BlockType = 'red_brick';
  private superJumpUnlocked = false;
  private activeZoneId: string | null = null;
  private orbitAngle = 0;

  private keys: Record<string, boolean> = {};
  private touchMove = { x: 0, y: 0 };
  private isDragging = false;
  private dragMoved = false;
  private lastPointer = { x: 0, y: 0 };

  private chaiMeshes = new Map<string, THREE.Group>();
  private crystalMeshes = new Map<string, THREE.Group>();
  private ringMeshes = new Map<string, THREE.Mesh>();
  private placedBlockMeshes = new Map<string, THREE.Mesh>();
  private placedBlockGroup = new THREE.Group();
  private placedBlockGeos: THREE.BufferGeometry[] = [];
  private placedBlockMats: Record<BlockType, THREE.Material>;
  private ghostBlock: THREE.Mesh;
  private starsPoints: THREE.Points;
  private remoteActors = new Map<string, RemoteActor>();
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onWebGLContextLostBound: (e: Event) => void;

  constructor(
    container: HTMLElement,
    initialCosmetics: PlayerCosmetics,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'default', // Lighter thermals & battery life on MacBooks
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    // Cap pixel ratio at 1.5 on Retina displays (44% fewer shaded pixels than 2.0)
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Static campus shadows: bake on init & only refresh when lighting/blocks change!
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;

    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const initPreset = TIME_PRESETS.sunset;
    this.scene.background = new THREE.Color(initPreset.sky);
    this.fog = new THREE.FogExp2(initPreset.sky, initPreset.fogDensity);
    this.scene.fog = this.fog;

    // Studio RoomEnvironment reflection map on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.25, 920);
    this.camera.position.set(-70, 56, 175);
    this.camera.lookAt(18, 6, 40);

    // Warm/cool 3-point outdoor campus lighting rig
    this.hemiLight = new THREE.HemisphereLight(
      initPreset.hemiSky,
      initPreset.hemiGround,
      initPreset.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(initPreset.sunColor, initPreset.sunIntensity);
    this.sunLight.position.set(...initPreset.sunPos);
    this.lastShadowSunPos.copy(this.sunLight.position);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const d = 185;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 15;
    this.sunLight.shadow.camera.far = 560;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.06;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0xc7d2fe, 0.36);
    this.rimLight.position.set(-60, 35, -75);
    this.scene.add(this.rimLight);

    // Starfield visible at sunset/night
    this.starsPoints = this.createStars();
    this.scene.add(this.starsPoints);

    // Materials & Campus geometry
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.mats = createVoxelMaterialLibrary(maxAniso);
    this.campus = buildLumsCampus(this.mats);
    this.colliders = this.campus.colliders;
    this.circleColliders = this.campus.circleColliders;
    this.cameraColliders = this.colliders.filter((c) => c.cameraCollide !== false);
    this.buildSpatialGrid();
    this.scene.add(this.campus.group);

    // Ambient Campus Life: Khokha cats, calm slow-moving road cars, and students/joggers
    this.campusLife = buildCampusLife();
    this.scene.add(this.campusLife.group);

    // Placed voxel block materials
    this.placedBlockMats = {
      red_brick: this.mats.redBrick,
      concrete: this.mats.concrete,
      terracotta: this.mats.terracotta,
      grass: this.mats.grassAlt,
      glass: this.mats.windowGlass,
      wood: this.mats.wood,
      lantern: this.mats.lanternEmissive,
      gold_trophy: this.mats.gold,
    };
    this.scene.add(this.placedBlockGroup);

    // Build mode ghost placement preview
    const ghostGeo = new THREE.BoxGeometry(1.04, 1.04, 1.04);
    const ghostMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.38,
      wireframe: false,
      depthWrite: false,
    });
    this.ghostBlock = new THREE.Mesh(ghostGeo, ghostMat);
    this.ghostBlock.visible = false;
    this.scene.add(this.ghostBlock);

    // Collectibles
    this.buildCollectibles();

    // Local Player Avatar
    this.localAvatar = createVoxelAvatar(initialCosmetics, { showLabel: false });
    this.localAvatar.root.position.copy(this.playerPos);
    this.scene.add(this.localAvatar.root);

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onWheelBound = this.handleWheel.bind(this);
    this.onContextMenuBound = (e: MouseEvent) => e.preventDefault();
    this.onWebGLContextLostBound = (e: Event) => {
      e.preventDefault();
      this.callbacks.onContextLost?.();
    };

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    dom.addEventListener('wheel', this.onWheelBound, { passive: true });
    dom.addEventListener('contextmenu', this.onContextMenuBound);
    dom.addEventListener('webglcontextlost', this.onWebGLContextLostBound);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.clock.start();
    this.tick();
  }

  private createStars(): THREE.Points {
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 175 + Math.random() * 55;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42 + 0.08;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) + 18;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 1.4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    return new THREE.Points(geo, mat);
  }

  private buildCollectibles() {
    // Steaming Golden Chai Cups
    const cupGeo = new THREE.CylinderGeometry(0.32, 0.24, 0.48, 8);
    const saucerGeo = new THREE.CylinderGeometry(0.46, 0.42, 0.08, 8);
    const chaiLiquidGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.06, 8);
    const steamGeo = new THREE.BoxGeometry(0.12, 0.22, 0.12);
    const chaiLiquidMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.3 });
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
    });
    const saucerMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.25,
      metalness: 0.1,
    });
    const chaiGlowMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.28,
    });
    const haloGeo = new THREE.TorusGeometry(0.68, 0.06, 6, 16);

    CHAI_SPAWNS.forEach((sp) => {
      const g = new THREE.Group();
      g.position.set(sp.x, sp.y, sp.z);
      const cup = new THREE.Mesh(cupGeo, this.mats.gold);
      cup.position.y = 0.24;
      const saucer = new THREE.Mesh(saucerGeo, saucerMat);
      const liquid = new THREE.Mesh(chaiLiquidGeo, chaiLiquidMat);
      liquid.position.y = 0.46;
      const steam1 = new THREE.Mesh(steamGeo, steamMat);
      steam1.position.set(-0.08, 0.78, 0);
      const steam2 = new THREE.Mesh(steamGeo, steamMat);
      steam2.position.set(0.08, 1.0, 0);
      const halo = new THREE.Mesh(haloGeo, chaiGlowMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = -0.3;
      g.add(saucer, cup, liquid, steam1, steam2, halo);
      this.scene.add(g);
      this.chaiMeshes.set(sp.id, g);
      this.chaiOffsets.set(sp.id, sp.id.charCodeAt(sp.id.length - 1));
    });

    // SSE Cyan Tech Crystals
    const cryGeo = new THREE.OctahedronGeometry(0.56, 0);
    const cryMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.65,
    });
    const cryRingMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.5,
    });
    CRYSTAL_SPAWNS.forEach((sp) => {
      const g = new THREE.Group();
      g.position.set(sp.x, sp.y, sp.z);
      const gem = new THREE.Mesh(cryGeo, cryMat);
      gem.position.y = 0.35;
      const halo = new THREE.Mesh(haloGeo, cryRingMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = -0.35;
      g.add(gem, halo);
      this.scene.add(g);
      this.crystalMeshes.set(sp.id, g);
      this.crystalOffsets.set(sp.id, sp.id.charCodeAt(sp.id.length - 1));
    });

    // Sports Sprint Glowing Checkpoint Rings
    const ringGeo = new THREE.TorusGeometry(2.15, 0.2, 8, 24);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    SPRINT_RINGS.forEach((sp) => {
      const mesh = new THREE.Mesh(ringGeo, ringMat);
      mesh.position.set(sp.x, sp.y + 0.3, sp.z);
      this.scene.add(mesh);
      this.ringMeshes.set(sp.id, mesh);
    });
  }

  public startGame() {
    this.started = true;
    soundEngine.unlock();
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    this.localAvatar.root.visible = mode !== 'first-person';
    if (mode === 'fly' && this.playerPos.y < 14) {
      this.playerPos.y = 18;
      this.onGround = false;
    } else if (mode !== 'fly') {
      this.playerPos.y = 0;
      this.playerVelY = 0;
      this.onGround = true;
    }
  }

  public setTimeOfDay(tod: TimeOfDay) {
    this.timeOfDay = tod;
  }

  public setBuildMode(enabled: boolean) {
    this.buildMode = enabled;
    if (!enabled) this.ghostBlock.visible = false;
  }

  public setSelectedBlockType(blockType: BlockType) {
    this.selectedBlockType = blockType;
  }

  public setTouchInput(dx: number, dy: number) {
    this.touchMove.x = dx;
    this.touchMove.y = dy;
  }

  public triggerJump() {
    soundEngine.unlock();
    if (this.cameraMode === 'fly') return;
    if (this.onGround) {
      this.playerVelY = this.superJumpUnlocked ? 13.5 : 9.4;
      this.onGround = false;
      this.canDoubleJump = true;
      soundEngine.playJump(this.superJumpUnlocked);
    } else if (this.canDoubleJump && this.superJumpUnlocked) {
      this.playerVelY = 11.2;
      this.canDoubleJump = false;
      soundEngine.playJump(true);
    }
  }

  public triggerEmote(emote: EmoteType) {
    this.localEmote = emote;
    this.localEmoteAt = performance.now();
  }

  public teleportToLandmark(landmarkId: string) {
    const lm = LANDMARKS.find((l) => l.id === landmarkId);
    if (!lm) return;
    this.playerPos.set(lm.x, this.cameraMode === 'fly' ? 18 : 0, lm.z);
    this.playerVelY = 0;
    this.onGround = this.cameraMode !== 'fly';
    this.camYaw = lm.yaw;
    this.playerYaw = lm.yaw;
    this.callbacks.onLandmarkEnter(lm.id);
    this.callbacks.onLocalMove(
      this.playerPos.x,
      this.playerPos.y,
      this.playerPos.z,
      this.playerYaw,
      false,
      false,
    );
  }

  public syncLocalProgress(
    visitedLandmarks: string[],
    collectedChai: string[],
    collectedCrystals: string[],
    hitSprintRings: string[],
    cosmetics: PlayerCosmetics,
    superJump: boolean,
  ) {
    this.superJumpUnlocked = superJump;
    this.localAvatar.applyCosmetics(cosmetics);

    this.campus.landmarkBeacons.forEach((beacon, id) => {
      beacon.visible = !visitedLandmarks.includes(id);
    });
    this.chaiMeshes.forEach((mesh, id) => {
      mesh.visible = !collectedChai.includes(id);
    });
    this.crystalMeshes.forEach((mesh, id) => {
      mesh.visible = !collectedCrystals.includes(id);
    });
    this.ringMeshes.forEach((mesh, id) => {
      mesh.visible = !hitSprintRings.includes(id);
    });
  }

  public syncPlacedBlocks(blocks: PlacedBlock[]) {
    const keepIds = new Set<string>();
    const boxGeo =
      this.placedBlockGeos[0] ??
      (() => {
        const g = new THREE.BoxGeometry(1, 1, 1);
        this.placedBlockGeos.push(g);
        return g;
      })();

    blocks.forEach((b) => {
      keepIds.add(b.id);
      const existing = this.placedBlockMeshes.get(b.id);
      if (existing) {
        existing.position.set(b.x, b.y, b.z);
        existing.material = this.placedBlockMats[b.type] ?? this.mats.redBrick;
        existing.userData.blockId = b.id;
        return;
      }
      const mesh = new THREE.Mesh(boxGeo, this.placedBlockMats[b.type] ?? this.mats.redBrick);
      mesh.position.set(b.x, b.y, b.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.blockId = b.id;
      this.placedBlockGroup.add(mesh);
      this.placedBlockMeshes.set(b.id, mesh);
    });

    this.placedBlockMeshes.forEach((mesh, id) => {
      if (!keepIds.has(id)) {
        this.placedBlockGroup.remove(mesh);
        this.placedBlockMeshes.delete(id);
      }
    });
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  public upsertRemotePlayer(p: RemotePlayer) {
    let actor = this.remoteActors.get(p.id);
    const cosKey = `${p.cosmetics.shirtColor}|${p.cosmetics.hat}|${p.cosmetics.back}|${p.cosmetics.aura}`;
    if (!actor) {
      const rig = createVoxelAvatar(p.cosmetics, {
        showLabel: true,
        name: p.name,
        title: p.title,
      });
      rig.root.position.set(p.x, p.y, p.z);
      rig.root.rotation.y = p.yaw;
      this.scene.add(rig.root);
      actor = {
        rig,
        targetX: p.x,
        targetY: p.y,
        targetZ: p.z,
        targetYaw: p.yaw,
        moving: p.moving,
        jumping: p.jumping,
        emote: p.emote,
        emoteAt: p.emoteAt ?? 0,
        walkPhase: Math.random() * Math.PI * 2,
        lastName: p.name,
        lastTitle: p.title,
        lastCosmeticKey: cosKey,
      };
      this.remoteActors.set(p.id, actor);
      return;
    }
    actor.targetX = p.x;
    actor.targetY = p.y;
    actor.targetZ = p.z;
    actor.targetYaw = p.yaw;
    actor.moving = p.moving;
    actor.jumping = p.jumping;
    if (p.emoteAt && p.emoteAt !== actor.emoteAt) {
      actor.emote = p.emote;
      actor.emoteAt = p.emoteAt;
    }
    if (actor.lastCosmeticKey !== cosKey) {
      actor.rig.applyCosmetics(p.cosmetics);
      actor.lastCosmeticKey = cosKey;
    }
    if (actor.lastName !== p.name || actor.lastTitle !== p.title) {
      actor.rig.setLabel(p.name, p.title);
      actor.lastName = p.name;
      actor.lastTitle = p.title;
    }
  }

  public removeRemotePlayer(id: string) {
    const actor = this.remoteActors.get(id);
    if (!actor) return;
    this.scene.remove(actor.rig.root);
    actor.rig.dispose();
    this.remoteActors.delete(id);
  }

  private handleKeyDown(e: KeyboardEvent) {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    this.keys[e.code] = true;
    if (e.code === 'Space') {
      e.preventDefault();
      if (this.started) this.triggerJump();
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys[e.code] = false;
  }

  private handlePointerDown(e: PointerEvent) {
    this.isDragging = true;
    this.dragMoved = false;
    this.lastPointer.x = e.clientX;
    this.lastPointer.y = e.clientY;
    if (this.started) soundEngine.unlock();
  }

  private handlePointerMove(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    if (this.buildMode && this.started) {
      this.updateBuildGhost();
    }

    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointer.x;
    const dy = e.clientY - this.lastPointer.y;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) this.dragMoved = true;
    this.lastPointer.x = e.clientX;
    this.lastPointer.y = e.clientY;

    this.camYaw -= dx * 0.0065;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0055, -0.35, 1.12);
  }

  private handlePointerUp(e: PointerEvent) {
    const wasClick = this.isDragging && !this.dragMoved;
    this.isDragging = false;

    if (wasClick && this.buildMode && this.started) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(_pointerNdc, this.camera);

      // Right click removes placed voxel block
      if (e.button === 2) {
        const hits = this.raycaster.intersectObjects(this.placedBlockGroup.children, false);
        if (hits.length > 0) {
          const id = hits[0].object.userData.blockId as string | undefined;
          if (id) {
            soundEngine.playBlockPlace();
            this.callbacks.onRequestRemoveBlock(id);
          }
        }
        return;
      }

      // Left click places shared voxel block
      const target = this.getBuildTargetPosition();
      if (target) {
        soundEngine.playBlockPlace();
        this.callbacks.onRequestPlaceBlock(target.x, target.y, target.z, this.selectedBlockType);
      }
    }
  }

  private getBuildTargetPosition(): THREE.Vector3 | null {
    this.raycaster.setFromCamera(_pointerNdc, this.camera);
    const blockHits = this.raycaster.intersectObjects(this.placedBlockGroup.children, false);
    if (blockHits.length > 0) {
      const hit = blockHits[0];
      const n = hit.face?.normal;
      if (n) {
        const x = Math.round(hit.object.position.x + n.x);
        const y = Math.max(0.5, Math.round((hit.object.position.y + n.y) * 2) / 2);
        const z = Math.round(hit.object.position.z + n.z);
        if (Math.abs(x) <= 92 && Math.abs(z) <= 92 && y <= 20) {
          return _vecB.set(x, y, z);
        }
      }
    }
    if (this.raycaster.ray.intersectPlane(this.groundPlane, _vecA)) {
      const x = Math.round(_vecA.x);
      const z = Math.round(_vecA.z);
      if (Math.abs(x) <= 92 && Math.abs(z) <= 92) {
        return _vecB.set(x, 0.5, z);
      }
    }
    return null;
  }

  private updateBuildGhost() {
    const pos = this.getBuildTargetPosition();
    if (pos) {
      this.ghostBlock.position.copy(pos);
      this.ghostBlock.visible = true;
    } else {
      this.ghostBlock.visible = false;
    }
  }

  private handleWheel(e: WheelEvent) {
    if (this.cameraMode !== 'third-person') return;
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.008, 4.5, 22);
  }

  private handleResize() {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private buildSpatialGrid() {
    const cs = LumsEngine.GRID_CELL;
    this.boxGrid.clear();
    this.circleGrid.clear();

    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      const gx0 = Math.floor(c.minX / cs);
      const gx1 = Math.floor(c.maxX / cs);
      const gz0 = Math.floor(c.minZ / cs);
      const gz1 = Math.floor(c.maxZ / cs);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const key = `${gx},${gz}`;
          let list = this.boxGrid.get(key);
          if (!list) {
            list = [];
            this.boxGrid.set(key, list);
          }
          list.push(c);
        }
      }
    }

    for (let i = 0; i < this.circleColliders.length; i++) {
      const c = this.circleColliders[i];
      const gx0 = Math.floor((c.x - c.r) / cs);
      const gx1 = Math.floor((c.x + c.r) / cs);
      const gz0 = Math.floor((c.z - c.r) / cs);
      const gz1 = Math.floor((c.z + c.r) / cs);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const key = `${gx},${gz}`;
          let list = this.circleGrid.get(key);
          if (!list) {
            list = [];
            this.circleGrid.set(key, list);
          }
          list.push(c);
        }
      }
    }
  }

  private resolveCollisions(nx: number, nz: number, radius = 0.56): [number, number] {
    let x = THREE.MathUtils.clamp(nx, -204, 248);
    let z = THREE.MathUtils.clamp(nz, -214, 172);
    if (this.cameraMode === 'fly' && this.playerPos.y > 14) return [x, z];

    const cs = LumsEngine.GRID_CELL;
    const pMinY = this.playerPos.y;
    const pMaxY = this.playerPos.y + 1.9;

    // Two solver passes prevent snagging in tight corners between benches, lamps, trees & walls
    for (let pass = 0; pass < 2; pass++) {
      const gx = Math.floor(x / cs);
      const gz = Math.floor(z / cs);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const key = `${gx + dx},${gz + dz}`;
          const boxes = this.boxGrid.get(key);
          if (boxes) {
            for (let i = 0; i < boxes.length; i++) {
              const c = boxes[i];
              const cMinY = c.minY ?? 0;
              // Skip if player is cleanly above OR underneath an elevated canopy/bridge/arch!
              if (pMinY >= c.topY - 0.1 || pMaxY <= cMinY + 0.05) continue;
              if (
                x + radius > c.minX &&
                x - radius < c.maxX &&
                z + radius > c.minZ &&
                z - radius < c.maxZ
              ) {
                const dLeft = Math.abs(x + radius - c.minX);
                const dRight = Math.abs(c.maxX - (x - radius));
                const dTop = Math.abs(z + radius - c.minZ);
                const dBot = Math.abs(c.maxZ - (z - radius));
                const m = Math.min(dLeft, dRight, dTop, dBot);
                if (m === dLeft) x = c.minX - radius;
                else if (m === dRight) x = c.maxX + radius;
                else if (m === dTop) z = c.minZ - radius;
                else z = c.maxZ + radius;
              }
            }
          }

          const circles = this.circleGrid.get(key);
          if (circles) {
            for (let i = 0; i < circles.length; i++) {
              const c = circles[i];
              const cMinY = c.minY ?? 0;
              if (pMinY >= c.topY - 0.1 || pMaxY <= cMinY + 0.05) continue;
              const rx = x - c.x;
              const rz = z - c.z;
              const minD = radius + c.r;
              const distSq = rx * rx + rz * rz;
              if (distSq < minD * minD) {
                const dist = Math.sqrt(distSq);
                if (dist > 0.0001) {
                  const push = minD - dist;
                  x += (rx / dist) * push;
                  z += (rz / dist) * push;
                } else {
                  x += minD;
                }
              }
            }
          }
        }
      }
    }

    return [THREE.MathUtils.clamp(x, -204, 248), THREE.MathUtils.clamp(z, -214, 172)];
  }

  // Fast 3D slab ray-vs-AABB intersection returning hit fraction t in [0, 1] or 1 if unobstructed
  private computeSafeCameraDistance(
    ox: number,
    oy: number,
    oz: number,
    gx: number,
    gy: number,
    gz: number,
    maxDist: number,
  ): number {
    const dx = gx - ox;
    const dy = gy - oy;
    const dz = gz - oz;
    const pad = 0.45;
    let bestT = 1.0;

    for (let i = 0; i < this.cameraColliders.length; i++) {
      const c = this.cameraColliders[i];
      const minX = c.minX - pad;
      const maxX = c.maxX + pad;
      const minY = (c.minY ?? 0) - 0.25;
      const maxY = c.topY + 0.35;
      const minZ = c.minZ - pad;
      const maxZ = c.maxZ + pad;

      let tMin = 0;
      let tMax = bestT;

      if (Math.abs(dx) < 1e-6) {
        if (ox < minX || ox > maxX) continue;
      } else {
        const inv = 1 / dx;
        let t1 = (minX - ox) * inv;
        let t2 = (maxX - ox) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      if (Math.abs(dy) < 1e-6) {
        if (oy < minY || oy > maxY) continue;
      } else {
        const inv = 1 / dy;
        let t1 = (minY - oy) * inv;
        let t2 = (maxY - oy) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      if (Math.abs(dz) < 1e-6) {
        if (oz < minZ || oz > maxZ) continue;
      } else {
        const inv = 1 / dz;
        let t1 = (minZ - oz) * inv;
        let t2 = (maxZ - oz) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      // Hit inside [0, bestT)
      if (tMin < bestT && tMax >= 0) {
        bestT = Math.max(0, tMin);
      }
    }

    return Math.max(1.25, bestT * maxDist - 0.15);
  }

  private animateAvatar(
    rig: VoxelAvatarRig,
    moving: boolean,
    jumping: boolean,
    phase: number,
    emote: EmoteType | null | undefined,
    emoteAt: number,
    dt: number,
  ) {
    const swing = moving && !jumping ? Math.sin(phase) * 0.68 : 0;
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, swing, 12, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -swing, 12, dt);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -swing * 0.85, 12, dt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, swing * 0.85, 12, dt);

    const emoteElapsed = (performance.now() - emoteAt) / 1000;
    if (emote && emoteElapsed < 1.8) {
      if (emote === 'wave') {
        rig.rightArm.rotation.z = -2.4 + Math.sin(emoteElapsed * 14) * 0.45;
      } else if (emote === 'cheer') {
        rig.leftArm.rotation.z = 2.6 + Math.sin(emoteElapsed * 12) * 0.2;
        rig.rightArm.rotation.z = -2.6 - Math.sin(emoteElapsed * 12) * 0.2;
      } else if (emote === 'chai') {
        rig.rightArm.rotation.x = -1.35 + Math.sin(emoteElapsed * 6) * 0.15;
      }
    } else {
      rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0, 10, dt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0, 10, dt);
    }

    rig.auraGroup.rotation.y += dt * 1.4;
  }

  private updateLighting(dt: number) {
    const preset = TIME_PRESETS[this.timeOfDay];
    const bg = this.scene.background as THREE.Color;
    _colorTarget.setHex(preset.sky);
    bg.lerp(_colorTarget, 1 - Math.exp(-3.5 * dt));
    this.fog.color.copy(bg);
    this.fog.density = THREE.MathUtils.damp(this.fog.density, preset.fogDensity, 3, dt);

    _sunColorTarget.setHex(preset.sunColor);
    this.sunLight.color.lerp(_sunColorTarget, 1 - Math.exp(-3.5 * dt));
    this.sunLight.intensity = THREE.MathUtils.damp(
      this.sunLight.intensity,
      preset.sunIntensity,
      3.5,
      dt,
    );
    this.sunLight.position.x = THREE.MathUtils.damp(this.sunLight.position.x, preset.sunPos[0], 2.5, dt);
    this.sunLight.position.y = THREE.MathUtils.damp(this.sunLight.position.y, preset.sunPos[1], 2.5, dt);
    this.sunLight.position.z = THREE.MathUtils.damp(this.sunLight.position.z, preset.sunPos[2], 2.5, dt);
    // Re-bake static campus shadows only while the sun angle is actively moving!
    if (!this.isSoftwareGl && this.sunLight.position.distanceToSquared(this.lastShadowSunPos) > 4) {
      this.lastShadowSunPos.copy(this.sunLight.position);
      this.renderer.shadowMap.needsUpdate = true;
    }

    _hemiSkyTarget.setHex(preset.hemiSky);
    _hemiGroundTarget.setHex(preset.hemiGround);
    this.hemiLight.color.lerp(_hemiSkyTarget, 1 - Math.exp(-3.5 * dt));
    this.hemiLight.groundColor.lerp(_hemiGroundTarget, 1 - Math.exp(-3.5 * dt));
    this.hemiLight.intensity = THREE.MathUtils.damp(
      this.hemiLight.intensity,
      preset.hemiIntensity,
      3.5,
      dt,
    );

    this.mats.windowGlow.emissiveIntensity = THREE.MathUtils.damp(
      this.mats.windowGlow.emissiveIntensity,
      preset.windowEmissive,
      4,
      dt,
    );
    this.mats.lanternEmissive.emissiveIntensity = THREE.MathUtils.damp(
      this.mats.lanternEmissive.emissiveIntensity,
      preset.lanternEmissive,
      4,
      dt,
    );
    this.mats.portalGlow.emissiveIntensity = THREE.MathUtils.damp(
      this.mats.portalGlow.emissiveIntensity,
      preset.portalEmissive,
      4,
      dt,
    );
    const starMat = this.starsPoints.material as THREE.PointsMaterial;
    const starTarget = this.timeOfDay === 'night' ? 0.92 : this.timeOfDay === 'sunset' ? 0.25 : 0;
    starMat.opacity = THREE.MathUtils.damp(starMat.opacity, starTarget, 3, dt);
  }

  private updateWorldProps(elapsed: number) {
    // Gentle waving flags at Main Gate
    this.campus.flagMeshes.forEach((f, i) => {
      f.rotation.y = Math.sin(elapsed * 2.8 + i) * 0.16;
    });
    // Rotating & bobbing Chai Cups
    this.chaiMeshes.forEach((g, id) => {
      if (!g.visible) return;
      const offset = this.chaiOffsets.get(id) ?? 0;
      g.position.y = 1.25 + Math.sin(elapsed * 2.6 + offset) * 0.2;
      g.rotation.y = elapsed * 1.4 + offset;
    });
    // Rotating SSE Crystals
    this.crystalMeshes.forEach((g, id) => {
      if (!g.visible) return;
      const offset = this.crystalOffsets.get(id) ?? 0;
      g.position.y = 1.45 + Math.sin(elapsed * 3.1 + offset) * 0.26;
      g.rotation.y = elapsed * 2.0 + offset;
    });
    // Rotating Sports Sprint Rings
    this.ringMeshes.forEach((mesh) => {
      if (!mesh.visible) return;
      mesh.rotation.y = elapsed * 1.6;
    });
    // Pulsing subtle landmark discovery beacons
    this.campus.landmarkBeacons.forEach((b) => {
      if (!b.visible) return;
      const ring = b.children[1];
      if (ring) {
        const s = 1 + Math.sin(elapsed * 2.4) * 0.12;
        ring.scale.set(s, s, 1);
      }
    });
  }

  private updatePlayerAndCamera(dt: number) {
    if (!this.started) {
      // Majestic golden-hour welcome orbit over Khokha, Academic Block, Library/New SoE & Mosque
      this.orbitAngle += dt * 0.085;
      const r = 148;
      this.camera.position.set(
        Math.cos(this.orbitAngle) * r + 12,
        62 + Math.sin(this.orbitAngle * 0.6) * 7,
        Math.sin(this.orbitAngle) * r + 32,
      );
      this.camera.lookAt(14, 6, 36);
      return;
    }

    // Manual camera look keys
    if (this.keys['KeyQ']) this.camYaw += 2.2 * dt;
    if (this.keys['KeyE']) this.camYaw -= 2.2 * dt;

    let fwd = 0;
    let strafe = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) fwd += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) fwd -= 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) strafe -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) strafe += 1;

    fwd -= this.touchMove.y;
    strafe += this.touchMove.x;

    // Smoothly adjust camera view direction when steering Left/Right (unless mouse-dragging)
    if (!this.isDragging && Math.abs(strafe) > 0.05) {
      const turnRate = Math.abs(fwd) > 0.05 ? 1.55 : 1.85;
      this.camYaw -= strafe * turnRate * dt;
    }

    const sprinting = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    const isMoving = Math.abs(fwd) > 0.05 || Math.abs(strafe) > 0.05;

    const baseSpeed = this.cameraMode === 'fly' ? 24 : sprinting ? 14.5 : 8.6;
    // When turning left/right without W/S, keep a gentle sideways/forward arc feel
    let moveFwd = fwd;
    let moveStrafe = Math.abs(fwd) > 0.05 && !this.isDragging ? strafe * 0.3 : strafe * 0.7;
    const len = Math.hypot(moveFwd, moveStrafe);
    if (len > 1) {
      moveFwd /= len;
      moveStrafe /= len;
    }

    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    // Forward direction based on camera yaw (-sin, -cos)
    const dirX = -sinY * moveFwd + cosY * moveStrafe;
    const dirZ = -cosY * moveFwd - sinY * moveStrafe;

    const [nx, nz] = this.resolveCollisions(
      this.playerPos.x + dirX * baseSpeed * dt,
      this.playerPos.z + dirZ * baseSpeed * dt,
    );
    this.playerPos.x = nx;
    this.playerPos.z = nz;

    if (this.cameraMode === 'fly') {
      if (this.keys['Space']) this.playerPos.y = Math.min(88, this.playerPos.y + 18 * dt);
      if (this.keys['KeyC'] || this.keys['ControlLeft'])
        this.playerPos.y = Math.max(2, this.playerPos.y - 18 * dt);
    } else {
      // Gravity & jump
      this.playerVelY -= 24 * dt;
      this.playerPos.y += this.playerVelY * dt;
      if (this.playerPos.y <= 0) {
        this.playerPos.y = 0;
        this.playerVelY = 0;
        this.onGround = true;
      }
    }

    // Smoothly turn avatar in direction of travel (third-person)
    if (isMoving && this.cameraMode === 'third-person') {
      const targetYaw = Math.atan2(dirX, dirZ);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-14 * dt));
    } else if (this.cameraMode === 'first-person') {
      this.playerYaw = this.camYaw + Math.PI;
    }

    this.localAvatar.root.position.copy(this.playerPos);
    this.localAvatar.root.rotation.y = this.playerYaw;

    if (isMoving && this.onGround && this.cameraMode !== 'fly') {
      this.walkPhase += dt * (sprinting ? 14 : 9.5);
      this.stepAccum += dt * (sprinting ? 14 : 9.5);
      if (this.stepAccum > Math.PI) {
        this.stepAccum = 0;
        soundEngine.playStep(Math.abs(this.playerPos.x) < 28 && Math.abs(this.playerPos.z) < 28);
      }
    }
    this.animateAvatar(
      this.localAvatar,
      isMoving,
      !this.onGround,
      this.walkPhase,
      this.localEmote,
      this.localEmoteAt,
      dt,
    );

    // Dynamic FOV sprint sensation
    const targetFov = isMoving && sprinting ? 65 : this.cameraMode === 'fly' ? 62 : 58;
    if (Math.abs(this.camera.fov - targetFov) > 0.08) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    // Camera tracking
    if (this.cameraMode === 'first-person') {
      _camGoal.set(this.playerPos.x, this.playerPos.y + 1.85, this.playerPos.z);
      this.camera.position.lerp(_camGoal, 1 - Math.exp(-18 * dt));
      _lookGoal.set(
        this.camera.position.x - Math.sin(this.camYaw) * Math.cos(this.camPitch) * 10,
        this.camera.position.y - Math.sin(this.camPitch) * 6,
        this.camera.position.z - Math.cos(this.camYaw) * Math.cos(this.camPitch) * 10,
      );
      this.camera.lookAt(_lookGoal);
    } else if (this.cameraMode === 'fly') {
      _camGoal.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
      this.camera.position.lerp(_camGoal, 1 - Math.exp(-12 * dt));
      _lookGoal.set(
        this.camera.position.x - Math.sin(this.camYaw) * 14,
        this.camera.position.y - 6.5 - Math.sin(this.camPitch) * 8,
        this.camera.position.z - Math.cos(this.camYaw) * 14,
      );
      this.camera.lookAt(_lookGoal);
    } else {
      // Third-person spring-arm camera with building/wall/canopy collision avoidance
      const pivotX = this.playerPos.x;
      const pivotY = this.playerPos.y + 1.8;
      const pivotZ = this.playerPos.z;
      const cosP = Math.cos(this.camPitch);
      const ux = Math.sin(this.camYaw) * cosP;
      const uz = Math.cos(this.camYaw) * cosP;
      const uy = Math.sin(this.camPitch);
      const goalX = pivotX + ux * this.camDist;
      const goalY = Math.max(0.95, pivotY + uy * this.camDist + 1.1);
      const goalZ = pivotZ + uz * this.camDist;
      const rayLen = Math.hypot(goalX - pivotX, goalY - pivotY, goalZ - pivotZ);

      const safeDist = this.computeSafeCameraDistance(
        pivotX,
        pivotY,
        pivotZ,
        goalX,
        goalY,
        goalZ,
        rayLen,
      );
      // Pull inward instantly when hitting a wall/canopy; ease back out smoothly in open space
      const lambda = safeDist < this.currentCamDist ? 32 : 8;
      this.currentCamDist = THREE.MathUtils.damp(this.currentCamDist, safeDist, lambda, dt);
      const frac = rayLen > 0.001 ? Math.min(1, this.currentCamDist / rayLen) : 0;

      _camGoal.set(
        pivotX + (goalX - pivotX) * frac,
        Math.max(0.9, pivotY + (goalY - pivotY) * frac),
        pivotZ + (goalZ - pivotZ) * frac,
      );
      this.camera.position.lerp(_camGoal, 1 - Math.exp(-(safeDist < this.camDist ? 26 : 12) * dt));
      _lookGoal.set(pivotX, this.playerPos.y + 1.65, pivotZ);
      this.camera.lookAt(_lookGoal);
    }

    // Landmark & collectible proximity checks
    let nearestZone: string | null = null;
    for (const lm of LANDMARKS) {
      const d = Math.hypot(this.playerPos.x - lm.x, this.playerPos.z - lm.z);
      if (d <= lm.radius) {
        nearestZone = lm.id;
        this.callbacks.onLandmarkEnter(lm.id);
        break;
      }
    }
    if (nearestZone !== this.activeZoneId) {
      this.activeZoneId = nearestZone;
      this.callbacks.onActiveZoneChange(nearestZone);
    }

    this.chaiMeshes.forEach((mesh, id) => {
      if (!mesh.visible) return;
      const d = Math.hypot(this.playerPos.x - mesh.position.x, this.playerPos.z - mesh.position.z);
      if (d < 2.2) {
        mesh.visible = false;
        soundEngine.playCollect('chai');
        this.callbacks.onCollectChai(id);
      }
    });

    this.crystalMeshes.forEach((mesh, id) => {
      if (!mesh.visible) return;
      const d = Math.hypot(this.playerPos.x - mesh.position.x, this.playerPos.z - mesh.position.z);
      if (d < 2.3) {
        mesh.visible = false;
        soundEngine.playCollect('crystal');
        this.callbacks.onCollectCrystal(id);
      }
    });

    this.ringMeshes.forEach((mesh, id) => {
      if (!mesh.visible) return;
      const d = Math.hypot(this.playerPos.x - mesh.position.x, this.playerPos.z - mesh.position.z);
      if (d < 3.1) {
        mesh.visible = false;
        soundEngine.playCollect('ring');
        this.callbacks.onHitRing(id);
      }
    });

    // Throttled multiplayer broadcast (~12 Hz)
    const now = performance.now();
    if (now - this.lastBroadcastAt > 85) {
      this.lastBroadcastAt = now;
      this.callbacks.onLocalMove(
        this.playerPos.x,
        this.playerPos.y,
        this.playerPos.z,
        this.playerYaw,
        isMoving,
        !this.onGround,
      );
    }
  }

  private updateRemoteActors(dt: number) {
    this.remoteActors.forEach((actor) => {
      const r = actor.rig.root;
      r.position.x = THREE.MathUtils.damp(r.position.x, actor.targetX, 11, dt);
      r.position.y = THREE.MathUtils.damp(r.position.y, actor.targetY, 11, dt);
      r.position.z = THREE.MathUtils.damp(r.position.z, actor.targetZ, 11, dt);
      let diff = actor.targetYaw - r.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      r.rotation.y += diff * (1 - Math.exp(-12 * dt));
      if (actor.moving && !actor.jumping) {
        actor.walkPhase += dt * 11;
      }
      this.animateAvatar(
        actor.rig,
        actor.moving,
        actor.jumping,
        actor.walkPhase,
        actor.emote,
        actor.emoteAt,
        dt,
      );
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    // Pause GPU/CPU work while browser tab is hidden to keep MacBook cool & quiet
    if (document.hidden) {
      this.frameId = window.setTimeout(this.tick, 250);
      return;
    }
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.getElapsedTime();

    this.updateLighting(dt);
    this.updateWorldProps(elapsed);
    this.updatePlayerAndCamera(dt);
    const nightFactor = this.timeOfDay === 'night' ? 1 : this.timeOfDay === 'sunset' ? 0.55 : 0;
    this.campusLife.update(dt, elapsed, this.playerPos.x, this.playerPos.z, nightFactor);
    this.updateRemoteActors(dt);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    dom.removeEventListener('wheel', this.onWheelBound);
    dom.removeEventListener('contextmenu', this.onContextMenuBound);
    dom.removeEventListener('webglcontextlost', this.onWebGLContextLostBound);

    this.remoteActors.forEach((a) => a.rig.dispose());
    this.localAvatar.dispose();
    this.campusLife.dispose();
    this.campus.dispose();
    this.mats.dispose();
    this.placedBlockGeos.forEach((g) => g.dispose());
    this.ghostBlock.geometry.dispose();
    (this.ghostBlock.material as THREE.Material).dispose();
    this.starsPoints.geometry.dispose();
    (this.starsPoints.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
