import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BOARD_TILES } from '../engine/boardData';
import { ownsFullGroup } from '../engine/rules';
import { GameState, TokenId } from '../engine/types';
import {
  ALL_TILE_TRANSFORMS_3D,
  BOARD_SIZE,
  BOARD_TOP_Y,
  CORNER_SIZE,
  getBuildingWorldPosition,
  getPawnWorldPosition,
} from '../scene/boardLayout3D';
import { ArtBundle, getLoadedArtBundle, loadArtBundle } from '../scene/artworkLoader';
import {
  HeirloomModelBundle,
  cloneHeirloomModel,
  cloneHeirloomPawn,
  getLoadedModels,
  loadHeirloomModels,
} from '../scene/modelLoader';
import {
  createBoardCenterTexture,
  createCardDeckTexture,
  createDieFaceMaterials,
  createTileTexture,
  createWoodTableTexture,
  getDieTopRotation,
} from '../scene/boardTextures';

export type CameraMode = 'iso' | 'follow' | 'top';

export type SceneEffect =
  | { id: string; type: 'BUILD'; tileId: number; isHotel: boolean }
  | { id: string; type: 'SELL_BUILDING'; tileId: number; wasHotel: boolean }
  | { id: string; type: 'SELL_PROPERTY'; tileId: number }
  | {
      id: string;
      type: 'BUY_PROPERTY';
      tileId: number;
      headerColor: string;
      ownerColor: string;
    }
  | {
      id: string;
      type: 'TRADE';
      fromTileIds: number[];
      toTileIds: number[];
      fromColor: string;
      toColor: string;
    };

interface ThreeBoardCanvasProps {
  state: GameState | null;
  displayPositions: Record<string, number>;
  highlightedTileId: number | null;
  diceRollKey: number;
  sceneFx?: SceneEffect | null;
  cameraMode: CameraMode;
  isLobby: boolean;
  canQuickRoll?: boolean;
  fastMode?: boolean;
  onSelectTile?: (tileId: number) => void;
  onRollDice?: () => void;
  onHoverTile?: (tileId: number | null, pos: { x: number; y: number } | null) => void;
}

/** Lightweight fallback pawn before Blender GLB bundle resolves (~100ms) */
function buildFallbackPawn(colorHex: string): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness: 0.28,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc8a664,
    roughness: 0.26,
    metalness: 0.88,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.12, 20), baseMat);
  base.position.y = 0.06;
  base.castShadow = true;
  group.add(base);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.44, 16), brassMat);
  stem.position.y = 0.34;
  stem.castShadow = true;
  group.add(stem);
  return group;
}

/** Lightweight fallback building before Blender GLB bundle resolves */
function buildFallbackBuilding(isHotel: boolean): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: isHotel ? 0x8f2d2d : 0x2d664b,
    roughness: 0.32,
  });
  const body = new THREE.Mesh(
    isHotel ? new THREE.BoxGeometry(0.44, 0.36, 0.26) : new THREE.BoxGeometry(0.2, 0.2, 0.2),
    mat
  );
  body.position.y = isHotel ? 0.18 : 0.1;
  body.castShadow = true;
  group.add(body);
  return group;
}

