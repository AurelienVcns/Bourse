import { STRATA_ORDER, type AssetKey } from '../../lib/finance/types';

/** Hard cap of voxels the GPU buffers are sized for. */
export const VOXEL_CAPACITY = 3_600;
/** Distance between voxel centres (world units). */
export const PITCH = 0.25;
/** Edge length of a voxel (leaves a hairline gap between cubes). */
export const VOXEL_SIZE = PITCH * 0.84;
/** Vertical gap inserted between strata in exploded view. */
export const EXPLODE_GAP = 0.85;
/** Extra rotation (radians) applied to each stratum in exploded view, relative to the middle one. */
export const EXPLODE_TWIST = 0.26;

export const KIND_CONTRIB = 0;
export const KIND_GAIN = 1;
export const KIND_LOSS = 2;

export interface TowerClassInput {
  value: number;
  contributed: number;
}

export interface StratumInfo {
  key: AssetKey;
  index: number;
  count: number;
  /** Exploded-view base height and height of the stratum. */
  base: number;
  height: number;
}

export interface TowerLayout {
  side: number;
  perLayer: number;
  activeCount: number;
  /** Per instance: stratum index (0..2) and kind (contrib / gain / loss). */
  stratum: Uint8Array;
  kind: Uint8Array;
  compact: Float32Array;
  exploded: Float32Array;
  strata: StratumInfo[];
  /** Height of the compact tower. */
  height: number;
  footprint: number;
}

const orderCache = new Map<number, Int32Array>();

/** Cells of a layer sorted from the core outwards, so partial layers grow as a disc. */
function cellOrder(side: number): Int32Array {
  const cached = orderCache.get(side);
  if (cached) return cached;
  const c = (side - 1) / 2;
  const cells: { i: number; d: number; a: number }[] = [];
  for (let row = 0; row < side; row++) {
    for (let col = 0; col < side; col++) {
      const dx = col - c;
      const dz = row - c;
      cells.push({ i: row * side + col, d: Math.hypot(dx, dz), a: Math.atan2(dz, dx) });
    }
  }
  cells.sort((p, q) => p.d - q.d || p.a - q.a);
  const out = Int32Array.from(cells.map((x) => x.i));
  orderCache.set(side, out);
  return out;
}

/** Footprint side length (in voxels) chosen from the final voxel count. */
export function footprintSide(finalCount: number): number {
  return Math.max(3, Math.min(12, Math.round(Math.sqrt(Math.max(1, finalCount) / 19))));
}

export function computeTowerLayout(
  classes: Record<AssetKey, TowerClassInput>,
  unit: number,
  side: number,
): TowerLayout {
  const perLayer = side * side;
  const order = cellOrder(side);
  const stratum = new Uint8Array(VOXEL_CAPACITY);
  const kind = new Uint8Array(VOXEL_CAPACITY);
  const compact = new Float32Array(VOXEL_CAPACITY * 3);
  const exploded = new Float32Array(VOXEL_CAPACITY * 3);
  const half = (side - 1) / 2;

  const place = (slot: number, out: Float32Array, i: number, yOffset: number) => {
    const layer = Math.floor(slot / perLayer);
    const cell = order[slot % perLayer];
    const row = Math.floor(cell / side);
    const col = cell % side;
    out[i * 3] = (col - half) * PITCH;
    out[i * 3 + 1] = yOffset + layer * PITCH + VOXEL_SIZE / 2;
    out[i * 3 + 2] = (row - half) * PITCH;
  };

  let k = 0;
  let explodedBase = 0;
  const strata: StratumInfo[] = [];

  STRATA_ORDER.forEach((key, sIndex) => {
    const c = classes[key];
    const value = Math.max(0, c.value);
    const contributed = Math.max(0, c.contributed);
    const solid = Math.round(Math.min(value, contributed) / unit);
    const gain = Math.round(Math.max(0, value - contributed) / unit);
    const loss = Math.round(Math.max(0, contributed - value) / unit);
    const kinds: number[] = [];
    for (let j = 0; j < solid; j++) kinds.push(KIND_CONTRIB);
    for (let j = 0; j < loss; j++) kinds.push(KIND_LOSS);
    for (let j = 0; j < gain; j++) kinds.push(KIND_GAIN);

    let local = 0;
    for (const kd of kinds) {
      if (k >= VOXEL_CAPACITY) break;
      stratum[k] = sIndex;
      kind[k] = kd;
      place(k, compact, k, 0);
      place(local, exploded, k, explodedBase);
      k++;
      local++;
    }
    const layers = Math.ceil(local / perLayer);
    const height = layers * PITCH;
    strata.push({ key, index: sIndex, count: local, base: explodedBase, height });
    explodedBase += height + (local > 0 ? EXPLODE_GAP : 0);
  });

  return {
    side,
    perLayer,
    activeCount: k,
    stratum,
    kind,
    compact,
    exploded,
    strata,
    height: Math.ceil(k / perLayer) * PITCH,
    footprint: side * PITCH,
  };
}

/** Height (compact tower) at which a given value would stand. */
export function heightForValue(value: number, unit: number, perLayer: number): number {
  return (Math.max(0, value) / unit / perLayer) * PITCH;
}
