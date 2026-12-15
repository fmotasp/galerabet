import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, ExternalLink, X, Play } from 'lucide-react';
import { driveEmbedUrl, MediaPreview } from '../../../../lib/attachmentMedia';

export const TaskLightboxModal: React.FC<{
  previewingReference: MediaPreview | null;
  onClose: () => void;
}> = ({ previewingReference, onClose }) => {
  // O vídeo toca direto do arquivo; se o navegador não conseguir, cai para o player do Drive.
  const [useDrivePlayer, setUseDrivePlayer] = useState(false);
  useEffect(() => {
    setUseDrivePlayer(false);
  }, [previewingReference?.url]);

  if (!previewingReference) return null;
  const isVideo = previewingReference.kind === 'video';
  const driveFileId = previewingReference.driveFileId;
  const originalUrl = isVideo && driveFileId ? `https://drive.google.com/file/d/${driveFileId}/view` : previewingReference.url;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] bg-black/90 flex flex-col items-center justify-center p-4 sm:p-8 animate-in fade-in duration-200"
    >
      {/* Top Bar with Name & Actions */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl flex items-center justify-between gap-4 text-white pb-4 mb-3 border-b border-line"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-[12px] bg-brand-gradient text-white flex items-center justify-center shrink-0">
            {isVideo ? <Play className="w-5 h-5" fill="currentColor" /> : <ImageIcon className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <h3 className="text-[15px] leading-[22px] font-semibold truncate">{previewingReference.name}</h3>
            <p className="text-[13px] text-fg-muted">
              {isVideo ? 'Vídeo • Reprodução' : 'Imagem de Referência • Visualização em Alta Resolução'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={originalUrl}
            target="_blank"
            rel="noreferrer"
            download={previewingReference.name}
            className="h-9 px-4 rounded-full border border-line-strong hover:border-brand text-white text-[13px] font-medium transition-colors flex items-center gap-2"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Abrir Original</span>
          </a>
          <button aria-label="Fechar Visualizador"
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-full bg-panel hover:bg-line text-white transition-colors flex items-center justify-center cursor-pointer"
            title="Fechar Visualizador"
          >
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>
      </div>

      {/* Centered Image Container */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-w-4xl max-h-[80vh] flex items-center justify-center rounded-panel overflow-hidden shadow-2xl bg-surface"
      >
        {isVideo && driveFileId && useDrivePlayer ? (
          <iframe
            src={driveEmbedUrl(driveFileId)}
            title={previewingReference.name}
            allow="autoplay; fullscreen"
            allowFullScreen
            className="w-[min(90vw,896px)] h-[min(80vh,720px)] border-0 bg-black"
          />
        ) : isVideo ? (
          <video
            src={previewingReference.url}
            controls
            autoPlay
            playsInline
            onError={() => driveFileId && setUseDrivePlayer(true)}
            className="max-w-full max-h-[80vh] bg-black"
          />
        ) : (
          <img
            src={previewingReference.url}
            alt={previewingReference.name}
            className="max-w-full max-h-[80vh] object-contain select-none"
          />
        )}
      </div>
    </div>
  );
};
