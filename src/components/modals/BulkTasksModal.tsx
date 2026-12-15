import React, { useCallback, useRef, useState } from 'react';
import { CloudUpload, List, Loader2, ChevronDown, CheckCircle2, AlertTriangle, Search, Check, Undo2, Plus, X } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useApp } from '../../context/AppContext';
import { confirmDialog } from '../../lib/dialogs';
import { isDesignerOrVideomaker } from '../../lib/taskUtils';
import type { Task } from '../../types';
import {
  ParsedBriefing,
  extractTextFromDocx,
  fetchGoogleDocText,
  normalizeDocText,
  parseBriefing,
} from '../../lib/briefingDoc';

type SourceTab = 'file' | 'link';
type Step = 'document' | 'settings' | 'result';

const STEPS: { id: Step; label: string }[] = [
  { id: 'document', label: 'Documento' },
  { id: 'settings', label: 'Clientes e prazo' },
  { id: 'result', label: 'Resultado' },
];

// Figma · Tarefas em massa: rótulo 13, campo rounded-xl bg-canvas, botões de rodapé rounded-[14px]
const labelCls = 'block text-[13px] leading-[19px] font-medium text-white mb-2';
const fieldCls =
  'w-full !bg-canvas !border !border-transparent focus:!border-brand rounded-xl px-3.5 py-3 text-sm font-medium text-white placeholder:text-fg-subtle transition-colors';
const ghostBtnCls =
  'inline-flex items-center gap-2 px-5 py-3 rounded-[14px] text-sm font-semibold text-white hover:bg-surface transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const primaryBtnCls =
  'inline-flex items-center gap-2 px-5 py-3 rounded-[14px] bg-brand-gradient text-white text-sm font-semibold hover:brightness-110 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

const norm = (v: string) => v.toLowerCase().replace(/\s+/g, ' ').trim();

/** "2026-10-20T18:00" (campo datetime-local) -> "20/10/2026 18:00", o mesmo formato do prazo da tarefa. */
const toDueDate = (value: string): string => {
  const [date, time] = value.split('T');
  const [y, m, d] = (date || '').split('-');
  return y && m && d ? `${d}/${m}/${y}${time ? ` ${time}` : ''}` : '';
};

