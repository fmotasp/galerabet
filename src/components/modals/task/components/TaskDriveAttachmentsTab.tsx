import React, { useRef, useState } from 'react';
import {
  Paperclip,
  Folder,
  ExternalLink,
  Archive,
  ImageIcon,
  FileText,
  Trash2,
  MoreHorizontal,
  Edit2,
  MessageSquare,
  Download,
  Loader2,
  UploadCloud,
  Play,
} from 'lucide-react';
import { Task, TaskAttachment } from '../../../../types';
import { collectDroppedFiles, getFileRelativePath } from '../../../../lib/droppedFiles';
import { driveMediaUrl, driveThumbnailUrl, isInlineImage, isVideoFile, MediaPreview } from '../../../../lib/attachmentMedia';
import { GOOGLE_DRIVE_CONFIG } from '../../../../lib/googleDrive';

/** Classifica um arquivo final e monta a prévia que o visualizador abre (imagem ou vídeo). */
const describeAttachment = (att: TaskAttachment) => {
  const extractDriveId = (item: TaskAttachment): string | null => {
    if (item.driveFileId) return item.driveFileId;
    if (!item.url) return null;
    const matchId = item.url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (matchId) return matchId[1];
    const matchFileD = item.url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (matchFileD) return matchFileD[1];
    const matchD = item.url.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (matchD) return matchD[1];
    return null;
  };

  const driveFileId = extractDriveId(att);

  const isPsd =
    Boolean(att.name?.toLowerCase().includes('.psd')) ||
    Boolean(att.name?.toLowerCase().includes('.psb')) ||
    Boolean(att.name?.toLowerCase().includes('psd')) ||
    Boolean(att.name?.match(/\.(psd|psb)$/i)) ||
    Boolean(att.url?.toLowerCase().includes('.psd')) ||
    Boolean(att.url?.toLowerCase().includes('.psb')) ||
    att.mimeType === 'image/vnd.adobe.photoshop' ||
    att.mimeType === 'application/x-photoshop' ||
    att.mimeType === 'application/photoshop' ||
    att.mimeType === 'image/x-photoshop' ||
    Boolean(att.mimeType?.toLowerCase().includes('photoshop')) ||
    Boolean(att.mimeType?.toLowerCase().includes('psd'));

  const isZip =
    Boolean(att.name?.toLowerCase().endsWith('.zip')) ||
    Boolean(att.name?.toLowerCase().endsWith('.rar')) ||
    Boolean(att.name?.toLowerCase().endsWith('.7z')) ||
    Boolean(att.url?.toLowerCase().includes('.zip')) ||
    Boolean(att.mimeType?.toLowerCase().includes('zip')) ||
    Boolean(att.mimeType?.toLowerCase().includes('compressed'));

  const isVideo = !isPsd && !isZip && isVideoFile(att);

  const isImage =
    !isPsd &&
    !isZip &&
    !isVideo &&
    (att.mimeType?.startsWith('image/') ||
      Boolean(att.name.match(/\.(png|jpg|jpeg|gif|webp|svg)$/i)) ||
      Boolean(att.url?.match(/\.(png|jpg|jpeg|gif|webp)(\?.*)?$/i)) ||
      (att.previews && att.previews.length > 0) ||
      Boolean(att.thumbnailUrl) ||
      Boolean(att.url?.startsWith('data:image')));

  const previewUrl =
    att.thumbnailUrl ||
    (att.url?.startsWith('data:image') ? att.url : null) ||
    (driveFileId ? `https://lh3.googleusercontent.com/d/${driveFileId}` : null) ||
    (driveFileId ? `https://drive.google.com/thumbnail?id=${driveFileId}&sz=w1000` : null) ||
    (att.previews && att.previews.length > 0 ? att.previews[att.previews.length - 1].url : null) ||
    att.url;

  const viewUrl = driveFileId
    ? `https://drive.google.com/file/d/${driveFileId}/view`
    : att.url;

  const preview: MediaPreview | null = isVideo
    ? {
        name: att.name,
        url: driveFileId ? driveMediaUrl(driveFileId, GOOGLE_DRIVE_CONFIG.API_KEY) : att.url,
        kind: 'video',
        driveFileId,
      }
    : isImage && previewUrl
      ? { name: att.name, url: previewUrl }
      : null;

  return { driveFileId, isPsd, isZip, isVideo, isImage, previewUrl, viewUrl, preview };
};

