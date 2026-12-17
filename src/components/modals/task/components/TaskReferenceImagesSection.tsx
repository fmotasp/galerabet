import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Trash2, Folder, Plus, UploadCloud } from 'lucide-react';
import { TaskReferenceImage } from '../types';
import { collectDroppedFiles } from '../../../../lib/droppedFiles';
import { MediaPreview } from '../../../../lib/attachmentMedia';

const referenceSrc = (refImg: TaskReferenceImage) =>
  refImg.url ||
  (refImg.driveFileId ? `https://drive.google.com/thumbnail?id=${refImg.driveFileId}&sz=w1000` : '');

export const TaskReferenceImagesSection: React.FC<{
  referenceImages: TaskReferenceImage[];
  isUploadingReference: boolean;
  uploadingReferenceName: string;
  deletingFileIds: string[];
  driveFolderId?: string;
  driveFolderUrl?: string;
  onFilesUpload: (files: File[]) => Promise<void>;
  onDeleteReference: (refId: string) => Promise<void>;
  /** Abre o visualizador; `gallery` são todas as referências, para navegar com as setas. */
  onPreview: (ref: MediaPreview, gallery: MediaPreview[]) => void;
  /** Mostra o link "Pasta no Drive" dentro da área de envio (a página única mostra no título da seção). */
  showDriveButton?: boolean;
}> = ({
  referenceImages,
  isUploadingReference,
  uploadingReferenceName,
  deletingFileIds,
  driveFolderId,
  driveFolderUrl,
  onFilesUpload,
  onDeleteReference,
  onPreview,
  showDriveButton = true,
}) => {
  const referenceFileInputRef = useRef<HTMLInputElement>(null);
  const gallery: MediaPreview[] = referenceImages
    .map((refImg) => ({ name: refImg.name, url: referenceSrc(refImg) }))
    .filter((p) => Boolean(p.url));
  const [isDragging, setIsDragging] = useState(false);

  // Arrastar imagens (do computador, do navegador ou de outro app) direto para as referências
  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = isUploadingReference ? 'none' : 'copy';
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!e.currentTarget.contains(e.relatedTarget as Node)) setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isUploadingReference) return;
    const files = await collectDroppedFiles(e.dataTransfer);
    if (files.length > 0) await onFilesUpload(files);
  };

  // Ctrl/Cmd + V com uma imagem copiada (print, imagem do navegador) também vira referência
  const handlePaste = async (e: React.ClipboardEvent<HTMLDivElement>) => {
    if (isUploadingReference) return;
    const files: File[] = [];
    for (let i = 0; i < e.clipboardData.files.length; i++) {
      const f = e.clipboardData.files.item(i);
      if (f && f.type.startsWith('image/')) files.push(f);
    }
    if (files.length === 0) return;
    e.preventDefault();
    const named = files.map((f, i) =>
      f.name && f.name !== 'image.png'
        ? f
        : new File([f], `referencia-colada-${Date.now()}${files.length > 1 ? `-${i + 1}` : ''}.${(f.type.split('/')[1] || 'png').replace('jpeg', 'jpg')}`, { type: f.type })
    );
    await onFilesUpload(named);
  };

  return (
    <div
      className="flex flex-col gap-3 min-w-0"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onPaste={handlePaste}
    >
      {/* Hidden File Input */}
      <input
        type="file"
        ref={referenceFileInputRef}
        accept="image/*"
        multiple
        disabled={isUploadingReference}
        onChange={async (e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = '';
          if (files.length === 0) return;
          await onFilesUpload(files);
        }}
        className="hidden"
      />

      {/* Miniaturas + bloco "+" para adicionar */}
      {(referenceImages.length > 0 || isUploadingReference) && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
          {referenceImages.map((refImg) => {
            const displayImgSrc = referenceSrc(refImg);
            const deleting = deletingFileIds.includes(refImg.id);

            return (
              <div
                key={refImg.id}
                className={`group relative aspect-[4/3] rounded-xl overflow-hidden bg-panel transition-opacity ${deleting ? 'opacity-50' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => onPreview({ name: refImg.name, url: displayImgSrc }, gallery)}
                  className="absolute inset-0 w-full h-full cursor-zoom-in"
                  title={`${refImg.name} · clique para ampliar`}
                  aria-label={`Ampliar ${refImg.name}`}
                >
                  {displayImgSrc ? (
                    <img
                      src={displayImgSrc}
                      alt={refImg.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        if (refImg.driveFileId && !e.currentTarget.src.includes('drive.google.com/thumbnail')) {
                          e.currentTarget.src = `https://drive.google.com/thumbnail?id=${refImg.driveFileId}&sz=w1000`;
                        }
                      }}
                    />
                  ) : (
                    <span className="w-full h-full flex items-center justify-center text-fg-muted">
                      <ImageIcon className="w-5 h-5" />
                    </span>
                  )}
                </button>
                <span className="pointer-events-none absolute left-1.5 bottom-1.5 max-w-[calc(100%-12px)] truncate rounded-md bg-black/60 px-1.5 py-0.5 text-[11px] font-medium text-white">
                  {refImg.name}
                </span>
                <button
                  aria-label={`Excluir referência ${refImg.name}`}
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    if (deleting) return;
                    await onDeleteReference(refImg.id);
                  }}
                  disabled={deleting}
                  className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/60 flex items-center justify-center text-white hover:bg-danger transition-all cursor-pointer opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-sm:opacity-100 disabled:opacity-50"
                  title="Excluir imagem de referência"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}

          {isUploadingReference ? (
            <div className="aspect-[4/3] rounded-xl bg-brand-soft flex flex-col items-center justify-center gap-1.5 px-2 text-center animate-pulse">
              <Loader2 className="w-5 h-5 text-brand animate-spin" />
              <span className="text-[11px] text-white truncate max-w-full">{uploadingReferenceName || 'Enviando...'}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => referenceFileInputRef.current?.click()}
              aria-label="Adicionar imagens de referência"
              title="Adicionar imagens de referência"
              className="aspect-[4/3] rounded-xl border-[1.5px] [border-style:dashed] !border-line-strong flex items-center justify-center text-fg-muted hover:text-white hover:!border-brand transition-colors cursor-pointer"
            >
              <Plus className="w-5 h-5" />
            </button>
          )}
        </div>
      )}

      {/* Área de envio: clicar, arrastar ou colar */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Adicionar imagens de referência: clique, arraste ou cole"
        onClick={() => {
          if (!isUploadingReference) referenceFileInputRef.current?.click();
        }}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if ((e.key === 'Enter' || e.key === ' ') && !isUploadingReference) {
            e.preventDefault();
            referenceFileInputRef.current?.click();
          }
        }}
        className={`rounded-2xl border-[1.5px] [border-style:dashed] px-5 py-6 flex flex-col items-center justify-center gap-2 text-center transition-all ${
          isUploadingReference
            ? '!border-line-strong cursor-not-allowed opacity-70'
            : isDragging
              ? '!border-brand bg-brand-soft cursor-copy'
              : '!border-line-strong hover:!border-brand cursor-pointer'
        }`}
      >
        <span className="w-10 h-10 rounded-full bg-panel flex items-center justify-center text-white">
          {isUploadingReference ? <Loader2 className="w-5 h-5 animate-spin text-brand" /> : <UploadCloud className="w-5 h-5" />}
        </span>
        <p className="text-sm font-semibold text-white">
          {isUploadingReference
            ? `Enviando ${uploadingReferenceName || 'imagem'}...`
            : isDragging
              ? 'Solte as imagens aqui'
              : 'Arraste imagens ou pastas aqui'}
        </p>
        <p className="text-xs text-fg-muted">
          ou clique para escolher · cole com Ctrl/Cmd + V · PNG, JPG, WEBP, GIF · salva no Google Drive
        </p>
        {showDriveButton && (driveFolderUrl || driveFolderId) && (
          <a
            href={driveFolderUrl || `https://drive.google.com/drive/folders/${driveFolderId}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
          >
            <Folder className="w-3.5 h-3.5" />
            Pasta no Drive
          </a>
        )}
      </div>
    </div>
  );
};
