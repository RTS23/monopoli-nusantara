import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { TokenId } from '../engine/types';

export interface HeirloomModelBundle {
  cabinet: THREE.Group;
  monas: THREE.Group;
  houseJoglo: THREE.Group;
  hotelVilla: THREE.Group;
  die: THREE.Group;
  pawns: Record<TokenId, THREE.Group>;
}

const TOKEN_IDS: TokenId[] = [
  'garuda',
  'monas',
  'becak',
  'phinisi',
  'keris',
  'angklung',
  'bajaj',
  'komodo',
];

let cachedPromise: Promise<HeirloomModelBundle | null> | null = null;
let cachedBundle: HeirloomModelBundle | null = null;

function enableShadows(root: THREE.Object3D, cast = true, receive = true) {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
    }
  });
}

function loadGlb(loader: GLTFLoader, url: string): Promise<THREE.Group> {
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        const group = gltf.scene;
        enableShadows(group, true, true);
        resolve(group);
      },
      undefined,
      (err) => reject(err)
    );
  });
}

export function getLoadedModels(): HeirloomModelBundle | null {
  return cachedBundle;
}

export function loadHeirloomModels(): Promise<HeirloomModelBundle | null> {
  if (cachedPromise) return cachedPromise;
  const loader = new GLTFLoader();
  const base = import.meta.env.BASE_URL;

  cachedPromise = Promise.all([
    loadGlb(loader, `${base}models/board_cabinet.glb`),
    loadGlb(loader, `${base}models/monas.glb`),
    loadGlb(loader, `${base}models/house_joglo.glb`),
    loadGlb(loader, `${base}models/hotel_villa.glb`),
    loadGlb(loader, `${base}models/die.glb`),
    ...TOKEN_IDS.map((id) => loadGlb(loader, `${base}models/pawn_${id}.glb`)),
  ])
    .then(([cabinet, monas, houseJoglo, hotelVilla, die, ...pawnGroups]) => {
      const pawns = {} as Record<TokenId, THREE.Group>;
      TOKEN_IDS.forEach((id, i) => {
        pawns[id] = pawnGroups[i];
      });
      cachedBundle = { cabinet, monas, houseJoglo, hotelVilla, die, pawns };
      return cachedBundle;
    })
    .catch((err) => {
      console.warn('Failed to load heirloom GLB models:', err);
      return null;
    });

  return cachedPromise;
}

/**
 * Clones a Blender-sculpted pawn GLB and tints its "PawnEnamel" ceramic base
 * to match the player's heritage silk color while preserving satin brass/pewter crest.
 */
export function cloneHeirloomPawn(
  bundle: HeirloomModelBundle,
  tokenId: TokenId,
  colorHex: string
): THREE.Group {
  const source = bundle.pawns[tokenId] ?? bundle.pawns.garuda;
  const clone = source.clone(true);
  const tint = new THREE.Color(colorHex);

  clone.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (mesh.material) {
        const origMat = mesh.material as THREE.MeshStandardMaterial;
        const mat = origMat.clone();
        if (mat.name === 'PawnEnamel') {
          mat.color.copy(tint);
          mat.roughness = 0.24;
          mat.metalness = 0.08;
        }
        mesh.material = mat;
      }
    }
  });

  return clone;
}

export function cloneHeirloomModel(source: THREE.Group, cast = true, receive = true): THREE.Group {
  const clone = source.clone(true);
  enableShadows(clone, cast, receive);
  return clone;
}
