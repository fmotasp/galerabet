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
} from 'lucide-react';
import { Task, TaskAttachment } from '../../../../types';
import { collectDroppedFiles, getFileRelativePath } from '../../../../lib/droppedFiles';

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
  onPreview: (preview: { name: string; url: string }) => void;
  addToast: (title: string, message?: string, type?: any) => void;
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

  return (
    <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 bg-canvas">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
            <Paperclip className="w-5 h-5 text-brand" />
            <span>Arquivos Entregues ({attachments.length})</span>
          </h3>
          <p className="text-xs text-slate-300 mt-0.5">
            Envie e gerencie os arquivos finais e entregas da demanda.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          {loadingAttachments && (
            <span className="text-xs text-brand animate-pulse font-medium mr-2">
              Buscando anexos...
            </span>
          )}

          <button
            type="button"
            disabled={openingDriveFolder}
            onClick={handleOpenDeliveredFolder}
            className="px-4 py-2.5 bg-raised hover:bg-line text-slate-300 hover:text-white font-bold text-xs rounded-xl transition-all shadow-none flex items-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
            title="Abrir pasta de Arquivos Entregues desta demanda no Google Drive"
          >
            {openingDriveFolder ? (
              <Loader2 className="w-4 h-4 text-brand animate-spin" />
            ) : (
              <Folder className="w-4 h-4 text-brand" />
            )}
            <span>Pasta no Drive</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Add Attachment Form: Real File Upload Only */}
      <div className="space-y-3">
        <h4 className="text-xs font-medium text-white flex items-center gap-1.5 px-1">
          <Paperclip className="w-4 h-4 text-brand" />
          <span>Anexar Arquivo Final da Demanda</span>
        </h4>

        {/* File Upload Box */}
        <div
          onClick={() => attachmentFileInputRef.current?.click()}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`border border-dashed p-6 rounded-2xl text-center cursor-pointer transition-all group ${
            isDragging 
              ? 'border-brand bg-brand/10 scale-[1.02] shadow-[0_0_20px_rgba(228,0,126,0.15)]' 
              : 'border-white/10 hover:border-line-hover bg-white/[0.02] hover:bg-white/[0.04]'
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
          <div className="flex flex-col items-center justify-center gap-1.5 text-white">
            <Paperclip className="w-6 h-6 text-brand group-hover:scale-110 transition-transform" />
            {selectedAttachmentFiles.length > 0 ? (
              <div className="text-xs font-bold text-brand space-y-1">
                <div>📁 {selectedAttachmentFiles.length} arquivo(s) selecionado(s):</div>
                <ul className="text-[11px] text-white list-disc list-inside text-left max-w-xs mx-auto">
                  {selectedAttachmentFiles.slice(0, 5).map((f) => (
                    <li key={getFileRelativePath(f)} className="truncate">{getFileRelativePath(f)} ({(f.size / (1024 * 1024)).toFixed(2)} MB)</li>
                  ))}
                  {selectedAttachmentFiles.length > 5 && <li>e mais {selectedAttachmentFiles.length - 5} arquivos...</li>}
                </ul>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <span className="text-xs font-bold text-white group-hover:text-brand transition-colors mt-1">
                  {isDragging ? 'Solte os arquivos aqui...' : 'Clique ou arraste arquivos e pastas para cá'}
                </span>
                <span className="text-xs text-slate-400 mt-1">
                  (ZIP, Imagens, PSD, Vídeos, PDF, Docs, etc.)
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    attachmentFolderInputRef.current?.click();
                  }}
                  className="text-xs font-bold text-brand hover:underline mt-2 cursor-pointer"
                >
                  Ou escolher uma pasta
                </button>
                <span className="text-xs text-slate-500 mt-1">
                  Arquivos são sincronizados com a pasta da demanda no Google Drive
                </span>
              </div>
            )}
          </div>
        </div>

        {selectedAttachmentFiles.length > 0 && (
          <div className="space-y-2">
            <button
              type="button"
              disabled={isPostingAttachment}
              onClick={handleUploadSelectedFileAttachment}
              className="relative overflow-hidden w-full py-2.5 bg-gradient-to-r from-brand to-brand-alt hover:opacity-95 text-white disabled:opacity-80 rounded-xl text-xs font-semibold transition-all shadow-md shadow-brand/25 flex items-center justify-center gap-1.5 active:scale-98 cursor-pointer"
            >
              {isPostingAttachment && uploadTotalCount > 0 && (
                <div
                  className="absolute left-0 top-0 bottom-0 bg-[#e5a400]/40 transition-all duration-300 pointer-events-none"
                  style={{ width: `${(uploadProgressCount / uploadTotalCount) * 100}%` }}
                />
              )}
              <span className="relative z-10 flex items-center justify-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5 shrink-0 text-white" />
                <span className="text-white">
                  {isPostingAttachment && uploadTotalCount > 0
                    ? `Enviando (${uploadProgressCount}/${uploadTotalCount}) ${Math.round((uploadProgressCount / uploadTotalCount) * 100)}%...`
                    : `Enviar ${selectedAttachmentFiles.length} Arquivo(s) Final(is)`}
                </span>
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Attachments List / Grid */}
      {attachments.length === 0 && !loadingAttachments ? (
        <div className="p-8 bg-surface rounded-3xl text-center space-y-2">
          <Paperclip className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-xs font-bold text-white">
            Nenhum arquivo entregue
          </p>
          <p className="text-xs text-slate-400">
            Os designers podem subir as imagens, artes finais e arquivos PSD aqui para outros usuários baixarem.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {attachments.map((att) => {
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

            const isImage =
              !isPsd &&
              !isZip &&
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

            return (
              <div
                key={att.id}
                className="bg-raised rounded-2xl p-2.5 flex flex-col justify-between gap-2.5 relative hover:bg-[#1f1f1f] transition-colors shadow-none"
              >
                {/* Top Header inside card */}
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <div
                      className={`p-1 rounded-lg text-white shrink-0 flex items-center justify-center font-semibold ${
                        isPsd
                          ? 'bg-surface text-[#38BDF8] text-xs w-6 h-6 shadow-none'
                          : isZip
                            ? 'bg-[#2A2000] text-gold w-6 h-6 shadow-none'
                            : isImage
                              ? 'bg-line-strong text-brand'
                              : 'bg-brand text-white'
                      }`}
                    >
                      {isPsd ? <span>Ps</span> : isZip ? <Archive className="w-3.5 h-3.5" /> : isImage ? <ImageIcon className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
                    </div>
                    <span className="text-[11px] font-bold text-white truncate" title={att.name}>
                      {att.name}
                    </span>
                  </div>
                </div>

                {/* Image Thumbnail / PSD Card / ZIP Card / File Representation */}
                <div className="flex-1">
                  {isPsd ? (
                    <a
                      href={viewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex flex-col items-center justify-center bg-surface rounded-xl aspect-square w-full p-3 text-center transition-all group/psd cursor-pointer shadow-none"
                      title="Clique para abrir o arquivo PSD no Google Drive"
                    >
                      <div className="w-14 h-14 rounded-2xl bg-field flex items-center justify-center shadow-none mb-2 group-hover/psd:scale-110 transition-transform">
                        <span className="text-[#38BDF8] font-semibold text-2xl tracking-tighter select-none">Ps</span>
                      </div>
                      <span className="text-[11px] font-bold text-white truncate max-w-full block select-none px-1" title={att.name}>
                        {att.name}
                      </span>
                      <span className="text-[11px] text-slate-400 font-semibold mt-1 uppercase tracking-wider bg-canvas px-2 py-0.5 rounded-md shadow-none">
                        {att.bytes ? `${(att.bytes / (1024 * 1024)).toFixed(1)} MB` : 'ARQUIVO PSD'}
                      </span>
                    </a>
                  ) : isZip ? (
                    <a
                      href={viewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex flex-col items-center justify-center bg-gradient-to-b from-[#1c1810] to-[#12100a] rounded-xl aspect-square w-full border border-[#78350F]/50 hover:border-gold/80 p-3 text-center transition-all group/zip cursor-pointer shadow-inner"
                      title="Clique para abrir/baixar o arquivo ZIP"
                    >
                      <div className="w-14 h-14 rounded-2xl bg-[#1e170a] flex items-center justify-center shadow-none mb-2 group-hover/zip:scale-110 transition-transform">
                        <Archive className="w-7 h-7 text-gold" />
                      </div>
                      <span className="text-[11px] font-bold text-amber-200 truncate max-w-full block select-none px-1" title={att.name}>
                        {att.name}
                      </span>
                      <span className="text-[11px] text-amber-400 font-semibold mt-1 uppercase tracking-wider bg-canvas px-2 py-0.5 rounded-md shadow-none">
                        {att.bytes ? `${(att.bytes / (1024 * 1024)).toFixed(1)} MB` : 'PACOTE ZIP'}
                      </span>
                    </a>
                  ) : isImage ? (
                    <div
                      onClick={() => onPreview({ name: att.name, url: previewUrl })}
                      className="relative aspect-square w-full rounded-xl overflow-hidden bg-canvas cursor-pointer group hover:opacity-95 transition-opacity"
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
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center bg-white/[0.02] rounded-xl aspect-square w-full opacity-80 group-hover:opacity-100 transition-opacity">
                      <FileText className="w-8 h-8 text-slate-500" />
                      <span className="text-[11px] text-slate-500 mt-2 font-medium tracking-wider">
                        {att.bytes ? `${(att.bytes / (1024 * 1024)).toFixed(1)} MB` : 'SEM MINIATURA'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Bottom Row of Actions */}
                <div className="flex items-center justify-end gap-1.5 pt-2 relative">
                  {/* 1. Drive Button */}
                  <a
                    href={viewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 hover:bg-white/5 text-slate-400 hover:text-white rounded-xl transition-all flex items-center justify-center cursor-pointer active:scale-95 border-transparent"
                    title="Abrir no Google Drive"
                  >
                    <ExternalLink className="w-4 h-4 stroke-[2.5]" />
                  </a>

                  {/* 2. Red Delete Button */}
                  <button aria-label="Excluir anexo"
                    type="button"
                    onClick={() => handleDeleteAttachment(att.id)}
                    disabled={deletingFileIds.includes(att.id)}
                    className="p-2 hover:bg-white/5 text-slate-400 hover:text-rose-400 rounded-xl transition-all flex items-center justify-center cursor-pointer disabled:opacity-50 active:scale-95 border-transparent"
                    title={deletingFileIds.includes(att.id) ? 'Excluindo...' : 'Excluir Arquivo'}
                  >
                    <Trash2 className="w-4 h-4 stroke-[2.5]" />
                  </button>

                  {/* 3. Three dots options menu */}
                  <div className="relative">
                    <button aria-label="Mais opções do arquivo"
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenAttachmentMenuId(openAttachmentMenuId === att.id ? null : att.id);
                      }}
                      className={`p-2 rounded-xl transition-all cursor-pointer active:scale-95 ${
                        openAttachmentMenuId === att.id
                          ? 'bg-brand text-white shadow-md'
                          : 'hover:bg-white/5 text-slate-400 hover:text-white border-transparent'
                      }`}
                      title="Mais opções do arquivo"
                    >
                      <MoreHorizontal className="w-4 h-4 stroke-[2.5]" />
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
                          className="absolute bottom-10 right-0 z-50 min-w-[170px] bg-surface border border-white/5 shadow-2xl rounded-2xl p-1.5 space-y-0.5 animate-in fade-in zoom-in-95 duration-100 backdrop-blur-md"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setOpenAttachmentMenuId(null);
                              handleRenameAttachment(att.id, att.name);
                            }}
                            className="w-full text-left px-3 py-2 text-xs font-semibold text-white hover:bg-line rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-slate-300" />
                            <span>Editar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setOpenAttachmentMenuId(null);
                              setActiveBottomTab('comments');
                              setNewCommentText((prev) => (prev ? `${prev}\n\nArquivo: ${att.name}` : `Sobre o arquivo "${att.name}": `));
                              addToast('Comentário', `Mencionando "${att.name}" na aba de detalhes.`, 'info');
                            }}
                            className="w-full text-left px-3 py-2 text-xs font-semibold text-white hover:bg-line rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-slate-300" />
                            <span>Comentário</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setOpenAttachmentMenuId(null);
                              handleDownloadSingleFile(att);
                            }}
                            className="w-full text-left px-3 py-2 text-xs font-semibold text-white hover:bg-line rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5 text-slate-300" />
                            <span>Baixar</span>
                          </button>

                          {isImage && (() => {
                            const isCover = Boolean(
                              editingTask?.coverImageUrl &&
                              (editingTask.coverImageUrl === previewUrl ||
                                editingTask.coverImageUrl === att.url ||
                                (driveFileId && editingTask.coverImageUrl.includes(driveFileId)))
                            );
                            return (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenAttachmentMenuId(null);
                                  handleToggleCoverImage(previewUrl);
                                }}
                                className="w-full text-left px-3 py-2 text-xs font-semibold text-white hover:bg-line rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer"
                              >
                                <ImageIcon className="w-3.5 h-3.5 text-slate-300" />
                                <span>{isCover ? 'Remover capa' : 'Definir capa'}</span>
                              </button>
                            );
                          })()}

                          <div className="my-1 border-t border-line" />

                          <button
                            type="button"
                            onClick={() => {
                              setOpenAttachmentMenuId(null);
                              handleDeleteAttachment(att.id);
                            }}
                            disabled={deletingFileIds.includes(att.id)}
                            className="w-full text-left px-3 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-950/40 rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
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
    </div>
  );
};
