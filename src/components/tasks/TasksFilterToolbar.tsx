import React from 'react';
import { Users, Star, ChevronDown, Check, Filter } from 'lucide-react';
import { Employee } from '../../types';
import { CurrentUserType } from '../../context/AuthContext';
import { isDesignerOrVideomaker } from '../../lib/taskUtils';
import { useDropdownA11y } from '../../hooks/useDropdownA11y';
import { SectionLabel } from '../ui';
import { cargoLabel, resolveCargo } from '../../lib/roles';

export interface RegisteredClient {
  id: string;
  name: string;
  color: string;
  icon?: string;
}

export interface TasksFilterToolbarProps {
  onNewTask?: () => void;
  registeredClients: RegisteredClient[];
  selectedClient: string;
  onClientChange: (clientId: string) => void;

  employees: Employee[];
  selectedMember: string;
  onMemberChange: (memberId: string) => void;

  isMemberDropdownOpen: boolean;
  onMemberDropdownToggle: () => void;
  onMemberDropdownClose: () => void;

  memberFilterSearch: string;
  onMemberFilterSearchChange: (search: string) => void;

  currentUser: CurrentUserType | null;

  showDoneColumn: boolean;
  onShowDoneColumnToggle: () => void;
  /** A chave "Exibir concluídas" só age nas colunas do quadro; na lista ela fica oculta. */
  showDoneColumnToggle?: boolean;

  totalFilteredTasks: number;
}

