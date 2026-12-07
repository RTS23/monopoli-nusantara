import * as THREE from 'three';
import { BOARD_TILES, COLOR_GROUP_META, STATION_TILE_IDS, UTILITY_TILE_IDS } from '../engine/boardData';
import { GameState, PropertyState, TileData } from '../engine/types';
import { formatRupiahShort } from '../utils/format';
import { ArtBundle, drawTileArtwork } from './artworkLoader';
import { drawCityIllustration } from './cityIllustrations';

function configureTexture(tex: THREE.CanvasTexture, maxAnisotropy = 8): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  const startY = cy - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((l, i) => {
    ctx.fillText(l, cx, startY + i * lineHeight, maxWidth);
  });
}

/** Subtle archival linen cotton paper micro-grain */
function fillArchivalPaper(ctx: CanvasRenderingContext2D, w: number, h: number, tint = '#F5F0E6') {
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, w, h);

  // Subtle diagonal linen weave lines
  ctx.save();
  ctx.strokeStyle = 'rgba(92, 78, 62, 0.03)';
  ctx.lineWidth = 1;
  for (let i = 0; i < w; i += 10) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, h);
    ctx.stroke();
  }
  for (let j = 0; j < h; j += 10) {
    ctx.beginPath();
    ctx.moveTo(0, j);
    ctx.lineTo(w, j);
    ctx.stroke();
  }
  ctx.restore();
}

