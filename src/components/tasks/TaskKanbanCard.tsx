import React, { useRef, useEffect, useState } from 'react';
import { MessageCircle, Paperclip, Copy, Flag, Clock, ListChecks } from 'lucide-react';
import { Task, Project, SpineStatusConfig } from '../../types';
import { getTaskOverdueDays, isTaskCompleted, parseTaskDueDate, wasDeliveredLate } from '../../lib/taskDateUtils';
import { TaskMembersStack } from './TaskMembersStack';
import { isArchivedStatus } from '../../lib/taskArchive';
import { listTaskBriefingFiles } from '../../lib/googleDrive';
import { useTasks } from '../../context/TasksContext';
import { buildTaskCopy, fetchTaskCopyContent } from '../../lib/taskCopy';
import { isApprovalStatus } from '../../lib/taskDelivery';

interface TaskKanbanCardProps {
  task: Task;
  projects: Project[];
  spineStatuses: SpineStatusConfig[];
  getLabelColorHex: (labelName: string, labelColor?: string) => { bg: string; text: string; border: string };
  getTaskCardBgStyle: (task: Task, projects: Project[]) => { className: string; style?: React.CSSProperties };
  isBeingDragged: boolean;
  onDragStart: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  onClick: () => void;
  onKeyboardMove?: (direction: -1 | 1) => void;
  onClone?: (task: Task) => void;
  updateTask: (id: string, updates: Partial<Task>) => Promise<void>;
  addTask: (newTaskData: Omit<Task, 'id' | 'createdAt'>) => Promise<Task>;
}