/** Tarefas em massa: lê um documento (arquivo .docx ou link do Google Docs) e mostra as demandas encontradas. */
export const BulkTasksModal: React.FC = () => {
  const {
    isBulkTasksModalOpen,
    setIsBulkTasksModalOpen,
    projects,
    tasks,
    employees,
    spineStatuses,
    currentSprint,
    addTasksBulk,
    deleteTasksBulk,
    addToast,
  } = useApp();

  const [step, setStep] = useState<Step>('document');
  const [selectedClientIds, setSelectedClientIds] = useState<string[]>([]);
  const [clientSearch, setClientSearch] = useState('');
  const [dueValue, setDueValue] = useState('');
  const [statusId, setStatusId] = useState('');
  const [testOnly, setTestOnly] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [outcome, setOutcome] = useState<{ createdIds: string[]; failed: number; skipped: number } | null>(null);
  const [isUndoing, setIsUndoing] = useState(false);

  // Responsáveis por faixa de demandas (ex.: 1 a 50 -> Designer X)
  interface AssignRange {
    id: number;
    from: string;
    to: string;
    employeeId: string;
  }
  const [ranges, setRanges] = useState<AssignRange[]>([{ id: 1, from: '', to: '', employeeId: '' }]);
  const nextRangeId = useRef(2);

  const [tab, setTab] = useState<SourceTab>('file');
  const [link, setLink] = useState('');
  const [isReading, setIsReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sourceName, setSourceName] = useState('');
  const [briefing, setBriefing] = useState<ParsedBriefing | null>(null);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reset = useCallback(() => {
    setLink('');
    setError(null);
    setBriefing(null);
    setSourceName('');
    setExpanded(null);
  }, []);

  const resetAll = () => {
    reset();
    setStep('document');
    setSelectedClientIds([]);
    setClientSearch('');
    setDueValue('');
    setStatusId('');
    setTestOnly(false);
    setRanges([{ id: 1, from: '', to: '', employeeId: '' }]);
    nextRangeId.current = 2;
    setProgress({ done: 0, total: 0 });
    setOutcome(null);
  };

  const close = () => {
    if (isCreating || isUndoing) return;
    setIsBulkTasksModalOpen(false);
    resetAll();
  };

  // Coluna inicial padrão: "Novos Pedidos" se existir; senão a primeira do quadro
  const effectiveStatusId =
    statusId || spineStatuses.find((s) => s.id === 'novos_pedidos')?.id || spineStatuses[0]?.id || 'backlog';

  const selectedClients = projects.filter((p) => selectedClientIds.includes(p.id));
  const category = selectedClients.map((c) => c.name).join(', ');

  // Demandas que já existem (mesmo título e mesmos clientes) não são criadas de novo
  const existingKeys = new Set(tasks.map((t) => `${norm(t.title)}|${norm(t.category || '')}`));
  const toCreate = (briefing?.demandas ?? []).filter((d) => !existingKeys.has(`${norm(d.title)}|${norm(category)}`));
  const skipped = (briefing?.demandas.length ?? 0) - toCreate.length;
  const batch = testOnly ? toCreate.slice(0, 2) : toCreate;

  const creatives = employees.filter((e) => isDesignerOrVideomaker(e)).sort((a, b) => a.name.localeCompare(b.name));

  // Faixas: linhas totalmente vazias são ignoradas; as demais precisam estar completas e sem sobreposição
  const rangeStates = ranges.map((r) => {
    const from = Number(r.from);
    const to = Number(r.to);
    const touched = r.from !== '' || r.to !== '' || r.employeeId !== '';
    const complete = r.from !== '' && r.to !== '' && r.employeeId !== '' && Number.isFinite(from) && Number.isFinite(to);
    let error = '';
    if (touched && !complete) error = 'Preencha os dois números e escolha o responsável.';
    else if (complete && from > to) error = 'O primeiro número não pode ser maior que o segundo.';
    return { ...r, from, to, touched, complete, error };
  });
  const validRanges = rangeStates.filter((r) => r.complete && !r.error);
  const overlapError = validRanges.some((a, i) => validRanges.some((b, j) => i < j && a.from <= b.to && b.from <= a.to))
    ? 'Há faixas que se sobrepõem: uma demanda só pode ter um responsável.'
    : '';
  const rangesInvalid = rangeStates.some((r) => !!r.error) || !!overlapError;
  const assigneeFor = (num: number) => {
    const r = validRanges.find((x) => num >= x.from && num <= x.to);
    return r ? employees.find((e) => e.id === r.employeeId) : undefined;
  };
  const assignedCount = batch.filter((d) => assigneeFor(d.number)).length;

  const canCreate = selectedClients.length > 0 && !!toDueDate(dueValue) && batch.length > 0 && !rangesInvalid;

  const createTasks = async () => {
    if (!briefing || !canCreate) return;
    const dueDate = toDueDate(dueValue);
    const ok = await confirmDialog({
      title: testOnly ? 'Criar tarefas de teste' : 'Criar tarefas em massa',
      message: `${batch.length} ${batch.length === 1 ? 'tarefa será criada' : 'tarefas serão criadas'} para ${category}, com prazo ${dueDate}${assignedCount > 0 ? `, ${assignedCount} com responsável` : ''}.${skipped > 0 ? ` ${skipped} já existente(s) serão ignoradas.` : ''}`,
      confirmLabel: `Criar ${batch.length}`,
    });
    if (!ok) return;

    const labels = selectedClients.map((c) => ({
      id: c.labelId || `lbl-${c.id}`,
      name: c.name,
      color: c.labelColor || '#E4007E',
    }));
    // Mesmo formato que a janela de tarefa grava (clientes como etiquetas, 1º cliente como projeto)
    const list = batch.map((d): Omit<Task, 'id' | 'createdAt'> => {
      const owner = assigneeFor(d.number);
      return {
          title: d.title,
          description: d.description,
          category,
          projectId: selectedClients[0].name,
          projectName: selectedClients[0].name,
          sprintId: currentSprint?.id || 'sprint-1',
          dueDate,
          deliveredAt: '',
          status: effectiveStatusId,
          points: 1,
          isFlagged: false,
          labels,
          referenceImages: [],
          attachments: [],
          comments: [],
          checklists: [],
          members: owner ? [{ id: owner.id, name: owner.name, initials: owner.initials, avatarUrl: owner.avatarUrl }] : [],
          assigneeId: owner?.id || 'unassigned',
          assigneeName: owner?.name || 'Sem membro',
          assigneeInitials: owner?.initials || 'SM',
        } as unknown as Omit<Task, 'id' | 'createdAt'>;
    });

    setIsCreating(true);
    setProgress({ done: 0, total: list.length });
    try {
      const { createdIds, failed } = await addTasksBulk(list, (done, total) => setProgress({ done, total }));
      setOutcome({ createdIds, failed, skipped });
      setStep('result');
      if (createdIds.length > 0) addToast('Tarefas criadas', `${createdIds.length} tarefas adicionadas ao quadro.`, 'success');
    } finally {
      setIsCreating(false);
    }
  };

  const undoImport = async () => {
    if (!outcome || outcome.createdIds.length === 0) return;
    const ok = await confirmDialog({
      title: 'Desfazer importação',
      message: `Excluir as ${outcome.createdIds.length} tarefas criadas agora? Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir tarefas',
      tone: 'danger',
    });
    if (!ok) return;
    setIsUndoing(true);
    try {
      await deleteTasksBulk(outcome.createdIds);
      addToast('Importação desfeita', `${outcome.createdIds.length} tarefas excluídas.`, 'info');
      setOutcome({ ...outcome, createdIds: [] });
    } finally {
      setIsUndoing(false);
    }
  };

  const visibleClients = projects.filter((p) => norm(p.name).includes(norm(clientSearch)));

  const applyText = (text: string, name: string) => {
    const parsed = parseBriefing(text);
    if (parsed.demandas.length === 0) {
      setBriefing(null);
      setError('Não encontrei nenhuma demanda neste documento. Cada demanda precisa começar com "DEMANDA 001  |  CÓDIGO  ·  Categoria  ·  Jogo".');
      return;
    }
    setBriefing(parsed);
    setSourceName(name);
    setExpanded(null);
  };

  const readFile = async (file: File) => {
    setError(null);
    setBriefing(null);
    setIsReading(true);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.docx')) {
        applyText(await extractTextFromDocx(await file.arrayBuffer()), file.name);
      } else if (lower.endsWith('.txt')) {
        applyText(normalizeDocText(await file.text()), file.name);
      } else {
        throw new Error('Formato não suportado. Envie um arquivo .docx (Word) ou .txt.');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível ler o arquivo.');
    } finally {
      setIsReading(false);
    }
  };

  const readLink = async () => {
    setError(null);
    setBriefing(null);
    setIsReading(true);
    try {
      applyText(await fetchGoogleDocText(link.trim()), 'Google Docs');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível ler o link.');
    } finally {
      setIsReading(false);
    }
  };

  const byCategory = briefing
    ? Object.entries(
        briefing.demandas.reduce<Record<string, number>>((acc, d) => {
          acc[d.category || 'Sem categoria'] = (acc[d.category || 'Sem categoria'] || 0) + 1;
          return acc;
        }, {})
      )
    : [];
  const totalVariations = briefing?.demandas.reduce((sum, d) => sum + d.variations, 0) ?? 0;

  const currentStepIdx = STEPS.findIndex((x) => x.id === step);

  const footer = (
    <>
      <span className="text-xs leading-[17px] text-fg-muted">
        Etapa {currentStepIdx + 1} de {STEPS.length}
      </span>
      <div className="flex items-center gap-3">
        {step === 'document' && (
          <>
            <button type="button" onClick={close} className={ghostBtnCls}>
              Cancelar
            </button>
            <button type="button" onClick={() => setStep('settings')} disabled={!briefing} className={primaryBtnCls}>
              Continuar
            </button>
          </>
        )}
        {step === 'settings' && (
          <>
            <button type="button" onClick={() => setStep('document')} disabled={isCreating} className={ghostBtnCls}>
              Voltar
            </button>
            <button type="button" onClick={createTasks} disabled={!canCreate || isCreating} className={primaryBtnCls}>
              {batch.length > 0 ? `Criar ${batch.length} ${batch.length === 1 ? 'tarefa' : 'tarefas'}` : 'Criar tarefas'}
            </button>
          </>
        )}
        {step === 'result' && (
          <>
            <button
              type="button"
              onClick={undoImport}
              disabled={!outcome || outcome.createdIds.length === 0 || isUndoing}
              className={`${ghostBtnCls} !text-danger hover:!bg-danger-soft`}
            >
              {isUndoing ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Undo2 className="w-4 h-4" aria-hidden="true" />}
              Desfazer importação
            </button>
            <button type="button" onClick={close} className={primaryBtnCls}>
              Concluir
            </button>
          </>
        )}
      </div>
    </>
  );

  return (
    <Modal
      isOpen={isBulkTasksModalOpen}
      onClose={close}
      title="Tarefas em massa"
      description="Cria várias demandas de uma vez a partir de um documento."
      icon={<List />}
      size="2xl"
      className="sm:max-w-[760px]"
      footer={footer}
    >
      {/* Etapas */}
      <ol className="flex items-center gap-3 mb-6" aria-label="Etapas">
        {STEPS.map((st, idx) => {
          const state = idx < currentStepIdx ? 'done' : idx === currentStepIdx ? 'current' : 'todo';
          return (
            <li key={st.id} aria-current={state === 'current' ? 'step' : undefined} className="flex items-center gap-3 min-w-0">
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-[26px] h-[26px] rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${
                    state === 'todo' ? 'bg-panel text-fg-muted' : 'bg-brand-gradient text-white'
                  }`}
                >
                  {state === 'done' ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : idx + 1}
                </span>
                <span className={`text-[13px] leading-[19px] font-medium truncate ${state === 'current' ? 'text-white' : 'text-fg-muted'}`}>
                  {st.label}
                </span>
              </span>
              {idx < STEPS.length - 1 && <span className="w-10 sm:w-20 h-px bg-line-strong shrink-0" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>

      {step === 'document' && (
        <>
        {/* Origem do documento */}
        <p className={labelCls}>Origem do documento</p>
        <div role="tablist" aria-label="Origem do documento" className="inline-flex p-1 bg-canvas rounded-[14px] mb-5">
          {([
            { id: 'file', label: 'Arquivo' },
            { id: 'link', label: 'Google Docs' },
          ] as const).map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => {
                setTab(id);
                reset();
              }}
              className={`px-4 py-2 rounded-[10px] text-[13px] leading-[19px] font-medium transition-colors cursor-pointer ${
                tab === id ? 'bg-surface text-white' : 'text-fg-muted hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'file' ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) readFile(file);
            }}
            className={`rounded-[18px] border border-dashed px-6 py-7 text-center transition-colors ${
              isDragging ? '!border-brand bg-brand-soft' : 'border-line-strong bg-canvas'
            }`}
          >
            <div className="w-11 h-11 rounded-[14px] bg-brand-gradient text-white flex items-center justify-center mx-auto mb-3">
              <CloudUpload className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-sm leading-[21px] text-white font-semibold">Arraste o documento aqui</p>
            <p className="text-[13px] leading-[19px] font-medium text-fg-muted mt-1">Word (.docx) ou texto (.txt)</p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 px-5 py-2.5 rounded-full border border-line-strong text-sm font-semibold text-white hover:bg-panel transition-colors cursor-pointer"
            >
              Escolher arquivo
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".docx,.txt"
              className="sr-only"
              aria-label="Escolher arquivo do documento"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) readFile(file);
                e.target.value = '';
              }}
            />
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (link.trim()) readLink();
            }}
          >
            <label htmlFor="bulk-doc-link" className={labelCls}>
              Link do Google Docs
            </label>
            <div className="flex gap-2">
              <input
                id="bulk-doc-link"
                type="url"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://docs.google.com/document/d/..."
                className={`${fieldCls} flex-1 min-w-0`}
              />
              <button type="submit" disabled={!link.trim() || isReading} className={`${primaryBtnCls} shrink-0`}>
                Ler documento
              </button>
            </div>
            <p className="text-xs leading-[17px] text-fg-muted mt-2">O documento precisa estar compartilhado como "qualquer pessoa com o link".</p>
          </form>
        )}

        {isReading && (
          <div role="status" className="flex items-center gap-2 mt-4 text-sm text-fg-muted">
            <Loader2 className="w-4 h-4 animate-spin text-brand" aria-hidden="true" /> Lendo o documento...
          </div>
        )}

        {error && (
          <div role="alert" className="flex items-start gap-2.5 mt-4 p-3.5 rounded-xl bg-danger-soft text-[13px] font-medium text-danger">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" /> {error}
          </div>
        )}

        {/* Resultado da leitura */}
        {briefing && (
          <div className="mt-5 space-y-3">
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-panel">
              <CheckCircle2 className="w-4 h-4 mt-0.5 text-positive shrink-0" aria-hidden="true" />
              <div className="text-sm min-w-0">
                <p className="text-white font-semibold">
                  {briefing.demandas.length} {briefing.demandas.length === 1 ? 'demanda encontrada' : 'demandas encontradas'} · {totalVariations} versões de comunicação
                </p>
                <p className="text-xs text-fg-muted mt-0.5 break-words">
                  {[sourceName, briefing.house, briefing.campaign].filter(Boolean).join(' · ')}
                </p>
                <p className="text-xs text-fg-muted mt-1">{byCategory.map(([name, count]) => `${name}: ${count}`).join(' · ')}</p>
              </div>
            </div>

            <ul className="max-h-72 overflow-y-auto custom-scrollbar divide-y divide-line rounded-[18px] bg-canvas">
              {briefing.demandas.map((d) => (
                <li key={d.number}>
                  <button
                    type="button"
                    onClick={() => setExpanded(expanded === d.number ? null : d.number)}
                    aria-expanded={expanded === d.number}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-panel transition-colors cursor-pointer"
                  >
                    <span className="text-sm text-white font-medium truncate">{d.title.replace(/\s{2,}/g, '  ')}</span>
                    <span className="flex items-center gap-2 shrink-0 text-xs text-fg-muted">
                      {d.variations} {d.variations === 1 ? 'versão' : 'versões'}
                      <ChevronDown className={`w-4 h-4 transition-transform ${expanded === d.number ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </span>
                  </button>
                  {expanded === d.number && (
                    <pre className="px-4 pb-3 text-xs text-fg-muted whitespace-pre-wrap font-sans leading-relaxed">{d.description}</pre>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        </>
      )}

      {step === 'settings' && briefing && (
        <div className="space-y-5">
          {/* Clientes */}
          <fieldset>
            <legend className="text-[13px] leading-[19px] font-medium text-white mb-2">
              Clientes <span className="text-danger">*</span>
              <span className="text-xs text-fg-muted font-normal"> — escolha um ou mais; valem para todas as tarefas</span>
            </legend>
            <div className="relative mb-3">
              <Search className="w-[18px] h-[18px] text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder="Buscar cliente"
                aria-label="Buscar cliente"
                className={`${fieldCls} !py-2.5 pl-10`}
              />
            </div>
            <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto custom-scrollbar">
              {visibleClients.length === 0 && <p className="text-xs text-fg-muted py-2">Nenhum cliente encontrado.</p>}
              {visibleClients.map((c) => {
                const active = selectedClientIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="checkbox"
                    aria-checked={active}
                    onClick={() =>
                      setSelectedClientIds((prev) => (prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]))
                    }
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] leading-[19px] font-medium border transition-colors cursor-pointer ${
                      active ? 'bg-brand-gradient text-white border-transparent' : 'bg-canvas text-white border-line hover:border-line-hover'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                    {c.name}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 gap-y-5">
            {/* Prazo */}
            <div>
              <label htmlFor="bulk-due" className={labelCls}>
                Prazo previsto <span className="text-danger">*</span>
              </label>
              <input
                id="bulk-due"
                type="datetime-local"
                value={dueValue}
                onChange={(e) => setDueValue(e.target.value)}
                style={{ colorScheme: 'dark' }}
                className={`${fieldCls} tabular-nums`}
              />
            </div>
            {/* Coluna */}
            <div>
              <label htmlFor="bulk-status" className={labelCls}>
                Coluna inicial
              </label>
              <div className="relative">
                <select
                  id="bulk-status"
                  value={effectiveStatusId}
                  onChange={(e) => setStatusId(e.target.value)}
                  className={`${fieldCls} appearance-none pr-10 cursor-pointer`}
                >
                  {spineStatuses.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-5 h-5 text-white absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              </div>
            </div>
          </div>

          {/* Responsáveis por faixa de demandas */}
          <fieldset>
            <legend className="text-[13px] leading-[19px] font-medium text-white mb-2">
              Responsáveis por faixa
              <span className="text-xs text-fg-muted font-normal"> — opcional; use o número da demanda (de {briefing.demandas[0]?.number} a {briefing.demandas[briefing.demandas.length - 1]?.number})</span>
            </legend>
            <div className="space-y-2">
              {rangeStates.map((r, idx) => {
                const covered = r.complete && !r.error ? batch.filter((d) => d.number >= r.from && d.number <= r.to).length : null;
                return (
                  <div key={r.id}>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        inputMode="numeric"
                        value={r.from}
                        onChange={(e) => setRanges((prev) => prev.map((x) => (x.id === r.id ? { ...x, from: e.target.value } : x)))}
                        aria-label={`Faixa ${idx + 1}: primeira demanda`}
                        placeholder="De"
                        className={`${fieldCls} !w-20 tabular-nums`}
                      />
                      <span className="text-xs text-fg-muted">a</span>
                      <input
                        type="number"
                        min={1}
                        inputMode="numeric"
                        value={r.to}
                        onChange={(e) => setRanges((prev) => prev.map((x) => (x.id === r.id ? { ...x, to: e.target.value } : x)))}
                        aria-label={`Faixa ${idx + 1}: última demanda`}
                        placeholder="Até"
                        className={`${fieldCls} !w-20 tabular-nums`}
                      />
                      <span className="text-xs text-fg-muted">→</span>
                      <div className="relative flex-1 min-w-[160px]">
                        <select
                          value={r.employeeId}
                          onChange={(e) => setRanges((prev) => prev.map((x) => (x.id === r.id ? { ...x, employeeId: e.target.value } : x)))}
                          aria-label={`Faixa ${idx + 1}: designer ou videomaker`}
                          className={`${fieldCls} appearance-none pr-10 cursor-pointer`}
                        >
                          <option value="">Designer / Videomaker</option>
                          {creatives.map((e) => (
                            <option key={e.id} value={e.id}>
                              {e.name}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-5 h-5 text-white absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                      </div>
                      {covered !== null && <span className="text-xs text-fg-muted tabular-nums">{covered} {covered === 1 ? 'demanda' : 'demandas'}</span>}
                      {ranges.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setRanges((prev) => prev.filter((x) => x.id !== r.id))}
                          aria-label={`Remover faixa ${idx + 1}`}
                          className="w-9 h-9 inline-flex items-center justify-center text-fg-muted hover:text-white rounded-full hover:bg-panel transition-colors cursor-pointer"
                        >
                          <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    {r.error && <p role="alert" className="text-xs text-danger mt-1">{r.error}</p>}
                  </div>
                );
              })}
              {overlapError && <p role="alert" className="text-xs text-danger">{overlapError}</p>}
              <button
                type="button"
                onClick={() => setRanges((prev) => [...prev, { id: nextRangeId.current++, from: '', to: '', employeeId: '' }])}
                className="inline-flex items-center gap-2 px-4 py-2 -ml-1 rounded-full text-[13px] font-semibold text-white hover:bg-panel transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" /> Adicionar faixa
              </button>
            </div>
          </fieldset>

          {/* Resumo */}
          <div className="p-4 rounded-[18px] bg-canvas text-sm space-y-1">
            <p className="text-white">
              <span className="font-semibold tabular-nums">{batch.length}</span> {batch.length === 1 ? 'tarefa será criada' : 'tarefas serão criadas'}
              {category ? <span className="text-fg-muted"> para {category}</span> : null}
              {toDueDate(dueValue) ? <span className="text-fg-muted"> · prazo {toDueDate(dueValue)}</span> : null}
            </p>
            {validRanges.length > 0 && (
              <p className="text-xs text-fg-muted">
                {assignedCount} com responsável · {batch.length - assignedCount} sem responsável
              </p>
            )}
            {skipped > 0 && (
              <p className="text-xs text-gold">
                {skipped} {skipped === 1 ? 'demanda já existe' : 'demandas já existem'} com este cliente e serão ignoradas.
              </p>
            )}
            <label className="flex items-center gap-2 text-xs text-fg-muted pt-1 cursor-pointer">
              <input type="checkbox" checked={testOnly} onChange={(e) => setTestOnly(e.target.checked)} className="accent-brand" />
              Criar só as 2 primeiras, como teste
            </label>
          </div>

          {isCreating && (
            <div role="status" className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm text-fg-muted">
                <Loader2 className="w-4 h-4 animate-spin text-brand" aria-hidden="true" /> Criando tarefas... {progress.done} de {progress.total}
              </div>
              <div className="h-1.5 bg-canvas rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand-gradient transition-all"
                  style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {step === 'result' && outcome && (
        <div
          role="status"
          className="flex items-start gap-3 p-4 rounded-[18px] bg-panel"
        >
          <div
            className={`w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0 ${
              outcome.failed > 0 ? 'bg-canvas text-gold' : 'bg-brand-gradient text-white'
            }`}
          >
            {outcome.failed > 0 ? (
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div className="text-sm min-w-0">
            <p className="text-[15px] leading-[22px] text-white font-semibold">
              {outcome.createdIds.length > 0
                ? `${outcome.createdIds.length} ${outcome.createdIds.length === 1 ? 'tarefa criada' : 'tarefas criadas'}`
                : 'Nenhuma tarefa no quadro'}
            </p>
            {outcome.failed > 0 && <p className="text-gold mt-0.5">{outcome.failed} não puderam ser salvas. Tente importar de novo: as que já existem serão ignoradas.</p>}
            {outcome.skipped > 0 && <p className="text-fg-muted mt-0.5">{outcome.skipped} já existiam e foram ignoradas.</p>}
          </div>
        </div>
      )}
    </Modal>
  );
};