/**
 * Prévia de vídeo com botão de play. Usa, nesta ordem: o quadro capturado no envio,
 * a miniatura que o Drive gera (pode levar um tempo depois do upload), um quadro lido
 * do próprio vídeo e, por fim, um fundo escuro. Nunca mostra imagem quebrada.
 */
const VideoThumb: React.FC<{ name: string; driveFileId: string | null; savedThumb?: string }> = ({ name, driveFileId, savedThumb }) => {
  const sources: { type: 'img' | 'video'; src: string }[] = [];
  if (isInlineImage(savedThumb)) sources.push({ type: 'img', src: savedThumb! });
  if (driveFileId) {
    sources.push({ type: 'img', src: driveThumbnailUrl(driveFileId) });
    sources.push({ type: 'video', src: `${driveMediaUrl(driveFileId, GOOGLE_DRIVE_CONFIG.API_KEY)}#t=1` });
  }
  const [index, setIndex] = useState(0);
  const current = sources[index];
  const next = () => setIndex((i) => i + 1);
  const mediaClass = 'w-full h-full object-cover group-hover:scale-105 transition-transform duration-300';

  return (
    <>
      {current?.type === 'img' ? (
        <img
          key={current.src}
          src={current.src}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          className={mediaClass}
          onError={next}
        />
      ) : current?.type === 'video' ? (
        <video
          key={current.src}
          src={current.src}
          muted
          playsInline
          preload="metadata"
          aria-hidden="true"
          className={`${mediaClass} pointer-events-none`}
          onError={next}
        />
      ) : (
        <span className="absolute inset-0 bg-gradient-to-br from-[#2a1420] via-[#1a1a1f] to-[#2a1a10]" />
      )}
      <span className="absolute inset-0 bg-black/20 group-hover:bg-black/35 transition-colors" />
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-sm border border-white/20 flex items-center justify-center text-white group-hover:scale-110 transition-transform">
          <Play className="w-5 h-5 translate-x-[1px]" fill="currentColor" />
        </span>
      </span>
      <span className="absolute top-2.5 left-2.5 rounded-full bg-black/60 text-white px-2 py-0.5 text-[11px] font-semibold tracking-wide">
        Vídeo
      </span>
    </>
  );
};

