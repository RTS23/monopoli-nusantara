export interface ArtBundle {
  boardCenter: HTMLImageElement;
  sheet1: HTMLImageElement;
  sheet2: HTMLImageElement;
  sheet3: HTMLImageElement;
}

export interface TileArtSpec {
  sheet: 1 | 2 | 3;
  row: number;
  col: number;
}

export const TILE_ART_MAP: Record<number, TileArtSpec> = {
  // Sheet 1 — 9 text-free editorial architectural lithographs
  1: { sheet: 1, row: 0, col: 0 }, // Banda Aceh (Masjid Raya Baiturrahman)
  3: { sheet: 1, row: 0, col: 1 }, // Padang (Jam Gadang)
  6: { sheet: 1, row: 0, col: 2 }, // Palembang (Jembatan Ampera)
  8: { sheet: 1, row: 1, col: 0 }, // Medan (Istana Maimun)
  9: { sheet: 1, row: 1, col: 1 }, // Batam (Jembatan Barelang)
  11: { sheet: 1, row: 1, col: 2 }, // Semarang (Lawang Sewu)
  13: { sheet: 1, row: 2, col: 0 }, // Solo (Keraton Surakarta)
  14: { sheet: 1, row: 2, col: 1 }, // Yogyakarta (Prambanan)
  16: { sheet: 1, row: 2, col: 2 }, // Malang (Gunung Bromo)

  // Sheet 2 — 9 text-free editorial architectural lithographs
  18: { sheet: 2, row: 0, col: 0 }, // Bandung (Gedung Sate)
  19: { sheet: 2, row: 0, col: 1 }, // Surabaya (Tugu Pahlawan)
  21: { sheet: 2, row: 0, col: 2 }, // Pontianak (Tugu Khatulistiwa)
  23: { sheet: 2, row: 1, col: 0 }, // Banjarmasin (Pasar Terapung)
  24: { sheet: 2, row: 1, col: 1 }, // Balikpapan (Teluk Balikpapan)
  26: { sheet: 2, row: 1, col: 2 }, // Makassar (Kapal Phinisi)
  27: { sheet: 2, row: 2, col: 0 }, // Manado (Bunaken & Gunung Klabat)
  29: { sheet: 2, row: 2, col: 1 }, // Labuan Bajo (Pulau Padar)
  31: { sheet: 2, row: 2, col: 2 }, // Lombok (Gunung Rinjani)

  // Sheet 3 — 4 remaining cities + 4 Indonesian transports + Dana Umum heirloom chest
  32: { sheet: 3, row: 0, col: 0 }, // Ubud (Tegallalang)
  34: { sheet: 3, row: 0, col: 1 }, // Kuta / Tanah Lot Bali
  37: { sheet: 3, row: 0, col: 2 }, // Raja Ampat (Wayag)
  39: { sheet: 3, row: 1, col: 0 }, // Jakarta SCBD
  5: { sheet: 3, row: 1, col: 1 }, // Stasiun Gambir
  15: { sheet: 3, row: 1, col: 2 }, // Pelabuhan Tanjung Priok
  25: { sheet: 3, row: 2, col: 0 }, // Bandara Soekarno-Hatta
  35: { sheet: 3, row: 2, col: 1 }, // Kereta Cepat Whoosh
  2: { sheet: 3, row: 2, col: 2 }, // Dana Umum
  17: { sheet: 3, row: 2, col: 2 }, // Dana Umum
  33: { sheet: 3, row: 2, col: 2 }, // Dana Umum
};

let cachedPromise: Promise<ArtBundle | null> | null = null;
let cachedBundle: ArtBundle | null = null;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export function getLoadedArtBundle(): ArtBundle | null {
  return cachedBundle;
}

export function loadArtBundle(): Promise<ArtBundle | null> {
  if (cachedPromise) return cachedPromise;
  const base = import.meta.env.BASE_URL;
  cachedPromise = Promise.all([
    loadImage(`${base}art/board-center-luxury.jpg`),
    loadImage(`${base}art/cities-luxury-1.jpg`),
    loadImage(`${base}art/cities-luxury-2.jpg`),
    loadImage(`${base}art/cities-luxury-3.jpg`),
  ])
    .then(([boardCenter, sheet1, sheet2, sheet3]) => {
      cachedBundle = { boardCenter, sheet1, sheet2, sheet3 };
      return cachedBundle;
    })
    .catch(() => null);
  return cachedPromise;
}

/**
 * Draws the exact cropped Nano Banana fine-art lithograph cell for `tileId` into (dx, dy, dw, dh)
 * with aspect-preserving cover crop and an understated hairline sepia museum rule.
 */
export function drawTileArtwork(
  ctx: CanvasRenderingContext2D,
  bundle: ArtBundle,
  tileId: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  radius = 4
): boolean {
  const spec = TILE_ART_MAP[tileId];
  if (!spec) return false;

  const img =
    spec.sheet === 1 ? bundle.sheet1 : spec.sheet === 2 ? bundle.sheet2 : bundle.sheet3;
  if (!img || !img.naturalWidth) return false;

  const cellW = img.naturalWidth / 3;
  const cellH = img.naturalHeight / 3;
  // Crop cleanly inside the thin cream gutter and hairline frame of the 3x3 grid
  const padX = cellW * 0.06;
  const padY = cellH * 0.06;

  const usableX = spec.col * cellW + padX;
  const usableY = spec.row * cellH + padY;
  const usableW = cellW - padX * 2;
  const usableH = cellH - padY * 2;

  const targetRatio = dw / dh;
  const srcRatio = usableW / usableH;
  let sx = usableX;
  let sy = usableY;
  let sw = usableW;
  let sh = usableH;

  if (srcRatio > targetRatio) {
    sw = usableH * targetRatio;
    sx = usableX + (usableW - sw) / 2;
  } else {
    sh = usableW / targetRatio;
    sy = usableY + (usableH - sh) / 2;
  }

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(dx, dy, dw, dh, radius);
  ctx.clip();
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  ctx.restore();

  // Subtle archival hairline sepia border (NO thick cartoon black outline)
  ctx.save();
  ctx.strokeStyle = 'rgba(46, 38, 30, 0.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(dx, dy, dw, dh, radius);
  ctx.stroke();
  ctx.restore();

  return true;
}
