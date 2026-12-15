/**
 * Normaliza um código de cor digitado pelo usuário para "#RRGGBB" (maiúsculas).
 * Aceita com ou sem "#", e a forma curta de 3 dígitos ("F00" -> "#FF0000").
 * Devolve null quando não é um hexadecimal válido.
 */
export const normalizeHex = (value?: string | null): string | null => {
  const raw = (value ?? '').trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return `#${raw.split('').map((c) => c + c).join('')}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(raw)) return `#${raw}`.toUpperCase();
  return null;
};

/** Limpa o que está sendo digitado: só dígitos hexa, com "#" na frente, no máximo 7 caracteres. */
export const sanitizeHexInput = (value: string): string => {
  const digits = value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6).toUpperCase();
  return digits ? `#${digits}` : '';
};

/** "#RRGGBB" -> [r, g, b]. Devolve null para códigos inválidos. */
export const hexToRgb = (hex?: string | null): [number, number, number] | null => {
  const n = normalizeHex(hex);
  if (!n) return null;
  return [parseInt(n.slice(1, 3), 16), parseInt(n.slice(3, 5), 16), parseInt(n.slice(5, 7), 16)];
};

export const rgbToHex = (r: number, g: number, b: number): string =>
  `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();

/** Luminância relativa (WCAG), de 0 (preto) a 1 (branco). */
export const relativeLuminance = (hex?: string | null): number => {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Cor de texto legível sobre um fundo: branco em fundos escuros, quase preto em fundos claros. */
export const readableTextOn = (hex?: string | null): '#FFFFFF' | '#111111' =>
  relativeLuminance(hex) > 0.45 ? '#111111' : '#FFFFFF';

/** Escurece (amount > 0) ou clareia (amount < 0) uma cor, de 0 a 1. */
export const shadeHex = (hex: string, amount: number): string => {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const target = amount >= 0 ? 0 : 255;
  const t = Math.abs(amount);
  return rgbToHex(...(rgb.map((v) => v + (target - v) * t) as [number, number, number]));
};

/**
 * Cor de destaque de uma imagem (pixels RGBA): agrupa tons parecidos e escolhe o grupo
 * mais presente entre as cores vivas. Ignora transparência, brancos, pretos e cinzas.
 */
export const dominantColorFromPixels = (data: ArrayLike<number>): string | null => {
  const buckets = new Map<string, { r: number; g: number; b: number; weight: number }>();
  for (let i = 0; i + 3 < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a < 200) continue;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max === 0 ? 0 : (max - min) / max;
    if (sat < 0.3 || max < 40 || (max > 240 && sat < 0.4)) continue;
    const key = `${r >> 5}-${g >> 5}-${b >> 5}`;
    const bucket = buckets.get(key) || { r: 0, g: 0, b: 0, weight: 0 };
    const w = 0.5 + sat;
    bucket.r += r * w;
    bucket.g += g * w;
    bucket.b += b * w;
    bucket.weight += w;
    buckets.set(key, bucket);
  }
  let best: { r: number; g: number; b: number; weight: number } | null = null;
  buckets.forEach((bucket) => {
    if (!best || bucket.weight > best.weight) best = bucket;
  });
  if (!best) return null;
  const { r, g, b, weight } = best;
  return rgbToHex(r / weight, g / weight, b / weight);
};
