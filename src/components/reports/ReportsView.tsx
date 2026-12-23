import React, { useState, useMemo, useCallback, useRef } from 'react';
import { CheckCircle2, CircleCheck, CircleAlert, AlertTriangle, Download, SquareKanban, Info, X } from 'lucide-react';
import { Button, PageHeader, Pill, RoundIconButton } from '../ui';
import { useTasks, useProjects, useEmployees, useApp } from '../../context/AppContext';
import type { Task } from '../../types';
import { useCountUp } from '../../hooks/useCountUp';
import { getTaskOverdueDays } from '../../lib/taskDateUtils';
import { isDesignerOrVideomaker, sumTaskWeight } from '../../lib/taskUtils';
import { getClientLogoFallback } from '../tasks/useTasksFilter';
import { ReportsDataViz } from './ReportsDataViz';
import { ReportsFilters, type FilterOption } from './ReportsFilters';
import { EmptyState, MeterBar, ReportSection, StatCard, StatChip, TaskListTable } from './ReportsUI';
import {
  DEFAULT_PERIOD,
  PERIOD_LABELS,
  defaultCustomRange,
  describeRange,
  getPeriodRange,
  getPreviousRange,
  isTaskInRange,
  type CustomRange,
  computeClientBreakdown,
  computeMemberBreakdown,
  computeMetrics,
  computeStageDistribution,
  computeTimeInStages,
  csvCell,
  formatDays,
  formatDuration,
  isTaskAssignedTo,
  plural,
  taskMatchesClient,
  wentToAdjustments,
  type ReportPeriod,
} from './reportMetrics';
import { clientsForFilter } from '../../lib/clientStatus';
import { useTasksWithHistory } from './useTasksWithHistory';

type DrillKey = 'delivered' | 'late' | 'adjustments';

const DRILL_TITLES: Record<DrillKey, string> = {
  delivered: 'Demandas entregues',
  late: 'Entregues depois do prazo',
  adjustments: 'Demandas que voltaram para ajustes',
};

/** Quantas vezes a demanda foi para a coluna Ajustes (pelo histórico; 1 se está lá agora e não há histórico). */
const adjustmentRounds = (t: Task): number => {
  const fromLog =
    t.activityLog?.filter(
      (a) => a.type === 'status_changed' && (a.toStatus === 'ajustes' || a.details?.includes('Ajustes') || a.description?.includes('Ajustes'))
    ).length ?? 0;
  return fromLog > 0 ? fromLog : t.status === 'ajustes' ? 1 : 0;
};

const fmt1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString('pt-BR');

/** Legenda da comparação com o período anterior, como no Figma ("vs. mês anterior"). */
const PREVIOUS_LABEL: Partial<Record<ReportPeriod, string>> = {
  '7days': 'semana anterior',
  '30days': 'mês anterior',
  '90days': 'trimestre anterior',
};

const SPARKLINE_SHAPE = [3, 5, 4, 6, 5, 8, 10];

type RoleTab = 'all' | 'design' | 'video';
const isVideoRole = (role: string) => /v[ií]deo/i.test(role);

const PERIOD_PHRASE: Record<ReportPeriod, string> = {
  '7days': 'Nos últimos 7 dias',
  '30days': 'Nos últimos 30 dias',
  '90days': 'Nos últimos 90 dias',
  all: 'Em todo o histórico',
  custom: '',
};

const CLIENTS_PREVIEW = 6;

/** "3 demandas" ou, quando há pontos, "3 demandas (contam como 5)". */
const countLabel = (list: Task[]): string => {
  const weight = sumTaskWeight(list);
  const base = plural(list.length, 'demanda', 'demandas');
  return weight !== list.length ? `${base} (contam como ${weight})` : base;
};
const OVERDUE_PREVIEW = 5;

