// Filtros da tela de Relatórios (período e cliente, como no Figma; o criativo aparece como etiqueta quando escolhido).
import React, { useMemo, useState } from 'react';
import { Briefcase, Check, ChevronDown, Search, X } from 'lucide-react';
import { useDropdownA11y } from '../../hooks/useDropdownA11y';
import { Segmented } from '../ui';
import { DEFAULT_PERIOD, PERIOD_LABELS, defaultCustomRange, type CustomRange, type ReportPeriod } from './reportMetrics';

/** Rótulos curtos do seletor de período (o nome completo fica no title). */
const PERIOD_SHORT: Record<ReportPeriod, string> = {
  '7days': '7 dias',
  '30days': '30 dias',
  '90days': 'Trimestre',
  all: 'Tudo',
  custom: 'Personalizado',
};

const DATE_INPUT =
  'h-10 px-3.5 rounded-[14px] bg-surface text-sm font-medium text-white border !border-line hover:!border-line-hover focus-visible:outline-2 focus-visible:outline-brand [color-scheme:dark] tabular-nums';

/** Início e fim do período personalizado. */
const CustomRangeFields: React.FC<{ value: CustomRange; onChange: (r: CustomRange) => void }> = ({ value, onChange }) => (
  <div className="flex items-end gap-2">
    <label className="flex flex-col gap-1">
      <span className="text-[13px] leading-[19px] font-medium text-fg-muted">Início</span>
      <input
        type="date"
        value={value.from}
        max={value.to || undefined}
        onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })}
        className={DATE_INPUT}
      />
    </label>
    <span className="pb-2.5 text-fg-muted" aria-hidden>
      –
    </span>
    <label className="flex flex-col gap-1">
      <span className="text-[13px] leading-[19px] font-medium text-fg-muted">Fim</span>
      <input
        type="date"
        value={value.to}
        min={value.from || undefined}
        onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })}
        className={DATE_INPUT}
      />
    </label>
  </div>
);

export interface FilterOption {
  id: string;
  label: string;
  sublabel?: string;
  imageUrl?: string;
}

const Avatar: React.FC<{ option?: FilterOption; round?: boolean; size?: 'sm' | 'md' }> = ({ option, round, size = 'sm' }) => {
  const dim = size === 'sm' ? 'w-5 h-5 text-[10px]' : 'w-6 h-6 text-[11px]';
  const shape = round ? 'rounded-full' : 'rounded';
  if (option?.imageUrl) {
    return <img src={option.imageUrl} alt="" className={`${dim} ${shape} object-cover shrink-0`} />;
  }
  return (
    <span className={`${dim} ${shape} shrink-0 bg-brand-gradient text-white font-semibold flex items-center justify-center`} aria-hidden>
      {(option?.label || '?').slice(0, round ? 2 : 1).toUpperCase()}
    </span>
  );
};

