import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Loader2, Minus, Move, Plus, RotateCcw } from 'lucide-react';
import { Modal } from '../ui/Modal';

/** Lado da foto final, em pixels. Pequena o bastante para carregar rápido, nítida em telas retina. */
const OUTPUT_SIZE = 512;
/** Lado da área de recorte na tela. */
const VIEW_SIZE = 260;
const MAX_ZOOM = 4;

export const MAX_AVATAR_INPUT_BYTES = 25 * 1024 * 1024;

/** Confere se o arquivo serve como foto de perfil. Devolve a mensagem de erro, ou null se estiver tudo certo. */
export const validateAvatarFile = (file: File): string | null => {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    return 'Escolha uma imagem JPG, PNG, WebP ou HEIC.';
  }
  if (file.size > MAX_AVATAR_INPUT_BYTES) {
    return 'A imagem passa de 25 MB. Escolha uma menor.';
  }
  return null;
};

type Props = {
  /** Arquivo escolhido pela pessoa; null mantém o diálogo fechado. */
  file: File | null;
  onCancel: () => void;
  /** Recebe a foto já recortada em quadrado e comprimida (JPEG 512×512). */
  onConfirm: (cropped: File) => void | Promise<void>;
  isSaving?: boolean;
};

type Offset = { x: number; y: number };

/**
 * Recorte da foto de perfil: a pessoa arrasta para enquadrar o rosto e ajusta o zoom.
 * O resultado sai quadrado e leve, então qualquer foto de celular vira um avatar de ~60 KB.
 */
