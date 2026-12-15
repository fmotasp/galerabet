import { describe, it, expect } from 'vitest';
import { normalizeHex, sanitizeHexInput, hexToRgb, rgbToHex, readableTextOn, shadeHex, dominantColorFromPixels } from './colorUtils';

describe('normalizeHex', () => {
  it('aceita #RRGGBB e devolve em maiúsculas', () => {
    expect(normalizeHex('#e4007e')).toBe('#E4007E');
  });
  it('aceita sem #', () => {
    expect(normalizeHex('ff0000')).toBe('#FF0000');
  });
  it('expande a forma curta', () => {
    expect(normalizeHex('#f0a')).toBe('#FF00AA');
    expect(normalizeHex('abc')).toBe('#AABBCC');
  });
  it('ignora espaços', () => {
    expect(normalizeHex('  #123456 ')).toBe('#123456');
  });
  it('rejeita códigos incompletos ou inválidos', () => {
    expect(normalizeHex('#12345')).toBeNull();
    expect(normalizeHex('#GGGGGG')).toBeNull();
    expect(normalizeHex('')).toBeNull();
    expect(normalizeHex(undefined)).toBeNull();
  });
});

describe('sanitizeHexInput', () => {
  it('põe # na frente e remove o que não é hexa', () => {
    expect(sanitizeHexInput('ff00zz')).toBe('#FF00');
  });
  it('limita a 6 dígitos', () => {
    expect(sanitizeHexInput('#1234567890')).toBe('#123456');
  });
  it('vazio continua vazio', () => {
    expect(sanitizeHexInput('')).toBe('');
    expect(sanitizeHexInput('#')).toBe('');
  });
});

describe('ferramentas de cor da página de marcas', () => {
  it('converte hex em RGB e de volta', () => {
    expect(hexToRgb('#E4007E')).toEqual([228, 0, 126]);
    expect(hexToRgb('f00')).toEqual([255, 0, 0]);
    expect(hexToRgb('nada')).toBeNull();
    expect(rgbToHex(228, 0, 126)).toBe('#E4007E');
  });

  it('escolhe texto legível sobre o fundo', () => {
    expect(readableTextOn('#FFFFFF')).toBe('#111111');
    expect(readableTextOn('#FFB903')).toBe('#111111');
    expect(readableTextOn('#001630')).toBe('#FFFFFF');
    expect(readableTextOn('#E4007E')).toBe('#FFFFFF');
  });

  it('escurece e clareia', () => {
    expect(shadeHex('#FFFFFF', 0.5)).toBe('#808080');
    expect(shadeHex('#000000', -0.5)).toBe('#808080');
  });

  it('acha a cor viva dominante e ignora fundo transparente, branco e cinza', () => {
    const px = (r: number, g: number, b: number, a = 255, n = 1) => Array.from({ length: n }, () => [r, g, b, a]).flat();
    const data = [
      ...px(0, 0, 0, 0, 50), // transparente
      ...px(255, 255, 255, 255, 40), // branco
      ...px(128, 128, 128, 255, 30), // cinza
      ...px(37, 30, 236, 255, 20), // azul
      ...px(255, 130, 0, 255, 5), // laranja
    ];
    expect(dominantColorFromPixels(data)).toBe('#251EEC');
    expect(dominantColorFromPixels(px(255, 255, 255, 255, 10))).toBeNull();
  });
});
