import React, { useState } from 'react';
import { Plus, X, Check } from 'lucide-react';
import { Employee, Project, TaskMember } from '../../../../types';
import { Avatar } from '../../../ui/Avatar';
import { useDropdownA11y } from '../../../../hooks/useDropdownA11y';
import { cargoLabel, resolveCargo } from '../../../../lib/roles';

export const TaskMembersAndClients: React.FC<{
  taskMembers: TaskMember[];
  employees: Employee[];
  projects: Project[];
  selectedLabels: string[];
  handleAddMember: (empId: string) => void;
  handleRemoveMember: (empId: string) => void;
  handleToggleLabel: (clientName: string) => void;
}> = ({
  taskMembers,
  employees,
  projects,
  selectedLabels,
  handleAddMember,
  handleRemoveMember,
  handleToggleLabel,
}) => {
  const [isMembersPopoverOpen, setIsMembersPopoverOpen] = useState(false);
  useDropdownA11y(isMembersPopoverOpen, () => setIsMembersPopoverOpen(false));
  const [memberSearchQuery, setMemberSearchQuery] = useState('');

  const [isLabelsPopoverOpen, setIsLabelsPopoverOpen] = useState(false);
  useDropdownA11y(isLabelsPopoverOpen, () => setIsLabelsPopoverOpen(false));
  const [labelSearchQuery, setLabelSearchQuery] = useState('');

  return (
    <div className={`flex flex-col gap-[18px] static ${(isMembersPopoverOpen || isLabelsPopoverOpen) ? 'z-[60]' : 'z-10'}`}>
      {/* Membros */}
      <div className={`static ${isMembersPopoverOpen ? 'z-[60]' : 'z-20'}`}>
        <label className="block text-[11px] leading-[14px] font-semibold uppercase tracking-[0.06em] text-fg-muted mb-2">
          Membros do Time
        </label>
        <div className="flex items-center gap-2 flex-wrap">
          {(() => {
            const getGroup = (emp?: Employee) => {
              if (!emp) return 3;
              const cargo = resolveCargo(emp);
              if (cargo === 'admin') return 0;
              if (cargo === 'ceo_coo') return 1;
              if (cargo === 'gestor') return 2;
              return 3;
            };

            const sortedMembers = [...taskMembers].sort((a, b) => {
              const empA = employees.find((e) => e.id === a.id);
              const empB = employees.find((e) => e.id === b.id);
              const groupA = getGroup(empA);
              const groupB = getGroup(empB);

              if (groupA !== groupB) {
                return groupA - groupB;
              }
              return (empA?.name || '').localeCompare(empB?.name || '');
            });

            return sortedMembers.map((member) => {
              const emp = employees.find((e) => e.id === member.id);
              if (!emp) return null;
              return (
                <div
                  key={member.id}
                  className="relative flex group cursor-pointer shrink-0 active:scale-95 transition-transform"
                  onClick={() => handleRemoveMember(member.id)}
                  title={`${emp.name} (Clique para remover)`}
                >
                  <Avatar
                    src={emp.avatarUrl}
                    name={emp.name}
                    alt={emp.name}
                    size="md"
                    className="!w-10 !h-10 ring-2 ring-panel group-hover:ring-danger transition-all text-[13px] font-semibold [&>div]:![background-image:linear-gradient(135deg,var(--color-brand-alt)_0%,var(--color-brand)_100%)] [&>div]:!border-0"
                  />
                  <div className="absolute -top-1 -right-1 bg-danger text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                    <X className="w-2.5 h-2.5" />
                  </div>
                </div>
              );
            });
          })()}

          {/* Add Member Button */}
          <div className="flex flex-col gap-1.5 items-center">
            <div className="relative flex shrink-0">
              <button aria-haspopup="true" aria-expanded={isMembersPopoverOpen} aria-label="Adicionar Membro"
                type="button"
                onClick={() => {
                  setIsMembersPopoverOpen(!isMembersPopoverOpen);
                  setIsLabelsPopoverOpen(false);
                }}
                className="w-10 h-10 rounded-full border border-dashed bg-transparent flex items-center justify-center text-fg-muted hover:text-brand transition-all active:scale-95 cursor-pointer"
                title="Adicionar Membro"
              >
                <Plus className="w-[18px] h-[18px]" />
              </button>
            </div>
          </div>
        </div>

        {/* Members Popover Dropdown */}
        {isMembersPopoverOpen && (
          <>
            <div
              className="fixed inset-0 z-[55] backdrop-blur-[2px]"
              onClick={() => setIsMembersPopoverOpen(false)}
            />
            <div data-menu className="absolute bottom-0 left-0 right-0 w-full bg-surface border-t border-l border-line rounded-tl-2xl shadow-[0_-20px_50px_rgba(0,0,0,0.5)] p-4 sm:p-6 z-[60] animate-in slide-in-from-bottom-12 duration-200 flex flex-col max-h-full">
              <div className="flex items-center justify-between pb-3 border-b border-line mb-3 shrink-0">
                <div className="w-5" />
                <h4 className="text-sm font-semibold text-center text-white">
                  Membros
                </h4>
                <button aria-label="Fechar"
                  type="button"
                  onClick={() => setIsMembersPopoverOpen(false)}
                  className="text-fg-muted hover:text-white p-1 rounded-md transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col flex-1 min-h-0 space-y-3">
                <div className="relative shrink-0">
                  <input
                    type="text"
                    placeholder="Buscar membros..."
                    value={memberSearchQuery}
                    onChange={(e) => setMemberSearchQuery(e.target.value)}
                    className="w-full px-3.5 py-2.5 !bg-canvas rounded-xl text-[13px] text-white font-medium focus:outline-none transition-all"
                  />
                </div>

                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted pt-1 shrink-0">Membros do Time</div>

                <div className="flex-1 overflow-y-auto pr-1 space-y-1 custom-scrollbar">
                  {employees
                    .filter((emp) =>
                      emp.name.toLowerCase().includes(memberSearchQuery.toLowerCase())
                    )
                    .map((emp, index) => {
                      const isSelected = taskMembers.some((m) => m.id === emp.id);
                      return (
                        <div
                          key={emp.id}
                          onClick={() => {
                            if (isSelected) handleRemoveMember(emp.id);
                            else handleAddMember(emp.id);
                          }}
                          className={`flex items-center gap-3 p-2.5 rounded-xl cursor-pointer transition-colors animate-in slide-in-from-right-2 fade-in duration-300 fill-mode-both ${
                            isSelected ? 'bg-panel' : 'hover:bg-panel'
                          }`}
                          style={{ 
                            border: isSelected ? '1px solid color-mix(in srgb, var(--color-brand) 50%, transparent)' : '1px solid transparent',
                            animationDelay: `${index * 20}ms`
                          }}
                        >
                          <div 
                            className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${isSelected ? 'bg-brand-gradient' : ''}`}
                            style={{ border: isSelected ? 'none' : '1px solid var(--color-line-strong)' }}
                          >
                            {isSelected && <Check className="w-3 h-3 text-white stroke-[3]" />}
                          </div>
                          
                          <Avatar
                            src={emp.avatarUrl}
                            name={emp.name}
                            alt={emp.name}
                            size="xs"
                            ring={false}
                            className="!w-7 !h-7 rounded-lg shrink-0"
                          />
                          
                          <div className="truncate flex-1 min-w-0">
                            <span className="font-semibold text-[13px] block truncate text-white">
                              {emp.name}
                            </span>
                            <span className="text-xs text-fg-muted block truncate">
                              {cargoLabel(resolveCargo(emp))}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Clientes */}
      <div className={`static ${isLabelsPopoverOpen ? 'z-[60]' : 'z-20'}`}>
        <label className="block text-[11px] leading-[14px] font-semibold uppercase tracking-[0.06em] text-fg-muted mb-2">
          Cliente <span className="text-brand">*</span>
        </label>
        <div className="flex items-center gap-2 flex-wrap">
          {selectedLabels.length > 0 && selectedLabels.map((lbl) => {
            const clientObj = projects.find(
              (p) => p.name.toLowerCase().trim() === lbl.toLowerCase().trim()
            );
            return (
              <div
                key={lbl}
                onClick={() => handleToggleLabel(lbl)}
                className="group inline-flex items-center gap-1.5 h-8 pl-2.5 pr-3 rounded-full bg-surface text-[13px] font-medium text-white cursor-pointer shrink-0 max-w-full active:scale-95 transition-all hover:bg-danger-soft hover:text-danger"
                title={`${lbl} (Clique para remover)`}
              >
                {clientObj?.logoUrl ? (
                  <img
                    src={clientObj.logoUrl}
                    alt=""
                    className="w-4 h-4 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <span
                    className="w-2 h-2 rounded-full shrink-0 bg-white group-hover:bg-danger"
                    style={clientObj?.labelColor ? { backgroundColor: clientObj.labelColor } : undefined}
                  />
                )}
                <span className="truncate">{lbl}</span>
                <X className="w-3 h-3 shrink-0 hidden group-hover:block" />
              </div>
            );
          })}

          <button aria-haspopup="true" aria-expanded={isLabelsPopoverOpen} aria-label="Adicionar Cliente"
            type="button"
            onClick={() => {
              setIsLabelsPopoverOpen(!isLabelsPopoverOpen);
              setIsMembersPopoverOpen(false);
            }}
            className="w-8 h-8 rounded-full bg-transparent border border-dashed text-fg-muted hover:text-brand flex items-center justify-center transition-all active:scale-95 shrink-0 cursor-pointer"
            title="Adicionar Cliente"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Clientes Popover Dropdown */}
        {isLabelsPopoverOpen && (
          <>
            <div
              className="fixed inset-0 z-[55] backdrop-blur-[2px]"
              onClick={() => setIsLabelsPopoverOpen(false)}
            />
            <div data-menu className="absolute bottom-0 left-0 right-0 w-full bg-surface border-t border-l border-line rounded-tl-2xl shadow-[0_-20px_50px_rgba(0,0,0,0.5)] p-4 sm:p-6 z-[60] animate-in slide-in-from-bottom-12 duration-200 flex flex-col max-h-full">
              <div className="flex items-center justify-between pb-3 border-b border-line mb-3 shrink-0">
                <div className="w-5" />
                <h4 className="text-sm font-semibold text-center text-white">
                  Clientes
                </h4>
                <button aria-label="Fechar"
                  type="button"
                  onClick={() => setIsLabelsPopoverOpen(false)}
                  className="text-fg-muted hover:text-white p-1 rounded-md transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col flex-1 min-h-0 space-y-3">
                <div className="relative shrink-0">
                  <input
                    type="text"
                    placeholder="Buscar cliente..."
                    value={labelSearchQuery}
                    onChange={(e) => setLabelSearchQuery(e.target.value)}
                    className="w-full px-3.5 py-2.5 !bg-canvas rounded-xl text-[13px] text-white font-medium focus:outline-none transition-all"
                  />
                </div>

                <div className="flex-1 overflow-y-auto pr-1 space-y-1 custom-scrollbar">
                  {projects
                    .filter((c) => {
                      const id = (c.id || '').toLowerCase();
                      const cat = (c.category || '').toLowerCase();
                      const name = (c.name || '').toLowerCase();
                      const isSystem =
                        id === 'system-settings' ||
                        id === 'google-drive-token' ||
                        id.startsWith('system-') ||
                        cat === 'system' ||
                        name.includes('google drive') ||
                        name.includes('auth token');
                      return !isSystem && name.includes(labelSearchQuery.toLowerCase());
                    })
                    .map((c, index) => {
                      const isSelected = selectedLabels.some(
                        (l) => l.toLowerCase() === c.name.toLowerCase()
                      );
                      return (
                        <div
                          key={c.id}
                          onClick={() => handleToggleLabel(c.name)}
                          className={`flex items-center gap-3 p-2.5 rounded-xl cursor-pointer transition-colors animate-in slide-in-from-right-2 fade-in duration-300 fill-mode-both ${
                            isSelected ? 'bg-panel' : 'hover:bg-panel'
                          }`}
                          style={{ 
                            border: isSelected ? '1px solid color-mix(in srgb, var(--color-brand) 50%, transparent)' : '1px solid transparent',
                            animationDelay: `${index * 20}ms`
                          }}
                        >
                          <div 
                            className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${isSelected ? 'bg-brand-gradient' : ''}`}
                            style={{ border: isSelected ? 'none' : '1px solid var(--color-line-strong)' }}
                          >
                            {isSelected && <Check className="w-3 h-3 text-white stroke-[3]" />}
                          </div>

                          <div className="w-7 h-7 rounded-lg bg-canvas border border-line flex items-center justify-center overflow-hidden shrink-0 p-0.5">
                            {c.logoUrl ? (
                              <img
                                src={c.logoUrl}
                                alt={c.name}
                                className="w-full h-full object-contain"
                              />
                            ) : (
                              <div className="w-full h-full rounded-md bg-brand-gradient text-white flex items-center justify-center font-semibold text-[11px]">
                                {c.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                          </div>

                          <div className="truncate flex-1 min-w-0">
                            <span className="font-semibold text-[13px] block truncate text-white">{c.name}</span>
                            {c.category && (
                              <span className="text-xs text-fg-muted block truncate">{c.category}</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
