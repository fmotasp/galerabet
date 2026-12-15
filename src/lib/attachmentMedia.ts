/** Ajuda a mostrar anexos de vídeo (mp4, mov...) com prévia em vez de imagem quebrada. */

const VIDEO_EXT_RE = /\.(mp4|m4v|mov|webm|ogv|avi|mkv|wmv|mpe?g|3gp)(\?.*)?$/i;

export const isVideoFile = (file: { name?: string; mimeType?: string; url?: string }): boolean =>
  Boolean(file.mimeType?.toLowerCase().startsWith('video/')) ||
  VIDEO_EXT_RE.test(file.name || '') ||
  Boolean(file.url?.startsWith('data:video')) ||
  VIDEO_EXT_RE.test(file.url || '');

/** Miniatura que o Google Drive gera para o vídeo (arquivo público por link). */
export const driveThumbnailUrl = (driveFileId: string, width = 640) =>
  `https://drive.google.com/thumbnail?id=${driveFileId}&sz=w${width}`;

/**
 * Arquivo do vídeo servido pela API do Drive (arquivo público + chave pública do app).
 * Aceita pedidos parciais e pode tocar direto num <video>, sem esperar o Drive processar o vídeo.
 */
export const driveMediaUrl = (driveFileId: string, apiKey: string) =>
  `https://www.googleapis.com/drive/v3/files/${driveFileId}?alt=media&supportsAllDrives=true&key=${apiKey}`;

/** Player embutido do Google Drive (reserva: só funciona depois que o Drive processa o vídeo). */
export const driveEmbedUrl = (driveFileId: string) =>
  `https://drive.google.com/file/d/${driveFileId}/preview`;

/** Miniatura guardada junto do anexo (capturada do vídeo no envio). */
export const isInlineImage = (url?: string) => Boolean(url?.startsWith('data:image'));

/**
 * Captura um quadro do vídeo local (antes de subir) e devolve um JPEG pequeno em data URL.
 * Devolve null se o navegador não conseguir ler o vídeo ou se demorar demais.
 */
export const captureVideoPoster = (file: File, maxWidth = 360, timeoutMs = 8000): Promise<string | null> =>
  new Promise((resolve) => {
    if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') return resolve(null);
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    let done = false;
    const finish = (result: string | null) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(objectUrl);
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);

    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.onerror = () => finish(null);
    video.onloadedmetadata = () => {
      const d = Number.isFinite(video.duration) ? video.duration : 0;
      video.currentTime = d > 1 ? Math.min(1, d / 3) : 0;
    };
    video.onseeked = () => {
      try {
        const w = video.videoWidth;
        const h = video.videoHeight;
        if (!w || !h) return finish(null);
        const scale = Math.min(1, maxWidth / w);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return finish(null);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        finish(canvas.toDataURL('image/jpeg', 0.72));
      } catch {
        finish(null);
      }
    };
    video.src = objectUrl;
  });

export type MediaPreview = { name: string; url: string; kind?: 'image' | 'video'; driveFileId?: string | null };