export const ReportsView: React.FC = () => {
  const { tasks: boardTasks } = useTasks();
  // Com o histórico: a entrega é a primeira ida para Em Aprovação
  const { tasks } = useTasksWithHistory(boardTasks);
  const { projects } = useProjects();
  const { employees } = useEmployees();
  const { spineStatuses, setEditingTask, setActiveTab } = useApp();

  // Só designers e videomakers entram nos relatórios de equipe
  const creativeEmployees = useMemo(
    () => employees.filter(isDesignerOrVideomaker).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [employees]
  );

  const [period, setPeriod] = useState<ReportPeriod>(DEFAULT_PERIOD);
  const [customRange, setCustomRange] = useState<CustomRange>(() => defaultCustomRange());
  const [selectedClientId, setSelectedClientId] = useState<string>('all');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('all');
  const [drill, setDrill] = useState<DrillKey | null>(null);
  const [showAllOverdue, setShowAllOverdue] = useState(false);
  const [showAllClients, setShowAllClients] = useState(false);
  const [roleTab, setRoleTab] = useState<RoleTab>('all');
  const overdueRef = useRef<HTMLDivElement>(null);

  // Datas do período escolhido (7 dias, 30 dias, trimestre, tudo ou personalizado). Vale para a página inteira.
  const range = useMemo(() => getPeriodRange(period, customRange), [period, customRange]);
  const previousRange = useMemo(() => getPreviousRange(range), [range]);
  const periodPhrase = period === 'custom' ? `De ${describeRange(range).replace(/^de /, '')}` : PERIOD_PHRASE[period];
  const selectedClient = projects.find((p) => p.id === selectedClientId);
  const selectedMember = creativeEmployees.find((e) => e.id === selectedMemberId);

  // 1. Recorte: cliente + criativo
  const matchesScope = useCallback(
    (t: Task): boolean => {
      if (selectedClientId !== 'all') {
        const client = selectedClient || { id: selectedClientId, name: selectedClientId };
        if (!taskMatchesClient(t, client)) return false;
      }
      if (selectedMemberId !== 'all' && selectedMember && !isTaskAssignedTo(t, selectedMember)) return false;
      return true;
    },
    [selectedClientId, selectedMemberId, selectedClient, selectedMember]
  );

  // Recorte sem período: o gráfico de entregas corta pelas datas de entrega ele mesmo
  const scopedTasks = useMemo(() => tasks.filter(matchesScope), [tasks, matchesScope]);

  // Mini gráfico decorativo dos cartões, como no Figma (não há série diária por indicador)
  const sparkline = SPARKLINE_SHAPE;

  // 2. Período: entregue conta só se a entrega caiu no período; em aberto, se foi criada, movida ou vence nele
  const filteredTasks = useMemo(
    () => tasks.filter((t) => isTaskInRange(t, range) && matchesScope(t)),
    [tasks, range, matchesScope]
  );

  // Período anterior de mesma duração (sem sobreposição com o atual), só para as comparações
  const previousTasks = useMemo(() => {
    if (!previousRange) return [] as Task[];
    return tasks.filter((t) => isTaskInRange(t, previousRange) && !isTaskInRange(t, range) && matchesScope(t));
  }, [tasks, range, previousRange, matchesScope]);

  const metrics = useMemo(() => computeMetrics(filteredTasks), [filteredTasks]);
  const previousMetrics = useMemo(
    () => (previousRange && previousTasks.length > 0 ? computeMetrics(previousTasks) : null),
    [previousRange, previousTasks]
  );
  const deliveredShown = useCountUp(metrics.deliveredCount);
  const overdueShown = useCountUp(metrics.overdueCount);

  const stageDistribution = useMemo(() => computeStageDistribution(filteredTasks, spineStatuses), [filteredTasks, spineStatuses]);
  const stageTimes = useMemo(() => computeTimeInStages(filteredTasks, spineStatuses), [filteredTasks, spineStatuses]);

  const memberRows = useMemo(() => computeMemberBreakdown(filteredTasks, creativeEmployees), [filteredTasks, creativeEmployees]);
  const activeMembers = memberRows.filter((m) => m.total > 0);

  const clientRows = useMemo(
    () =>
      computeClientBreakdown(
        filteredTasks,
        projects.map((p) => ({ id: p.id, name: p.name, logoUrl: getClientLogoFallback(p.name, p.logoUrl) })),
        spineStatuses
      ).filter((c) => c.total > 0 || c.id === selectedClientId),
    [filteredTasks, projects, spineStatuses, selectedClientId]
  );

  // Ajustes: quantas idas para a coluna Ajustes, em média, por demanda entregue
  const adjustedTasks = useMemo(() => filteredTasks.filter(wentToAdjustments), [filteredTasks]);
  const adjustmentsTotal = useMemo(() => filteredTasks.reduce((sum, t) => sum + adjustmentRounds(t), 0), [filteredTasks]);
  const deliveredTaskCount = metrics.deliveredTasks.length;
  const adjustmentsPerDemand = deliveredTaskCount > 0 ? adjustmentsTotal / deliveredTaskCount : null;
  const previousAdjustedCount = useMemo(() => previousTasks.filter(wentToAdjustments).length, [previousTasks]);

  const drillTasks =
    drill === 'delivered' ? metrics.deliveredTasks : drill === 'late' ? metrics.lateTasks : drill === 'adjustments' ? adjustedTasks : [];

  const openTaskFromReport = useCallback(
    (task: Task) => {
      setActiveTab('tasks');
      setEditingTask(task);
    },
    [setActiveTab, setEditingTask]
  );

  const goToOverdue = useCallback(() => {
    setShowAllOverdue(true);
    overdueRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const clientOptions: FilterOption[] = useMemo(
    () =>
      clientsForFilter(projects, selectedClientId)
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
        .map((p) => ({ id: p.id, label: p.name, imageUrl: getClientLogoFallback(p.name, p.logoUrl) || undefined })),
    [projects, selectedClientId]
  );
  const memberOptions: FilterOption[] = useMemo(
    () => creativeEmployees.map((e) => ({ id: e.id, label: e.name, sublabel: e.role, imageUrl: e.avatarUrl || undefined })),
    [creativeEmployees]
  );

  const comparisonLabel = PREVIOUS_LABEL[period] || (previousRange ? 'período anterior' : '');
  const weightDiffers = metrics.total !== metrics.taskCount;

  // 3. Exportação para planilha (CSV separado por ponto e vírgula, abre direto no Excel)
  const handleExportCSV = useCallback(() => {
    const rows: string[] = [];
    const fmtDays = (d: number | null) => (d === null ? 'sem dados' : formatDays(d));
    rows.push('RELATÓRIO DA EQUIPE DE CRIAÇÃO');
    rows.push(`Gerado em;${csvCell(new Date().toLocaleString('pt-BR'))}`);
    rows.push(`Período;${csvCell(`${PERIOD_LABELS[period]} (${describeRange(range)})`)}`);
    rows.push(`Cliente;${csvCell(selectedClient?.name || 'Todos os clientes')}`);
    rows.push(`Criativo;${csvCell(selectedMember?.name || 'Todos os criativos')}`);
    rows.push('Observação;"Cada ponto da demanda conta como uma tarefa (uma demanda de 3 pontos conta como 3)."');
    rows.push('');
    rows.push('--- RESUMO ---');
    rows.push(`Demandas no período;${metrics.total}`);
    rows.push(`Entregues;${metrics.deliveredCount}`);
    rows.push(`Em andamento;${metrics.activeCount}`);
    rows.push(`Atrasadas (em aberto);${metrics.overdueCount}`);
    rows.push(`Entregues no prazo;${metrics.onTimeRate === null ? 'sem dados' : `${metrics.onTimeRate}%`}`);
    rows.push(`Entregas no prazo / com atraso / sem prazo;${metrics.onTimeCount} / ${metrics.lateCount} / ${metrics.noDueDateCount}`);
    rows.push(`Tempo até a entrega (mediana);${csvCell(fmtDays(metrics.medianLeadTimeDays))}`);
    rows.push(`Tempo até a entrega (85% das demandas em até);${csvCell(fmtDays(metrics.p85LeadTimeDays))}`);
    rows.push(`Tempo até a entrega (média);${csvCell(fmtDays(metrics.avgLeadTimeDays))}`);
    rows.push('');

    rows.push('--- ENTREGAS POR CRIATIVO ---');
    rows.push('Criativo;Função;Total;Entregues;Em aberto;Atrasadas;Voltaram para ajustes;% que voltou para ajustes;% entregue');
    memberRows.forEach((m) => {
      rows.push(
        [csvCell(m.name), csvCell(m.role), m.total, m.delivered, m.open, m.overdue, m.adjustments, `${m.adjustmentRate}%`, `${m.deliveredRate}%`].join(';')
      );
    });
    rows.push('');

    rows.push('--- DEMANDAS POR CLIENTE ---');
    rows.push(['Cliente', 'Total', 'Entregues', 'Em andamento no prazo', 'Atrasadas', '% entregue', ...spineStatuses.map((s) => s.label)].map(csvCell).join(';'));
    clientRows.forEach((c) => {
      rows.push(
        [csvCell(c.name), c.total, c.delivered, c.openOnTrack, c.overdue, `${c.deliveredRate}%`, ...spineStatuses.map((s) => c.statusCounts[s.id] || 0)].join(';')
      );
    });
    rows.push('');

    rows.push('--- TEMPO MÉDIO EM CADA ETAPA ---');
    rows.push('Etapa;Tempo médio');
    stageTimes.forEach((s) => rows.push(`${csvCell(s.label)};${csvCell(s.samples > 0 ? formatDuration(s.avgHours) : 'sem dados')}`));
    rows.push('');

    if (metrics.overdueTasks.length > 0) {
      rows.push('--- DEMANDAS ATRASADAS EM ABERTO ---');
      rows.push('ID;Demanda;Cliente;Responsável;Prazo;Dias de atraso');
      metrics.overdueTasks.forEach((t) => {
        rows.push([csvCell(t.id), csvCell(t.title), csvCell(t.projectName || ''), csvCell(t.assigneeName || ''), csvCell(t.dueDate || ''), getTaskOverdueDays(t)].join(';'));
      });
    }

    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `relatorio-equipe-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }, [period, range, selectedClient, selectedMember, metrics, memberRows, clientRows, stageTimes, spineStatuses]);

  // Textos do resumo
  const who = selectedMember ? selectedMember.name : 'a equipe';
  const forClient = selectedClient ? ` para ${selectedClient.name}` : '';
  const maxStageCount = Math.max(1, ...stageDistribution.map((s) => s.count));
  const maxStageHours = Math.max(0, ...stageTimes.map((s) => s.avgHours));
  const visibleClients = showAllClients ? clientRows : clientRows.slice(0, CLIENTS_PREVIEW);
  const visibleOverdue = showAllOverdue ? metrics.overdueTasks : metrics.overdueTasks.slice(0, OVERDUE_PREVIEW);
  const medianDays = metrics.medianLeadTimeDays;

  const peopleRows = useMemo(
    () =>
      activeMembers
        .filter((m) => (roleTab === 'all' ? true : roleTab === 'video' ? isVideoRole(m.role) : !isVideoRole(m.role)))
        .map((m) => {
          const emp = creativeEmployees.find((e) => e.id === m.id);
          const list = emp ? filteredTasks.filter((t) => isTaskAssignedTo(t, emp)) : [];
          const mm = computeMetrics(list);
          const delivered = mm.deliveredTasks.length;
          const rounds = list.reduce((sum, t) => sum + adjustmentRounds(t), 0);
          return {
            ...m,
            onTimeRate: mm.onTimeRate,
            leadDays: mm.medianLeadTimeDays,
            adjustmentsPerDemand: delivered > 0 ? rounds / delivered : null,
          };
        }),
    [activeMembers, roleTab, creativeEmployees, filteredTasks]
  );

  const loadMembers = [...activeMembers].filter((m) => m.open > 0).sort((a, b) => b.open - a.open);
  const maxOpen = Math.max(1, ...loadMembers.map((m) => m.open));

  // Variação percentual em relação ao período anterior, no chip do cartão
  const pctChange = (cur: number | null, prev: number | null | undefined): number | null =>
    cur === null || prev === null || prev === undefined || prev === 0 ? null : Math.round(((cur - prev) / prev) * 100);
  const deliveredChange = previousMetrics ? pctChange(metrics.deliveredCount, previousMetrics.deliveredCount) : null;
  const leadChange =
    previousMetrics && medianDays !== null && previousMetrics.medianLeadTimeDays !== null
      ? Math.round((medianDays - previousMetrics.medianLeadTimeDays) * 10) / 10
      : null;
  const signed = (n: number, text: string) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${text}`;

  const roleTabClass = (active: boolean) =>
    `px-3 py-1.5 rounded-full text-[13px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-brand ${
      active ? 'text-white' : 'text-fg-muted hover:text-white'
    }`;

  return (
    <div className="flex flex-col gap-5 w-full pb-16 animate-in fade-in duration-300">
      {/* Cabeçalho: título + período, cliente e planilha (Figma 72:19510) */}
      <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-4">
        <PageHeader
          className="min-w-0 flex-1"
          title="Relatórios"
          subtitle="Como a equipe de criação está entregando. Clique nos números para ver as demandas por trás deles."
        />
        <div className="flex flex-col sm:flex-row sm:flex-wrap xl:flex-nowrap xl:shrink-0 sm:items-end gap-3">
          <ReportsFilters
            period={period}
            onPeriodChange={setPeriod}
            customRange={customRange}
            onCustomRangeChange={setCustomRange}
            clients={clientOptions}
            clientId={selectedClientId}
            onClientChange={setSelectedClientId}
            members={memberOptions}
            memberId={selectedMemberId}
            onMemberChange={setSelectedMemberId}
          />
          <Button
            variant="secondary"
            onClick={handleExportCSV}
            title="Baixa uma planilha (.csv) com os números deste relatório, respeitando os filtros"
            leftIcon={<Download className="w-4 h-4" aria-hidden />}
            className="self-start sm:self-auto !h-10 !bg-transparent !border-line-strong"
          >
            Baixar planilha
          </Button>
        </div>
      </div>

      {/* Cartões de KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <StatCard
          label="Entregues"
          value={deliveredShown}
          icon={<CircleCheck strokeWidth={1.5} />}
          variant="brand"
          sparkline={sparkline}
          explanation={`Concluídas ou enviadas para aprovação, de ${plural(metrics.total, 'demanda', 'demandas')} no período.`}
          footer={
            deliveredChange !== null ? (
              <>
                <StatChip tone="outline">{signed(deliveredChange, `${Math.abs(deliveredChange)}%`)}</StatChip>
                <span>vs. {comparisonLabel}</span>
              </>
            ) : (
              <span>{plural(metrics.total, 'demanda', 'demandas')} no período</span>
            )
          }
          onClick={metrics.deliveredCount > 0 ? () => setDrill((d) => (d === 'delivered' ? null : 'delivered')) : undefined}
          active={drill === 'delivered'}
        />
        <StatCard
          label="No prazo"
          value={metrics.onTimeRate === null ? '—' : `${metrics.onTimeRate}%`}
          icon={<SquareKanban strokeWidth={1.5} />}
          sparkline={sparkline}
          explanation={
            metrics.onTimeRate === null
              ? 'Ainda não há entregas com prazo definido para medir.'
              : `${metrics.onTimeCount} no prazo e ${metrics.lateCount} com atraso.${
                  metrics.noDueDateCount > 0 ? ` ${plural(metrics.noDueDateCount, 'entrega sem prazo não entra', 'entregas sem prazo não entram')} na conta.` : ''
                }`
          }
          footer={
            <>
              <StatChip tone="good">{metrics.onTimeCount}</StatChip>
              <span>de {plural(metrics.onTimeCount + metrics.lateCount, 'demanda', 'demandas')}</span>
            </>
          }
          onClick={metrics.lateCount > 0 ? () => setDrill((d) => (d === 'late' ? null : 'late')) : undefined}
          active={drill === 'late'}
          actionLabel="Ver entregas com atraso"
        />
        <StatCard
          label="Tempo médio"
          value={medianDays === null ? '—' : fmt1(medianDays)}
          unit={medianDays === null ? undefined : Math.round(medianDays * 10) / 10 === 1 ? 'dia' : 'dias'}
          icon={<SquareKanban strokeWidth={1.5} />}
          sparkline={sparkline}
          explanation={
            medianDays === null || metrics.p85LeadTimeDays === null || metrics.avgLeadTimeDays === null
              ? 'Sem entregas com datas suficientes para calcular.'
              : `Da criação à entrega. Metade das demandas fica pronta em até ${formatDays(medianDays)}; 85% em até ${formatDays(
                  metrics.p85LeadTimeDays
                )}. Média: ${formatDays(metrics.avgLeadTimeDays)}.`
          }
          footer={
            <>
              {leadChange !== null && leadChange !== 0 && (
                <StatChip tone={leadChange < 0 ? 'good' : 'bad'} title={`vs. ${comparisonLabel}`}>
                  {signed(leadChange, fmt1(Math.abs(leadChange)))}
                </StatChip>
              )}
              <span>do pedido à entrega</span>
            </>
          }
        />
        <StatCard
          label="Ajustes por demanda"
          value={adjustmentsPerDemand === null ? '—' : fmt1(adjustmentsPerDemand)}
          icon={<CircleAlert strokeWidth={1.5} />}
          variant="alert"
          sparkline={sparkline}
          explanation={`Idas para a coluna Ajustes (pedido de alteração) por demanda entregue.${
            previousMetrics ? ` No período anterior, ${plural(previousAdjustedCount, 'demanda voltou', 'demandas voltaram')}.` : ''
          }`}
          footer={
            <>
              <StatChip tone="outline">{adjustedTasks.length}</StatChip>
              <span>{adjustedTasks.length === 1 ? 'demanda voltou' : 'demandas voltaram'}</span>
            </>
          }
          onClick={adjustedTasks.length > 0 ? () => setDrill((d) => (d === 'adjustments' ? null : 'adjustments')) : undefined}
          active={drill === 'adjustments'}
          actionLabel="Ver demandas que voltaram"
        />
      </div>

      {/* Lista aberta ao clicar em um indicador */}
      {drill && (
        <section className="p-5 sm:p-6 bg-surface rounded-panel ring-1 ring-brand/50 space-y-4" role="region" aria-label={DRILL_TITLES[drill]}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-[15px] leading-[22px] font-semibold text-white">
                {DRILL_TITLES[drill]} <span className="text-fg-muted font-normal">({countLabel(drillTasks)})</span>
              </h2>
              <p className="mt-0.5 text-xs text-fg-muted">Clique no nome de uma demanda para abri-la.</p>
            </div>
            <RoundIconButton onClick={() => setDrill(null)} aria-label="Fechar lista">
              <X className="w-4 h-4" aria-hidden />
            </RoundIconButton>
          </div>
          {drillTasks.length === 0 ? (
            <EmptyState title="Nenhuma demanda neste recorte." />
          ) : (
            <TaskListTable tasks={drillTasks} statuses={spineStatuses} onOpen={openTaskFromReport} />
          )}
        </section>
      )}

      {/* Entregas por semana + carga da equipe */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_440px] gap-5 items-start">
        <ReportsDataViz tasks={scopedTasks} range={range} />

        <section className="p-5 bg-surface rounded-panel min-w-0" aria-label="Carga da equipe">
          <h2 className="text-[15px] leading-[22px] font-semibold text-white mb-3">Carga da equipe</h2>
          {loadMembers.length === 0 ? (
            <EmptyState title="Ninguém com demandas em aberto neste recorte." />
          ) : (
            <ul className="space-y-3">
              {loadMembers.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedMemberId(m.id)}
                    title={`Demandas em aberto. Clique para ver o relatório só de ${m.name}`}
                    className="w-full flex items-start gap-2.5 text-left cursor-pointer group focus-visible:outline-2 focus-visible:outline-brand rounded-xl"
                  >
                    <MemberAvatar name={m.name} initials={m.initials} avatarUrl={m.avatarUrl} />
                    <span className="flex-1 min-w-0 space-y-1.5 pt-0.5">
                      <span className="flex items-center justify-between gap-3">
                        <span className="truncate text-[13px] leading-[19px] font-medium text-white group-hover:text-brand transition-colors">{m.name}</span>
                        <span className="shrink-0 text-xs text-fg-muted tabular-nums">{plural(m.open, 'demanda', 'demandas')}</span>
                      </span>
                      <MeterBar percent={(m.open / maxOpen) * 100} color="brand" label={`${m.open} em aberto`} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Entregas por pessoa */}
      <section className="p-5 sm:px-6 bg-surface rounded-panel min-w-0" aria-label="Entregas por pessoa">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-3">
          <div className="min-w-0">
            <h2 className="text-[15px] leading-[22px] font-semibold text-white">Entregas por pessoa</h2>
            <p className="mt-0.5 text-xs leading-[17px] text-fg-muted">Números em rosa abrem a lista de demandas</p>
          </div>
          <div role="tablist" aria-label="Filtrar pessoas por função" className="flex items-center gap-1">
            {(
              [
                ['all', 'Todos'],
                ['design', 'Designers'],
                ['video', 'Vídeos'],
              ] as [RoleTab, string][]
            ).map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={roleTab === id} onClick={() => setRoleTab(id)} className={roleTabClass(roleTab === id)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {peopleRows.length === 0 ? (
          <EmptyState title="Nenhum criativo com demandas neste recorte." hint="Tente um período maior, outro cliente ou outra função." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm border-separate border-spacing-0">
              <thead>
                <tr>
                  <th scope="col" className={`${TH} w-[400px]`}>Pessoa</th>
                  <th scope="col" className={TH}>Entregues</th>
                  <th scope="col" className={TH}>No prazo</th>
                  <th scope="col" className={TH}>Tempo médio</th>
                  <th scope="col" className={TH}>Ajustes</th>
                  <th scope="col" className={TH}>Atrasadas</th>
                </tr>
              </thead>
              <tbody>
                {peopleRows.map((m, i) => {
                  const td = `py-4 px-3 ${i === peopleRows.length - 1 ? '' : 'border-b !border-line'}`;
                  return (
                    <tr key={m.id} className="hover:bg-panel/60 transition-colors">
                      <td className={td}>
                        <button
                          type="button"
                          onClick={() => setSelectedMemberId(m.id)}
                          title={`Ver o relatório só de ${m.name}`}
                          className="flex items-center gap-3 min-w-0 text-left cursor-pointer group focus-visible:outline-2 focus-visible:outline-brand rounded"
                        >
                          <MemberAvatar name={m.name} initials={m.initials} avatarUrl={m.avatarUrl} />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-white group-hover:text-brand transition-colors">{m.name}</span>
                            <span className="block truncate text-xs text-fg-muted">{m.role}</span>
                          </span>
                        </button>
                      </td>
                      <td className={td}>
                        {m.delivered > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMemberId(m.id);
                              setDrill('delivered');
                            }}
                            title={`Ver as entregas de ${m.name}`}
                            className="tabular-nums font-medium text-brand hover:underline underline-offset-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand rounded"
                          >
                            {m.delivered}
                          </button>
                        ) : (
                          <span className="tabular-nums text-fg-subtle">0</span>
                        )}
                      </td>
                      <td className={`${td} tabular-nums text-white`}>{m.onTimeRate === null ? '—' : `${m.onTimeRate}%`}</td>
                      <td className={`${td} tabular-nums text-white`}>
                        {m.leadDays === null ? '—' : `${fmt1(m.leadDays)} ${Math.round(m.leadDays * 10) / 10 === 1 ? 'dia' : 'dias'}`}
                      </td>
                      <td className={`${td} tabular-nums text-white`} title={`${m.adjustments} de ${m.total} voltaram para ajustes (${m.adjustmentRate}%)`}>
                        {m.adjustmentsPerDemand === null ? '—' : fmt1(m.adjustmentsPerDemand)}
                      </td>
                      <td className={td}>
                        {m.overdue > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMemberId(m.id);
                              goToOverdue();
                            }}
                            title={`Ver as demandas atrasadas de ${m.name}`}
                            className="tabular-nums font-medium text-brand hover:underline underline-offset-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand rounded"
                          >
                            {m.overdue}
                          </button>
                        ) : (
                          <span className="tabular-nums text-fg-subtle">0</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Resumo em linguagem simples */}
      <div className="px-5 py-4 sm:px-6 rounded-panel bg-surface space-y-2" aria-live="polite">
        <h2 className="text-[11px] leading-[14px] font-semibold uppercase tracking-[0.06em] text-brand">Resumo</h2>
        {metrics.total === 0 ? (
          <p className="text-sm leading-[21px] text-fg-muted">
            {periodPhrase} não há demandas{forClient}
            {selectedMember ? ` com ${selectedMember.name}` : ''}. Tente um período maior ou limpe os filtros.
          </p>
        ) : (
          <p className="text-sm leading-[21px] text-fg-muted">
            {periodPhrase}, {who} entregou <strong className="font-semibold text-white">{plural(metrics.deliveredCount, 'demanda', 'demandas')}</strong>
            {forClient}.{' '}
            {metrics.onTimeRate === null ? (
              <>Nenhuma entrega tinha prazo definido, então não dá para medir a pontualidade. </>
            ) : (
              <>
                Das entregas com prazo, <strong className="font-semibold text-white">{metrics.onTimeRate}% saíram no prazo</strong> ({metrics.onTimeCount} de{' '}
                {metrics.onTimeCount + metrics.lateCount}).{' '}
              </>
            )}
            {metrics.activeCount === 0 ? (
              <>Não há demandas em andamento.</>
            ) : (
              <>
                Seguem <strong className="font-semibold text-white">{plural(metrics.activeCount, 'demanda em andamento', 'demandas em andamento')}</strong>
                {metrics.overdueCount > 0 ? (
                  <>
                    , e <strong className="font-semibold text-danger">{plural(metrics.overdueCount, 'está atrasada', 'estão atrasadas')}</strong>.
                  </>
                ) : (
                  <>, nenhuma atrasada.</>
                )}
              </>
            )}
          </p>
        )}
        {weightDiffers && (
          <p className="flex items-start gap-1.5 text-xs text-fg-muted">
            <Info className="w-3.5 h-3.5 mt-px shrink-0" aria-hidden />
            Os números consideram o peso de cada demanda: cada ponto conta como uma tarefa (uma demanda de 3 pontos conta como 3). São{' '}
            {metrics.taskCount} demandas que somam {metrics.total}.
          </p>
        )}
      </div>

      {/* Precisa de atenção: atrasadas em aberto */}
      <div ref={overdueRef} className="scroll-mt-4">
        {metrics.overdueTasks.length > 0 ? (
          <section className="p-5 sm:p-6 bg-surface rounded-panel space-y-4" aria-label="Demandas atrasadas">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 text-[15px] leading-[22px] font-semibold text-danger">
                  <AlertTriangle className="w-4 h-4" aria-hidden />
                  Atrasadas que precisam de atenção <span className="font-normal text-fg-muted">({countLabel(metrics.overdueTasks)})</span>
                </h2>
                <p className="mt-0.5 text-xs text-fg-muted">Da mais atrasada para a menos. Clique para abrir.</p>
              </div>
            </div>
            <TaskListTable tasks={visibleOverdue} statuses={spineStatuses} onOpen={openTaskFromReport} showOverdueDays tone="danger" />
            {metrics.overdueTasks.length > OVERDUE_PREVIEW && (
              <button
                type="button"
                onClick={() => setShowAllOverdue((v) => !v)}
                className="text-xs font-semibold text-danger hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-brand rounded"
              >
                {showAllOverdue ? 'Mostrar só as 5 mais atrasadas' : `Ver todas as ${metrics.overdueTasks.length}`}
              </button>
            )}
          </section>
        ) : metrics.total > 0 ? (
          <p className="flex items-center gap-2 px-5 py-4 rounded-panel bg-surface text-sm text-white">
            <CheckCircle2 className="w-4 h-4 text-positive shrink-0" aria-hidden />
            Nenhuma demanda atrasada neste recorte.
          </p>
        ) : null}
      </div>

      {/* Etapas do quadro */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <ReportSection
          title="Onde as demandas estão agora"
          description="Em qual etapa do quadro está cada demanda deste recorte. Muito volume em uma etapa pode indicar fila acumulada."
          aside={<span className="tabular-nums">{plural(metrics.total, 'demanda', 'demandas')}</span>}
        >
          {metrics.total === 0 ? (
            <EmptyState title="Nenhuma demanda neste recorte." />
          ) : (
            <ul className="space-y-4">
              {stageDistribution.map((st) => (
                <li key={st.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-[13px]">
                    <span className="flex items-center gap-2 min-w-0 text-white font-medium">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: st.color }} aria-hidden />
                      <span className="truncate">{st.label}</span>
                    </span>
                    <span className="shrink-0 tabular-nums text-fg-muted">
                      <strong className="font-semibold text-white">{st.count}</strong> ({st.percentage}%)
                    </span>
                  </div>
                  <MeterBar percent={(st.count / maxStageCount) * 100} color={st.color} />
                </li>
              ))}
            </ul>
          )}
        </ReportSection>

        <ReportSection
          title="Quanto tempo as demandas ficam em cada etapa"
          description="Tempo médio que uma demanda passa em cada etapa, calculado pelo histórico de movimentações. Comece olhando pela etapa mais lenta."
        >
          {maxStageHours === 0 ? (
            <EmptyState
              title="Ainda não há histórico de movimentações suficiente."
              hint="O tempo aparece quando as demandas começam a ser movidas entre as etapas."
            />
          ) : (
            <ul className="space-y-4">
              {stageTimes.map((st) => (
                <li key={st.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-[13px]">
                    <span className="flex items-center gap-2 min-w-0 text-white font-medium">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: st.color }} aria-hidden />
                      <span className="truncate">{st.label}</span>
                      {st.isSlowest && (
                        <Pill tone="danger" className="!px-2 !py-0.5 !text-[11px] shrink-0">
                          Mais lenta
                        </Pill>
                      )}
                    </span>
                    <span className={`shrink-0 tabular-nums font-semibold ${st.isSlowest ? 'text-danger' : 'text-white'}`}>
                      {st.samples > 0 ? formatDuration(st.avgHours) : <span className="font-normal text-fg-muted">sem dados</span>}
                    </span>
                  </div>
                  <MeterBar percent={(st.avgHours / maxStageHours) * 100} color={st.isSlowest ? 'var(--color-danger)' : st.color} />
                </li>
              ))}
            </ul>
          )}
        </ReportSection>
      </div>

      {/* Clientes */}
      <ReportSection
        title="Demandas por cliente"
        description="Situação das demandas de cada cliente, do maior volume para o menor. Clique em um cliente para ver o relatório só dele."
        aside={
          <span className="flex flex-wrap gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-positive" aria-hidden /> Entregues
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-fg-subtle" aria-hidden /> Em andamento
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-danger" aria-hidden /> Atrasadas
            </span>
          </span>
        }
      >
        {clientRows.length === 0 ? (
          <EmptyState title="Nenhuma demanda ligada a um cliente neste recorte." />
        ) : (
          <>
            <ul>
              {visibleClients.map((c, i) => {
                const pct = (n: number) => (c.total > 0 ? (n / c.total) * 100 : 0);
                return (
                  <li key={c.id} className={i === visibleClients.length - 1 ? '' : 'border-b !border-line'}>
                    <button
                      type="button"
                      onClick={() => setSelectedClientId(c.id)}
                      title={`Ver o relatório só de ${c.name}`}
                      className="w-full py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-left cursor-pointer group rounded-lg focus-visible:outline-2 focus-visible:outline-brand"
                    >
                      <span className="flex items-center gap-3 min-w-0 sm:w-56 shrink-0">
                        {c.logoUrl ? (
                          <img src={c.logoUrl} alt="" className="w-8 h-8 rounded-[10px] object-contain shrink-0 bg-panel" />
                        ) : (
                          <span className="w-8 h-8 rounded-[10px] bg-brand-gradient text-white text-xs font-semibold flex items-center justify-center shrink-0" aria-hidden>
                            {c.name.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <span className="truncate text-sm font-semibold text-white group-hover:text-brand transition-colors">{c.name}</span>
                        <span className="ml-auto sm:hidden text-xs tabular-nums text-fg-muted">{c.total}</span>
                      </span>
                      <span className="flex-1 min-w-0 space-y-1.5">
                        <span
                          className="flex h-1.5 w-full gap-0.5 rounded-full overflow-hidden bg-panel"
                          role="img"
                          aria-label={`${c.delivered} entregues, ${c.openOnTrack} em andamento, ${c.overdue} atrasadas`}
                        >
                          <span className="h-full bg-positive rounded-full" style={{ width: `${pct(c.delivered)}%` }} />
                          <span className="h-full bg-fg-subtle rounded-full" style={{ width: `${pct(c.openOnTrack)}%` }} />
                          <span className="h-full bg-danger rounded-full" style={{ width: `${pct(c.overdue)}%` }} />
                        </span>
                        <span className="block text-xs text-fg-muted tabular-nums">
                          {c.delivered} {c.delivered === 1 ? 'entregue' : 'entregues'} · {c.openOnTrack} em andamento
                          {c.overdue > 0 && <span className="text-danger font-semibold"> · {plural(c.overdue, 'atrasada', 'atrasadas')}</span>}
                        </span>
                      </span>
                      <span className="hidden sm:block w-24 shrink-0 text-right text-xs tabular-nums">
                        <strong className="text-white text-sm font-semibold">{c.total}</strong> <span className="text-fg-muted">no total</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {clientRows.length > CLIENTS_PREVIEW && (
              <button
                type="button"
                onClick={() => setShowAllClients((v) => !v)}
                className="mt-3 text-xs font-semibold text-brand hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-brand rounded"
              >
                {showAllClients ? 'Mostrar menos' : `Ver todos os ${clientRows.length} clientes`}
              </button>
            )}
          </>
        )}
      </ReportSection>
    </div>
  );
};

/** Cabeçalho de tabela do Figma: linha bg-panel com cantos de 14 e rótulos em caixa alta. */
const TH =
  'bg-panel py-3 px-3 text-[11px] leading-[14px] font-semibold uppercase tracking-[0.06em] text-fg-muted whitespace-nowrap first:rounded-l-[14px] last:rounded-r-[14px]';

/** Avatar 32: foto ou iniciais sobre o degradê da marca. */
const MemberAvatar: React.FC<{ name: string; initials: string; avatarUrl?: string }> = ({ name, initials, avatarUrl }) =>
  avatarUrl ? (
    <img src={avatarUrl} alt="" title={name} className="w-8 h-8 rounded-full object-cover shrink-0" />
  ) : (
    <span className="w-8 h-8 rounded-full bg-brand-gradient text-white font-semibold text-[11px] flex items-center justify-center shrink-0" aria-hidden>
      {initials}
    </span>
  );
