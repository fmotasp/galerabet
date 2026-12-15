import React, { useState, useRef, useEffect } from 'react';
import { SpineStatusConfig, TaskStatus } from '../../../../types';
import { TaskModalFormData } from '../types';
import { ChevronDown, Check, CalendarDays, Flag, AlertCircle } from 'lucide-react';
import { useDropdownA11y } from '../../../../hooks/useDropdownA11y';
import { getStatusLabel } from '../../../../lib/taskArchive';

export const TaskStatusAndDates: React.FC<{
  formData: TaskModalFormData;
  setFormData: React.Dispatch<React.SetStateAction<TaskModalFormData>>;
  spineStatuses: SpineStatusConfig[];
  onStatusChange?: () => void;
  /** Campo que fica ao lado do Status (Pontos, quando a pessoa pode editar). */
  pointsSlot?: React.ReactNode;
  /** Conteúdo entre o Status e as datas (Membros do time e Cliente), na ordem do Figma. */
  middleSlot?: React.ReactNode;
}> = ({ formData, setFormData, spineStatuses, onStatusChange, pointsSlot, middleSlot }) => {

  const [isStatusOpen, setIsStatusOpen] = useState(false);
  useDropdownA11y(isStatusOpen, () => setIsStatusOpen(false));

  const statusRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (statusRef.current && !statusRef.current.contains(e.target as Node)) {
        setIsStatusOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentUrgencyState = formData.isFlagged ? 'urgencia' : (formData.isPriority ? 'prioridade' : 'normal');

  const handleUrgencyChange = (val: string) => {
    if (val === 'urgencia') {
      setFormData(prev => ({ ...prev, isFlagged: true, isPriority: false }));
    } else if (val === 'prioridade') {
      setFormData(prev => ({ ...prev, isFlagged: false, isPriority: true }));
    } else {
      setFormData(prev => ({ ...prev, isFlagged: false, isPriority: false }));
    }
  };

  const currentStatusLabel = getStatusLabel(formData.status, spineStatuses);
  const currentStatusDot = spineStatuses.find((st) => st.id === formData.status)?.dotColor || '#E4007E';

  const selectStatus = (st: SpineStatusConfig) => {
    onStatusChange?.();
    const newStatus = st.id as TaskStatus;
    const isReview =
      newStatus === 'in_review' ||
      newStatus.toLowerCase().includes('revis') ||
      st.label.toLowerCase().includes('revis');

    const isDone =
      newStatus === 'done' ||
      newStatus === 'postar' ||
      newStatus.toLowerCase().includes('concl') ||
      newStatus.toLowerCase().includes('post') ||
      st.label.toLowerCase().includes('concl') ||
      st.label.toLowerCase().includes('post') ||
      st.label.toLowerCase().includes('entreg');

    setFormData((prev) => ({
      ...prev,
      status: newStatus,
      deliveredAt: isReview ? '' : (isDone && !prev.deliveredAt ? new Date().toLocaleDateString('pt-BR') : prev.deliveredAt),
    }));
    setIsStatusOpen(false);
  };

  const labelClass = 'block text-[11px] leading-[14px] font-semibold uppercase tracking-[0.06em] text-fg-muted mb-2';

  const urgencyOptions = [
    { value: 'normal', label: 'Normal', icon: null as React.ReactNode, tone: 'text-white' },
    { value: 'prioridade', label: 'Prioridade', icon: <Flag className="w-4 h-4 text-gold shrink-0" />, tone: 'text-white' },
    { value: 'urgencia', label: 'Urgência', icon: <AlertCircle className="w-4 h-4 text-danger shrink-0" />, tone: 'text-white' },
  ];

  return (
    <div className="flex flex-col gap-[18px]">
      {/* Status da tarefa + Pontos */}
      <div className="flex items-end gap-3">
        <div ref={statusRef} className="relative flex-1 min-w-0">
          <label className={labelClass}>Status</label>
          <button aria-haspopup="true" aria-expanded={isStatusOpen}
            type="button"
            onClick={() => setIsStatusOpen(!isStatusOpen)}
            className={`w-full h-11 pl-3 pr-3.5 bg-canvas rounded-xl text-white transition-all flex items-center justify-between gap-2 cursor-pointer ${isStatusOpen ? 'ring-2 ring-brand/30' : 'hover:bg-canvas/70'}`}
          >
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-medium text-white min-w-0"
              style={{ backgroundColor: `color-mix(in srgb, ${currentStatusDot} 20%, transparent)` }}
            >
              <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: currentStatusDot }} />
              <span className="truncate">{currentStatusLabel}</span>
            </span>
            <ChevronDown className={`w-[18px] h-[18px] shrink-0 text-fg-muted transition-transform duration-200 ${isStatusOpen ? 'rotate-180 text-brand' : ''}`} />
          </button>

          {isStatusOpen && (
            <div data-menu className="absolute top-full mt-1.5 left-0 w-full z-50 bg-surface border border-line rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.5)] overflow-hidden py-1.5 animate-in fade-in zoom-in-95 duration-100">
              <div className="max-h-[250px] overflow-y-auto custom-scrollbar">
                {spineStatuses.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => selectStatus(st)}
                    className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${formData.status === st.id ? 'bg-panel text-white' : 'text-fg-muted hover:bg-panel hover:text-white'}`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: st.dotColor || '#E4007E' }} />
                      <span className="text-sm font-medium truncate pr-2">{st.label}</span>
                    </span>
                    {formData.status === st.id && <Check className="w-4 h-4 text-brand stroke-[3] shrink-0" />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        {pointsSlot}
      </div>

      {middleSlot}

      {/* Prazo de entrega */}
      <div>
        <label className={labelClass}>
          Prazo de Entrega <span className="text-brand">*</span>
        </label>
        <div className="relative">
          <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-fg-muted z-10" />
          <input
            type="datetime-local"
            style={{ colorScheme: 'dark' }}
            value={(() => {
              if (!formData.dueDate || formData.dueDate === 'Sem prazo') return '';
              let [dateStr, timeStr] = formData.dueDate.split(' ');
              
              if (!timeStr && dateStr.includes('T')) {
                const splitT = dateStr.split('T');
                dateStr = splitT[0];
                timeStr = splitT[1];
              }
              
              if (dateStr && dateStr.includes('/')) {
                const parts = dateStr.split('/');
                if (parts.length === 3) {
                  const ymd = `${parts[2]}-${parts[1]}-${parts[0]}`;
                  return timeStr ? `${ymd}T${timeStr}` : `${ymd}T00:00`;
                }
              } else if (dateStr && dateStr.includes('-')) {
                return timeStr ? `${dateStr}T${timeStr}` : `${dateStr}T00:00`;
              }
              return formData.dueDate;
            })()}
            onChange={(e) => {
              const val = e.target.value;
              let newDueDate = 'Sem prazo';
              if (val) {
                const [datePart, timePart] = val.split('T');
                if (datePart) {
                  const parts = datePart.split('-');
                  if (parts.length === 3) {
                    newDueDate = `${parts[2]}/${parts[1]}/${parts[0]}`;
                    if (timePart) {
                      newDueDate += ` ${timePart}`;
                    }
                  } else {
                    newDueDate = val;
                  }
                }
              }
              setFormData((prev) => ({ ...prev, dueDate: newDueDate }));
            }}
            // O ícone nativo do calendário fica invisível e cobre o campo: clicar em qualquer ponto abre o seletor
            className="relative w-full h-11 pl-10 pr-3 !bg-canvas !rounded-xl text-sm font-medium text-white tabular-nums cursor-pointer transition-all [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-auto [&::-webkit-calendar-picker-indicator]:h-auto [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer"
          />
        </div>
      </div>

      {/* Urgência: seletor segmentado (Normal | Prioridade | Urgência) */}
      <div>
        <label className={labelClass}>Urgência</label>
        <div role="radiogroup" aria-label="Urgência" className="flex items-center gap-1 bg-canvas p-1 rounded-[14px]">
          {urgencyOptions.map((opt) => {
            const active = currentUrgencyState === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleUrgencyChange(opt.value)}
                className={`flex-1 min-w-0 h-9 px-1.5 sm:px-2 rounded-[10px] flex items-center justify-center gap-1 sm:gap-1.5 text-[12.5px] sm:text-[13px] font-medium transition-colors cursor-pointer ${
                  active ? `bg-surface ${opt.tone}` : 'text-fg-muted hover:text-white'
                }`}
              >
                {opt.icon}
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