export const AvatarCropDialog: React.FC<Props> = ({ file, onCancel, onConfirm, isSaving = false }) => {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const [isExporting, setIsExporting] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; origin: Offset } | null>(null);

  // Carrega a imagem escolhida
  useEffect(() => {
    if (!file) {
      setImageUrl(null);
      setImage(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setImage(null);
    setLoadError(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    const img = new Image();
    img.onload = () => setImage(img);
    img.onerror = () => setLoadError('Não foi possível abrir esta imagem. Tente outra (JPG ou PNG).');
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Escala base: a imagem cobre todo o círculo no zoom 1
  const baseScale = image ? VIEW_SIZE / Math.min(image.naturalWidth, image.naturalHeight) : 1;
  const scale = baseScale * zoom;
  const displayW = image ? image.naturalWidth * scale : VIEW_SIZE;
  const displayH = image ? image.naturalHeight * scale : VIEW_SIZE;

  // Não deixa a imagem sair do círculo (sempre cobre a área toda)
  const clampOffset = useCallback(
    (next: Offset, w = displayW, h = displayH): Offset => {
      const maxX = Math.max(0, (w - VIEW_SIZE) / 2);
      const maxY = Math.max(0, (h - VIEW_SIZE) / 2);
      return {
        x: Math.min(maxX, Math.max(-maxX, next.x)),
        y: Math.min(maxY, Math.max(-maxY, next.y)),
      };
    },
    [displayW, displayH]
  );

  const changeZoom = (value: number) => {
    const z = Math.min(MAX_ZOOM, Math.max(1, value));
    setZoom(z);
    if (image) {
      const s = baseScale * z;
      setOffset((prev) => clampOffset(prev, image.naturalWidth * s, image.naturalHeight * s));
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!image) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, origin: offset };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    setOffset(clampOffset({ x: drag.origin.x + e.clientX - drag.startX, y: drag.origin.y + e.clientY - drag.startY }));
  };
  const onPointerUp = () => {
    dragRef.current = null;
  };

  const onWheel = (e: React.WheelEvent) => {
    if (!image) return;
    changeZoom(zoom - e.deltaY * 0.0015);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 20 : 6;
    const moves: Record<string, Offset> = {
      ArrowLeft: { x: step, y: 0 },
      ArrowRight: { x: -step, y: 0 },
      ArrowUp: { x: 0, y: step },
      ArrowDown: { x: 0, y: -step },
    };
    const move = moves[e.key];
    if (move) {
      e.preventDefault();
      setOffset((prev) => clampOffset({ x: prev.x + move.x, y: prev.y + move.y }));
    } else if (e.key === '+' || e.key === '=') {
      changeZoom(zoom + 0.2);
    } else if (e.key === '-') {
      changeZoom(zoom - 0.2);
    }
  };

  // Esc fecha só este diálogo (sem fechar a janela que está por trás)
  useEffect(() => {
    if (!file) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (!isSaving && !isExporting) onCancel();
    };
    window.addEventListener('keydown', onEsc, true);
    return () => window.removeEventListener('keydown', onEsc, true);
  }, [file, isSaving, isExporting, onCancel]);

  const handleConfirm = async () => {
    if (!image || !file) return;
    setIsExporting(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas');
      // Fundo branco para PNGs transparentes não ficarem pretos no JPEG
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      ctx.imageSmoothingQuality = 'high';
      // Parte da imagem original que aparece dentro do círculo
      const srcSize = VIEW_SIZE / scale;
      const srcX = (displayW / 2 - VIEW_SIZE / 2 - offset.x) / scale;
      const srcY = (displayH / 2 - VIEW_SIZE / 2 - offset.y) / scale;
      ctx.drawImage(image, srcX, srcY, srcSize, srcSize, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
      if (!blob) throw new Error('blob');
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'foto';
      await onConfirm(new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' }));
    } catch (err) {
      console.error('Falha ao recortar a foto:', err);
      setLoadError('Não foi possível preparar a foto. Tente outra imagem.');
    } finally {
      setIsExporting(false);
    }
  };

  if (!file) return null;
  const busy = isSaving || isExporting;

  return createPortal(
    <Modal
      isOpen
      onClose={() => !busy && onCancel()}
      closeOnEscape={false}
      closeOnBackdropClick={!busy}
      size="sm"
      title="Ajustar foto de perfil"
      description="Arraste para enquadrar e use o zoom. A foto fica redonda em todo o sistema."
      footer={
        <div className="w-full flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-300 hover:text-white hover:bg-line transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!image || busy}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-white bg-brand-gradient hover:brightness-110 transition-colors disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            {isSaving ? 'Salvando…' : 'Usar esta foto'}
          </button>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-4 py-2">
        <div
          role="img"
          aria-label="Área de recorte. Arraste ou use as setas do teclado para enquadrar; + e - mudam o zoom."
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={onWheel}
          onKeyDown={onKeyDown}
          className="relative overflow-hidden rounded-2xl bg-canvas select-none touch-none cursor-grab active:cursor-grabbing"
          style={{ width: VIEW_SIZE, height: VIEW_SIZE }}
        >
          {imageUrl && image && (
            <img
              src={imageUrl}
              alt=""
              draggable={false}
              className="absolute left-1/2 top-1/2 max-w-none pointer-events-none"
              style={{
                width: displayW,
                height: displayH,
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
              }}
            />
          )}
          {!image && !loadError && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-fg-muted animate-spin" />
            </div>
          )}
          {/* Máscara: escurece o que fica fora do círculo */}
          <div
            className="absolute inset-0 pointer-events-none rounded-full"
            style={{ boxShadow: '0 0 0 9999px rgba(0,0,0,0.55)' }}
          />
          <div className="absolute inset-0 pointer-events-none rounded-full ring-2 ring-white/80" style={{ ['--color-white' as string]: '#fff' }} />
        </div>

        {loadError ? (
          <p role="alert" className="text-sm text-rose-400 text-center">{loadError}</p>
        ) : (
          <div className="w-full flex items-center gap-3">
            <button
              type="button"
              aria-label="Diminuir zoom"
              onClick={() => changeZoom(zoom - 0.2)}
              disabled={!image || zoom <= 1}
              className="p-1.5 rounded-lg text-fg-muted hover:text-white hover:bg-line disabled:opacity-40"
            >
              <Minus className="w-4 h-4" />
            </button>
            <input
              type="range"
              aria-label="Zoom"
              min={1}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              onChange={(e) => changeZoom(Number(e.target.value))}
              disabled={!image}
              className="flex-1 accent-[#E4007E] bg-transparent"
            />
            <button
              type="button"
              aria-label="Aumentar zoom"
              onClick={() => changeZoom(zoom + 0.2)}
              disabled={!image || zoom >= MAX_ZOOM}
              className="p-1.5 rounded-lg text-fg-muted hover:text-white hover:bg-line disabled:opacity-40"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Recomeçar enquadramento"
              title="Recomeçar"
              onClick={() => {
                setZoom(1);
                setOffset({ x: 0, y: 0 });
              }}
              disabled={!image}
              className="p-1.5 rounded-lg text-fg-muted hover:text-white hover:bg-line disabled:opacity-40"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        )}
        <p className="flex items-center gap-1.5 text-xs text-fg-subtle">
          <Move className="w-3.5 h-3.5" aria-hidden="true" />
          Arraste a foto · role ou use o controle para o zoom
        </p>
      </div>
    </Modal>,
    document.body
  );
};
