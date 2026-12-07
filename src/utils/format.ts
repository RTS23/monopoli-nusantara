export function formatRupiah(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}Rp ${Math.abs(Math.round(amount)).toLocaleString('id-ID')}`;
}

export function formatRupiahShort(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const jt = abs / 1_000_000;
    const formatted = Number.isInteger(jt) ? jt.toString() : jt.toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
    return `${sign}Rp ${formatted} Jt`;
  }
  if (abs >= 1_000) {
    const rb = Math.round(abs / 1_000);
    return `${sign}Rp ${rb} Rb`;
  }
  return `${sign}Rp ${abs}`;
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}