/** Marca do cliente na pílula: logo pequeno quando existe, senão a bolinha na cor do cliente. */
const ClientMark: React.FC<{ client: RegisteredClient }> = ({ client }) => {
  const [failed, setFailed] = React.useState(false);
  if (client.icon && !failed) {
    return (
      <img
        src={client.icon}
        alt=""
        aria-hidden="true"
        className="w-4 h-4 rounded-full object-contain shrink-0"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="w-2 h-2 rounded-full shrink-0"
      style={{ backgroundColor: client.color || 'var(--color-fg-muted)' }}
    />
  );
};

// Item de lista dentro dos menus suspensos (cliente e responsável)
const menuItemClass = (selected: boolean) =>
  `w-full text-left flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-brand ${
    selected ? 'bg-brand-soft text-white' : 'text-fg-muted hover:bg-panel hover:text-white'
  }`;

const menuSearchClass =
  'w-full h-9 px-3 bg-field border border-line rounded-xl text-[13px] text-white placeholder:text-fg-subtle focus:outline-none focus:border-brand transition-colors';

export const TasksFilterToolbar: React.FC<TasksFilterToolbarProps> = React.memo(({
  registeredClients,
  selectedClient,
  onClientChange,
  employees,
  selectedMember,
  onMemberChange,
  isMemberDropdownOpen,
  onMemberDropdownToggle,
  onMemberDropdownClose,
  memberFilterSearch,
  onMemberFilterSearchChange,
  currentUser,
  showDoneColumn,
  onShowDoneColumnToggle,
  showDoneColumnToggle = true,
  totalFilteredTasks,
}) => {
  const [isClientDropdownOpen, setIsClientDropdownOpen] = React.useState(false);
  useDropdownA11y(isClientDropdownOpen, () => setIsClientDropdownOpen(false));
  const [clientFilterSearch, setClientFilterSearch] = React.useState('');

  const selectedClientObj = registeredClients.find((c) => c.id === selectedClient);
  const selectedEmployee =
    selectedMember !== 'all' && selectedMember !== 'mine' ? employees.find((e) => e.id === selectedMember) : undefined;
  const memberLabel =
    selectedMember === 'mine'
      ? 'Minhas atividades'
      : selectedEmployee
      ? selectedEmployee.name
      : 'Filtros';
  const hasMemberFilter = selectedMember !== 'all' && memberLabel !== 'Filtros';

  return (
    <div className="flex flex-row items-center justify-between gap-3 w-full relative z-40">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {/* Celular: clientes num menu suspenso */}
        <div className="relative md:hidden flex-1 min-w-0">
          <button
            aria-haspopup="true"
            aria-expanded={isClientDropdownOpen}
            type="button"
            onClick={() => setIsClientDropdownOpen(!isClientDropdownOpen)}
            className="flex items-center justify-between w-full h-10 gap-2 bg-surface text-white rounded-full px-3.5 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap overflow-hidden"
          >
            <span className="flex items-center gap-2 truncate">
              {selectedClientObj ? (
                <>
                  <ClientMark client={selectedClientObj} />
                  <span className="truncate">{selectedClientObj.name}</span>
                </>
              ) : (
                <span>Todos os clientes</span>
              )}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-fg-muted shrink-0 transition-transform duration-200 ${isClientDropdownOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          {isClientDropdownOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsClientDropdownOpen(false)} />
              <div
                data-menu
                className="absolute left-0 top-full mt-2 w-64 bg-raised rounded-2xl border border-line shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150"
              >
                <div className="mb-2">
                  <input
                    type="text"
                    placeholder="Buscar cliente..."
                    value={clientFilterSearch}
                    onChange={(e) => setClientFilterSearch(e.target.value)}
                    className={menuSearchClass}
                  />
                </div>

                <div className="space-y-0.5 max-h-64 overflow-y-auto">
                  <div
                    onClick={() => {
                      onClientChange('all');
                      setIsClientDropdownOpen(false);
                    }}
                    className={menuItemClass(selectedClient === 'all')}
                  >
                    <span className="text-[13px] font-medium">Todos os clientes</span>
                    {selectedClient === 'all' && <Check className="w-4 h-4 text-brand" aria-hidden="true" />}
                  </div>

                  <div className="h-px bg-line my-1.5" />

                  {registeredClients
                    .filter((c) => c.name.toLowerCase().includes(clientFilterSearch.toLowerCase()))
                    .map((client) => {
                      const isSelected = selectedClient === client.id;
                      return (
                        <div
                          key={client.id}
                          onClick={() => {
                            onClientChange(isSelected ? 'all' : client.id);
                            setIsClientDropdownOpen(false);
                          }}
                          className={menuItemClass(isSelected)}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <ClientMark client={client} />
                            <span className="text-[13px] font-medium truncate">{client.name}</span>
                          </span>
                          {isSelected && <Check className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />}
                        </div>
                      );
                    })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Computador: pílulas de cliente */}
        <div className="hidden md:flex flex-nowrap items-center gap-2 overflow-x-auto min-w-0 no-scrollbar">
          <button
            type="button"
            onClick={() => onClientChange('all')}
            aria-label="Filtrar por todos os clientes"
            aria-pressed={selectedClient === 'all'}
            className={`shrink-0 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              selectedClient === 'all' ? 'bg-ink text-on-ink' : 'bg-surface text-white hover:bg-line'
            }`}
          >
            Todos os clientes
          </button>

          {registeredClients.map((client) => {
            const isSelected = selectedClient === client.id;
            return (
              <button
                key={client.id}
                type="button"
                onClick={() => onClientChange(isSelected ? 'all' : client.id)}
                aria-label={`Filtrar por cliente ${client.name}`}
                aria-pressed={isSelected}
                title={`Filtrar por ${client.name}`}
                className={`flex items-center shrink-0 gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isSelected ? 'bg-ink text-on-ink' : 'bg-surface text-white hover:bg-line'
                }`}
              >
                <ClientMark client={client} />
                <span className="truncate max-w-[140px]">{client.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <span className="text-[13px] text-fg-muted hidden lg:block whitespace-nowrap">
          <span className="font-semibold text-white tabular-nums">{totalFilteredTasks}</span> tarefas
        </span>

        {/* "Filtros": responsável e coluna de concluídas */}
        <div className="relative">
          <button
            type="button"
            onClick={onMemberDropdownToggle}
            aria-haspopup="true"
            aria-expanded={isMemberDropdownOpen}
            className={`flex items-center gap-2 h-10 px-4 rounded-full border bg-transparent text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap ${
              hasMemberFilter ? 'border-brand' : 'border-line-strong hover:border-line-hover'
            }`}
          >
            {selectedMember === 'mine' ? (
              <Star className="w-4 h-4 text-brand fill-current" aria-hidden="true" />
            ) : (
              <Filter className={`w-4 h-4 ${hasMemberFilter ? 'text-brand' : ''}`} aria-hidden="true" />
            )}
            <span className="truncate max-w-[120px] sm:max-w-[160px]">{memberLabel}</span>
          </button>

          {isMemberDropdownOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={onMemberDropdownClose} />
              <div className="absolute right-0 top-full mt-2 w-72 bg-raised rounded-2xl border border-line shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                {/* Coluna de concluídas (só no quadro) */}
                {showDoneColumnToggle && (<>
                <div className="flex items-center justify-between gap-3 px-2.5 py-2">
                  <span className="text-[13px] font-medium text-white">Exibir concluídas</span>
                  <button
                    aria-label="Exibir Concluídas"
                    id="toggle-done-column"
                    title="Exibir Concluídas"
                    type="button"
                    role="switch"
                    aria-checked={showDoneColumn}
                    onClick={onShowDoneColumnToggle}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                      showDoneColumn ? 'bg-brand-gradient' : 'bg-line-hover'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                        showDoneColumn ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="h-px bg-line my-1.5" />
                </>)}

                <SectionLabel className="px-2.5 pt-1 pb-2">Responsável</SectionLabel>
                <div className="mb-2">
                  <input
                    type="text"
                    placeholder="Buscar membro..."
                    value={memberFilterSearch}
                    onChange={(e) => onMemberFilterSearchChange(e.target.value)}
                    className={menuSearchClass}
                  />
                </div>

                <div className="space-y-0.5 max-h-64 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => {
                      onMemberChange('all');
                      onMemberDropdownClose();
                    }}
                    className={menuItemClass(selectedMember === 'all')}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-panel flex items-center justify-center text-fg-muted">
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <span className="text-[13px] font-medium">Todos os membros</span>
                    </span>
                    {selectedMember === 'all' && <Check className="w-4 h-4 text-brand" aria-hidden="true" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onMemberChange('mine');
                      onMemberDropdownClose();
                    }}
                    className={menuItemClass(selectedMember === 'mine')}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-brand-soft flex items-center justify-center text-brand shrink-0">
                        <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="text-[13px] font-medium block">Minhas atividades</span>
                        <span className="text-xs text-fg-subtle block truncate">
                          {currentUser?.name || currentUser?.username || 'Minhas Tarefas'}
                        </span>
                      </span>
                    </span>
                    {selectedMember === 'mine' && <Check className="w-4 h-4 text-brand" aria-hidden="true" />}
                  </button>

                  <div className="h-px bg-line my-1.5" />

                  {/* Lista de membros: apenas Designers e Videomakers */}
                  {employees
                    .filter((emp) => isDesignerOrVideomaker(emp))
                    .filter(
                      (emp) =>
                        emp.name.toLowerCase().includes(memberFilterSearch.toLowerCase()) ||
                        cargoLabel(resolveCargo(emp)).toLowerCase().includes(memberFilterSearch.toLowerCase())
                    )
                    .map((emp) => {
                      const isSelected = selectedMember === emp.id;
                      return (
                        <button
                          type="button"
                          key={emp.id}
                          onClick={() => {
                            onMemberChange(emp.id);
                            onMemberDropdownClose();
                          }}
                          className={menuItemClass(isSelected)}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            {emp.avatarUrl ? (
                              <img src={emp.avatarUrl} alt={emp.name} className="w-6 h-6 rounded-full object-cover shrink-0" />
                            ) : (
                              <span className="w-6 h-6 rounded-full bg-brand-gradient text-white font-semibold text-[10px] flex items-center justify-center shrink-0">
                                {emp.initials}
                              </span>
                            )}
                            <span className="min-w-0">
                              <span className="text-[13px] font-medium block truncate">{emp.name}</span>
                              <span className="text-xs text-fg-subtle block truncate">{cargoLabel(resolveCargo(emp))}</span>
                            </span>
                          </span>
                          {isSelected && <Check className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
});