export const ThreeBoardCanvas: React.FC<ThreeBoardCanvasProps> = ({
  state,
  displayPositions,
  highlightedTileId,
  diceRollKey,
  sceneFx = null,
  cameraMode,
  isLobby,
  canQuickRoll = false,
  fastMode = false,
  onSelectTile,
  onRollDice,
  onHoverTile,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const stateRef = useRef<GameState | null>(state);
  const displayPositionsRef = useRef<Record<string, number>>(displayPositions);
  const highlightedTileRef = useRef<number | null>(highlightedTileId);
  const cameraModeRef = useRef<CameraMode>(cameraMode);
  const isLobbyRef = useRef<boolean>(isLobby);
  const canQuickRollRef = useRef<boolean>(canQuickRoll);
  const fastModeRef = useRef<boolean>(fastMode);
  const onSelectTileRef = useRef(onSelectTile);
  const onRollDiceRef = useRef(onRollDice);
  const onHoverTileRef = useRef(onHoverTile);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => {
    displayPositionsRef.current = displayPositions;
  }, [displayPositions]);
  useEffect(() => {
    highlightedTileRef.current = highlightedTileId;
  }, [highlightedTileId]);
  useEffect(() => {
    cameraModeRef.current = cameraMode;
  }, [cameraMode]);
  useEffect(() => {
    isLobbyRef.current = isLobby;
  }, [isLobby]);
  useEffect(() => {
    canQuickRollRef.current = canQuickRoll;
  }, [canQuickRoll]);
  useEffect(() => {
    fastModeRef.current = fastMode;
  }, [fastMode]);
  useEffect(() => {
    onSelectTileRef.current = onSelectTile;
  }, [onSelectTile]);
  useEffect(() => {
    onRollDiceRef.current = onRollDice;
  }, [onRollDice]);
  useEffect(() => {
    onHoverTileRef.current = onHoverTile;
  }, [onHoverTile]);

  const diceAnimRef = useRef<{
    active: boolean;
    startTime: number;
    targetValues: [number, number];
  }>({
    active: false,
    startTime: 0,
    targetValues: [3, 4],
  });

  useEffect(() => {
    if (diceRollKey <= 0 || !state?.lastDice) return;
    diceAnimRef.current = {
      active: true,
      startTime: performance.now(),
      targetValues: [state.lastDice[0], state.lastDice[1]],
    };
  }, [diceRollKey, state?.lastDice]);

  const syncSceneVisualsRef = useRef<(() => void) | null>(null);
  const triggerSceneFxRef = useRef<((fx: SceneEffect) => void) | null>(null);
  useEffect(() => {
    syncSceneVisualsRef.current?.();
  }, [state, displayPositions, highlightedTileId]);

  useEffect(() => {
    if (sceneFx) {
      triggerSceneFxRef.current?.(sceneFx);
    }
  }, [sceneFx]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Quiet-Luxury Architectural Daylight Studio (Warm Limestone Backdrop — Zero Cartoon Sky, Zero Dark AI Slop!)
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe5ddd0);
    scene.fog = new THREE.Fog(0xe5ddd0, 74, 140);

    const isCompactDevice =
      window.innerWidth < 768 ||
      (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);

    const getPortraitScale = (w: number, h: number) => {
      const aspect = w / Math.max(1, h);
      return aspect < 1.15 ? Math.min(2.75, 1.18 / Math.max(0.42, aspect)) : 1;
    };

    const initialW = container.clientWidth;
    const initialH = Math.max(1, container.clientHeight);
    let portraitScale = getPortraitScale(initialW, initialH);

    const camera = new THREE.PerspectiveCamera(42, initialW / initialH, 0.1, 210);
    camera.position.set(
      0,
      15.5 * (1 + (portraitScale - 1) * 1.18),
      16.0 * (1 + (portraitScale - 1) * 0.58)
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCompactDevice ? 1.75 : 2));
    renderer.setSize(initialW, initialH);
    renderer.domElement.style.touchAction = 'none';
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    container.appendChild(renderer.domElement);

    // Real Studio Softbox Reflections for Satin Brass, Burnished Gold, Walnut & Ivory!
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.52;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), isCompactDevice ? 4 : 8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 8.2;
    controls.maxDistance = 72;
    controls.maxPolarAngle = Math.PI / 2.28;
    controls.minPolarAngle = 0.14;
    controls.target.set(0, 0, 0.35);

    let userDragging = false;
    let userManualOverrideUntil = 0;
    const onControlStart = () => {
      userDragging = true;
      userManualOverrideUntil = performance.now() + 3500;
    };
    const onControlEnd = () => {
      userDragging = false;
      userManualOverrideUntil = performance.now() + 2600;
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    // Architectural Gallery Lighting: Warm Window Key + Soft Skylight Fill + Warm Timber Bounce
    const hemiLight = new THREE.HemisphereLight(0xfdf8ef, 0x7b5f47, 0.68);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff5e4, 1.48);
    sunLight.position.set(10, 21, 11);
    sunLight.castShadow = true;
    const shadowSize = isCompactDevice ? 1024 : 2048;
    sunLight.shadow.mapSize.width = shadowSize;
    sunLight.shadow.mapSize.height = shadowSize;
    sunLight.shadow.camera.near = 4;
    sunLight.shadow.camera.far = 48;
    sunLight.shadow.camera.left = -12;
    sunLight.shadow.camera.right = 12;
    sunLight.shadow.camera.top = 12;
    sunLight.shadow.camera.bottom = -12;
    sunLight.shadow.bias = -0.00045;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xd9e3ee, 0.36);
    rimLight.position.set(-12, 11, -10);
    scene.add(rimLight);

    // Rich Satin Indonesian Teak / American Walnut Gallery Table
    const woodTex = createWoodTableTexture(maxAniso);
    const tablePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(150, 150),
      new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.68,
        metalness: 0.04,
      })
    );
    tablePlane.rotation.x = -Math.PI / 2;
    tablePlane.position.y = -0.26;
    tablePlane.receiveShadow = true;
    scene.add(tablePlane);

    // Heirloom Walnut Board Cabinet Group (populated by Blender `board_cabinet.glb`, fallback slab underneath)
    const cabinetGroup = new THREE.Group();
    const fallbackCabinet = new THREE.Mesh(
      new THREE.BoxGeometry(BOARD_SIZE + 0.84, 0.44, BOARD_SIZE + 0.84),
      new THREE.MeshStandardMaterial({ color: 0x2c1e16, roughness: 0.45, metalness: 0.04 })
    );
    fallbackCabinet.position.y = -0.04;
    fallbackCabinet.castShadow = true;
    fallbackCabinet.receiveShadow = true;
    cabinetGroup.add(fallbackCabinet);
    scene.add(cabinetGroup);

    let activeArtBundle: ArtBundle | null = getLoadedArtBundle();
    let activeModels: HeirloomModelBundle | null = getLoadedModels();

    // Archival Cotton-Linen Center Cartography Field
    const innerSpan = BOARD_SIZE - CORNER_SIZE * 2;
    let centerTex = createBoardCenterTexture(maxAniso, activeArtBundle);
    const centerMat = new THREE.MeshStandardMaterial({
      map: centerTex,
      roughness: 0.78,
      metalness: 0.02,
    });
    const centerMesh = new THREE.Mesh(new THREE.BoxGeometry(innerSpan, 0.06, innerSpan), centerMat);
    centerMesh.position.y = BOARD_TOP_Y - 0.03;
    centerMesh.receiveShadow = true;
    scene.add(centerMesh);

    // Sculpted Architectural Monas Container (populated by Blender `monas.glb`)
    const monasSlot = new THREE.Group();
    monasSlot.position.set(0, BOARD_TOP_Y, -0.32);
    scene.add(monasSlot);

    // Subtle warm gallery pinpoint light grazing Monas flame
    const monasFlameLight = new THREE.PointLight(0xf6dfad, 0.65, 4.8);
    monasFlameLight.position.set(0, BOARD_TOP_Y + 2.5, -0.32);
    scene.add(monasFlameLight);

    // 2 Tactile Card Decks sitting inside the Blender Brass Card Trays
    const cardEdgeMat = new THREE.MeshStandardMaterial({ color: 0xede6d8, roughness: 0.72 });
    let communityDeckTex = createCardDeckTexture('community', maxAniso, activeArtBundle);
    const communityTopMat = new THREE.MeshStandardMaterial({ map: communityDeckTex, roughness: 0.56 });
    const communityDeckMesh = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.14, 1.34), [
      cardEdgeMat,
      cardEdgeMat,
      communityTopMat,
      cardEdgeMat,
      cardEdgeMat,
      cardEdgeMat,
    ]);
    communityDeckMesh.position.set(-2.95, BOARD_TOP_Y + 0.105, -2.55);
    communityDeckMesh.rotation.y = 0.32;
    communityDeckMesh.castShadow = true;
    communityDeckMesh.receiveShadow = true;
    scene.add(communityDeckMesh);

    const chanceDeckTex = createCardDeckTexture('chance', maxAniso, activeArtBundle);
    const chanceDeckMesh = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.14, 1.34), [
      cardEdgeMat,
      cardEdgeMat,
      new THREE.MeshStandardMaterial({ map: chanceDeckTex, roughness: 0.56 }),
      cardEdgeMat,
      cardEdgeMat,
      cardEdgeMat,
    ]);
    chanceDeckMesh.position.set(2.95, BOARD_TOP_Y + 0.105, 2.9);
    chanceDeckMesh.rotation.y = 0.32;
    chanceDeckMesh.castShadow = true;
    chanceDeckMesh.receiveShadow = true;
    scene.add(chanceDeckMesh);

    // 40 Individually Beveled Archival Porcelain-Paper Board Tiles
    const tileMeshes: THREE.Mesh[] = [];
    const tileTextures = new Map<number, THREE.CanvasTexture>();
    const tileMortgageState = new Map<number, boolean>();
    const ownerStrips = new Map<number, THREE.Mesh>();
    const tileEdgeMat = new THREE.MeshStandardMaterial({ color: 0xddd4c3, roughness: 0.65 });

    for (const tile of BOARD_TILES) {
      const tf = ALL_TILE_TRANSFORMS_3D[tile.id];
      const tex = createTileTexture(tile, false, maxAniso, activeArtBundle);
      tileTextures.set(tile.id, tex);
      tileMortgageState.set(tile.id, false);

      const topMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.66,
        metalness: 0.02,
      });

      const geom = new THREE.BoxGeometry(tf.width - 0.028, 0.08, tf.depth - 0.028);
      const mesh = new THREE.Mesh(geom, [
        tileEdgeMat,
        tileEdgeMat,
        topMat,
        tileEdgeMat,
        tileEdgeMat,
        tileEdgeMat,
      ]);
      mesh.position.set(tf.x, BOARD_TOP_Y - 0.04, tf.z);
      mesh.rotation.y = tf.rotY;
      mesh.receiveShadow = true;
      mesh.userData = { tileId: tile.id, baseY: BOARD_TOP_Y - 0.04 };
      scene.add(mesh);
      tileMeshes.push(mesh);

      if (tile.kind === 'property' || tile.kind === 'station' || tile.kind === 'utility') {
        const stripGeom = new THREE.BoxGeometry(tf.width - 0.14, 0.036, 0.13);
        const stripMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.32,
          metalness: 0.18,
        });
        const strip = new THREE.Mesh(stripGeom, stripMat);
        const outerDist = tf.depth * 0.5 - 0.095;
        const sin = Math.sin(tf.rotY);
        const cos = Math.cos(tf.rotY);
        strip.position.set(tf.x + sin * outerDist, BOARD_TOP_Y + 0.018, tf.z + cos * outerDist);
        strip.rotation.y = tf.rotY;
        strip.visible = false;
        strip.castShadow = true;
        scene.add(strip);
        ownerStrips.set(tile.id, strip);
      }
    }

    // Two Clickable Collector's 3D Dice inside the Sunken Saddle-Leather Tray (leather top at 0.254 + die half 0.27 = 0.524)
    const DICE_REST_Y = BOARD_TOP_Y + 0.308;
    const DICE_Z = 2.58;

    const die1Holder = new THREE.Group();
    const die2Holder = new THREE.Group();
    die1Holder.position.set(-0.62, DICE_REST_Y, DICE_Z);
    die2Holder.position.set(0.62, DICE_REST_Y, DICE_Z);
    scene.add(die1Holder);
    scene.add(die2Holder);

    // Fallback dice meshes until Blender `die.glb` loads
    const fallbackDieMats = createDieFaceMaterials(maxAniso);
    const fbDie1 = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.52), fallbackDieMats);
    const fbDie2 = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.52), fallbackDieMats);
    fbDie1.castShadow = true;
    fbDie2.castShadow = true;
    die1Holder.add(fbDie1);
    die2Holder.add(fbDie2);

    // Invisible click hit-box spanning the sunken leather dice tray so tapping either die feels effortless
    const diceHitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.85, 1.35),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    diceHitMesh.position.set(0, DICE_REST_Y + 0.1, DICE_Z);
    scene.add(diceHitMesh);

    // Understated satin-brass shimmer border inside the leather tray when ready to roll
    const diceReadyFrame = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.01, 48),
      new THREE.MeshBasicMaterial({
        color: 0xd4b97a,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      })
    );
    diceReadyFrame.rotation.x = -Math.PI / 2;
    diceReadyFrame.scale.set(1.16, 0.56, 1);
    diceReadyFrame.position.set(0, BOARD_TOP_Y + 0.042, DICE_Z);
    diceReadyFrame.visible = false;
    scene.add(diceReadyFrame);

    // Subtle Brass Active-Player Floor Ring
    const activeHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.29, 0.36, 36),
      new THREE.MeshBasicMaterial({
        color: 0xc5a467,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    activeHalo.rotation.x = -Math.PI / 2;
    activeHalo.position.y = BOARD_TOP_Y + 0.024;
    activeHalo.visible = false;
    scene.add(activeHalo);

    const pawnsGroup = new THREE.Group();
    const buildingsGroup = new THREE.Group();
    const fxGroup = new THREE.Group();
    scene.add(pawnsGroup);
    scene.add(buildingsGroup);
    scene.add(fxGroup);

    interface ActiveFxItem {
      obj: THREE.Object3D;
      startTime: number;
      duration: number;
      update: (t: number) => void;
      cleanup: () => void;
    }
    const activeFxItems: ActiveFxItem[] = [];

    const spawnRingFx = (x: number, z: number, colorHex: number, maxScale = 1.65, duration = 700) => {
      const geom = new THREE.RingGeometry(0.18, 0.28, 36);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, BOARD_TOP_Y + 0.032, z);
      fxGroup.add(mesh);
      activeFxItems.push({
        obj: mesh,
        startTime: performance.now(),
        duration,
        update: (t) => {
          const ease = 1 - Math.pow(1 - t, 3);
          mesh.scale.setScalar(0.5 + ease * maxScale);
          mat.opacity = 0.9 * (1 - t);
        },
        cleanup: () => {
          fxGroup.remove(mesh);
          geom.dispose();
          mat.dispose();
        },
      });
    };

    const spawnGoldMotesFx = (x: number, z: number, colorHex: number, count = 12, duration = 850) => {
      for (let i = 0; i < count; i++) {
        const geom = new THREE.OctahedronGeometry(0.055, 0);
        const mat = new THREE.MeshStandardMaterial({
          color: colorHex,
          emissive: colorHex,
          emissiveIntensity: 0.45,
          metalness: 0.85,
          roughness: 0.2,
          transparent: true,
          opacity: 0.95,
        });
        const mote = new THREE.Mesh(geom, mat);
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.35;
        const spread = 0.25 + Math.random() * 0.55;
        const peakY = 0.7 + Math.random() * 0.95;
        mote.position.set(x, BOARD_TOP_Y + 0.08, z);
        fxGroup.add(mote);
        activeFxItems.push({
          obj: mote,
          startTime: performance.now() + Math.random() * 80,
          duration,
          update: (t) => {
            const ease = 1 - Math.pow(1 - t, 2);
            mote.position.set(
              x + Math.cos(angle) * spread * ease,
              BOARD_TOP_Y + 0.08 + peakY * ease,
              z + Math.sin(angle) * spread * ease
            );
            mote.rotation.y = t * Math.PI * 3;
            mote.scale.setScalar(1 - t * 0.7);
            mat.opacity = Math.max(0, 1 - t);
          },
          cleanup: () => {
            fxGroup.remove(mote);
            geom.dispose();
            mat.dispose();
          },
        });
      }
    };

    const spawnFlyingDeedFx = (
      fromPos: { x: number; z: number },
      toPos: { x: number; z: number },
      ribbonColorHex: string,
      duration = 950
    ) => {
      const group = new THREE.Group();
      const cardGeom = new THREE.BoxGeometry(0.56, 0.035, 0.74);
      const cardMat = new THREE.MeshStandardMaterial({
        color: 0xfaf7f1,
        roughness: 0.42,
        metalness: 0.05,
        transparent: true,
        opacity: 0.98,
      });
      const card = new THREE.Mesh(cardGeom, cardMat);
      group.add(card);

      const bandGeom = new THREE.BoxGeometry(0.565, 0.04, 0.16);
      const bandMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(ribbonColorHex),
        roughness: 0.3,
        metalness: 0.15,
        transparent: true,
        opacity: 0.98,
      });
      const band = new THREE.Mesh(bandGeom, bandMat);
      band.position.z = -0.24;
      group.add(band);

      group.position.set(fromPos.x, BOARD_TOP_Y + 0.15, fromPos.z);
      fxGroup.add(group);
      activeFxItems.push({
        obj: group,
        startTime: performance.now(),
        duration,
        update: (t) => {
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          const x = fromPos.x + (toPos.x - fromPos.x) * ease;
          const z = fromPos.z + (toPos.z - fromPos.z) * ease;
          const arcY = BOARD_TOP_Y + 0.18 + Math.sin(t * Math.PI) * 2.6;
          group.position.set(x, arcY, z);
          group.rotation.y = ease * Math.PI * 2;
          group.rotation.x = Math.sin(t * Math.PI) * 0.35;
          const fade = t > 0.82 ? (1 - t) / 0.18 : 1;
          cardMat.opacity = fade;
          bandMat.opacity = fade;
        },
        cleanup: () => {
          fxGroup.remove(group);
          cardGeom.dispose();
          cardMat.dispose();
          bandGeom.dispose();
          bandMat.dispose();
        },
      });
    };

    const spawnRisingSellFx = (x: number, z: number, colorHex: number, duration = 780) => {
      const geom = new THREE.BoxGeometry(0.5, 0.04, 0.68);
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: 0xc5a467,
        emissiveIntensity: 0.35,
        roughness: 0.35,
        transparent: true,
        opacity: 0.92,
      });
      const plaque = new THREE.Mesh(geom, mat);
      plaque.position.set(x, BOARD_TOP_Y + 0.1, z);
      fxGroup.add(plaque);
      activeFxItems.push({
        obj: plaque,
        startTime: performance.now(),
        duration,
        update: (t) => {
          const ease = 1 - Math.pow(1 - t, 3);
          plaque.position.y = BOARD_TOP_Y + 0.1 + ease * 1.9;
          plaque.rotation.y = ease * Math.PI * 1.5;
          plaque.scale.setScalar(1 - ease * 0.45);
          mat.opacity = 0.92 * (1 - t);
        },
        cleanup: () => {
          fxGroup.remove(plaque);
          geom.dispose();
          mat.dispose();
        },
      });
    };

    const spawnClaimDeedFx = (
      x: number,
      z: number,
      headerColorHex: string,
      ownerColorHex: string,
      duration = 1220
    ) => {
      const group = new THREE.Group();
      const cardGeom = new THREE.BoxGeometry(0.56, 0.036, 0.78);
      const cardMat = new THREE.MeshStandardMaterial({
        color: 0xfaf7f1,
        emissive: 0xc5a467,
        emissiveIntensity: 0.14,
        roughness: 0.35,
        metalness: 0.06,
        transparent: true,
        opacity: 1,
      });
      const cardMesh = new THREE.Mesh(cardGeom, cardMat);

      const headerGeom = new THREE.BoxGeometry(0.57, 0.042, 0.19);
      const headerMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(headerColorHex),
        roughness: 0.4,
        transparent: true,
        opacity: 1,
      });
      const headerMesh = new THREE.Mesh(headerGeom, headerMat);
      headerMesh.position.set(0, 0.005, -0.295);

      const sealGeom = new THREE.BoxGeometry(0.46, 0.044, 0.14);
      const sealMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(ownerColorHex),
        emissive: new THREE.Color(ownerColorHex),
        emissiveIntensity: 0.28,
        roughness: 0.32,
        metalness: 0.15,
        transparent: true,
        opacity: 0,
      });
      const sealMesh = new THREE.Mesh(sealGeom, sealMat);
      sealMesh.position.set(0, 0.008, 0.24);

      const brassFrameGeom = new THREE.BoxGeometry(0.6, 0.024, 0.82);
      const brassFrameMat = new THREE.MeshStandardMaterial({
        color: 0xc8a664,
        metalness: 0.78,
        roughness: 0.26,
        transparent: true,
        opacity: 0.92,
      });
      const brassFrame = new THREE.Mesh(brassFrameGeom, brassFrameMat);
      brassFrame.position.y = -0.006;

      group.add(brassFrame, cardMesh, headerMesh, sealMesh);
      group.position.set(x, BOARD_TOP_Y + 0.14, z);
      fxGroup.add(group);

      const outLen = Math.hypot(x, z) || 1;
      const outDirX = x / outLen;
      const outDirZ = z / outLen;

      activeFxItems.push({
        obj: group,
        startTime: performance.now(),
        duration,
        update: (t) => {
          if (t < 0.45) {
            // Stage 1: Rise & showcase spin above the tile
            const p = t / 0.45;
            const ease = 1 - Math.pow(1 - p, 3);
            group.position.set(x, BOARD_TOP_Y + 0.14 + ease * 1.85, z);
            group.rotation.y = ease * Math.PI * 1.25;
            group.rotation.x = -0.38 * ease;
            group.scale.setScalar(0.7 + ease * 0.42);
            sealMat.opacity = Math.max(0, (p - 0.55) / 0.45);
          } else if (t < 0.68) {
            // Stage 2: Poised ownership seal endorsement
            const p = (t - 0.45) / 0.23;
            const pulse = 1 + Math.sin(p * Math.PI) * 0.09;
            group.position.set(x, BOARD_TOP_Y + 1.99 + Math.sin(p * Math.PI) * 0.08, z);
            group.rotation.y = Math.PI * 1.25 + p * 0.35;
            group.rotation.x = -0.38;
            group.scale.setScalar(1.12 * pulse);
            sealMat.opacity = 1;
            sealMat.emissiveIntensity = 0.28 + Math.sin(p * Math.PI) * 0.55;
          } else {
            // Stage 3: Glide gracefully outward toward owner's portfolio
            const p = (t - 0.68) / 0.32;
            const ease = p * p;
            group.position.set(
              x + outDirX * ease * 2.6,
              BOARD_TOP_Y + 1.99 + ease * 1.5,
              z + outDirZ * ease * 2.6
            );
            group.rotation.y = Math.PI * 1.6 + ease * 0.8;
            group.rotation.x = -0.38 - ease * 0.25;
            group.scale.setScalar(1.12 * (1 - ease * 0.68));
            const alpha = Math.max(0, 1 - p);
            cardMat.opacity = alpha;
            headerMat.opacity = alpha;
            sealMat.opacity = alpha;
            brassFrameMat.opacity = alpha * 0.92;
          }
        },
        cleanup: () => {
          fxGroup.remove(group);
          cardGeom.dispose();
          cardMat.dispose();
          headerGeom.dispose();
          headerMat.dispose();
          sealGeom.dispose();
          sealMat.dispose();
          brassFrameGeom.dispose();
          brassFrameMat.dispose();
        },
      });
    };

    triggerSceneFxRef.current = (fx: SceneEffect) => {
      if (fx.type === 'BUILD') {
        const tf = ALL_TILE_TRANSFORMS_3D[fx.tileId];
        if (!tf) return;
        spawnRingFx(tf.x, tf.z, fx.isHotel ? 0x8f2d2d : 0xc8a664, fx.isHotel ? 2.4 : 1.7, 780);
        if (fx.isHotel) {
          spawnRingFx(tf.x, tf.z, 0xd4b16a, 2.9, 960);
        }
        spawnGoldMotesFx(tf.x, tf.z, fx.isHotel ? 0xe0b341 : 0xc8a664, fx.isHotel ? 16 : 10, 900);
      } else if (fx.type === 'BUY_PROPERTY') {
        const tf = ALL_TILE_TRANSFORMS_3D[fx.tileId];
        if (!tf) return;
        const ownerInt = new THREE.Color(fx.ownerColor).getHex();
        spawnRingFx(tf.x, tf.z, ownerInt, 2.25, 860);
        spawnRingFx(tf.x, tf.z, 0xc8a664, 2.75, 1020);
        spawnClaimDeedFx(tf.x, tf.z, fx.headerColor, fx.ownerColor, 1220);
        spawnGoldMotesFx(tf.x, tf.z, 0xd4b16a, 12, 950);
      } else if (fx.type === 'SELL_BUILDING' || fx.type === 'SELL_PROPERTY') {
        const tf = ALL_TILE_TRANSFORMS_3D[fx.tileId];
        if (!tf) return;
        spawnRingFx(tf.x, tf.z, 0x2b5e46, 1.85, 760);
        spawnRisingSellFx(tf.x, tf.z, fx.type === 'SELL_PROPERTY' ? 0xfaf7f1 : 0x2d664b, 800);
        spawnGoldMotesFx(tf.x, tf.z, 0x2b5e46, 10, 820);
      } else if (fx.type === 'TRADE') {
        const center = { x: 0, z: 0 };
        for (const tid of fx.fromTileIds) {
          const tf = ALL_TILE_TRANSFORMS_3D[tid];
          if (!tf) continue;
          spawnRingFx(tf.x, tf.z, 0xc8a664, 1.8, 820);
          const destTf = fx.toTileIds.length > 0 ? ALL_TILE_TRANSFORMS_3D[fx.toTileIds[0]] : center;
          spawnFlyingDeedFx({ x: tf.x, z: tf.z }, destTf ?? center, fx.toColor, 980);
        }
        for (const tid of fx.toTileIds) {
          const tf = ALL_TILE_TRANSFORMS_3D[tid];
          if (!tf) continue;
          spawnRingFx(tf.x, tf.z, 0xc8a664, 1.8, 820);
          const destTf = fx.fromTileIds.length > 0 ? ALL_TILE_TRANSFORMS_3D[fx.fromTileIds[0]] : center;
          spawnFlyingDeedFx({ x: tf.x, z: tf.z }, destTf ?? center, fx.fromColor, 980);
        }
        spawnGoldMotesFx(0, 0, 0xd4b16a, 14, 960);
      }
    };

    interface PawnAnimState {
      mesh: THREE.Group;
      color: string;
      tokenId: TokenId;
      usesGlb: boolean;
      currentPos: THREE.Vector3;
      startPos: THREE.Vector3;
      targetPos: THREE.Vector3;
      hopStartTime: number;
      hopDuration: number;
    }

    const pawnMap = new Map<string, PawnAnimState>();
    const buildingCacheKey = new Map<number, string>();
    const tileBuildings = new Map<number, THREE.Group[]>();
    const monopolyTileIds = new Set<number>();

    const applyBlenderModels = (bundle: HeirloomModelBundle) => {
      activeModels = bundle;

      // 1. Replace cabinet with Blender sculpted walnut-and-brass cabinet + leather dice tray + brass card trays
      cabinetGroup.clear();
      cabinetGroup.add(cloneHeirloomModel(bundle.cabinet, true, true));

      // 2. Mount Blender architectural Monas monument
      monasSlot.clear();
      monasSlot.add(cloneHeirloomModel(bundle.monas, true, true));

      // 3. Swap fallback dice for Blender sculpted rounded-corner ivory dice
      die1Holder.clear();
      die2Holder.clear();
      die1Holder.add(cloneHeirloomModel(bundle.die, true, true));
      die2Holder.add(cloneHeirloomModel(bundle.die, true, true));

      // 4. Refresh pawns & Joglo/Villa buildings with sculpted GLBs
      syncVisuals();
    };

    const syncVisuals = () => {
      const st = stateRef.current;
      const disp = displayPositionsRef.current;
      monopolyTileIds.clear();

      for (const tile of BOARD_TILES) {
        const prop = st?.properties[tile.id];
        const strip = ownerStrips.get(tile.id);
        if (strip) {
          if (prop && st) {
            const owner = st.players.find((p) => p.id === prop.ownerId);
            if (owner) {
              const mat = strip.material as THREE.MeshStandardMaterial;
              mat.color.set(owner.color);
              const isMono = Boolean(tile.group && ownsFullGroup(st, owner.id, tile.group));
              if (isMono) {
                monopolyTileIds.add(tile.id);
                mat.emissive.set(0xc5a467);
                mat.emissiveIntensity = 0.25;
              } else {
                mat.emissive.set(0x000000);
                mat.emissiveIntensity = 0;
              }
              strip.visible = true;
            }
          } else {
            strip.visible = false;
          }
        }

        const isMort = Boolean(prop?.mortgaged);
        if (tileMortgageState.get(tile.id) !== isMort) {
          tileMortgageState.set(tile.id, isMort);
          const oldTex = tileTextures.get(tile.id);
          const newTex = createTileTexture(tile, isMort, maxAniso, activeArtBundle);
          tileTextures.set(tile.id, newTex);
          const mesh = tileMeshes[tile.id];
          const mats = mesh.material as THREE.MeshStandardMaterial[];
          mats[2].map = newTex;
          mats[2].needsUpdate = true;
          oldTex?.dispose();
        }

        const level = prop?.houses ?? 0;
        const cacheVal = `${level}_${activeModels ? 'glb' : 'fb'}`;
        if (buildingCacheKey.get(tile.id) !== cacheVal) {
          buildingCacheKey.set(tile.id, cacheVal);
          const prevList = tileBuildings.get(tile.id) ?? [];
          for (const b of prevList) buildingsGroup.remove(b);
          const nextList: THREE.Group[] = [];

          if (level > 0) {
            const isHotel = level === 5;
            const count = isHotel ? 1 : level;
            const prevCount = prevList.length;
            const targetScale = !isHotel && count === 4 ? 0.86 : 1.0;
            for (let i = 0; i < count; i++) {
              const house = activeModels
                ? cloneHeirloomModel(
                    isHotel ? activeModels.hotelVilla : activeModels.houseJoglo,
                    true,
                    true
                  )
                : buildFallbackBuilding(isHotel);
              const pos = getBuildingWorldPosition(tile.id, i, count, isHotel);
              const isNewlyPlaced = isHotel || i >= prevCount;
              house.position.set(pos.x, isNewlyPlaced ? BOARD_TOP_Y + 1.45 : BOARD_TOP_Y, pos.z);
              house.rotation.y = pos.rotY;
              house.userData = {
                spawnTime: isNewlyPlaced ? performance.now() : 0,
                targetScale,
                dropAnim: isNewlyPlaced,
              };
              if (!isNewlyPlaced) {
                house.scale.setScalar(targetScale);
              }
              buildingsGroup.add(house);
              nextList.push(house);
            }
          }
          tileBuildings.set(tile.id, nextList);
        }
      }

      if (!st) {
        for (const [, p] of pawnMap) p.mesh.visible = false;
        activeHalo.visible = false;
        return;
      }

      const alive = st.players.filter((p) => !p.bankrupt);
      const aliveIds = new Set(alive.map((p) => p.id));

      for (const [id, entry] of pawnMap) {
        if (!aliveIds.has(id)) entry.mesh.visible = false;
      }

      const tileClusters = new Map<string, string[]>();
      for (const p of alive) {
        const tileId = disp[p.id] ?? p.position;
        const key = `${tileId}_${tileId === 10 ? (p.inJail ? 'j' : 'v') : 't'}`;
        const arr = tileClusters.get(key) ?? [];
        arr.push(p.id);
        tileClusters.set(key, arr);
      }

      const now = performance.now();
      for (const p of alive) {
        const tileId = disp[p.id] ?? p.position;
        const key = `${tileId}_${tileId === 10 ? (p.inJail ? 'j' : 'v') : 't'}`;
        const cluster = tileClusters.get(key) ?? [p.id];
        const slotIdx = cluster.indexOf(p.id);
        const worldPos = getPawnWorldPosition(tileId, p.inJail, slotIdx, cluster.length);

        let entry = pawnMap.get(p.id);
        const shouldUpgradeToGlb = Boolean(activeModels && entry && !entry.usesGlb);
        if (!entry || entry.color !== p.color || entry.tokenId !== p.tokenId || shouldUpgradeToGlb) {
          const prevCurrentPos = entry
            ? entry.currentPos.clone()
            : new THREE.Vector3(worldPos.x, BOARD_TOP_Y, worldPos.z);
          if (entry) pawnsGroup.remove(entry.mesh);
          const mesh = activeModels
            ? cloneHeirloomPawn(activeModels, p.tokenId, p.color)
            : buildFallbackPawn(p.color);
          mesh.position.copy(prevCurrentPos);
          pawnsGroup.add(mesh);
          entry = {
            mesh,
            color: p.color,
            tokenId: p.tokenId,
            usesGlb: Boolean(activeModels),
            currentPos: prevCurrentPos,
            startPos: prevCurrentPos.clone(),
            targetPos: new THREE.Vector3(worldPos.x, BOARD_TOP_Y, worldPos.z),
            hopStartTime: 0,
            hopDuration: 155,
          };
          pawnMap.set(p.id, entry);
        }

        entry.mesh.visible = true;
        const dx = Math.abs(entry.targetPos.x - worldPos.x);
        const dz = Math.abs(entry.targetPos.z - worldPos.z);
        if (dx > 0.01 || dz > 0.01) {
          entry.startPos.copy(entry.currentPos);
          entry.targetPos.set(worldPos.x, BOARD_TOP_Y, worldPos.z);
          entry.hopStartTime = now;
          entry.hopDuration = dx + dz > 2.8 ? 340 : 150;
        }
      }
    };

    syncSceneVisualsRef.current = syncVisuals;
    if (activeModels) {
      applyBlenderModels(activeModels);
    } else {
      syncVisuals();
    }

    let disposed = false;

    // Load Blender 4.2 sculpted GLB asset bundle
    loadHeirloomModels().then((bundle) => {
      if (disposed || !bundle) return;
      applyBlenderModels(bundle);
    });

    // Load Nano Banana fine-art architectural lithograph bundle
    loadArtBundle().then((bundle) => {
      if (disposed || !bundle) return;
      activeArtBundle = bundle;

      const oldCenter = centerTex;
      centerTex = createBoardCenterTexture(maxAniso, bundle);
      centerMat.map = centerTex;
      centerMat.needsUpdate = true;
      oldCenter.dispose();

      const oldDeck = communityDeckTex;
      communityDeckTex = createCardDeckTexture('community', maxAniso, bundle);
      communityTopMat.map = communityDeckTex;
      communityTopMat.needsUpdate = true;
      oldDeck.dispose();

      for (const tile of BOARD_TILES) {
        if (tile.kind !== 'property' && tile.kind !== 'station' && tile.kind !== 'community') {
          continue;
        }
        const isMort = tileMortgageState.get(tile.id) ?? false;
        const oldTex = tileTextures.get(tile.id);
        const newTex = createTileTexture(tile, isMort, maxAniso, bundle);
        tileTextures.set(tile.id, newTex);
        const mesh = tileMeshes[tile.id];
        const mats = mesh.material as THREE.MeshStandardMaterial[];
        mats[2].map = newTex;
        mats[2].needsUpdate = true;
        oldTex?.dispose();
      }
    });

    // Pointer Hover & Click Raycasting (Mouse-only hover, multi-touch safe!)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let hoveredTileId: number | null = null;
    let hoveredDice = false;
    let pointerDownPos = { x: 0, y: 0 };
    const activePointerIds = new Set<number>();
    let wasMultiTouch = false;

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isLobbyRef.current) return;
      if (e.pointerType !== 'mouse') return;
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);

      const diceHits = canQuickRollRef.current ? raycaster.intersectObject(diceHitMesh, false) : [];
      hoveredDice = diceHits.length > 0;

      if (hoveredDice) {
        hoveredTileId = null;
        onHoverTileRef.current?.(null, null);
        renderer.domElement.style.cursor = 'pointer';
        return;
      }

      const hits = raycaster.intersectObjects(tileMeshes, false);
      const nextTileId = hits.length > 0 ? (hits[0].object.userData.tileId as number) : null;
      hoveredTileId = nextTileId;
      onHoverTileRef.current?.(
        nextTileId,
        nextTileId !== null ? { x: e.clientX, y: e.clientY } : null
      );
      renderer.domElement.style.cursor = nextTileId !== null ? 'pointer' : 'grab';
    };

    const onPointerLeave = () => {
      hoveredTileId = null;
      hoveredDice = false;
      onHoverTileRef.current?.(null, null);
    };

    const onPointerDown = (e: PointerEvent) => {
      activePointerIds.add(e.pointerId);
      if (activePointerIds.size > 1) {
        wasMultiTouch = true;
      } else {
        wasMultiTouch = false;
        pointerDownPos = { x: e.clientX, y: e.clientY };
      }
      if (e.pointerType !== 'mouse') {
        hoveredTileId = null;
        hoveredDice = false;
        onHoverTileRef.current?.(null, null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointerIds.delete(e.pointerId);
      if (isLobbyRef.current || wasMultiTouch) {
        if (activePointerIds.size === 0) wasMultiTouch = false;
        return;
      }
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      const tapThreshold = e.pointerType === 'touch' ? 14 : 6;
      if (dist > tapThreshold) return;
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);

      if (canQuickRollRef.current) {
        const diceHits = raycaster.intersectObject(diceHitMesh, false);
        if (diceHits.length > 0) {
          onRollDiceRef.current?.();
          return;
        }
      }

      const hits = raycaster.intersectObjects(tileMeshes, false);
      if (hits.length > 0) {
        onSelectTileRef.current?.(hits[0].object.userData.tileId as number);
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      activePointerIds.delete(e.pointerId);
      if (activePointerIds.size === 0) wasMultiTouch = false;
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerCancel);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      portraitScale = getPortraitScale(w, h);
      userManualOverrideUntil = 0;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const desiredCamPos = new THREE.Vector3(0, 15.5, 16.0);
    const desiredTarget = new THREE.Vector3(0, 0, 0.35);
    let wasLobby = isLobbyRef.current;
    let fastTransitionUntil = 0;

    let rafId = 0;
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const sec = now * 0.001;

      if (wasLobby && !isLobbyRef.current) {
        wasLobby = false;
        userManualOverrideUntil = 0;
        fastTransitionUntil = now + 1100;
      } else if (!wasLobby && isLobbyRef.current) {
        wasLobby = true;
      }

      // Subtle museum glint on Monas sculpted flame
      const flame = monasSlot.getObjectByName('monas_flame');
      if (flame) {
        flame.rotation.y = sec * 0.55;
      }

      // Subtle champagne-gold breathing shimmer on completed Monopoly sets
      if (monopolyTileIds.size > 0) {
        const pulse = 0.14 + 0.18 * (0.5 + 0.5 * Math.sin(sec * 2.8));
        for (const tid of monopolyTileIds) {
          const strip = ownerStrips.get(tid);
          if (strip) {
            (strip.material as THREE.MeshStandardMaterial).emissiveIntensity = pulse;
          }
        }
      }

      // Subtle ready-to-roll brass halo & gentle poise lift on collector dice
      const showDiceRing =
        !isLobbyRef.current && canQuickRollRef.current && !diceAnimRef.current.active;
      diceReadyFrame.visible = showDiceRing;
      if (showDiceRing) {
        (diceReadyFrame.material as THREE.MeshBasicMaterial).opacity =
          0.26 + 0.16 * (0.5 + 0.5 * Math.sin(sec * 3.0));
        const lift = hoveredDice ? 0.09 : Math.sin(sec * 2.4) * 0.015;
        die1Holder.position.y += (DICE_REST_Y + lift - die1Holder.position.y) * 0.18;
        die2Holder.position.y += (DICE_REST_Y + lift - die2Holder.position.y) * 0.18;
      } else if (!diceAnimRef.current.active) {
        die1Holder.position.y += (DICE_REST_Y - die1Holder.position.y) * 0.18;
        die2Holder.position.y += (DICE_REST_Y - die2Holder.position.y) * 0.18;
      }

      // Gentle tactile elevation on hovered/selected tile
      const hlTile = highlightedTileRef.current;
      for (const mesh of tileMeshes) {
        const id = mesh.userData.tileId as number;
        const baseY = mesh.userData.baseY as number;
        const lifted = id === hlTile ? 0.1 : id === hoveredTileId ? 0.055 : 0;
        mesh.position.y += (baseY + lifted - mesh.position.y) * 0.18;
      }

      // Smooth architectural drop-in + settle for Rumah Joglo & Grand Hotel
      for (const list of tileBuildings.values()) {
        for (const house of list) {
          const targetScale = (house.userData.targetScale as number) ?? 1;
          const spawnTime = (house.userData.spawnTime as number) ?? 0;
          if (spawnTime > 0 && house.userData.dropAnim) {
            const age = Math.min(1, (now - spawnTime) / 520);
            // Smooth drop from above with subtle weighted bounce settle
            const dropEase = 1 - Math.pow(1 - age, 3);
            const settleBounce = age > 0.72 ? Math.sin(((age - 0.72) / 0.28) * Math.PI) * 0.08 : 0;
            house.position.y = BOARD_TOP_Y + (1 - dropEase) * 1.45 + settleBounce;
            const scaleEase = Math.min(1, age * 1.6);
            house.scale.setScalar(targetScale * (0.45 + 0.55 * scaleEase));
            if (age >= 1) {
              house.position.y = BOARD_TOP_Y;
              house.scale.setScalar(targetScale);
              house.userData.dropAnim = false;
            }
          }
        }
      }

      // Tick transient 3D visual effects (build rings, gold motes, flying trade deeds, sell plaques)
      for (let i = activeFxItems.length - 1; i >= 0; i--) {
        const fx = activeFxItems[i];
        const elapsed = now - fx.startTime;
        if (elapsed < 0) continue;
        const t = Math.min(1, elapsed / fx.duration);
        fx.update(t);
        if (t >= 1) {
          fx.cleanup();
          activeFxItems.splice(i, 1);
        }
      }

      // Refined parabolic hop animation for heirloom pawns
      const st = stateRef.current;
      const activePlayer = st ? st.players[st.currentPlayerIndex] : null;
      for (const [pid, entry] of pawnMap) {
        if (!entry.mesh.visible) continue;
        if (entry.hopStartTime > 0) {
          const t = Math.min(1, (now - entry.hopStartTime) / entry.hopDuration);
          const ease = 1 - Math.pow(1 - t, 2);
          entry.currentPos.lerpVectors(entry.startPos, entry.targetPos, ease);
          const arcY = Math.sin(t * Math.PI) * 0.72;
          entry.mesh.position.set(entry.currentPos.x, BOARD_TOP_Y + arcY, entry.currentPos.z);
          if (t >= 1) entry.hopStartTime = 0;
        } else {
          const idleBob =
            activePlayer && pid === activePlayer.id ? Math.sin(sec * 3.0) * 0.025 : 0;
          entry.mesh.position.set(
            entry.currentPos.x,
            BOARD_TOP_Y + Math.max(0, idleBob),
            entry.currentPos.z
          );
        }

        if (activePlayer && pid === activePlayer.id) {
          activeHalo.visible = true;
          activeHalo.position.set(entry.currentPos.x, BOARD_TOP_Y + 0.024, entry.currentPos.z);
          const pulse = 1 + Math.sin(sec * 3.2) * 0.08;
          activeHalo.scale.set(pulse, pulse, 1);
          (activeHalo.material as THREE.MeshBasicMaterial).color.set(activePlayer.color);
        }
      }

      // Weighted tumbling dice physics inside the sunken saddle-leather tray
      const dAnim = diceAnimRef.current;
      if (dAnim.active) {
        const dur = fastModeRef.current ? 420 : 760;
        const elapsed = (now - dAnim.startTime) / dur;
        const t = Math.min(1, elapsed);
        const r1 = getDieTopRotation(dAnim.targetValues[0]);
        const r2 = getDieTopRotation(dAnim.targetValues[1]);

        const bounce =
          t < 0.65
            ? Math.sin((t / 0.65) * Math.PI) * 2.15
            : Math.sin(((t - 0.65) / 0.35) * Math.PI) * 0.45;

        die1Holder.position.set(
          -0.62,
          DICE_REST_Y + bounce,
          DICE_Z - Math.sin(t * Math.PI) * 0.24
        );
        die2Holder.position.set(
          0.62,
          DICE_REST_Y + bounce * 1.05,
          DICE_Z + Math.sin(t * Math.PI) * 0.2
        );

        const spinFactor = Math.pow(1 - t, 1.5);
        die1Holder.rotation.set(
          r1.x + spinFactor * Math.PI * 6,
          spinFactor * Math.PI * 4,
          r1.z + spinFactor * Math.PI * 4
        );
        die2Holder.rotation.set(
          r2.x + spinFactor * Math.PI * 5,
          -spinFactor * Math.PI * 5,
          r2.z + spinFactor * Math.PI * 6
        );

        if (t >= 1) {
          die1Holder.rotation.set(r1.x, 0, r1.z);
          die2Holder.rotation.set(r2.x, 0, r2.z);
          die1Holder.position.set(-0.62, DICE_REST_Y, DICE_Z);
          die2Holder.position.set(0.62, DICE_REST_Y, DICE_Z);
          dAnim.active = false;
        }
      }

      if (isLobbyRef.current) {
        const angle = sec * 0.11;
        const lobbyScale = 1 + (portraitScale - 1) * 0.72;
        camera.position.set(
          Math.sin(angle) * 16.5 * lobbyScale,
          12.0 * lobbyScale,
          Math.cos(angle) * 16.5 * lobbyScale
        );
        controls.target.set(0, 0.3, 0);
      } else if (!userDragging && now > userManualOverrideUntil) {
        const mode = cameraModeRef.current;
        if (mode === 'top') {
          const topScale = 1 + (portraitScale - 1) * 0.88;
          desiredCamPos.set(0, 25.0 * topScale, 1.6 * topScale);
          desiredTarget.set(0, 0, 0);
        } else if (mode === 'follow' && activePlayer) {
          const entry = pawnMap.get(activePlayer.id);
          const px = entry ? entry.currentPos.x : 0;
          const pz = entry ? entry.currentPos.z : 0;
          const followScale = 1 + (portraitScale - 1) * 0.55;
          desiredTarget.set(px * 0.55, 0.2, pz * 0.55);
          desiredCamPos.set(px * 0.65, 10.6 * followScale, pz * 0.65 + 10.8 * followScale);
        } else {
          const isoY = 15.5 * (1 + (portraitScale - 1) * 1.18);
          const isoZ = 16.0 * (1 + (portraitScale - 1) * 0.58);
          desiredCamPos.set(0, isoY, isoZ);
          desiredTarget.set(0, 0, portraitScale > 1.2 ? 0.1 : 0.35);
        }
        const lerpAmt = now < fastTransitionUntil ? 0.16 : 0.06;
        camera.position.lerp(desiredCamPos, lerpAmt);
        controls.target.lerp(desiredTarget, lerpAmt + 0.02);
      }

      controls.update();
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
      controls.dispose();
      envRT.dispose();
      woodTex.dispose();
      centerTex.dispose();
      communityDeckTex.dispose();
      chanceDeckTex.dispose();
      for (const t of tileTextures.values()) t.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-[100dvh] overflow-hidden select-none touch-none z-0"
      aria-label="Papan Monopoli Nusantara Edisi Kolektor 3D"
    />
  );
};