export const TaskKanbanCard: React.FC<TaskKanbanCardProps> = React.memo(({
  task,
  projects,
  spineStatuses,
  getLabelColorHex,
  getTaskCardBgStyle,
  isBeingDragged,
  onDragStart,
  onDragEnd,
  onClick,
  onKeyboardMove,
  onClone,
  updateTask,
  addTask,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);

  const [hasScanned, setHasScanned] = useState(false);

  const handleCloneTask = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();

    try {
      const content = await fetchTaskCopyContent(task.id);
      const addedTask = await addTask(buildTaskCopy(task, content));
      if (addedTask && onClone) {
        onClone(addedTask);
      }
    } catch (err) {
      console.error('Failed to clone task:', err);
    }
  };

  // Lazy loading logic
  useEffect(() => {
    if (task.coverImageUrl || hasScanned) return;

    const currentRef = cardRef.current;
    if (!currentRef) return;

    let timeoutId: NodeJS.Timeout;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            // Wait 1000ms before scanning to ensure user stopped scrolling
            timeoutId = setTimeout(() => {
              setHasScanned(true);
              observer.unobserve(currentRef);

              if (!task.coverImageUrl && task.driveFolderId) {
                listTaskBriefingFiles(task.driveFolderId, task.title)
                  .then((driveFiles) => {
                    if (driveFiles && driveFiles.length > 0) {
                      const mappedRefs = driveFiles.map((f) => ({
                        id: `ref-${f.id}`,
                        name: f.name,
                        url: `https://drive.google.com/thumbnail?id=${f.id}&sz=w1000`,
                        date: f.createdTime ? new Date(f.createdTime).toLocaleDateString('pt-BR') : 'Referência',
                        driveFileId: f.id,
                      }));

                      const prevRefs = task.referenceImages || [];
                      const map = new Map<string, any>();
                      prevRefs.forEach((r: any) => map.set(r.driveFileId || r.name || r.id, r));
                      mappedRefs.forEach((mr) => map.set(mr.driveFileId || mr.name || mr.id, mr));
                      const merged = Array.from(map.values());

                      const imgAtts = driveFiles.filter((a) =>
                        a.mimeType?.startsWith('image/') ||
                        Boolean(a.name?.match(/\.(png|jpg|jpeg|gif|webp|svg)$/i))
                      );

                      if (imgAtts.length > 0) {
                        updateTask(task.id, { referenceImages: merged });
                      } else {
                        updateTask(task.id, { referenceImages: merged });
                      }
                    }
                  })
                  .catch((e) => console.warn('Could not lazy-sync briefing files from drive:', e));
              }
            }, 1000);
          } else {
            // Cancel scan if it goes out of view before 1s
            if (timeoutId) clearTimeout(timeoutId);
          }
        });
      },
      { threshold: 0.1 }
    );

    observer.observe(currentRef);

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      if (currentRef) observer.unobserve(currentRef);
    };
  }, [task.id, task.coverImageUrl, task.driveFolderId, task.title, hasScanned, updateTask]);

  const cardTheme = getTaskCardBgStyle(task, projects);

  // Capa: imagem própria, primeiro anexo de imagem, referência ou imagem citada na descrição
  const coverSrc = (() => {
    let src = task.coverImageUrl;

    if (src) {
      const driveMatch =
        src.match(/[?&]id=([a-zA-Z0-9_-]+)/) ||
        src.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
        src.match(/\/d\/([a-zA-Z0-9_-]+)/);
      if (driveMatch && driveMatch[1] && !src.startsWith('data:')) {
        src = `https://lh3.googleusercontent.com/d/${driveMatch[1]}`;
      }
    }

    if (!src && task.attachments && task.attachments.length > 0) {
      const imgAtts = task.attachments.filter((a) =>
        a.mimeType?.startsWith('image/') ||
        Boolean(a.name?.match(/\.(png|jpg|jpeg|gif|webp|svg)$/i)) ||
        Boolean(a.url?.match(/\.(png|jpg|jpeg|gif|webp)(\?.*)?$/i)) ||
        (a.previews && a.previews.length > 0) ||
        Boolean(a.thumbnailUrl) ||
        Boolean(a.driveFileId) ||
        a.url?.includes('google.com')
      );
      if (imgAtts.length > 0) {
        const first = imgAtts[0];
        const driveMatch = first.driveFileId || first.url?.match(/[?&]id=([a-zA-Z0-9_-]+)/)?.[1] || first.url?.match(/\/file\/d\/([a-zA-Z0-9_-]+)/)?.[1] || first.url?.match(/\/d\/([a-zA-Z0-9_-]+)/)?.[1];
        if (first.thumbnailUrl) {
          src = first.thumbnailUrl;
        } else if (driveMatch) {
          src = `https://lh3.googleusercontent.com/d/${driveMatch}`;
        } else {
          src =
            first.previews && first.previews.length > 0
              ? first.previews[first.previews.length - 1].url
              : first.url;
        }
      }
    }

    if (!src && task.referenceImages && task.referenceImages.length > 0) {
      const firstRef = task.referenceImages[0];
      if (firstRef.url?.startsWith('data:')) {
        src = firstRef.url;
      } else if (firstRef.driveFileId) {
        src = `https://lh3.googleusercontent.com/d/${firstRef.driveFileId}`;
      } else {
        src = firstRef.url;
      }
    }

    if (!src && task.description) {
      const descImgMatches = task.description.match(/(?:!\[.*?\]\((https?:\/\/[^\s"']+)\)|(https?:\/\/[^\s"']+\.(?:png|jpg|jpeg|gif|webp)(?:\?[^\s"']*)?))/i);
      if (descImgMatches) {
        src = descImgMatches[1] || descImgMatches[2];
      }
    }

    return src;
  })();

  const { client, tags } = getTaskClientAndTags(task, projects);
  const badge = getTaskPriorityBadge(task);

  // Contadores do rodapé
  const cCount = (task.comments ? task.comments.length : 0) || task.commentsCount || 0;
  let aCount = (task.attachments ? task.attachments.length : 0) || task.attachmentsCount || 0;
  if (task.description) {
    const descMatches = task.description.match(/(?:!\[.*?\]\(.*?\)|https?:\/\/[^\s"']+\.(?:png|jpg|jpeg|gif|webp|svg|pdf|docx?|xlsx?|zip))/gi);
    if (descMatches && descMatches.length > aCount) {
      aCount = descMatches.length;
    }
  }

  // Progresso das subetapas (checklist)
  const checklistTotal = task.checklists?.length || 0;
  const checklistDone = task.checklists?.filter((c) => c.completed).length || 0;
  const checklistPct = checklistTotal > 0 ? Math.round((checklistDone / checklistTotal) * 100) : 0;

  return (
    <div
      ref={cardRef}
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
      role="button"
      tabIndex={0}
      aria-label={`Abrir tarefa: ${task.title}`}
      aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"
      data-task-id={task.id}
      onKeyDown={(e) => {
        // Só reage quando o foco está no próprio card (não nos botões internos, como Clonar)
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        } else if (e.altKey && onKeyboardMove && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
          e.preventDefault();
          onKeyboardMove(e.key === 'ArrowLeft' ? -1 : 1);
        }
      }}
      style={cardTheme.style}
      className={`${cardTheme.className} animate-in fade-in zoom-in-95 duration-200 rounded-[18px] p-4 flex flex-col gap-3 transition-all focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2 cursor-grab active:cursor-grabbing group relative ${
        isBeingDragged ? 'opacity-40 ring-2 ring-brand' : ''
      }`}
    >
      {/* Capa */}
      {coverSrc && (
        <div className="h-28 rounded-[14px] bg-brand-soft overflow-hidden relative">
          <img
            src={coverSrc}
            alt={task.title}
            className="w-full h-full object-cover object-center"
            onError={(e) => {
              const target = e.target as HTMLImageElement;
              const match = target.src.match(/\/d\/([a-zA-Z0-9_-]+)/) || target.src.match(/id=([a-zA-Z0-9_-]+)/);
              if (match && match[1] && !target.src.includes('thumbnail?id=')) {
                target.src = `https://drive.google.com/thumbnail?id=${match[1]}&sz=w800`;
              } else {
                target.style.display = 'none';
              }
            }}
          />
        </div>
      )}

      {/* Cliente e prioridade */}
      {(client || badge) && (
        <div className="flex items-center justify-between gap-2 min-h-[22px]">
          {client ? (
            <span className="flex items-center gap-1.5 min-w-0 text-xs text-fg-muted">
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: client.dotColor }} aria-hidden="true" />
              <span className="truncate">{client.name}</span>
            </span>
          ) : (
            <span />
          )}
          {badge && (
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium shrink-0 ${badge.className}`}>
              <Flag className="w-3 h-3" aria-hidden="true" />
              {badge.label}
            </span>
          )}
        </div>
      )}

      {/* Título */}
      <h4 className="text-sm leading-5 font-semibold text-white break-words">{task.title}</h4>

      {/* Etiquetas */}
      {tags.length > 0 && (
        <div className="flex items-center gap-1 flex-wrap">
          {tags.map((tag) => (
            <span key={tag} className="rounded-md bg-panel px-1.5 py-0.5 text-xs text-fg-muted truncate max-w-[140px]">
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Subetapas */}
      {checklistTotal > 0 && (
        <div className="flex items-center gap-2" title="Subetapas">
          <ListChecks className="w-3.5 h-3.5 text-fg-muted shrink-0" aria-hidden="true" />
          <div className="flex-1 h-1.5 rounded-full bg-panel overflow-hidden">
            <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${checklistPct}%` }} />
          </div>
          <span className="text-xs text-fg-muted tabular-nums">
            {checklistDone}/{checklistTotal}
          </span>
        </div>
      )}

      {/* Rodapé: membros, contadores e prazo */}
      <div className="flex items-center justify-between gap-2 min-h-[28px]">
        <div className="min-w-0">
          <TaskMembersStack task={task} />
        </div>

        <div className="flex items-center gap-2.5 text-xs text-fg-muted shrink-0">
          <button
            type="button"
            onClick={handleCloneTask}
            className="flex items-center hover:text-white transition-colors cursor-pointer sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
            title="Clonar Tarefa"
            aria-label="Clonar tarefa"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <span className="flex items-center gap-1" title="Arquivos / Anexos">
            <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="tabular-nums">{aCount}</span>
          </span>

          <span className="flex items-center gap-1" title="Comentários">
            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="tabular-nums">{cCount}</span>
          </span>

          <TaskDueChip task={task} />
        </div>
      </div>
    </div>
  );
});