/** Bespoke Fine-Line Engraved Architectural Emblems (Zero System Emojis!) */
function drawEditorialEmblem(ctx: CanvasRenderingContext2D, tile: TileData, cx: number, cy: number) {
  ctx.save();
  ctx.translate(cx, cy);

  // Double engraved medallion ring
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.fillStyle = '#EFE9DC';
  ctx.fill();
  ctx.strokeStyle = '#9C7E4C';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 53, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(46, 38, 30, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.strokeStyle = '#2A231C';
  ctx.fillStyle = '#2A231C';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (tile.kind === 'chance') {
    // Elegant serif question glyph in Prussian indigo
    ctx.fillStyle = '#23395D';
    ctx.font = 'italic 700 84px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 6);
  } else if (tile.kind === 'community') {
    // Minimal heirloom coffer chest silhouette
    ctx.strokeStyle = '#6E4734';
    ctx.strokeRect(-28, -14, 56, 34);
    ctx.beginPath();
    ctx.moveTo(-30, -2);
    ctx.lineTo(30, -2);
    ctx.stroke();
    ctx.fillStyle = '#B08D57';
    ctx.fillRect(-6, -9, 12, 14);
  } else if (tile.kind === 'tax') {
    if (tile.id === 4) {
      // Engraved Balance Scale emblem for Pajak Penghasilan
      ctx.strokeStyle = '#8F2D2D';
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.lineTo(0, 26);
      ctx.moveTo(-22, 26);
      ctx.lineTo(22, 26);
      ctx.moveTo(-32, -16);
      ctx.lineTo(32, -16);
      ctx.moveTo(-32, -16);
      ctx.lineTo(-40, 4);
      ctx.lineTo(-24, 4);
      ctx.closePath();
      ctx.moveTo(32, -16);
      ctx.lineTo(24, 4);
      ctx.lineTo(40, 4);
      ctx.closePath();
      ctx.stroke();
    } else {
      // Faceted Octagonal Diamond engraving for Pajak Mewah
      ctx.strokeStyle = '#8F2D2D';
      ctx.beginPath();
      ctx.moveTo(-22, -22);
      ctx.lineTo(22, -22);
      ctx.lineTo(34, -4);
      ctx.lineTo(0, 32);
      ctx.lineTo(-34, -4);
      ctx.closePath();
      ctx.moveTo(-34, -4);
      ctx.lineTo(34, -4);
      ctx.moveTo(-14, -22);
      ctx.lineTo(-10, -4);
      ctx.lineTo(0, 32);
      ctx.moveTo(14, -22);
      ctx.lineTo(10, -4);
      ctx.lineTo(0, 32);
      ctx.stroke();
    }
  } else if (tile.kind === 'utility') {
    if (tile.id === 12) {
      // Fine-line architectural lightning crest for PLN
      ctx.strokeStyle = '#A0792E';
      ctx.fillStyle = '#C29A3E';
      ctx.beginPath();
      ctx.moveTo(6, -34);
      ctx.lineTo(-20, 4);
      ctx.lineTo(0, 4);
      ctx.lineTo(-8, 34);
      ctx.lineTo(22, -6);
      ctx.lineTo(2, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Fine-line botanical water droplet for PDAM
      ctx.strokeStyle = '#2B5B78';
      ctx.fillStyle = 'rgba(93, 130, 150, 0.25)';
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.bezierCurveTo(22, -4, 28, 12, 24, 22);
      ctx.arc(0, 14, 24, 0.3, Math.PI - 0.3, false);
      ctx.bezierCurveTo(-28, 12, -22, -4, 0, -34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (tile.kind === 'station') {
    // Classic compass wheel fallback
    ctx.strokeStyle = '#2A231C';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.moveTo(0, -34);
    ctx.lineTo(0, 34);
    ctx.moveTo(-34, 0);
    ctx.lineTo(34, 0);
    ctx.stroke();
  }

  ctx.restore();
}

export function createTileTexture(
  tile: TileData,
  mortgaged = false,
  maxAnisotropy = 8,
  artBundle: ArtBundle | null = null
): THREE.CanvasTexture {
  const isCorner =
    tile.kind === 'go' ||
    tile.kind === 'jail' ||
    tile.kind === 'free_parking' ||
    tile.kind === 'go_to_jail';

  const w = isCorner ? 512 : 340;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm archival cotton paper surface
  fillArchivalPaper(ctx, w, h, isCorner ? '#EFE9DD' : '#F6F1E7');

  // Hairline engraved museum tile border (NO cartoon 10px outline!)
  ctx.strokeStyle = 'rgba(42, 35, 28, 0.32)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  if (isCorner) {
    // Inner antique-gold hairline border for corners
    ctx.strokeStyle = 'rgba(176, 141, 87, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, w - 32, h - 32);

    if (tile.kind === 'go') {
      ctx.fillStyle = '#5C5349';
      ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GAJI LEWAT · Rp 2 JT', w / 2, 118);

      ctx.fillStyle = '#8F2D2D';
      ctx.font = '700 104px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('MULAI', w / 2, 248);

      // Refined architectural brass arrow pointing left
      ctx.strokeStyle = '#9C7E4C';
      ctx.fillStyle = '#B08D57';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(106, 366);
      ctx.lineTo(170, 326);
      ctx.lineTo(170, 352);
      ctx.lineTo(400, 352);
      ctx.lineTo(400, 380);
      ctx.lineTo(170, 380);
      ctx.lineTo(170, 406);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (tile.kind === 'jail') {
      const jx = w * 0.28;
      const jy = 16;
      const jw = w - jx - 16;
      const jh = h * 0.66;
      ctx.fillStyle = '#B86435';
      ctx.fillRect(jx, jy, jw, jh);
      ctx.strokeStyle = '#2A231C';
      ctx.lineWidth = 3;
      ctx.strokeRect(jx, jy, jw, jh);

      // Architectural iron bars
      ctx.strokeStyle = 'rgba(29, 26, 22, 0.36)';
      ctx.lineWidth = 5;
      for (let bx = jx + 42; bx < w - 34; bx += 44) {
        ctx.beginPath();
        ctx.moveTo(bx, jy + 12);
        ctx.lineTo(bx, jy + jh - 12);
        ctx.stroke();
      }

      ctx.fillStyle = '#FAF7F1';
      ctx.font = '700 54px "Cormorant Garamond", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('PENJARA', jx + jw / 2, jy + jh / 2 + 16);

      ctx.fillStyle = '#5C5349';
      ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HANYA BERKUNJUNG', w * 0.56, h - 54);
    } else if (tile.kind === 'free_parking') {
      // Engraved octagonal crest
      ctx.strokeStyle = '#2B5E46';
      ctx.fillStyle = 'rgba(43, 94, 70, 0.1)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(w / 2, 168, 76, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#B08D57';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w / 2, 168, 64, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#1F3A2E';
      ctx.font = '700 92px "Cormorant Garamond", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('P', w / 2, 174);

      ctx.fillStyle = '#1D1A16';
      ctx.font = '700 54px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('PARKIR', w / 2, 326);
      ctx.fillText('BEBAS', w / 2, 386);
    } else if (tile.kind === 'go_to_jail') {
      ctx.strokeStyle = '#8F2D2D';
      ctx.fillStyle = 'rgba(143, 45, 45, 0.1)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(w / 2, 168, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#B08D57';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w / 2, 168, 62, 0, Math.PI * 2);
      ctx.stroke();

      // Architectural key/lock monogram
      ctx.fillStyle = '#8F2D2D';
      ctx.font = '700 84px "Cormorant Garamond", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', w / 2, 172);

      ctx.fillStyle = '#8F2D2D';
      ctx.font = '700 52px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('MASUK', w / 2, 326);
      ctx.fillText('PENJARA', w / 2, 386);
    }
  } else {
    const groupMeta = tile.group ? COLOR_GROUP_META[tile.group] : null;
    if (groupMeta) {
      // Muted museum pigment color band with delicate gold inlay rule beneath
      const bandH = 88;
      ctx.fillStyle = groupMeta.hex;
      ctx.fillRect(3, 3, w - 6, bandH);

      // Subtle matte satin highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(3, 3, w - 6, bandH * 0.42);

      // Fine antique-gold separator line
      ctx.fillStyle = '#C5A467';
      ctx.fillRect(3, 3 + bandH, w - 6, 4);

      // City Name in refined editorial typography
      ctx.fillStyle = '#1D1A16';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fontSize = tile.shortName.length > 10 ? 29 : 34;
      ctx.font = `700 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
      drawWrappedText(ctx, tile.shortName.toUpperCase(), w / 2, 138, w - 26, 33);

      // Bespoke Nano Banana fine-art architectural lithograph framed cleanly
      const drewArt = artBundle
        ? drawTileArtwork(ctx, artBundle, tile.id, 22, 178, w - 44, 246, 3)
        : false;
      if (!drewArt) {
        drawCityIllustration(ctx, tile.id, w / 2, 300, 1.08);
      }

      // Clean editorial price ledger line at bottom (NO bulky yellow pill!)
      if (tile.price) {
        ctx.strokeStyle = 'rgba(42, 35, 28, 0.16)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(46, h - 66);
        ctx.lineTo(w - 46, h - 66);
        ctx.stroke();

        ctx.fillStyle = '#3B332B';
        ctx.font = '600 28px "JetBrains Mono", monospace';
        ctx.fillText(formatRupiahShort(tile.price), w / 2, h - 36);
      }
    } else {
      const hasSpecialArt =
        artBundle && (tile.kind === 'station' || tile.kind === 'community');

      if (hasSpecialArt && artBundle) {
        // Subtle top gold accent rule
        ctx.fillStyle = tile.kind === 'station' ? '#3B332B' : '#B08D57';
        ctx.fillRect(28, 20, w - 56, 3);

        ctx.fillStyle = '#1D1A16';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const fontSize = tile.shortName.length > 9 ? 30 : 35;
        ctx.font = `700 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
        drawWrappedText(ctx, tile.shortName.toUpperCase(), w / 2, 68, w - 28, 34);

        drawTileArtwork(ctx, artBundle, tile.id, 22, 118, w - 44, 300, 3);

        if (tile.price) {
          ctx.strokeStyle = 'rgba(42, 35, 28, 0.16)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(46, h - 66);
          ctx.lineTo(w - 46, h - 66);
          ctx.stroke();

          ctx.fillStyle = '#1F3A2E';
          ctx.font = '600 28px "JetBrains Mono", monospace';
          ctx.fillText(formatRupiahShort(tile.price), w / 2, h - 36);
        }
      } else {
        drawEditorialEmblem(ctx, tile, w / 2, 140);

        ctx.fillStyle = '#1D1A16';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const fontSize = tile.shortName.length > 9 ? 33 : 38;
        ctx.font = `700 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
        drawWrappedText(ctx, tile.shortName.toUpperCase(), w / 2, 296, w - 34, 40);

        if (tile.price) {
          ctx.strokeStyle = 'rgba(42, 35, 28, 0.16)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(46, h - 76);
          ctx.lineTo(w - 46, h - 76);
          ctx.stroke();

          ctx.fillStyle = '#1F3A2E';
          ctx.font = '600 30px "JetBrains Mono", monospace';
          ctx.fillText(formatRupiahShort(tile.price), w / 2, h - 42);
        } else if (tile.taxAmount) {
          ctx.strokeStyle = 'rgba(143, 45, 45, 0.22)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(46, h - 76);
          ctx.lineTo(w - 46, h - 76);
          ctx.stroke();

          ctx.fillStyle = '#8F2D2D';
          ctx.font = '600 30px "JetBrains Mono", monospace';
          ctx.fillText(`-${formatRupiahShort(tile.taxAmount)}`, w / 2, h - 42);
        }
      }
    }
  }

  if (mortgaged) {
    ctx.save();
    ctx.fillStyle = 'rgba(29, 26, 22, 0.24)';
    ctx.fillRect(3, 3, w - 6, h - 6);
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.32);
    ctx.fillStyle = 'rgba(143, 45, 45, 0.94)';
    ctx.strokeStyle = '#E6DFD3';
    ctx.lineWidth = 3;
    ctx.fillRect(-w * 0.44, -36, w * 0.88, 72);
    ctx.strokeRect(-w * 0.44, -36, w * 0.88, 72);
    ctx.fillStyle = '#FAF7F1';
    ctx.font = '700 38px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HIPOTEK', 0, 2);
    ctx.restore();
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

/** Museum Archival Nusantara Cartography Center Texture + Understated Engraved Typography */
export function createBoardCenterTexture(
  maxAnisotropy = 8,
  artBundle: ArtBundle | null = null
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (artBundle?.boardCenter?.naturalWidth) {
    ctx.drawImage(artBundle.boardCenter, 0, 0, size, size);
  } else {
    fillArchivalPaper(ctx, size, size, '#F4EFE6');
    ctx.strokeStyle = 'rgba(176, 141, 87, 0.6)';
    ctx.lineWidth = 3;
    ctx.strokeRect(32, 32, size - 64, size - 64);
    ctx.lineWidth = 1.2;
    ctx.strokeRect(42, 42, size - 84, size - 84);
  }

  // Understated Editorial Engraved Title directly on cotton linen (NO tacky red plastic box!)
  ctx.save();
  ctx.translate(size / 2, 138);

  // Subtle top & bottom antique brass hairline rules
  ctx.strokeStyle = 'rgba(176, 141, 87, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-175, -42);
  ctx.lineTo(175, -42);
  ctx.moveTo(-110, 44);
  ctx.lineTo(110, 44);
  ctx.stroke();

  ctx.fillStyle = '#241E18';
  ctx.font = '600 62px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MONOPOLI', 0, -4);

  ctx.fillStyle = '#8C6D3F';
  ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('N  U  S  A  N  T  A  R  A   ·   E D I S I   K O L E K T O R', 0, 28);
  ctx.restore();

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

/** Rich Satin Indonesian Teak / American Walnut Tabletop Texture */
export function createWoodTableTexture(maxAnisotropy = 8): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm matte architectural walnut / teak base
  ctx.fillStyle = '#5B4231';
  ctx.fillRect(0, 0, size, size);

  const planks = 8;
  const plankH = size / planks;
  const shades = [
    '#5D4432',
    '#553D2C',
    '#624835',
    '#58402F',
    '#5F4533',
    '#523B2B',
    '#604634',
    '#563E2D',
  ];

  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = shades[i % shades.length];
    ctx.fillRect(0, i * plankH, size, plankH);

    // Organic fine woodgrain cathedral waves
    for (let g = 0; g < 18; g++) {
      const y = i * plankH + 5 + g * (plankH / 18);
      ctx.strokeStyle =
        g % 3 === 0 ? 'rgba(32, 20, 12, 0.14)' : 'rgba(138, 102, 74, 0.08)';
      ctx.lineWidth = g % 4 === 0 ? 2.2 : 1.1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      const amp = ((i * 7 + g * 3) % 5) - 2;
      ctx.bezierCurveTo(size * 0.3, y + amp * 2.2, size * 0.7, y - amp * 2.2, size, y);
      ctx.stroke();
    }

    // Subtle hairline joinery seam
    ctx.strokeStyle = 'rgba(26, 17, 11, 0.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, i * plankH);
    ctx.lineTo(size, i * plankH);
    ctx.stroke();
  }

  const tex = configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

/** Heirloom Tarot-Stock Card Deck Top Texture (Matte Indigo-Gold Kesempatan & Cream-Terracotta Dana Umum) */
export function createCardDeckTexture(
  deck: 'community' | 'chance',
  maxAnisotropy = 8,
  artBundle: ArtBundle | null = null
): THREE.CanvasTexture {
  const w = 512;
  const h = 340;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (deck === 'community') {
    // Warm Terracotta & Archival Cream Card Stock
    ctx.fillStyle = '#7E352B';
    ctx.fillRect(0, 0, w, h);

    // Double hairline antique gold frame
    ctx.strokeStyle = '#C8A664';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.strokeStyle = 'rgba(200, 166, 100, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(28, 28, w - 56, h - 56);

    if (artBundle) {
      drawTileArtwork(ctx, artBundle, 2, 146, 42, 220, 196, 4);
    }

    ctx.fillStyle = '#F6EFE2';
    ctx.font = '600 32px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('D A N A   U M U M', w / 2, h - 52);
  } else {
    // Deep Prussian Indigo & Brushed Gold Filigree Card Stock
    ctx.fillStyle = '#1E2E47';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#C8A664';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.strokeStyle = 'rgba(200, 166, 100, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(28, 28, w - 56, h - 56);

    // Delicate geometric diamond medallion
    ctx.strokeStyle = '#C8A664';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2 - 22, 62, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(200, 166, 100, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2 - 22, 52, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#E6C98B';
    ctx.font = 'italic 700 84px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', w / 2, h / 2 - 16);

    ctx.fillStyle = '#F6EFE2';
    ctx.font = '600 32px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('K E S E M P A T A N', w / 2, h - 52);
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

/** Fallback ivory die face materials if GLB has not finished loading yet */
export function createDieFaceMaterials(maxAnisotropy = 8): THREE.MeshStandardMaterial[] {
  const faceValues = [3, 4, 1, 6, 2, 5];
  const pipPositions: Record<number, Array<[number, number]>> = {
    1: [[0.5, 0.5]],
    2: [
      [0.27, 0.27],
      [0.73, 0.73],
    ],
    3: [
      [0.27, 0.27],
      [0.5, 0.5],
      [0.73, 0.73],
    ],
    4: [
      [0.27, 0.27],
      [0.73, 0.27],
      [0.27, 0.73],
      [0.73, 0.73],
    ],
    5: [
      [0.27, 0.27],
      [0.73, 0.27],
      [0.5, 0.5],
      [0.27, 0.73],
      [0.73, 0.73],
    ],
    6: [
      [0.27, 0.24],
      [0.73, 0.24],
      [0.27, 0.5],
      [0.73, 0.5],
      [0.27, 0.76],
      [0.73, 0.76],
    ],
  };

  return faceValues.map((val) => {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#F6F0E4';
    ctx.fillRect(0, 0, size, size);

    const isRed = val === 1 || val === 4;
    for (const [px, py] of pipPositions[val]) {
      ctx.beginPath();
      ctx.arc(px * size, py * size, val === 1 ? 28 : 22, 0, Math.PI * 2);
      ctx.fillStyle = isRed ? '#9E2A2B' : '#261E18';
      ctx.fill();
    }

    const tex = configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.22,
      metalness: 0.04,
    });
  });
}

export function getDieTopRotation(value: number): { x: number; z: number } {
  switch (value) {
    case 1:
      return { x: 0, z: 0 };
    case 6:
      return { x: Math.PI, z: 0 };
    case 2:
      return { x: -Math.PI / 2, z: 0 };
    case 5:
      return { x: Math.PI / 2, z: 0 };
    case 3:
      return { x: 0, z: Math.PI / 2 };
    case 4:
      return { x: 0, z: -Math.PI / 2 };
    default:
      return { x: 0, z: 0 };
  }
}

export type BanknoteDenom = 5_000_000 | 1_000_000 | 500_000 | 100_000;

const BANKNOTE_PALETTE: Record<
  BanknoteDenom,
  { label: string; paper: string; accent: string; ink: string; seal: string }
> = {
  5_000_000: {
    label: '5 JT',
    paper: '#F6EEF4',
    accent: '#6B3A5E',
    ink: '#3C1D35',
    seal: '#C8A664',
  },
  1_000_000: {
    label: '1 JT',
    paper: '#FAF1EF',
    accent: '#963030',
    ink: '#5A1B1B',
    seal: '#C8A664',
  },
  500_000: {
    label: '500 RB',
    paper: '#EDF5F0',
    accent: '#245740',
    ink: '#163829',
    seal: '#C8A664',
  },
  100_000: {
    label: '100 RB',
    paper: '#FBF5E8',
    accent: '#A6772E',
    ink: '#5C3F14',
    seal: '#B08D57',
  },
};

/** Archival Indonesian Rupiah Banknote Texture for 3D Tabletop Stacks & Flying Bills */
export function createBanknoteTexture(
  denom: BanknoteDenom,
  maxAnisotropy = 8
): THREE.CanvasTexture {
  const w = 512;
  const h = 272;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const pal = BANKNOTE_PALETTE[denom];

  // Outer archival cotton margin
  ctx.fillStyle = '#FAF6EE';
  ctx.fillRect(0, 0, w, h);

  // Colored inner banknote body
  ctx.fillStyle = pal.paper;
  ctx.fillRect(14, 14, w - 28, h - 28);

  // Rich side accent panels
  ctx.fillStyle = pal.accent;
  ctx.fillRect(14, 14, 72, h - 28);
  ctx.fillRect(w - 86, 14, 72, h - 28);

  // Subtle diagonal guilloche security lines
  ctx.save();
  ctx.beginPath();
  ctx.rect(86, 18, w - 172, h - 36);
  ctx.clip();
  ctx.strokeStyle = `${pal.accent}1A`;
  ctx.lineWidth = 2;
  for (let x = -h; x < w + h; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + h, h);
    ctx.stroke();
  }
  ctx.restore();

  // Double engraved border frame
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(16, 16, w - 32, h - 32);
  ctx.strokeStyle = pal.seal;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(26, 26, w - 52, h - 52);

  // High-contrast central oval medallion for GIANT legible nominal!
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2 + 4, 148, 86, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFDF8';
  ctx.fill();
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2 + 4, 138, 76, 0, 0, Math.PI * 2);
  ctx.strokeStyle = pal.seal;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Header micro-title
  ctx.fillStyle = pal.ink;
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BANK NUSANTARA', w / 2, 39);

  // "Rp" kicker inside medallion
  ctx.fillStyle = pal.accent;
  ctx.font = '700 28px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Rp', w / 2, h / 2 - 36);

  // GIANT ultra-legible nominal right in the center!
  const isLong = pal.label.length >= 6;
  ctx.fillStyle = pal.ink;
  ctx.font = `900 ${isLong ? 68 : 88}px "JetBrains Mono", "Plus Jakarta Sans", monospace`;
  ctx.fillText(pal.label, w / 2, h / 2 + 22);

  // Crisp white corner badges on the left & right accent panels
  ctx.fillStyle = '#FAF6EE';
  ctx.font = '800 22px "JetBrains Mono", monospace';
  ctx.fillText('Rp', 50, 56);
  ctx.fillText('Rp', w - 50, h - 56);

  ctx.save();
  ctx.translate(50, h / 2 + 16);
  ctx.rotate(-Math.PI / 2);
  ctx.font = '800 24px "JetBrains Mono", monospace';
  ctx.fillText(pal.label, 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(w - 50, h / 2 - 16);
  ctx.rotate(Math.PI / 2);
  ctx.font = '800 24px "JetBrains Mono", monospace';
  ctx.fillText(pal.label, 0, 0);
  ctx.restore();

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

/** Realistic Striated Multi-Sheet Paper Edge Texture for Thick 3D Gepokan Bundles */
export function createBanknoteSideTexture(
  denom: BanknoteDenom,
  maxAnisotropy = 8
): THREE.CanvasTexture {
  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const pal = BANKNOTE_PALETTE[denom];

  // Warm cream cotton paper-stack base
  ctx.fillStyle = '#F2EBE0';
  ctx.fillRect(0, 0, w, h);

  // Individual stacked paper sheet striations
  for (let y = 0; y < h; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(62, 46, 34, 0.24)' : 'rgba(255, 252, 245, 0.55)';
    ctx.fillRect(0, y, w, 1.5);
  }

  // Subtle colored edge tint along left & right ends matching bill face
  ctx.fillStyle = `${pal.accent}55`;
  ctx.fillRect(0, 0, 34, h);
  ctx.fillRect(w - 34, 0, 34, h);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

/** Engraved Walnut & Brass Player Cash Easel Plaque Texture (clean quiet-luxury, no extra badges) */
export function createCashTrayLabelTexture(
  playerName: string,
  cashFormatted: string,
  colorHex: string,
  bankrupt: boolean,
  maxAnisotropy = 8
): THREE.CanvasTexture {
  const w = 512;
  const h = 136;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich espresso leather / brushed dark walnut plaque
  ctx.fillStyle = bankrupt ? '#2C2623' : '#1E1510';
  ctx.fillRect(0, 0, w, h);

  // Double satin-brass luxury bevel frame
  ctx.strokeStyle = bankrupt ? '#6E635B' : '#C8A664';
  ctx.lineWidth = 4;
  ctx.strokeRect(5, 5, w - 10, h - 10);
  ctx.strokeStyle = 'rgba(200, 166, 100, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(13, 13, w - 26, h - 26);

  // Colored player silk ribbon bar on left
  ctx.fillStyle = bankrupt ? '#736862' : colorHex;
  ctx.fillRect(20, 20, 16, h - 40);

  // Top row: Player Name
  ctx.fillStyle = bankrupt ? '#A69D95' : '#FAF6EE';
  ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const cleanName = playerName.length > 15 ? `${playerName.slice(0, 14)}…` : playerName;
  ctx.fillText(cleanName.toUpperCase(), 50, 46);

  // Bottom row: HUGE bright champagne-gold Rupiah Balance!
  ctx.fillStyle = bankrupt ? '#C47E7E' : '#F6DF9C';
  ctx.font = '900 46px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(bankrupt ? 'BANGKRUT' : cashFormatted, 50, 96);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

/** Miniature Archival Title Deed Card Texture laid out beside each player on the walnut table */
export function createTableDeedCardTexture(
  tile: TileData,
  prop: PropertyState,
  state: GameState,
  maxAnisotropy = 8,
  artBundle: ArtBundle | null = null
): THREE.CanvasTexture {
  const w = 220;
  const h = 300;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const groupMeta = tile.group ? COLOR_GROUP_META[tile.group] : null;
  const headerBg = groupMeta
    ? groupMeta.hex
    : tile.kind === 'station'
      ? '#3B332B'
      : '#4C6B7C';
  const headerText = groupMeta ? groupMeta.textHex : '#FAF7F1';

  // Warm archival cotton card stock
  ctx.fillStyle = prop.mortgaged ? '#F3E6E4' : '#FAF7F1';
  ctx.fillRect(0, 0, w, h);

  // Hairline satin-brass outer frame
  ctx.strokeStyle = prop.mortgaged ? '#8F2D2D' : '#C5A467';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Color Group Header Banner
  ctx.fillStyle = headerBg;
  ctx.fillRect(7, 7, w - 14, 72);
  ctx.fillStyle = '#C5A467';
  ctx.fillRect(7, 77, w - 14, 3);

  // City / Station / Utility Name on Header
  ctx.fillStyle = headerText;
  ctx.font = '700 24px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const titleText = tile.shortName.length > 13 ? `${tile.shortName.slice(0, 12)}…` : tile.shortName;
  ctx.fillText(titleText.toUpperCase(), w / 2, 44);

  // Artwork window or architectural symbol
  if (artBundle && (tile.kind === 'property' || tile.kind === 'station')) {
    ctx.save();
    if (prop.mortgaged) ctx.globalAlpha = 0.45;
    drawTileArtwork(ctx, artBundle, tile.id, 16, 90, w - 32, 110, 8);
    ctx.restore();
  } else {
    ctx.fillStyle = '#EFE9DD';
    ctx.fillRect(16, 90, w - 32, 110);
    ctx.fillStyle = headerBg;
    ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(tile.id === 12 ? 'PLN' : 'PDAM', w / 2, 146);
  }

  // Building / Status indicator strip
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (prop.mortgaged) {
    ctx.fillStyle = '#8F2D2D';
    ctx.fillRect(22, 210, w - 44, 32);
    ctx.fillStyle = '#FAF7F1';
    ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('DIHIPOTEK', w / 2, 226);
  } else if (tile.kind === 'property') {
    if (prop.houses === 5) {
      ctx.fillStyle = '#8F2D2D';
      ctx.fillRect(22, 210, w - 44, 30);
      ctx.fillStyle = '#F6DF9C';
      ctx.font = '800 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('GRAND HOTEL', w / 2, 225);
    } else if (prop.houses > 0) {
      ctx.fillStyle = '#1F3A2E';
      ctx.fillRect(22, 210, w - 44, 30);
      ctx.fillStyle = '#FAF7F1';
      ctx.font = '800 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${prop.houses} RUMAH`, w / 2, 225);
    } else {
      ctx.fillStyle = '#ECE5D8';
      ctx.fillRect(22, 210, w - 44, 28);
      ctx.fillStyle = '#5C5349';
      ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('SERTIFIKAT', w / 2, 224);
    }
  } else {
    const count =
      tile.kind === 'station'
        ? STATION_TILE_IDS.filter((id) => state.properties[id]?.ownerId === prop.ownerId).length
        : UTILITY_TILE_IDS.filter((id) => state.properties[id]?.ownerId === prop.ownerId).length;
    ctx.fillStyle = '#ECE5D8';
    ctx.fillRect(22, 210, w - 44, 28);
    ctx.fillStyle = '#1D1A16';
    ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      tile.kind === 'station' ? `${count}/4 STASIUN` : `${count}/2 UTILITAS`,
      w / 2,
      224
    );
  }

  // Live Rent footer
  let rentText = 'Rp 0';
  if (!prop.mortgaged) {
    if (tile.kind === 'property' && tile.rents && tile.group) {
      const groupIds = BOARD_TILES.filter((t) => t.group === tile.group).map((t) => t.id);
      const hasMono = groupIds.every((id) => state.properties[id]?.ownerId === prop.ownerId);
      const base = tile.rents[Math.min(prop.houses, 5)];
      const amt = hasMono ? base * 2 : base;
      rentText = amt >= 1_000_000 ? `Rp ${(amt / 1_000_000).toFixed(amt % 1_000_000 === 0 ? 0 : 1)} Jt` : `Rp ${Math.round(amt / 1000)} Rb`;
    } else if (tile.kind === 'station') {
      const cnt = STATION_TILE_IDS.filter((id) => state.properties[id]?.ownerId === prop.ownerId).length;
      const amt = 250_000 * Math.pow(2, Math.max(0, cnt - 1));
      rentText = amt >= 1_000_000 ? `Rp ${amt / 1_000_000} Jt` : `Rp ${Math.round(amt / 1000)} Rb`;
    } else if (tile.kind === 'utility') {
      const cnt = UTILITY_TILE_IDS.filter((id) => state.properties[id]?.ownerId === prop.ownerId).length;
      rentText = cnt >= 2 ? '10× Dadu' : '4× Dadu';
    }
  }

  ctx.fillStyle = prop.mortgaged ? '#8F2D2D' : '#1F3A2E';
  ctx.font = '800 22px "JetBrains Mono", monospace';
  ctx.fillText(rentText, w / 2, 268);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}