const formatBytes = (bytes?: number) => {
  if (!bytes) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

const getExtension = (name?: string) => {
  const m = (name || '').match(/\.([a-z0-9]{1,5})$/i);
  return m ? m[1].toUpperCase() : '';
};

export const TaskDriveAttachmentsTab: React.FC<{
  editingTask: Task;
  attachments: TaskAttachment[];
  loadingAttachments: boolean;
  selectedAttachmentFiles: File[];
  setSelectedAttachmentFiles: React.Dispatch<React.SetStateAction<File[]>>;
  isPostingAttachment: boolean;
  uploadTotalCount: number;
  uploadProgressCount: number;
  openingDriveFolder: boolean;
  deletingFileIds: string[];
  openAttachmentMenuId: string | null;
  setOpenAttachmentMenuId: React.Dispatch<React.SetStateAction<string | null>>;
  handleOpenDeliveredFolder: () => Promise<void>;
  handleUploadSelectedFileAttachment: (e?: React.FormEvent) => Promise<void>;
  handleDeleteAttachment: (attachmentId: string) => Promise<void>;
  handleRenameAttachment: (attId: string, currentName: string) => Promise<void>;
  handleDownloadSingleFile: (att: TaskAttachment) => Promise<void>;
  handleToggleCoverImage: (imgUrl: string) => Promise<void>;
  setActiveBottomTab: (tab: 'comments' | 'checklists' | 'attachments' | 'references' | 'history') => void;
  setNewCommentText: React.Dispatch<React.SetStateAction<string>>;
  /** Abre o visualizador; `gallery` são todas as prévias da lista, para navegar com as setas. */
  onPreview: (preview: MediaPreview, gallery: MediaPreview[]) => void;
  addToast: (title: string, message?: string, type?: any) => void;
  /** Mostra o link "Pasta no Drive" dentro da área de envio (a página única mostra no título da seção). */
  showDriveButton?: boolean;
}> = ({
  editingTask,
  attachments,
  loadingAttachments,
  selectedAttachmentFiles,
  setSelectedAttachmentFiles,
  isPostingAttachment,
  uploadTotalCount,
  uploadProgressCount,
  openingDriveFolder,
  deletingFileIds,
  openAttachmentMenuId,
  setOpenAttachmentMenuId,
  handleOpenDeliveredFolder,
  handleUploadSelectedFileAttachment,
  handleDeleteAttachment,
  handleRenameAttachment,
  handleDownloadSingleFile,
  handleToggleCoverImage,
  setActiveBottomTab,
  setNewCommentText,
  onPreview,
  addToast,
  showDriveButton = true,
}) => {
  const attachmentFileInputRef = useRef<HTMLInputElement>(null);
  const attachmentFolderInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    collectDroppedFiles(e.dataTransfer).then((files) => {
      if (files.length > 0) setSelectedAttachmentFiles(files);
    });
  };

  const gallery = attachments
    .map((att) => describeAttachment(att).preview)
    .filter((p): p is MediaPreview => Boolean(p));

  return (
    <div className="flex flex-col gap-3 min-w-0">
      {loadingAttachments && (
        <span className="text-xs text-brand animate-pulse font-medium">Buscando anexos...</span>
      )}

      {/* Attachments Grid */}
      {attachments.length === 0 && !loadingAttachments ? (
        <p className="text-[13px] text-fg-subtle">
          Nenhum arquivo final ainda. Suba aqui as artes, os PSDs e os vídeos prontos para a equipe baixar.
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {attachments.map((att) => {
            const { driveFileId, isPsd, isZip, isVideo, isImage, previewUrl, viewUrl, preview } = describeAttachment(att);

            const isCover = Boolean(
              isImage &&
              editingTask?.coverImageUrl &&
              (editingTask.coverImageUrl === previewUrl ||
                editingTask.coverImageUrl === att.url ||
                (driveFileId && editingTask.coverImageUrl.includes(driveFileId)))
            );

            const meta = [getExtension(att.name) || (isPsd ? 'PSD' : isZip ? 'ZIP' : ''), formatBytes(att.bytes)]
              .filter(Boolean)
              .join(' · ');

            return (
              <div
                key={att.id}
                className={`relative rounded-2xl bg-panel overflow-visible flex flex-col transition-opacity ${deletingFileIds.includes(att.id) ? 'opacity-50' : ''}`}
              >
                {/* Prévia (120px) */}
                {isVideo ? (
                  <button
                    type="button"
                    onClick={() => preview && onPreview(preview, gallery)}
                    className="relative h-[120px] w-full rounded-t-2xl overflow-hidden bg-canvas cursor-pointer group"
                    title="Clique para assistir"
                    aria-label={`Assistir ${att.name}`}
                  >
                    <VideoThumb name={att.name} driveFileId={driveFileId} savedThumb={att.thumbnailUrl} />
                  </button>
                ) : isImage ? (
                  <div
                    onClick={() => preview && onPreview(preview, gallery)}
                    className="relative h-[120px] w-full rounded-t-2xl overflow-hidden bg-brand-soft cursor-pointer group"
                    title="Clique para expandir e visualizar"
                  >
                    <img
                      src={previewUrl}
                      alt={att.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        if (driveFileId) {
                          if (!target.src.includes('lh3.googleusercontent.com')) {
                            target.src = `https://lh3.googleusercontent.com/d/${driveFileId}`;
                          } else if (!target.src.includes('drive.google.com/thumbnail')) {
                            target.src = `https://drive.google.com/thumbnail?id=${driveFileId}&sz=w1000`;
                          } else if (!target.src.includes('export=view')) {
                            target.src = `https://drive.google.com/uc?export=view&id=${driveFileId}`;
                          }
                        }
                      }}
                    />
                    {isCover && (
                      <span className="absolute top-2.5 left-2.5 rounded-full bg-ink text-on-ink px-2.5 py-0.5 text-xs font-medium">
                        Capa
                      </span>
                    )}
                  </div>
                ) : (
                  <a
                    href={viewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative h-[120px] w-full rounded-t-2xl bg-canvas flex items-center justify-center text-fg-muted hover:text-white transition-colors cursor-pointer"
                    title={isPsd ? 'Clique para abrir o arquivo PSD no Google Drive' : isZip ? 'Clique para abrir/baixar o arquivo ZIP' : 'Abrir no Google Drive'}
                  >
                    {isPsd ? (
                      <span className="font-semibold text-xl tracking-tighter select-none">Ps</span>
                    ) : isZip ? (
                      <Archive className="w-5 h-5" />
                    ) : (
                      <FileText className="w-5 h-5" />
                    )}
                  </a>
                )}

                {/* Legenda: nome, tipo · tamanho e menu "..." */}
                <div className="flex items-center gap-2 px-3 py-2.5 min-w-0">
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-medium text-white truncate" title={att.name}>
                      {att.name}
                    </p>
                    {meta && <p className="text-xs text-fg-subtle truncate">{meta}</p>}
                  </div>

                  <div className="relative shrink-0">
                    <button aria-label="Mais opções do arquivo"
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenAttachmentMenuId(openAttachmentMenuId === att.id ? null : att.id);
                      }}
                      className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                        openAttachmentMenuId === att.id
                          ? 'bg-brand-gradient text-white'
                          : 'text-fg-muted hover:text-white hover:bg-surface'
                      }`}
                      title="Mais opções do arquivo"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>

                    {/* Dropdown Menu Popup */}
                    {openAttachmentMenuId === att.id && (
                      <>
                        <div
                          className="fixed inset-0 z-40"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenAttachmentMenuId(null);
                          }}
                        />
                        <div
                          className="absolute bottom-9 right-0 z-50 min-w-[180px] bg-surface border border-line shadow-2xl rounded-2xl p-1.5 space-y-0.5 animate-in fade-in zoom-in-95 duration-100"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <a
                            href={viewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => setOpenAttachmentMenuId(null)}
                            className="w-full text-left px-3 py-2 text-[13px] font-medium text-white hover:bg-panel rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer"
                            title="Abrir no Google Drive"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-fg-muted" />
                            <span>Abrir no Drive</span>
                          </a>

                          <button
                            type="button"
                            onClick={() => {
                              setOpenAttachmentMenuId(null);
                              handleRenameAttachment(att.id, att.name);
                            }}
                            className="w-full text-left px-3 py-2 text-[13px] font-medium text-white hover:bg-panel rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-fg-muted" />
                            <span>Editar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setOpenAttachmentMenuId(null);
                              setActiveBottomTab('comments');
                              setNewCommentText((prev) => (prev ? `${prev}\n\nArquivo: ${att.name}` : `Sobre o arquivo "${att.name}": `));
                              addToast('Comentário', `Mencionando "${att.name}" nos comentários.`, 'info');
                            }}
                            className="w-full text-left px-3 py-2 text-[13px] font-medium text-white hover:bg-panel rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-fg-muted" />
                            <span>Comentário</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setOpenAttachmentMenuId(null);
                              handleDownloadSingleFile(att);
                            }}
                            className="w-full text-left px-3 py-2 text-[13px] font-medium text-white hover:bg-panel rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5 text-fg-muted" />
                            <span>Baixar</span>
                          </button>

                          {isImage && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenAttachmentMenuId(null);
                                handleToggleCoverImage(previewUrl);
                              }}
                              className="w-full text-left px-3 py-2 text-[13px] font-medium text-white hover:bg-panel rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer"
                            >
                              <ImageIcon className="w-3.5 h-3.5 text-fg-muted" />
                              <span>{isCover ? 'Remover capa' : 'Definir capa'}</span>
                            </button>
                          )}

                          <div className="my-1 border-t border-line" />

                          <button
                            aria-label="Excluir anexo"
                            type="button"
                            onClick={() => {
                              setOpenAttachmentMenuId(null);
                              handleDeleteAttachment(att.id);
                            }}
                            disabled={deletingFileIds.includes(att.id)}
                            title={deletingFileIds.includes(att.id) ? 'Excluindo...' : 'Excluir Arquivo'}
                            className="w-full text-left px-3 py-2 text-[13px] font-medium text-danger hover:bg-danger-soft rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remover</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {/* Área de envio: arraste arquivos ou pastas, ou clique para escolher */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Anexar arquivo final da demanda: clique ou arraste arquivos e pastas"
        onClick={() => attachmentFileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            attachmentFileInputRef.current?.click();
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-2xl border-[1.5px] [border-style:dashed] px-5 py-6 cursor-pointer transition-all ${
          isDragging ? '!border-brand bg-brand-soft' : '!border-line-strong hover:!border-brand'
        }`}
      >
        <input
          type="file"
          ref={attachmentFileInputRef}
          multiple
          accept="*/*,.zip,.rar,.7z,.psd,.psb,.ai,.pdf,image/*,video/*"
          onChange={(e) => setSelectedAttachmentFiles(Array.from(e.target.files || []))}
          className="hidden"
        />
        <input
          type="file"
          ref={attachmentFolderInputRef}
          webkitdirectory=""
          onChange={(e) => setSelectedAttachmentFiles(Array.from(e.target.files || []))}
          className="hidden"
        />
        <div className="flex flex-col items-center justify-center gap-2 text-center">
          <span className="w-10 h-10 rounded-full bg-panel flex items-center justify-center text-white">
            <UploadCloud className="w-5 h-5" />
          </span>
          <p className="text-sm font-semibold text-white">
            {isDragging ? 'Solte os arquivos aqui' : 'Arraste os arquivos finais ou pastas aqui'}
          </p>
          <p className="text-xs text-fg-muted">
            ou clique para escolher ·{' '}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                attachmentFolderInputRef.current?.click();
              }}
              className="font-semibold text-brand hover:underline cursor-pointer"
            >
              escolher uma pasta
            </button>{' '}
            · vão direto para o Google Drive
          </p>
          {showDriveButton && (
            <button
              type="button"
              disabled={openingDriveFolder}
              onClick={(e) => {
                e.stopPropagation();
                handleOpenDeliveredFolder();
              }}
              className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline cursor-pointer disabled:opacity-50"
              title="Abrir pasta de Arquivos Entregues desta demanda no Google Drive"
            >
              {openingDriveFolder ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Folder className="w-3.5 h-3.5" />}
              Pasta no Drive
            </button>
          )}
        </div>

        {selectedAttachmentFiles.length > 0 && (
          <div className="mt-4 pt-3 border-t !border-line text-xs text-white space-y-1 text-left" onClick={(e) => e.stopPropagation()}>
            <div className="font-semibold text-brand">{selectedAttachmentFiles.length} arquivo(s) selecionado(s):</div>
            <ul className="text-[11px] text-fg-muted space-y-0.5">
              {selectedAttachmentFiles.slice(0, 5).map((f) => (
                <li key={getFileRelativePath(f)} className="truncate">{getFileRelativePath(f)} ({(f.size / (1024 * 1024)).toFixed(2)} MB)</li>
              ))}
              {selectedAttachmentFiles.length > 5 && <li>e mais {selectedAttachmentFiles.length - 5} arquivos...</li>}
            </ul>
          </div>
        )}
      </div>

      {selectedAttachmentFiles.length > 0 && (
        <button
          type="button"
          disabled={isPostingAttachment}
          onClick={handleUploadSelectedFileAttachment}
          className="relative overflow-hidden w-full py-3 bg-brand-gradient hover:opacity-95 text-white disabled:opacity-80 rounded-[14px] text-sm font-semibold transition-all flex items-center justify-center gap-1.5 active:scale-[0.98] cursor-pointer"
        >
          {isPostingAttachment && uploadTotalCount > 0 && (
            <div
              className="absolute left-0 top-0 bottom-0 bg-white/20 transition-all duration-300 pointer-events-none"
              style={{ width: `${(uploadProgressCount / uploadTotalCount) * 100}%` }}
            />
          )}
          <span className="relative z-10 flex items-center justify-center gap-1.5">
            <Paperclip className="w-4 h-4 shrink-0 text-white" />
            <span className="text-white">
              {isPostingAttachment && uploadTotalCount > 0
                ? `Enviando (${uploadProgressCount}/${uploadTotalCount}) ${Math.round((uploadProgressCount / uploadTotalCount) * 100)}%...`
                : `Enviar ${selectedAttachmentFiles.length} Arquivo(s) Final(is)`}
            </span>
          </span>
        </button>
      )}

    </div>
  );
};
