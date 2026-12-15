import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AtSign, MessageSquare, Trash2 } from 'lucide-react';
import { Avatar } from '../../../ui/Avatar';
import { Employee, TaskComment } from '../../../../types';
import { filterMentionCandidates, getActiveMentionQuery, splitMentions } from '../../../../lib/mentions';
import { linkifyText } from '../../../../lib/linkify';
import { cargoLabel, resolveCargo } from '../../../../lib/roles';

// "há 2 h", "há 20 min"… como no Figma; a data completa fica no title
function formatCommentTime(date?: string): { label: string; full: string } {
  if (!date) return { label: '', full: '' };
  const fallback = date.includes('T') ? date.split('T')[0].split('-').reverse().join('/') : date;
  const d = new Date(date);
  if (!date.includes('T') || isNaN(d.getTime())) return { label: fallback, full: fallback };
  const full = `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 0) return { label: fallback, full };
  if (mins < 1) return { label: 'agora', full };
  if (mins < 60) return { label: `há ${mins} min`, full };
  const hours = Math.floor(mins / 60);
  if (hours < 24) return { label: `há ${hours} h`, full };
  const days = Math.floor(hours / 24);
  if (days === 1) return { label: 'ontem', full };
  if (days < 7) return { label: `há ${days} dias`, full };
  return { label: fallback, full };
}

const GRADIENT_AVATAR =
  '[&>div]:![background-image:linear-gradient(135deg,var(--color-brand-alt)_0%,var(--color-brand)_100%)] [&>div]:!border-0';

export const TaskCommentsSection: React.FC<{
  comments: TaskComment[];
  newCommentText: string;
  setNewCommentText: React.Dispatch<React.SetStateAction<string>>;
  isPostingComment: boolean;
  onAddComment: (e?: React.FormEvent | React.MouseEvent | React.KeyboardEvent) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  currentUser: any;
  employees?: Employee[];
}> = ({
  comments,
  newCommentText,
  setNewCommentText,
  isPostingComment,
  onAddComment,
  onDeleteComment,
  currentUser,
  employees = [],
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [mention, setMention] = useState<{ query: string; start: number } | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const mentionPeople = useMemo(
    () => employees.filter((e) => e.name && e.name.trim()).map((e) => ({ id: e.id, name: e.name.trim(), avatarUrl: e.avatarUrl, initials: e.initials, role: cargoLabel(resolveCargo(e)) })),
    [employees]
  );
  const suggestions = useMemo(
    () => (mention ? filterMentionCandidates(mentionPeople, mention.query) : []),
    [mention, mentionPeople]
  );

  const updateMentionState = (text: string, caret: number) => {
    const active = getActiveMentionQuery(text, caret);
    setMention(active);
    setActiveIndex(0);
  };

  const insertMention = (name: string) => {
    if (!mention) return;
    const el = textareaRef.current;
    const caret = el?.selectionStart ?? newCommentText.length;
    const before = newCommentText.slice(0, mention.start);
    const after = newCommentText.slice(caret);
    const inserted = `@${name} `;
    const next = `${before}${inserted}${after}`;
    setNewCommentText(next);
    setMention(null);
    requestAnimationFrame(() => {
      if (!el) return;
      const pos = before.length + inserted.length;
      el.focus();
      el.setSelectionRange(pos, pos);
    });
  };

  const openMentionPicker = () => {
    const el = textareaRef.current;
    const caret = el?.selectionStart ?? newCommentText.length;
    const needsSpace = caret > 0 && !/\s/.test(newCommentText[caret - 1]);
    const next = `${newCommentText.slice(0, caret)}${needsSpace ? ' ' : ''}@${newCommentText.slice(caret)}`;
    const atPos = caret + (needsSpace ? 1 : 0);
    setNewCommentText(next);
    setMention({ query: '', start: atPos });
    setActiveIndex(0);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(atPos + 1, atPos + 1);
    });
  };

  // O campo cresce com o texto (até ~5 linhas) e volta a uma linha depois de enviar
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [newCommentText]);

  const findEmployee = (name?: string) => {
    const n = (name || '').toLowerCase().trim();
    if (!n) return undefined;
    return employees.find((e) => (e.name || '').toLowerCase().trim() === n);
  };

  const renderCommentText = (text: string) =>
    splitMentions(text, mentionPeople).map((part, i) => {
      if (part.type === 'mention') {
        return (
          <span key={i} className="text-brand font-semibold">
            {part.value}
          </span>
        );
      }
      return <React.Fragment key={i}>{linkifyText(part.value, 'text-brand hover:underline font-semibold')}</React.Fragment>;
    });

  return (
    <div className="relative z-0 flex flex-col gap-4 min-w-0">
      {/* Comments Feed */}
      {comments.length === 0 ? (
        <div className="py-6 text-center flex flex-col items-center justify-center gap-2 text-fg-subtle">
          <MessageSquare className="w-5 h-5 opacity-60" />
          <span className="text-[13px] font-medium">Nenhum comentário nesta demanda ainda.</span>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {(() => {
              const sortedComments = [...comments].sort((a, b) => {
                const timeA = a.date ? new Date(a.date).getTime() : 0;
                const timeB = b.date ? new Date(b.date).getTime() : 0;
                if (!isNaN(timeA) && !isNaN(timeB) && timeA > 0 && timeB > 0 && timeA !== timeB) {
                  // Conversa em ordem: mais antigo em cima, o mais novo perto do campo de escrever
                  return timeA - timeB;
                }
                return 0;
              });

              return sortedComments.map((comment) => {
                const canDelete =
                  currentUser?.role === 'admin' ||
                  (currentUser?.name &&
                    (comment.authorName?.toLowerCase().trim() === currentUser.name.toLowerCase().trim() ||
                      comment.authorName?.toLowerCase().includes(currentUser.name.toLowerCase().trim()) ||
                      currentUser.name.toLowerCase().includes(comment.authorName?.toLowerCase().trim() || '')));

                const author = findEmployee(comment.authorName);
                const time = formatCommentTime(comment.date);

                return (
                  <div key={comment.id} className="group flex items-start gap-3">
                    <Avatar
                      src={author?.avatarUrl}
                      name={comment.authorName}
                      alt={comment.authorName}
                      size="md"
                      className={`!w-8 !h-8 mt-0.5 ${GRADIENT_AVATAR}`}
                    />
                    <div className="flex-1 min-w-0 rounded-2xl bg-panel px-3.5 py-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-semibold text-white truncate">{comment.authorName}</span>
                        <span className="text-xs text-fg-subtle shrink-0" title={time.full}>
                          {time.label}
                        </span>
                        {canDelete && (
                          <button aria-label="Excluir este comentário"
                            type="button"
                            onClick={() => onDeleteComment(comment.id)}
                            className="ml-auto p-1 rounded-md text-fg-subtle hover:text-danger hover:bg-danger-soft transition-all cursor-pointer opacity-0 group-hover:opacity-100 focus:opacity-100"
                            title="Excluir este comentário"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1 text-sm leading-[21px] text-white whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                        {renderCommentText(comment.text)}
                      </p>
                    </div>
                  </div>
                );
              });
            })()}
        </div>
      )}

      {/* New Comment Form */}
      <div className="relative flex flex-col rounded-2xl bg-canvas border !border-line-strong focus-within:!border-brand transition-colors">
        <div className="relative min-w-0 px-3.5 pt-1">
          <textarea
            id="task-comment-input"
            ref={textareaRef}
            rows={2}
            placeholder="Escreva um comentário… use @ para mencionar alguém"
            value={newCommentText}
            aria-label="Escreva um comentário"
            aria-autocomplete="list"
            aria-expanded={suggestions.length > 0}
            aria-controls="comment-mention-list"
            onChange={(e) => {
              setNewCommentText(e.target.value);
              updateMentionState(e.target.value, e.target.selectionStart ?? e.target.value.length);
            }}
            onClick={(e) => updateMentionState(newCommentText, e.currentTarget.selectionStart ?? 0)}
            onBlur={() => setTimeout(() => setMention(null), 150)}
            onKeyDown={(e) => {
              if (suggestions.length > 0) {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setActiveIndex((i) => (i + 1) % suggestions.length);
                  return;
                }
                if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setActiveIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
                  return;
                }
                if (e.key === 'Enter' || e.key === 'Tab') {
                  e.preventDefault();
                  e.stopPropagation();
                  insertMention(suggestions[activeIndex]?.name || suggestions[0].name);
                  return;
                }
                if (e.key === 'Escape') {
                  // Fecha só a lista de menções, não a tarefa
                  e.preventDefault();
                  e.stopPropagation();
                  e.nativeEvent.stopImmediatePropagation();
                  setMention(null);
                  return;
                }
              }
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                e.stopPropagation();
                onAddComment(e);
              }
            }}
            className="block w-full resize-none bg-transparent py-2.5 text-sm leading-[21px] text-white placeholder:text-fg-subtle focus:outline-none focus:!border-0 focus:!shadow-none custom-scrollbar"
          />

          {suggestions.length > 0 && (
            <ul
              id="comment-mention-list"
              role="listbox"
              aria-label="Mencionar pessoa"
              className="absolute left-0 bottom-full mb-2 z-30 w-full max-w-xs bg-surface border border-line rounded-xl shadow-2xl overflow-hidden py-1"
            >
              {suggestions.map((p, i) => (
                <li key={p.id} role="option" aria-selected={i === activeIndex}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      insertMention(p.name);
                    }}
                    onMouseEnter={() => setActiveIndex(i)}
                    className={`w-full flex items-center gap-2 px-3 py-2 text-left text-[13px] transition-colors cursor-pointer ${
                      i === activeIndex ? 'bg-panel text-white' : 'text-fg-muted'
                    }`}
                  >
                    {p.avatarUrl ? (
                      <img src={p.avatarUrl} alt="" className="w-6 h-6 rounded-full object-cover shrink-0" />
                    ) : (
                      <span className="w-6 h-6 rounded-full bg-brand-gradient text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                        {p.initials || p.name.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block font-semibold truncate">{p.name}</span>
                      {p.role && <span className="block text-[11px] text-fg-subtle truncate">{p.role}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 px-2 pb-2">
          <div className="flex items-center gap-1">
            <Avatar
              src={currentUser?.avatarUrl}
              name={currentUser?.name}
              alt={currentUser?.name || 'Você'}
              size="sm"
              className={`!w-6 !h-6 mx-1 ${GRADIENT_AVATAR} [&>div]:!text-[10px]`}
            />
            <button
              type="button"
              onClick={openMentionPicker}
              aria-label="Mencionar alguém"
              title="Mencionar alguém (@)"
              className="w-8 h-8 shrink-0 rounded-full text-fg-muted hover:text-brand hover:bg-surface transition-colors flex items-center justify-center cursor-pointer"
            >
              <AtSign className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            disabled={isPostingComment || !newCommentText.trim()}
            onClick={onAddComment}
            className="h-9 px-5 shrink-0 rounded-full bg-brand-gradient text-white text-sm font-semibold transition-all hover:opacity-95 active:scale-95 disabled:opacity-50 disabled:active:scale-100 cursor-pointer disabled:cursor-not-allowed"
          >
            {isPostingComment ? 'Enviando...' : 'Enviar'}
          </button>
        </div>
      </div>
    </div>
  );
};
