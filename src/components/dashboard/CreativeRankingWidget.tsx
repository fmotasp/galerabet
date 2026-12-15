import React, { useState, useMemo } from 'react';
import { Panel, PanelHeader, Segmented, SegmentedOption, SectionLabel } from '../ui';
import { Employee, Task } from '../../types';
import { isTaskCompleted, parseTaskDueDate } from '../../lib/taskDateUtils';
import { sumTaskWeight } from '../../lib/taskUtils';

const RANKING_HELP_TEXT =
  'O ranking contabiliza as tarefas em que o criativo é o responsável. A taxa (%) representa a proporção de tarefas concluídas/entregues sobre o total de demandas atribuídas no período.';

interface CreativeRankingWidgetProps {
  employees: Employee[];
  tasks: Task[];
  onSelectEmployee?: (emp: Employee) => void;
}

export const CreativeRankingWidget: React.FC<CreativeRankingWidgetProps> = ({
  employees,
  tasks,
  onSelectEmployee,
}) => {
  const [selectedRole, setSelectedRole] = useState<'all' | 'designer' | 'videomaker'>('all');
  const [selectedPeriod, setSelectedPeriod] = useState<'all' | 'month' | '7d'>('all');
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [isHelpOpen, setIsHelpOpen] = useState<boolean>(false);

  // Filtra as tarefas de acordo com o período selecionado
  const filteredTasks = useMemo(() => {
    if (selectedPeriod === 'all') return tasks;
    const now = new Date();

    return tasks.filter((t) => {
      const dateObj =
        parseTaskDueDate(t.dueDate) ||
        parseTaskDueDate(t.createdAt) ||
        (t.createdAt ? new Date(t.createdAt) : null);

      if (!dateObj || isNaN(dateObj.getTime())) return true;

      if (selectedPeriod === '7d') {
        const diffDays = (now.getTime() - dateObj.getTime()) / (1000 * 3600 * 24);
        return diffDays >= 0 && diffDays <= 7;
      }
      if (selectedPeriod === 'month') {
        return (
          dateObj.getMonth() === now.getMonth() &&
          dateObj.getFullYear() === now.getFullYear()
        );
      }
      return true;
    });
  }, [tasks, selectedPeriod]);

  // Filtra colaboradores exclusivos de criação (Designers e Video Makers)
  const rankingList = useMemo(() => {
    return employees
      .filter((emp) => {
        const role = (emp.role || '').toLowerCase();
        const dept = (emp.department || '').toLowerCase();
        const tags = (emp.tags || []).map((t) => t.toLowerCase());

        const isDesigner =
          role.includes('design') ||
          dept.includes('design') ||
          tags.some((t) => t.includes('design'));

        const isVideoMaker =
          role.includes('video') ||
          role.includes('maker') ||
          role.includes('motion') ||
          role.includes('audiovisual') ||
          role.includes('edição') ||
          dept.includes('audiovisual') ||
          dept.includes('video') ||
          tags.some((t) => t.includes('video') || t.includes('maker') || t.includes('motion'));

        const empNameLower = (emp.name || '').toLowerCase();
        const isExplicitCreative =
          empNameLower.includes('felipe mota') ||
          empNameLower.includes('giovanni dias') ||
          emp.id === 'emp-felipe' ||
          emp.id === 'emp-1788927461378';

        if (!isDesigner && !isVideoMaker && !isExplicitCreative) return false;

        if (selectedRole === 'designer') return isDesigner || isExplicitCreative;
        if (selectedRole === 'videomaker') return isVideoMaker;

        return true;
      })
      .map((emp) => {
        const empId = emp.id.toLowerCase().trim();
        const empFullName = emp.name.toLowerCase().trim();
        const empFirstName = empFullName.split(' ')[0].trim();
        const empEmailPrefix = (emp.email || '').split('@')[0].toLowerCase().trim();

        // Identifica demandas deste colaborador
        const empTasks = filteredTasks.filter((task) => {
          if (task.assigneeId && (task.assigneeId === emp.id || task.assigneeId.toLowerCase().trim() === empId)) {
            return true;
          }
          if (task.assigneeName) {
            const aName = task.assigneeName.toLowerCase().trim();
            if (aName === empFullName) {
              return true;
            }
          }
          if (task.members && task.members.length > 0) {
            const isMember = task.members.some((m) => {
              if (!m) return false;
              const mId = (m.id || '').toLowerCase().trim();
              const mName = (m.name || '').toLowerCase().trim();
              return mId === empId || mName === empFullName;
            });
            if (isMember) return true;
          }

          return false;
        });

        // Contabiliza tarefas concluídas E tarefas que estão em aprovação/entregues
        const isTaskDoneOrInReview = (t: Task): boolean => {
          const s = (t.status || '').toLowerCase().trim();
          return (
            isTaskCompleted(t) ||
            s === 'in_review' ||
            s === 'postar' ||
            s.includes('aprov') ||
            s.includes('revis') ||
            Boolean(t.deliveredAt)
          );
        };

        // Cada ponto da demanda conta como uma entrega (padrão: 1 ponto = 1 entrega)
        const total = sumTaskWeight(empTasks);
        const completed = sumTaskWeight(empTasks.filter(isTaskDoneOrInReview));

        const rate = total > 0 ? Math.round((completed / total) * 100) : 0;

        return {
          employee: emp,
          total,
          completed,
          rate,
        };
      })
      .sort((a, b) => {
        if (b.completed !== a.completed) {
          return b.completed - a.completed;
        }
        if (b.rate !== a.rate) {
          return b.rate - a.rate;
        }
        return b.total - a.total;
      });
  }, [employees, filteredTasks, selectedRole]);

  // Top 3 Colaboradores para o Pódio
  const top1 = rankingList[0] || null;
  const top2 = rankingList[1] || null;
  const top3 = rankingList[2] || null;
  const others = rankingList.slice(3);
  const visibleOthers = isExpanded ? others : others.slice(0, 3);

  type RankItem = (typeof rankingList)[number];

  const roleOptions: SegmentedOption<'all' | 'designer' | 'videomaker'>[] = [
    { value: 'all', label: 'Todos' },
    { value: 'designer', label: 'Designers' },
    { value: 'videomaker', label: 'Vídeos' },
  ];
  const periodOptions: SegmentedOption<'all' | 'month' | '7d'>[] = [
    { value: 'all', label: 'Geral' },
    { value: 'month', label: 'Mês' },
    { value: '7d', label: '7d' },
  ];

  // Avatar redondo: foto ou iniciais sobre o degradê da marca
  const renderAvatar = (emp: Employee, sizeClass: string, textClass: string) => (
    <div
      className={`${sizeClass} rounded-full bg-brand-gradient overflow-hidden shrink-0 flex items-center justify-center font-medium text-on-ink ${textClass}`}
    >
      {emp.avatarUrl ? (
        <img src={emp.avatarUrl} alt={emp.name} className="w-full h-full object-cover" />
      ) : (
        emp.initials || emp.name.slice(0, 2)
      )}
    </div>
  );

  // Cartão do pódio (TOP 1 em degradê e mais alto)
  const renderPodium = (item: RankItem | null, place: 1 | 2 | 3) => {
    const isFirst = place === 1;
    if (!item) {
      return (
        <div
          className={`w-full rounded-card bg-panel flex items-center justify-center text-xs text-fg-subtle ${
            isFirst ? 'h-[196px]' : 'h-[170px]'
          }`}
        >
          -
        </div>
      );
    }
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelectEmployee && onSelectEmployee(item.employee)}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && onSelectEmployee) {
            e.preventDefault();
            onSelectEmployee(item.employee);
          }
        }}
        className={`w-full rounded-card px-2 flex flex-col items-center justify-center text-center min-w-0 cursor-pointer transition-transform hover:-translate-y-1 ${
          isFirst ? 'h-[196px] bg-brand-gradient text-white' : 'h-[170px] bg-panel'
        }`}
      >
        <span
          className={`text-[11px] leading-[14px] font-semibold uppercase tracking-[0.06em] ${
            isFirst ? 'text-white' : 'text-fg-muted'
          }`}
        >
          TOP {place}
        </span>
        <div className="mt-2.5">{renderAvatar(item.employee, 'w-11 h-11', 'text-sm')}</div>
        <h4 className="mt-2.5 text-[15px] leading-[22px] font-semibold text-white truncate max-w-full">
          {item.employee.name.split(' ')[0]}
        </h4>
        <span className={`mt-1 text-xs leading-[17px] truncate max-w-full ${isFirst ? 'text-white/85' : 'text-fg-muted'}`}>
          {item.employee.role || (isFirst ? 'Líder' : 'Criativo')}
        </span>
        <span className="mt-2 text-[13px] leading-[19px] font-medium text-white whitespace-nowrap">
          {item.completed} feitas · {item.rate}%
        </span>
      </div>
    );
  };

  return (
    <Panel>
      <PanelHeader
        title={
          <span className="inline-flex items-center gap-1.5">
            Ranking Criativo
            {/* Botão em vez de title=: o title não aparece com toque no celular */}
            <button
              type="button"
              onClick={() => setIsHelpOpen((v) => !v)}
              aria-expanded={isHelpOpen}
              aria-label="Como o ranking é calculado"
              title={RANKING_HELP_TEXT}
              className="shrink-0 flex items-center justify-center w-6 h-6 sm:w-4 sm:h-4 rounded-full bg-panel text-fg-muted text-[11px] cursor-help font-normal"
            >
              ?
            </button>
          </span>
        }
        subtitle="Top produtividade de Design & Vídeo"
      />

      {isHelpOpen && (
        <p className="mt-4 text-xs text-fg-muted bg-panel rounded-xl p-3 leading-relaxed">
          {RANKING_HELP_TEXT}
        </p>
      )}

      {/* Filtros: cargo e período */}
      <div className="mt-5 flex items-center justify-between gap-2 flex-wrap">
        <Segmented
          options={roleOptions}
          value={selectedRole}
          onChange={setSelectedRole}
          ariaLabel="Filtrar ranking por cargo"
        />
        <Segmented
          options={periodOptions}
          value={selectedPeriod}
          onChange={setSelectedPeriod}
          ariaLabel="Filtrar ranking por período"
        />
      </div>

      {/* Pódio dos 3 primeiros */}
      <div className="mt-5 grid grid-cols-3 gap-3 items-end">
        {renderPodium(top2, 2)}
        {renderPodium(top1, 1)}
        {renderPodium(top3, 3)}
      </div>

      {/* Do 4º lugar em diante */}
      {others.length > 0 && (
        <div className="mt-5">
          <SectionLabel>Classificação ({rankingList.length})</SectionLabel>

          <div className="mt-1">
            {visibleOthers.map((item, idx) => {
              const rankPos = idx + 4;

              return (
                <div
                  key={item.employee.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectEmployee && onSelectEmployee(item.employee)}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && onSelectEmployee) {
                      e.preventDefault();
                      onSelectEmployee(item.employee);
                    }
                  }}
                  className="group flex items-center justify-between gap-3 py-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 text-[13px] leading-[19px] text-fg-subtle shrink-0">#{rankPos}</span>
                    {renderAvatar(item.employee, 'w-6 h-6', 'text-[10px]')}
                    <div className="min-w-0">
                      <div className="text-sm leading-[21px] font-semibold text-white truncate group-hover:text-brand transition-colors">
                        {item.employee.name}
                      </div>
                      <div className="text-xs leading-[17px] text-fg-muted truncate">
                        {item.employee.role || 'Criativo'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <span className="text-[13px] leading-[19px] text-white whitespace-nowrap">
                      {item.completed} entregas
                    </span>
                    <span className="text-[13px] leading-[19px] text-fg-muted w-8 text-right">{item.rate}%</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Ver mais / menos no ranking */}
          {others.length > 3 && (
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className="mt-2 text-sm font-medium text-brand hover:brightness-125 transition cursor-pointer"
            >
              {isExpanded ? 'Mostrar menos' : `Ver mais (+${others.length - 3})`}
            </button>
          )}
        </div>
      )}
    </Panel>
  );
};