/** Dropdown com rótulo visível, opção "Todos" e busca quando a lista é grande. */
const FilterDropdown: React.FC<{
  label: string;
  icon: React.ReactNode;
  allLabel: string;
  options: FilterOption[];
  value: string;
  onChange: (id: string) => void;
  round?: boolean;
  isOpen: boolean;
  setOpen: (open: boolean) => void;
}> = ({ label, icon, allLabel, options, value, onChange, round, isOpen, setOpen }) => {
  const [query, setQuery] = useState('');
  useDropdownA11y(isOpen, () => setOpen(false));
  const selected = options.find((o) => o.id === value);
  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const pick = (id: string) => {
    onChange(id);
    setOpen(false);
    setQuery('');
  };

  const itemClass = (isSelected: boolean) =>
    `w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-left transition-colors cursor-pointer ${
      isSelected ? 'bg-brand-soft text-brand' : 'text-white hover:bg-panel'
    }`;

  return (
    <div className="flex flex-col gap-1 min-w-0">
      <span className="text-[13px] leading-[19px] font-medium text-fg-muted">{label}</span>
      <div className="relative">
        {isOpen && <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden />}
        <button
          type="button"
          aria-haspopup="true"
          aria-expanded={isOpen}
          aria-label={`${label}: ${selected?.label || allLabel}`}
          onClick={() => setOpen(!isOpen)}
          className="w-full sm:w-[300px] flex items-center gap-2.5 pl-4 pr-3.5 h-10 rounded-[14px] bg-surface text-sm font-medium text-white border !border-line hover:!border-line-hover transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-brand"
        >
          {selected ? (
            selected.imageUrl ? <Avatar option={selected} round={round} /> : <span className="w-2 h-2 rounded-full bg-brand-gradient shrink-0" aria-hidden />
          ) : (
            <span className="text-fg-muted">{icon}</span>
          )}
          <span className="truncate">{selected?.label || allLabel}</span>
          <ChevronDown className={`w-4 h-4 ml-auto text-fg-muted transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
        </button>

        {isOpen && (
          <div
            data-menu
            className="absolute left-0 lg:left-auto lg:right-0 top-full mt-2 z-50 w-[min(18rem,calc(100vw-2rem))] max-h-72 overflow-y-auto bg-popover border !border-line-strong rounded-2xl p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.45)] space-y-0.5 custom-scrollbar"
          >
            {options.length > 8 && (
              <label className="flex items-center gap-2 px-3 py-2 mb-1 rounded-xl bg-canvas">
                <Search className="w-3.5 h-3.5 text-fg-muted" aria-hidden />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar..."
                  aria-label={`Buscar ${label.toLowerCase()}`}
                  className="w-full bg-transparent text-[13px] text-white placeholder:text-fg-subtle outline-none"
                />
              </label>
            )}
            <button type="button" onClick={() => pick('all')} className={itemClass(value === 'all')}>
              <span className="w-5 h-5 flex items-center justify-center text-fg-muted">{icon}</span>
              <span className="flex-1">{allLabel}</span>
              {value === 'all' && <Check className="w-3.5 h-3.5" aria-hidden />}
            </button>
            {filtered.map((o) => (
              <button key={o.id} type="button" onClick={() => pick(o.id)} className={itemClass(value === o.id)}>
                <Avatar option={o} round={round} size="md" />
                <span className="flex-1 min-w-0">
                  <span className="block truncate">{o.label}</span>
                  {o.sublabel && <span className="block truncate text-xs font-normal text-fg-muted">{o.sublabel}</span>}
                </span>
                {value === o.id && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden />}
              </button>
            ))}
            {filtered.length === 0 && <p className="px-3 py-2 text-[13px] text-fg-muted">Nada encontrado.</p>}
          </div>
        )}
      </div>
    </div>
  );
};

const PERIOD_ORDER: ReportPeriod[] = ['7days', '30days', '90days', 'all', 'custom'];

export const ReportsFilters: React.FC<{
  period: ReportPeriod;
  onPeriodChange: (p: ReportPeriod) => void;
  customRange: CustomRange;
  onCustomRangeChange: (r: CustomRange) => void;
  clients: FilterOption[];
  clientId: string;
  onClientChange: (id: string) => void;
  members: FilterOption[];
  memberId: string;
  onMemberChange: (id: string) => void;
}> = ({ period, onPeriodChange, customRange, onCustomRangeChange, clients, clientId, onClientChange, members, memberId, onMemberChange }) => {
  const [openMenu, setOpenMenu] = useState<'client' | null>(null);
  // O criativo é escolhido clicando no nome dele na tabela ou na carga da equipe
  const selectedMember = members.find((m) => m.id === memberId);
  // O período já aparece no seletor; o atalho de limpar só surge com cliente ou criativo escolhido
  const hasFilters = clientId !== 'all' || memberId !== 'all' || period === 'custom';

  return (
    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-3">
      <div title={PERIOD_LABELS[period]} className="self-start sm:self-auto">
        <Segmented<ReportPeriod>
          ariaLabel="Período do relatório"
          value={period}
          onChange={onPeriodChange}
          options={PERIOD_ORDER.map((p) => ({ value: p, label: PERIOD_SHORT[p] }))}
        />
      </div>

      {period === 'custom' && <CustomRangeFields value={customRange} onChange={onCustomRangeChange} />}

      <div className="grid grid-cols-1 sm:flex gap-3 min-w-0">
        <FilterDropdown
          label="Cliente"
          icon={<Briefcase className="w-3.5 h-3.5" />}
          allLabel="Todos os clientes"
          options={clients}
          value={clientId}
          onChange={onClientChange}
          isOpen={openMenu === 'client'}
          setOpen={(o) => setOpenMenu(o ? 'client' : null)}
        />
        {selectedMember && (
          <div className="flex flex-col gap-1 min-w-0">
            <span className="text-[13px] leading-[19px] font-medium text-fg-muted">Criativo</span>
            <span className="inline-flex items-center gap-2 h-10 pl-1.5 pr-1.5 rounded-full bg-surface border !border-brand/60 text-sm font-medium text-white">
              <Avatar option={selectedMember} round size="md" />
              <span className="truncate max-w-[140px]">{selectedMember.label}</span>
              <button
                type="button"
                onClick={() => onMemberChange('all')}
                aria-label={`Remover filtro do criativo ${selectedMember.label}`}
                title="Ver toda a equipe"
                className="w-7 h-7 rounded-full flex items-center justify-center text-fg-muted hover:text-white hover:bg-panel cursor-pointer focus-visible:outline-2 focus-visible:outline-brand"
              >
                <X className="w-3.5 h-3.5" aria-hidden />
              </button>
            </span>
          </div>
        )}
      </div>

      {hasFilters && (
        <button
          type="button"
          onClick={() => {
            onPeriodChange(DEFAULT_PERIOD);
            onCustomRangeChange(defaultCustomRange());
            onClientChange('all');
            onMemberChange('all');
          }}
          className="self-start sm:self-auto inline-flex items-center gap-1 px-2 py-2.5 text-[13px] font-medium text-fg-muted hover:text-white rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-brand"
        >
          <X className="w-3.5 h-3.5" aria-hidden /> Limpar filtros
        </button>
      )}
    </div>
  );
};