/* ---------- Peças de apresentação compartilhadas com a Lista ---------- */

// Cores nomeadas usadas nas etiquetas antigas -> bolinha legível no fundo escuro
const NAMED_DOT_COLORS: Record<string, string> = {
  green: '#2FCB55',
  emerald: '#2FCB55',
  yellow: '#FFB903',
  amber: '#FFB903',
  orange: '#E94E18',
  red: '#FB5A7A',
  rose: '#FB5A7A',
  purple: '#A78BFA',
  violet: '#A78BFA',
  blue: '#60A5FA',
  sky: '#22D3EE',
  cyan: '#22D3EE',
  lime: '#A3E635',
  pink: '#E4007E',
  black: '#A6A7A7',
};

const resolveDotColor = (name: string, color: string | undefined, projects: Project[]): string => {
  if (color && /^#|^rgb|^hsl/i.test(color)) return color;
  const project = projects.find((p) => p.name.toLowerCase().trim() === name.toLowerCase().trim());
  if (project?.labelColor || project?.iconColor) return (project.labelColor || project.iconColor) as string;
  const named = Object.keys(NAMED_DOT_COLORS).find((k) => (color || '').toLowerCase().includes(k));
  return named ? NAMED_DOT_COLORS[named] : 'var(--color-fg-muted)';
};

/** Cliente (primeira etiqueta ou projeto) e as etiquetas restantes + categorias (canal, formato). */
export const getTaskClientAndTags = (
  task: Task,
  projects: Project[]
): { client: { name: string; dotColor: string } | null; tags: string[] } => {
  const labelItems = (task.labels || [])
    .filter((lbl) => lbl.name && lbl.name.toUpperCase().trim() !== 'PRIORIDADE')
    .map((lbl) => ({ name: lbl.name, color: lbl.color }));

  const clientItem = labelItems[0] || (task.projectName ? { name: task.projectName, color: undefined } : null);
  const client = clientItem
    ? { name: clientItem.name, dotColor: resolveDotColor(clientItem.name, clientItem.color, projects) }
    : null;

  const categories = (task.category || '')
    .split(',')
    .map((c) => c.replace(/^#/, '').trim())
    .filter(Boolean);

  const seen = new Set<string>(client ? [client.name.toLowerCase().trim()] : []);
  const tags: string[] = [];
  [...labelItems.slice(1).map((l) => l.name), ...categories].forEach((t) => {
    const key = t.toLowerCase().trim();
    if (!seen.has(key)) {
      seen.add(key);
      tags.push(t);
    }
  });

  return { client, tags };
};

/** Selo de prioridade: tarefa marcada como urgente ou com a etiqueta "Prioridade". */
export const getTaskPriorityBadge = (task: Task): { label: string; className: string } | null => {
  if (task.isFlagged) return { label: 'Urgente', className: 'bg-danger-soft text-danger' };
  const isPriority = task.labels?.some((l) => l.name === 'Prioridade' || l.id === 'priority');
  if (isPriority) return { label: 'Prioridade', className: 'bg-gold/15 text-gold' };
  return null;
};

const MONTHS_PT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "20 dez" (ou "20 dez 2027" fora do ano corrente, com withYear sempre mostra o ano). */
export const formatTaskDueDate = (dueDate: string | undefined, withYear = false): string => {
  if (!dueDate || dueDate === 'Sem prazo') return 'Sem prazo';
  const d = parseTaskDueDate(dueDate);
  if (!d) return dueDate;
  const showYear = withYear || d.getFullYear() !== new Date().getFullYear();
  return `${d.getDate()} ${MONTHS_PT[d.getMonth()]}${showYear ? ` ${d.getFullYear()}` : ''}`;
};

/** Chip de prazo: neutro, atrasado (erro suave) ou entregue. */
export const TaskDueChip: React.FC<{ task: Task }> = ({ task }) => {
  const overdueDays = getTaskOverdueDays(task);
  if (overdueDays > 0) {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full bg-danger-soft text-danger px-2 py-0.5 text-xs font-medium whitespace-nowrap"
        title={`Prazo previsto: ${task.dueDate}`}
      >
        <Clock className="w-3 h-3" aria-hidden="true" />
        Atrasada {overdueDays}d
      </span>
    );
  }
  // Arquivada mostra só o prazo, sem selo de entregue/atrasada.
  if (task.deliveredAt && (isTaskCompleted(task) || isApprovalStatus(task.status)) && !isArchivedStatus(task.status)) {
    const late = wasDeliveredLate(task);
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
          late ? 'bg-danger-soft text-danger' : 'bg-positive/15 text-positive'
        }`}
        title={`Entregue em ${task.deliveredAt}`}
      >
        <Clock className="w-3 h-3" aria-hidden="true" />
        {late ? 'Entregue c/ atraso' : 'Entregue'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-panel px-2 py-0.5 text-xs text-fg-muted whitespace-nowrap">
      <Clock className="w-3 h-3" aria-hidden="true" />
      {formatTaskDueDate(task.dueDate)}
    </span>
  );
};
