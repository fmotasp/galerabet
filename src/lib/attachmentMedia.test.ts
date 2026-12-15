import { describe, expect, it } from 'vitest';
import { driveEmbedUrl, driveMediaUrl, driveThumbnailUrl, isInlineImage, isVideoFile } from './attachmentMedia';

describe('isVideoFile', () => {
  it('reconhece vídeo pelo mimeType', () => {
    expect(isVideoFile({ name: 'arquivo', mimeType: 'video/mp4' })).toBe(true);
  });

  it('reconhece vídeo pela extensão do nome, sem diferenciar maiúsculas', () => {
    expect(isVideoFile({ name: 'TimeMania.mp4' })).toBe(true);
    expect(isVideoFile({ name: 'corte.MOV' })).toBe(true);
    expect(isVideoFile({ name: 'loop.webm' })).toBe(true);
  });

  it('não confunde imagens, PSDs e ZIPs com vídeo', () => {
    expect(isVideoFile({ name: 'arte.png', mimeType: 'image/png' })).toBe(false);
    expect(isVideoFile({ name: 'arte.psd' })).toBe(false);
    expect(isVideoFile({ name: 'pacote.zip', mimeType: 'application/zip' })).toBe(false);
    expect(isVideoFile({ name: 'mp4-notas.txt' })).toBe(false);
  });
});

describe('URLs do Drive', () => {
  it('monta miniatura e player', () => {
    expect(driveThumbnailUrl('abc')).toBe('https://drive.google.com/thumbnail?id=abc&sz=w640');
    expect(driveEmbedUrl('abc')).toBe('https://drive.google.com/file/d/abc/preview');
    expect(driveMediaUrl('abc', 'KEY')).toBe(
      'https://www.googleapis.com/drive/v3/files/abc?alt=media&supportsAllDrives=true&key=KEY'
    );
    expect(isInlineImage('data:image/jpeg;base64,xyz')).toBe(true);
    expect(isInlineImage('https://lh3.googleusercontent.com/d/abc')).toBe(false);
    expect(isInlineImage(undefined)).toBe(false);
  });
});
