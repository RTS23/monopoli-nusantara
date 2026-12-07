/**
 * Bespoke Playful Toy / Storybook Landmark Illustrations for all 22 Indonesian cities.
 * Drawn onto a normalized 240x150 frame centered at (cx, cy) so they render razor-sharp
 * both on 3D WebGL board tile textures AND as postcard art inside Title Deed modals.
 */
export function drawCityIllustration(
  ctx: CanvasRenderingContext2D,
  tileId: number,
  cx: number,
  cy: number,
  scale = 1
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const w = 240;
  const h = 148;
  const x0 = -w / 2;
  const y0 = -h / 2;

  // Rounded postcard frame clip
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x0, y0, w, h, 18);
  ctx.clip();

  // Helper: sky gradient
  const fillSky = (top: string, bottom: string) => {
    const g = ctx.createLinearGradient(0, y0, 0, y0 + h);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, w, h);
  };

  // Helper: sun/moon
  const drawSun = (sx: number, sy: number, r = 20, color = '#FDE047') => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  };

  // Helper: ground strip
  const fillGround = (gy: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x0, gy, w, y0 + h - gy);
  };

  // Helper: water waves
  const fillWater = (wy: number, color: string, foam = 'rgba(255,255,255,0.55)') => {
    ctx.fillStyle = color;
    ctx.fillRect(x0, wy, w, y0 + h - wy);
    ctx.strokeStyle = foam;
    ctx.lineWidth = 3;
    for (let row = 0; row < 2; row++) {
      ctx.beginPath();
      const yy = wy + 12 + row * 16;
      for (let xx = x0 + 10; xx < x0 + w - 10; xx += 28) {
        ctx.moveTo(xx, yy);
        ctx.quadraticCurveTo(xx + 9, yy - 5, xx + 18, yy);
      }
      ctx.stroke();
    }
  };

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const INK = '#262322';

  switch (tileId) {
    // 1. BANDA ACEH — Masjid Raya Baiturrahman
    case 1: {
      fillSky('#BAE6FD', '#FEF3C7');
      drawSun(72, -36, 18);
      fillGround(38, '#86EFAC');
      // White mosque base
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.fillRect(-76, 0, 152, 42);
      ctx.strokeRect(-76, 0, 152, 42);
      // Iconic black domes (center + 2 side)
      const drawDome = (dx: number, dy: number, r: number) => {
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(dx, dy, r, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Spire
        ctx.beginPath();
        ctx.moveTo(dx, dy - r);
        ctx.lineTo(dx, dy - r - 12);
        ctx.stroke();
      };
      drawDome(0, 0, 32);
      drawDome(-50, 2, 18);
      drawDome(50, 2, 18);
      // Tall white minaret on left
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-98, -32, 16, 74);
      ctx.strokeRect(-98, -32, 16, 74);
      drawDome(-90, -32, 9);
      // Arched doorways
      ctx.fillStyle = '#0F766E';
      [-42, 0, 42].forEach((ax) => {
        ctx.beginPath();
        ctx.arc(ax, 24, 11, Math.PI, 0);
        ctx.lineTo(ax + 11, 42);
        ctx.lineTo(ax - 11, 42);
        ctx.closePath();
        ctx.fill();
      });
      break;
    }

    // 3. PADANG — Rumah Gadang Minangkabau
    case 3: {
      fillSky('#FED7AA', '#FEF9C3');
      drawSun(-72, -38, 18, '#FB923C');
      fillGround(36, '#4ADE80');
      // Wooden body
      ctx.fillStyle = '#B45309';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.fillRect(-58, 4, 116, 36);
      ctx.strokeRect(-58, 4, 116, 36);
      // Golden decorative wall trim
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-52, 14, 104, 10);
      // Iconic curving Gonjong horns roof
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(-92, -36);
      ctx.quadraticCurveTo(-50, 2, -26, -34);
      ctx.quadraticCurveTo(0, 4, 26, -34);
      ctx.quadraticCurveTo(50, 2, 92, -36);
      ctx.lineTo(70, 12);
      ctx.lineTo(-70, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Center roof peak
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(-18, -6);
      ctx.lineTo(18, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    // 6. PALEMBANG — Jembatan Ampera & Sungai Musi
    case 6: {
      fillSky('#FDE68A', '#FCA5A5');
      drawSun(0, -18, 26, '#FEF08A');
      fillWater(30, '#0284C7');
      // Bridge deck
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.fillRect(-115, 16, 230, 13);
      ctx.strokeRect(-115, 16, 230, 13);
      // Twin iconic red towers
      [-48, 48].forEach((tx) => {
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(tx - 12, -48, 24, 82);
        ctx.strokeRect(tx - 12, -48, 24, 82);
        ctx.fillStyle = '#FCA5A5';
        ctx.fillRect(tx - 6, -38, 12, 22);
      });
      // Top crossbeam
      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(-58, -44, 116, 12);
      ctx.strokeRect(-58, -44, 116, 12);
      // Cables
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-48, -36);
      ctx.lineTo(-110, 16);
      ctx.moveTo(48, -36);
      ctx.lineTo(110, 16);
      ctx.stroke();
      break;
    }

    // 8. MEDAN — Istana Maimun
    case 8: {
      fillSky('#BAE6FD', '#E0F2FE');
      drawSun(75, -40, 17);
      fillGround(38, '#4ADE80');
      // Yellow Malay Palace
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.fillRect(-86, -4, 172, 46);
      ctx.strokeRect(-86, -4, 172, 46);
      // Terracotta roof & central dome
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.moveTo(-94, -4);
      ctx.lineTo(-76, -24);
      ctx.lineTo(76, -24);
      ctx.lineTo(94, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.arc(0, -24, 24, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Palace arches
      ctx.fillStyle = '#78350F';
      [-54, -27, 0, 27, 54].forEach((ax) => {
        ctx.beginPath();
        ctx.arc(ax, 20, 8, Math.PI, 0);
        ctx.lineTo(ax + 8, 42);
        ctx.lineTo(ax - 8, 42);
        ctx.closePath();
        ctx.fill();
      });
      break;
    }

    // 9. BATAM — Jembatan Barelang
    case 9: {
      fillSky('#7DD3FC', '#E0F2FE');
      drawSun(-76, -42, 18);
      fillWater(32, '#0EA5E9');
      // Lush small islands
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(-96, 36, 30, Math.PI, 0);
      ctx.arc(96, 36, 30, Math.PI, 0);
      ctx.fill();
      // White cable-stayed bridge
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      [-42, 42].forEach((px) => {
        for (let i = 1; i <= 4; i++) {
          ctx.beginPath();
          ctx.moveTo(px, -44);
          ctx.lineTo(px - i * 16, 18);
          ctx.moveTo(px, -44);
          ctx.lineTo(px + i * 16, 18);
          ctx.stroke();
        }
      });
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.fillRect(-115, 16, 230, 10);
      ctx.strokeRect(-115, 16, 230, 10);
      [-42, 42].forEach((px) => {
        ctx.fillRect(px - 6, -50, 12, 82);
        ctx.strokeRect(px - 6, -50, 12, 82);
      });
      break;
    }

    // 11. SEMARANG — Lawang Sewu
    case 11: {
      fillSky('#FDE68A', '#FCE7F3');
      drawSun(74, -40, 16);
      fillGround(40, '#86EFAC');
      // Heritage cream building
      ctx.fillStyle = '#FFFBEB';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.fillRect(-82, -10, 164, 52);
      ctx.strokeRect(-82, -10, 164, 52);
      // Terracotta pitched roof
      ctx.fillStyle = '#EA580C';
      ctx.beginPath();
      ctx.moveTo(-88, -10);
      ctx.lineTo(-70, -28);
      ctx.lineTo(70, -28);
      ctx.lineTo(88, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Twin Dutch corner domes
      [-64, 64].forEach((tx) => {
        ctx.fillStyle = '#FFFBEB';
        ctx.fillRect(tx - 12, -40, 24, 30);
        ctx.strokeRect(tx - 12, -40, 24, 30);
        ctx.fillStyle = '#C2410C';
        ctx.beginPath();
        ctx.arc(tx, -40, 13, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
      // Row of many arched doors ("Seribu Pintu")
      ctx.fillStyle = '#7C2D12';
      for (let dx = -60; dx <= 60; dx += 20) {
        ctx.beginPath();
        ctx.arc(dx, 22, 6, Math.PI, 0);
        ctx.lineTo(dx + 6, 42);
        ctx.lineTo(dx - 6, 42);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    // 13. SOLO — Keraton Surakarta & Joglo
    case 13: {
      fillSky('#DBEAFE', '#FCE7F3');
      drawSun(-70, -38, 16);
      fillGround(38, '#86EFAC');
      // Blue-white Keraton Pendopo
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.fillRect(-72, 12, 144, 30);
      ctx.strokeRect(-72, 12, 144, 30);
      // Blue royal pillars
      ctx.fillStyle = '#2563EB';
      [-52, -18, 18, 52].forEach((px) => ctx.fillRect(px - 4, 12, 8, 30));
      // Classic Javanese Joglo tiered roof
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.moveTo(-92, 14);
      ctx.lineTo(-42, -12);
      ctx.lineTo(42, -12);
      ctx.lineTo(92, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.moveTo(-42, -12);
      ctx.lineTo(-14, -46);
      ctx.lineTo(14, -46);
      ctx.lineTo(42, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    // 14. YOGYAKARTA — Candi Prambanan
    case 14: {
      fillSky('#FDBA74', '#FEF08A');
      drawSun(0, -10, 34, '#FEF9C3');
      fillGround(40, '#4ADE80');
      // Tiered Hindu temple spires
      const drawSpire = (sx: number, sw: number, sh: number) => {
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(sx - sw / 2, 42);
        ctx.lineTo(sx - sw * 0.35, 42 - sh * 0.45);
        ctx.lineTo(sx - sw * 0.22, 42 - sh * 0.78);
        ctx.lineTo(sx, 42 - sh);
        ctx.lineTo(sx + sw * 0.22, 42 - sh * 0.78);
        ctx.lineTo(sx + sw * 0.35, 42 - sh * 0.45);
        ctx.lineTo(sx + sw / 2, 42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      };
      drawSpire(-58, 42, 68);
      drawSpire(58, 42, 68);
      drawSpire(0, 56, 98);
      break;
    }

    // 16. MALANG — Gunung Bromo & Apel Malang
    case 16: {
      fillSky('#93C5FD', '#FDE68A');
      drawSun(-76, -40, 17);
      // Distant purple volcano
      ctx.fillStyle = '#6366F1';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-120, 44);
      ctx.lineTo(-34, -36);
      ctx.lineTo(-10, -36);
      ctx.lineTo(54, 44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Smoke puff
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.arc(-20, -48, 12, 0, Math.PI * 2);
      ctx.arc(-4, -56, 15, 0, Math.PI * 2);
      ctx.fill();
      // Foreground green hill
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.moveTo(-120, 46);
      ctx.quadraticCurveTo(30, -8, 120, 38);
      ctx.lineTo(120, 74);
      ctx.lineTo(-120, 74);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cute red Malang Apple emblem on right
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(62, 26, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.ellipse(70, 4, 10, 5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    // 18. BANDUNG — Gedung Sate
    case 18: {
      fillSky('#BAE6FD', '#FEF3C7');
      drawSun(74, -40, 17);
      fillGround(40, '#4ADE80');
      // Main heritage cream wings
      ctx.fillStyle = '#FFFDF7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.fillRect(-88, 6, 176, 36);
      ctx.strokeRect(-88, 6, 176, 36);
      // Central stepped pagoda roof + iconic "Sate" skewer spire
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-30, -18, 60, 60);
      ctx.strokeRect(-30, -18, 60, 60);
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(-40, -16);
      ctx.lineTo(-22, -32);
      ctx.lineTo(22, -32);
      ctx.lineTo(40, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Iconic sate skewer with 6 orbs
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.lineTo(0, -60);
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, -48, 5, 0, Math.PI * 2);
      ctx.fill();
      // Windows
      ctx.fillStyle = '#0284C7';
      [-68, -48, 48, 68].forEach((wx) => ctx.fillRect(wx - 5, 16, 10, 14));
      break;
    }

    // 19. SURABAYA — Tugu Pahlawan
    case 19: {
      fillSky('#FED7AA', '#FEF3C7');
      drawSun(-64, -36, 20, '#FACC15');
      fillGround(38, '#22C55E');
      // Iconic tall white obelisk needle
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.fillRect(-36, 26, 72, 16);
      ctx.strokeRect(-36, 26, 72, 16);
      ctx.beginPath();
      ctx.moveTo(-16, 26);
      ctx.lineTo(-5, -56);
      ctx.lineTo(5, -56);
      ctx.lineTo(16, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Fluted vertical line
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -52);
      ctx.lineTo(0, 24);
      ctx.stroke();
      // Decorative red-white flags flanking
      [-64, 64].forEach((fx) => {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(fx, 40);
        ctx.lineTo(fx, -4);
        ctx.stroke();
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(fx, -4, 22, 8);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(fx, 4, 22, 8);
        ctx.strokeRect(fx, -4, 22, 16);
      });
      break;
    }

    // 21. PONTIANAK — Tugu Khatulistiwa
    case 21: {
      fillSky('#FEF08A', '#FCA5A5');
      fillGround(40, '#4ADE80');
      // 4 pillars + equatorial globe rings & arrow
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-44, 28, 88, 14);
      ctx.strokeRect(-44, 28, 88, 14);
      [-26, 26].forEach((px) => {
        ctx.fillRect(px - 6, -12, 12, 40);
        ctx.strokeRect(px - 6, -12, 12, 40);
      });
      // Equatorial circle & diagonal arrow
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, -24, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-44, -24);
      ctx.lineTo(44, -24);
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(48, -24);
      ctx.lineTo(34, -33);
      ctx.lineTo(34, -15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    // 23. BANJARMASIN — Pasar Terapung (Floating Market Boat)
    case 23: {
      fillSky('#BAE6FD', '#FEF9C3');
      drawSun(74, -40, 17);
      fillWater(22, '#0284C7');
      // Wooden Jukung Boat
      ctx.fillStyle = '#92400E';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-78, 16);
      ctx.quadraticCurveTo(0, 48, 78, 16);
      ctx.lineTo(58, 36);
      ctx.lineTo(-58, 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Colorful tropical fruits inside boat
      const fruits: Array<[number, number, string]> = [
        [-32, 16, '#FACC15'],
        [-12, 14, '#EF4444'],
        [10, 16, '#22C55E'],
        [30, 15, '#FB923C'],
      ];
      fruits.forEach(([fx, fy, col]) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(fx, fy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      // Iconic conical straw hat (Tanggui)
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(-28, -4);
      ctx.lineTo(0, -34);
      ctx.lineTo(28, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    // 24. BALIKPAPAN — Istana Garuda IKN & Bukit Borneo
    case 24: {
      fillSky('#7DD3FC', '#FEF3C7');
      drawSun(0, -34, 22, '#FDE047');
      // Lush Borneo green hills
      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.arc(-62, 54, 72, Math.PI, 0);
      ctx.arc(62, 54, 72, Math.PI, 0);
      ctx.fill();
      // Iconic Garuda Wings Pavilion silhouette
      ctx.fillStyle = '#0F766E';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.quadraticCurveTo(-52, -46, -92, -6);
      ctx.quadraticCurveTo(-48, 22, 0, 26);
      ctx.quadraticCurveTo(48, 22, 92, -6);
      ctx.quadraticCurveTo(52, -46, 0, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, 4, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    // 26. MAKASSAR — Kapal Phinisi Sunset Losari
    case 26: {
      fillSky('#FB923C', '#FEF08A');
      drawSun(0, 6, 36, '#FDE047');
      fillWater(30, '#0369A1');
      // Phinisi wooden hull
      ctx.fillStyle = '#78350F';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-70, 18);
      ctx.lineTo(74, 18);
      ctx.lineTo(52, 36);
      ctx.lineTo(-52, 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Twin masts & crisp white sails
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.moveTo(-24, 14);
      ctx.lineTo(-24, -46);
      ctx.lineTo(14, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(22, 14);
      ctx.lineTo(22, -38);
      ctx.lineTo(64, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    // 27. MANADO — Taman Laut Bunaken
    case 27: {
      fillSky('#38BDF8', '#0284C7');
      // Underwater sandy floor
      fillGround(44, '#FDE68A');
      // Vibrant coral reefs
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      const drawCoral = (rx: number, col: string) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(rx, 38, 22, Math.PI, 0);
        ctx.arc(rx - 14, 28, 12, 0, Math.PI * 2);
        ctx.arc(rx + 14, 24, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      };
      drawCoral(-62, '#FB7185');
      drawCoral(64, '#A855F7');
      // Cute orange-white clownfish
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.ellipse(-4, -10, 28, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Fish tail
      ctx.beginPath();
      ctx.moveTo(22, -10);
      ctx.lineTo(40, -24);
      ctx.lineTo(40, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // White stripe + eye
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-10, -24, 8, 28);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-20, -13, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    // 29. LABUAN BAJO — Pulau Padar & Teluk Komodo
    case 29: {
      fillSky('#7DD3FC', '#FEF3C7');
      drawSun(68, -42, 18);
      fillWater(20, '#06B6D4');
      // Iconic Padar Island sculpted ridge hills
      ctx.fillStyle = '#65A30D';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-115, 58);
      ctx.lineTo(-60, -24);
      ctx.lineTo(-10, 12);
      ctx.lineTo(48, -32);
      ctx.lineTo(115, 58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Sandy pink-cream cove curve
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.ellipse(-6, 46, 46, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    // 31. LOMBOK — Gunung Rinjani & Danau Segara Anak
    case 31: {
      fillSky('#BAE6FD', '#E0F2FE');
      drawSun(-72, -40, 18);
      // Majestic twin-peak Rinjani volcano
      ctx.fillStyle = '#15803D';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-118, 56);
      ctx.lineTo(-22, -48);
      ctx.lineTo(16, -20);
      ctx.lineTo(54, -36);
      ctx.lineTo(118, 56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Turquoise crater lake & coast
      fillWater(34, '#0EA5E9');
      // White cloud puffs
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(54, -44, 14, 0, Math.PI * 2);
      ctx.arc(72, -42, 11, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    // 32. UBUD — Terasering Tegallalang & Pura
    case 32: {
      fillSky('#FEF3C7', '#BBF7D0');
      drawSun(70, -42, 18);
      // Lush stepped green rice terraces
      const layers = [
        { y: -4, col: '#4ADE80' },
        { y: 16, col: '#22C55E' },
        { y: 36, col: '#16A34A' },
      ];
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      layers.forEach((l) => {
        ctx.fillStyle = l.col;
        ctx.beginPath();
        ctx.moveTo(-120, l.y + 12);
        ctx.quadraticCurveTo(0, l.y - 18, 120, l.y + 12);
        ctx.lineTo(120, 76);
        ctx.lineTo(-120, 76);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
      // Cute Balinese Meru multi-tiered shrine on left
      ctx.fillStyle = '#334155';
      for (let t = 0; t < 3; t++) {
        const wTier = 38 - t * 9;
        const ty = -8 - t * 14;
        ctx.beginPath();
        ctx.moveTo(-54 - wTier / 2, ty);
        ctx.lineTo(-54, ty - 14);
        ctx.lineTo(-54 + wTier / 2, ty);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    // 34. KUTA BALI — Candi Bentar Split Gate & Sunset Wave
    case 34: {
      fillSky('#FB7185', '#FDE047');
      drawSun(0, 4, 34, '#FEF9C3');
      fillWater(34, '#0284C7');
      // Iconic Balinese Split Gate (Candi Bentar)
      ctx.fillStyle = '#B45309';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      // Left half
      ctx.beginPath();
      ctx.moveTo(-74, 38);
      ctx.lineTo(-68, -20);
      ctx.lineTo(-34, -48);
      ctx.lineTo(-22, -48);
      ctx.lineTo(-22, 38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Right half
      ctx.beginPath();
      ctx.moveTo(74, 38);
      ctx.lineTo(68, -20);
      ctx.lineTo(34, -48);
      ctx.lineTo(22, -48);
      ctx.lineTo(22, 38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    // 37. RAJA AMPAT — Kepulauan Wayag / Piaynemo
    case 37: {
      fillSky('#7DD3FC', '#CCFBF1');
      drawSun(-76, -42, 16);
      fillWater(6, '#14B8A6', 'rgba(255,255,255,0.45)');
      // Iconic mushroom-shaped emerald karst islands
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      const islands: Array<[number, number, number, number]> = [
        [-64, 18, 34, 26],
        [4, 24, 42, 32],
        [70, 14, 30, 24],
        [-28, 42, 28, 20],
        [46, 44, 26, 18],
      ];
      islands.forEach(([ix, iy, rx, ry]) => {
        ctx.fillStyle = '#16A34A';
        ctx.beginPath();
        ctx.ellipse(ix, iy - ry * 0.4, rx, ry, 0, Math.PI, 0);
        ctx.quadraticCurveTo(ix + rx * 0.7, iy + 6, ix, iy + 6);
        ctx.quadraticCurveTo(ix - rx * 0.7, iy + 6, ix - rx, iy - ry * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
      break;
    }

    // 39. JAKARTA (SCBD) — Modern Skyline & Golden Monas
    case 39: {
      fillSky('#60A5FA', '#FEF3C7');
      drawSun(76, -42, 17);
      fillGround(44, '#334155');
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      // Sleek blue-glass SCBD skyscrapers
      const towers: Array<[number, number, number, string]> = [
        [-84, 34, 72, '#2563EB'],
        [-46, 30, 96, '#0EA5E9'],
        [44, 32, 88, '#3B82F6'],
        [78, 30, 66, '#1D4ED8'],
      ];
      towers.forEach(([tx, tw, th, col]) => {
        ctx.fillStyle = col;
        ctx.fillRect(tx - tw / 2, 46 - th, tw, th);
        ctx.strokeRect(tx - tw / 2, 46 - th, tw, th);
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        for (let wy = 56 - th; wy < 36; wy += 14) {
          ctx.fillRect(tx - tw / 2 + 6, wy, tw - 12, 5);
        }
      });
      // Center Golden-Crowned Monas Silhouette
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-16, 30, 32, 16);
      ctx.strokeRect(-16, 30, 32, 16);
      ctx.beginPath();
      ctx.moveTo(-8, 30);
      ctx.lineTo(-5, -42);
      ctx.lineTo(5, -42);
      ctx.lineTo(8, 30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, -50, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    default: {
      fillSky('#BAE6FD', '#DCFCE7');
      fillGround(38, '#4ADE80');
      break;
    }
  }

  ctx.restore();

  // Crisp Postcard Frame Border
  ctx.strokeStyle = '#262322';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(x0, y0, w, h, 18);
  ctx.stroke();

  ctx.restore();
}
