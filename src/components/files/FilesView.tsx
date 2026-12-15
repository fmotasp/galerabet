import React, { useMemo, useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { FileImage, Download, Search, HardDrive, MoreHorizontal, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { EmptyState } from '../ui/EmptyState';
import { PageHeader, Pill } from '../ui';

// Imagem que não carregou: quadro escuro com o ícone de imagem, como no Figma
// (o antigo /placeholder-image.png não existe em public/).
const IMAGE_PLACEHOLDER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300'%3E%3Crect width='400' height='300' fill='%23181818'/%3E%3Cg transform='translate(186 136)' fill='none' stroke='%23707070' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='1' y='1' width='26' height='26' rx='4'/%3E%3Ccircle cx='9.5' cy='9.5' r='2.5'/%3E%3Cpath d='m27 18-6-6L5 27'/%3E%3C/g%3E%3C/svg%3E";

export const FilesView: React.FC = () => {
  const { registeredClients } = useApp();
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [deliveredFiles, setDeliveredFiles] = useState<any[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>('all');
  const [expandedFile, setExpandedFile] = useState<any>(null);

  // Esc fecha a visualização ampliada, como nos demais modais
  useEffect(() => {
    if (!expandedFile) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpandedFile(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expandedFile]);

  useEffect(() => {
    const fetchFiles = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('tasks')
          .select('id, title, project_name, assignee_name, created_at, attachments, cover_image_url, last_moved_at, updated_at')
          .in('status', ['in_review', 'ready_to_post', 'done']);

        if (error) throw error;

        const files: Array<{
          taskId: string;
          taskTitle: string;
          projectName: string;
          assigneeName: string;
          attachmentId: string;
          name: string;
          url: string;
          date: string;
          thumbnailUrl?: string;
          driveFileId: string | null;
          previewUrl: string | null;
          isImage: boolean;
        }> = [];

        if (data) {
          data.forEach((row: any) => {
            const taskTimestamp = row.last_moved_at 
              ? new Date(row.last_moved_at).toISOString() 
              : (row.updated_at || row.created_at || new Date().toISOString());

            let taskAttachments: any[] = [];
            if (row.attachments) {
              try {
                taskAttachments = typeof row.attachments === 'string' ? JSON.parse(row.attachments) : row.attachments;
              } catch (e) {
                console.warn('Failed to parse attachments', row.attachments);
              }
            }

            let foundImages = 0;

            if (Array.isArray(taskAttachments)) {
              taskAttachments.forEach(att => {
                if (!att || !att.name) return;
                
                const lowerName = att.name.toLowerCase();
                if (lowerName.endsWith('.psd') || lowerName.endsWith('.psb')) return;

                let driveFileId: string | null = att.driveFileId || null;
                if (!driveFileId && att.url) {
                  const matchId = att.url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
                  if (matchId) driveFileId = matchId[1];
                  else {
                    const matchFileD = att.url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
                    if (matchFileD) driveFileId = matchFileD[1];
                    else {
                      const matchD = att.url.match(/\/d\/([a-zA-Z0-9_-]+)/);
                      if (matchD) driveFileId = matchD[1];
                    }
                  }
                }

                const isImage = Boolean(
                  lowerName.match(/\.(png|jpg|jpeg|gif|webp|svg)(\?.*)?$/i) ||
                  (att.previews && att.previews.length > 0) ||
                  Boolean(att.thumbnailUrl) ||
                  Boolean(att.url?.startsWith('data:image')) ||
                  (att.mimeType && att.mimeType.startsWith('image/'))
                );
                
                if (isImage) foundImages++;

                const previewUrl =
                  att.thumbnailUrl ||
                  (att.url?.startsWith('data:image') ? att.url : null) ||
                  (driveFileId ? `https://lh3.googleusercontent.com/d/${driveFileId}` : null) ||
                  (driveFileId ? `https://drive.google.com/thumbnail?id=${driveFileId}&sz=w1000` : null) ||
                  (att.previews && att.previews.length > 0 ? att.previews[att.previews.length - 1].url : null) ||
                  att.url;

                files.push({
                  taskId: row.id,
                  taskTitle: row.title || 'Sem título',
                  projectName: row.project_name || 'Geral',
                  assigneeName: row.assignee_name || 'Não atribuído',
                  attachmentId: att.id || Math.random().toString(),
                  name: att.name,
                  url: att.url,
                  date: att.date || taskTimestamp,
                  thumbnailUrl: att.thumbnailUrl,
                  driveFileId,
                  previewUrl,
                  isImage
                });
              });
            }

            // Fallback: se não achou anexo de imagem, mas a tarefa tem uma cover_image_url salva
            if (foundImages === 0 && row.cover_image_url && !row.cover_image_url.toLowerCase().endsWith('.psd')) {
                files.push({
                  taskId: row.id,
                  taskTitle: row.title || 'Sem título',
                  projectName: row.project_name || 'Geral',
                  assigneeName: row.assignee_name || 'Não atribuído',
                  attachmentId: Math.random().toString(),
                  name: 'Capa da Tarefa',
                  url: row.cover_image_url,
                  date: taskTimestamp,
                  thumbnailUrl: row.cover_image_url,
                  driveFileId: null,
                  previewUrl: row.cover_image_url,
                  isImage: true
                });
            }
          });
        }

        // Ordenar da mais recente para a mais antiga (baseado no envio ou última movimentação)
        files.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        setDeliveredFiles(files);
      } catch (err) {
        console.error('Error fetching files:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchFiles();
  }, []);

  // Preload images silently in the background
  useEffect(() => {
    if (deliveredFiles.length > 0) {
      deliveredFiles.forEach(file => {
        if (file.isImage && file.previewUrl) {
          const img = new Image();
          img.src = file.previewUrl;
        }
      });
    }
  }, [deliveredFiles]);

  const uniqueProjects = useMemo(() => {
    const projects = new Set<string>();
    deliveredFiles.forEach(f => {
      if (f.projectName) projects.add(f.projectName);
    });
    return Array.from(projects).sort();
  }, [deliveredFiles]);

  // Filter by search and project
  const filteredFiles = useMemo(() => {
    let filtered = deliveredFiles;
    
    if (selectedProject !== 'all') {
      filtered = filtered.filter(f => f.projectName === selectedProject);
    }
    
    if (search.trim()) {
      const q = search.toLowerCase();
      filtered = filtered.filter(f => 
        f.name.toLowerCase().includes(q) ||
        f.taskTitle.toLowerCase().includes(q) ||
        f.projectName.toLowerCase().includes(q)
      );
    }
    return filtered;
  }, [deliveredFiles, search, selectedProject]);

  const fileType = (file: any) => {
    const name: string = file.name || '';
    const dot = name.lastIndexOf('.');
    if (dot > 0 && dot < name.length - 1) {
      const ext = name.slice(dot + 1).split('?')[0];
      if (ext.length <= 5) return ext.toUpperCase();
    }
    return file.isImage ? 'Imagem' : 'Arquivo';
  };

  const handleImageError = (file: any) => (e: React.SyntheticEvent<HTMLImageElement>) => {
    const target = e.target as HTMLImageElement;
    if (file.driveFileId) {
      if (!target.src.includes('lh3.googleusercontent.com')) {
        target.src = `https://lh3.googleusercontent.com/d/${file.driveFileId}`;
      } else if (!target.src.includes('drive.google.com/thumbnail')) {
        target.src = `https://drive.google.com/thumbnail?id=${file.driveFileId}&sz=w1000`;
      } else if (!target.src.includes('export=view')) {
        target.src = `https://drive.google.com/uc?export=view&id=${file.driveFileId}`;
      } else if (!target.src.startsWith('data:')) {
        target.src = IMAGE_PLACEHOLDER;
      }
    } else if (!target.src.startsWith('data:')) {
       target.src = IMAGE_PLACEHOLDER;
    }
  };

  const pillClass = (active: boolean) =>
    `flex items-center gap-1.5 shrink-0 rounded-full px-3.5 py-2 text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
      active ? 'bg-ink text-on-ink' : 'bg-surface text-white hover:bg-line'
    }`;

  return (
    <div className="flex flex-col gap-5 pb-6 animate-in fade-in duration-200">
      <PageHeader
        title="Arquivos entregues"
        subtitle="Prévias das imagens finais (estilo mosaico)."
        actions={
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-fg-muted pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar arquivo, tarefa ou projeto..."
              aria-label="Buscar arquivo"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 w-full rounded-full border border-line bg-surface pl-10 pr-14 text-[13px] text-white placeholder:text-fg-subtle focus:outline-none focus:border-brand transition-colors"
            />
            <kbd aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md bg-panel px-1.5 py-0.5 font-sans text-[10px] font-medium text-fg-muted">⌘ K</kbd>
          </div>
        }
      />

      {/* Filtros de cliente + contador */}
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button onClick={() => setSelectedProject('all')} className={pillClass(selectedProject === 'all')}>
            Todos
          </button>
          {uniqueProjects.map(proj => {
            const clientData = registeredClients?.find(c => c.name === proj || c.id === proj);
            return (
              <button key={proj} onClick={() => setSelectedProject(proj)} className={pillClass(selectedProject === proj)}>
                {clientData?.icon ? (
                  <img
                    src={clientData.icon}
                    alt={proj}
                    className="w-4 h-4 rounded-md object-contain shrink-0"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : null}
                {proj}
              </button>
            );
          })}
        </div>
        {!loading && (
          <span className="hidden sm:inline-flex shrink-0 items-center rounded-full bg-surface px-3 py-1.5 text-[13px] font-medium text-white">
            {filteredFiles.length} {filteredFiles.length === 1 ? 'arquivo' : 'arquivos'}
          </span>
        )}
      </div>

      {/* Mosaico */}
      {loading ? (
        <div className="columns-2 sm:columns-3 lg:columns-4 gap-4" aria-busy="true" aria-label="Carregando arquivos">
          {[320, 260, 380, 280, 220, 340, 260, 300].map((h, i) => (
            <div key={i} aria-hidden="true" className="mb-4 break-inside-avoid rounded-[18px] bg-surface animate-pulse" style={{ height: h }} />
          ))}
        </div>
      ) : filteredFiles.length === 0 ? (
        <div className="rounded-panel bg-surface">
          <EmptyState icon={HardDrive} title="Nenhum arquivo encontrado" description="Nenhum resultado corresponde aos filtros atuais. Tente buscar por outro termo." />
        </div>
      ) : (
        <div className="columns-2 sm:columns-3 lg:columns-4 gap-4">
          {filteredFiles.map((file, idx) => (
            <div
              key={`${file.taskId}-${file.attachmentId}-${idx}`}
              className="group mb-4 break-inside-avoid overflow-hidden rounded-[18px] bg-surface"
            >
              {/* Prévia */}
              <div className="relative cursor-pointer" onClick={() => setExpandedFile(file)}>
                {file.isImage ? (
                  <img
                    src={file.previewUrl || IMAGE_PLACEHOLDER}
                    alt={file.name || 'Arquivo'}
                    className="block w-full h-auto min-h-[100px] object-cover bg-panel"
                    onError={handleImageError(file)}
                  />
                ) : (
                  <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 bg-panel p-6">
                    <FileImage className="w-8 h-8 text-fg-subtle" />
                  </div>
                )}

                {/* Hover: título da tarefa e download rápido */}
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 p-4 text-center opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                  <span className="line-clamp-3 text-sm font-semibold text-white">
                    {file.taskTitle}
                  </span>
                  <a
                    href={file.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-brand-gradient px-3.5 py-1.5 text-[13px] font-semibold text-white hover:brightness-110 transition-all"
                  >
                    <Download className="w-4 h-4" />
                    Baixar imagem
                  </a>
                </div>
              </div>

              {/* Legenda */}
              <div className="flex items-center gap-2 px-3.5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] leading-[19px] font-medium text-white" title={file.name}>{file.name}</p>
                  <p className="truncate text-xs leading-[17px] text-fg-muted">
                    {file.projectName} · {fileType(file)}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Ver arquivo"
                  title="Ver arquivo"
                  onClick={() => setExpandedFile(file)}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-fg-muted hover:bg-line hover:text-white transition-colors cursor-pointer"
                >
                  <MoreHorizontal className="w-[18px] h-[18px]" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Visualização ampliada */}
      {expandedFile && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 sm:p-8"
          onClick={() => setExpandedFile(null)}
        >
          <div className="relative max-w-full max-h-full flex flex-col items-center">
            <button aria-label="Fechar visualização"
              className="absolute -top-12 right-0 sm:-right-12 inline-flex h-10 w-10 items-center justify-center rounded-full bg-panel text-white hover:bg-line transition-colors cursor-pointer"
              onClick={() => setExpandedFile(null)}
            >
              <X className="w-5 h-5" />
            </button>
            {expandedFile.isImage ? (
              <img
                src={expandedFile.previewUrl || expandedFile.url}
                alt={expandedFile.name}
                className="max-w-full max-h-[72vh] object-contain rounded-[18px]"
                onClick={(e) => e.stopPropagation()}
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  if (expandedFile.driveFileId && !target.src.includes('lh3.googleusercontent.com')) {
                    target.src = `https://lh3.googleusercontent.com/d/${expandedFile.driveFileId}`;
                  } else if (expandedFile.driveFileId && !target.src.includes('drive.google.com/thumbnail')) {
                    target.src = `https://drive.google.com/thumbnail?id=${expandedFile.driveFileId}&sz=w1000`;
                  } else if (expandedFile.driveFileId && !target.src.includes('export=view')) {
                    target.src = `https://drive.google.com/uc?export=view&id=${expandedFile.driveFileId}`;
                  } else {
                    target.src = IMAGE_PLACEHOLDER;
                  }
                }}
              />
            ) : (
              <div
                className="bg-surface p-12 rounded-panel flex flex-col items-center gap-4"
                onClick={(e) => e.stopPropagation()}
              >
                <FileImage className="w-16 h-16 text-fg-subtle" />
                <span className="text-sm font-semibold text-white">{expandedFile.name}</span>
              </div>
            )}
            <div
              className="mt-4 w-full max-w-[90vw] sm:max-w-xl rounded-panel bg-surface p-5 text-center"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="text-[15px] leading-[22px] font-semibold text-white">{expandedFile.taskTitle}</p>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-fg-muted">
                <Pill>{expandedFile.projectName}</Pill>
                <span>·</span>
                <span>{expandedFile.assigneeName}</span>
              </div>
              <div className="mt-5 flex justify-center w-full">
                <a
                  href={expandedFile.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-brand-gradient px-[18px] py-2.5 text-sm font-semibold text-white hover:brightness-110 transition-all"
                >
                  <Download className="w-4 h-4" />
                  Baixar arquivo original
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
