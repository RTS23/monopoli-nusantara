export const BOARD_SIZE = 14.4;
export const CORNER_SIZE = 1.98;
export const EDGE_WIDTH = (BOARD_SIZE - 2 * CORNER_SIZE) / 9; // ~1.16
export const EDGE_DEPTH = CORNER_SIZE;
export const BOARD_TOP_Y = 0.28;

export interface TileTransform3D {
  id: number;
  x: number;
  z: number;
  width: number;
  depth: number;
  rotY: number;
  side: 'corner' | 'bottom' | 'left' | 'top' | 'right';
}

const HALF = BOARD_SIZE / 2;
const CORNER_OFFSET = HALF - CORNER_SIZE / 2;
const FIRST_EDGE_OFFSET = HALF - CORNER_SIZE - EDGE_WIDTH / 2;

export function getTileTransform3D(tileId: number): TileTransform3D {
  if (tileId === 0) {
    return { id: 0, x: CORNER_OFFSET, z: CORNER_OFFSET, width: CORNER_SIZE, depth: CORNER_SIZE, rotY: 0, side: 'corner' };
  }
  if (tileId > 0 && tileId < 10) {
    const idx = tileId - 1;
    return {
      id: tileId,
      x: FIRST_EDGE_OFFSET - idx * EDGE_WIDTH,
      z: CORNER_OFFSET,
      width: EDGE_WIDTH,
      depth: EDGE_DEPTH,
      rotY: 0,
      side: 'bottom',
    };
  }
  if (tileId === 10) {
    return { id: 10, x: -CORNER_OFFSET, z: CORNER_OFFSET, width: CORNER_SIZE, depth: CORNER_SIZE, rotY: 0, side: 'corner' };
  }
  if (tileId > 10 && tileId < 20) {
    const idx = tileId - 11;
    return {
      id: tileId,
      x: -CORNER_OFFSET,
      z: FIRST_EDGE_OFFSET - idx * EDGE_WIDTH,
      width: EDGE_WIDTH,
      depth: EDGE_DEPTH,
      rotY: -Math.PI / 2,
      side: 'left',
    };
  }
  if (tileId === 20) {
    return { id: 20, x: -CORNER_OFFSET, z: -CORNER_OFFSET, width: CORNER_SIZE, depth: CORNER_SIZE, rotY: 0, side: 'corner' };
  }
  if (tileId > 20 && tileId < 30) {
    const idx = tileId - 21;
    return {
      id: tileId,
      x: -FIRST_EDGE_OFFSET + idx * EDGE_WIDTH,
      z: -CORNER_OFFSET,
      width: EDGE_WIDTH,
      depth: EDGE_DEPTH,
      rotY: Math.PI,
      side: 'top',
    };
  }
  if (tileId === 30) {
    return { id: 30, x: CORNER_OFFSET, z: -CORNER_OFFSET, width: CORNER_SIZE, depth: CORNER_SIZE, rotY: 0, side: 'corner' };
  }
  const idx = tileId - 31;
  return {
    id: tileId,
    x: CORNER_OFFSET,
    z: -FIRST_EDGE_OFFSET + idx * EDGE_WIDTH,
    width: EDGE_WIDTH,
    depth: EDGE_DEPTH,
    rotY: Math.PI / 2,
    side: 'right',
  };
}

export const ALL_TILE_TRANSFORMS_3D: TileTransform3D[] = Array.from({ length: 40 }, (_, i) =>
  getTileTransform3D(i)
);

/** Returns world (x, z) for a pawn standing on tileId (separating Jail cell vs Just Visiting) */
export function getPawnWorldPosition(
  tileId: number,
  inJail: boolean,
  slotIndex: number,
  slotCount: number
): { x: number; z: number } {
  const t = ALL_TILE_TRANSFORMS_3D[tileId] ?? ALL_TILE_TRANSFORMS_3D[0];
  let cx = t.x;
  let cz = t.z;

  if (tileId === 10) {
    if (inJail) {
      cx += 0.34;
      cz -= 0.32;
    } else {
      cx -= 0.56;
      cz += 0.58;
    }
  } else if (t.side !== 'corner') {
    // Slightly toward outer half so pawns don't collide with 3D houses on the inner color band
    const shift = 0.24;
    if (t.side === 'bottom') cz += shift;
    else if (t.side === 'top') cz -= shift;
    else if (t.side === 'left') cx -= shift;
    else if (t.side === 'right') cx += shift;
  }

  if (slotCount <= 1) return { x: cx, z: cz };

  const offsets = [
    { dx: -0.26, dz: -0.22 },
    { dx: 0.26, dz: -0.22 },
    { dx: -0.26, dz: 0.22 },
    { dx: 0.26, dz: 0.22 },
  ];
  const o = offsets[slotIndex % offsets.length];
  return { x: cx + o.dx, z: cz + o.dz };
}

/** Returns local offset along the inner color band for house index 0..3 or hotel */
export function getBuildingWorldPosition(
  tileId: number,
  buildingIdx: number,
  totalBuildings: number,
  isHotel: boolean
): { x: number; z: number; rotY: number } {
  const t = ALL_TILE_TRANSFORMS_3D[tileId];
  const innerZ = -(t.depth * 0.38); // Center of the color strip (which is at local -Z)
  const localX = isHotel
    ? 0
    : ((buildingIdx - (totalBuildings - 1) / 2) * (t.width * 0.22));

  const cos = Math.cos(t.rotY);
  const sin = Math.sin(t.rotY);
  const wx = t.x + localX * cos + innerZ * sin;
  const wz = t.z - localX * sin + innerZ * cos;

  return { x: wx, z: wz, rotY: t.rotY };
}
