import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { realtimeHub } from '../lib/realtimeHub';
import { Employee } from '../types';
import { INITIAL_EMPLOYEES } from '../data/mockData';
import {
  encodeEmployeeLocationWithAvatar,
  decodeEmployeeLocationWithAvatar,
} from '../lib/taskUtils';

export interface EmployeesContextType {
  employees: Employee[];
  addEmployee: (employee: Omit<Employee, 'id'>) => Promise<Employee | null> | void;
  updateEmployee: (id: string, updates: Partial<Employee>) => Promise<boolean>;
  deleteEmployee: (id: string) => Promise<void>;
  setEmployees: React.Dispatch<React.SetStateAction<Employee[]>>;
}

const EmployeesContext = createContext<EmployeesContextType | null>(null);

export const EmployeesProvider: React.FC<{
  children: React.ReactNode;
  addToast: (title: string, message?: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  addActivity: (userName: string, userInitials: string, message: string, dotColor?: any) => void;
}> = ({ children, addToast, addActivity }) => {
  const mapRowToEmployee = (row: any): Employee => {
    const rawLocation = row.location || 'Brasil';
    const { cleanLocation, avatarUrl: decodedAvatarUrl } = decodeEmployeeLocationWithAvatar(rawLocation);
    const resolvedAvatarUrl = row.avatar_url || decodedAvatarUrl || '';

    return {
      id: row.id,
      auth_user_id: row.auth_user_id,
      name: row.name || 'Colaborador',
      role: row.role || 'Designer',
      department: row.department || 'Design',
      initials: row.initials || (row.name ? row.name.slice(0, 2).toUpperCase() : 'CO'),
      status: row.status || 'online',
      tags: Array.isArray(row.tags) ? row.tags : [],
      currentWorkload: Number(row.current_workload ?? 50),
      assignedTaskCount: 0,
      collaboratorIds: [],
      email: row.email || '',
      password: row.password || '',
      username: row.username || '',
      location: cleanLocation,
      labelId: row.label_id || '',
      labelColor: row.label_color || 'purple',
      needsPasswordChange: Boolean(row.needs_password_change),
      roleType: row.role_type || 'employee',
      avatarUrl: resolvedAvatarUrl,
    };
  };

  const STORAGE_KEY_EMPLOYEES = 'spine_employees_v1';

  // Employees (Usuários/Membros)
  const [employees, setEmployees] = useState<Employee[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_EMPLOYEES);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (err) {}
    return INITIAL_EMPLOYEES;
  });

  // Salva no LocalStorage sempre que os funcionários mudarem
  useEffect(() => {
    try {
      if (employees && employees.length > 0) {
        localStorage.setItem(STORAGE_KEY_EMPLOYEES, JSON.stringify(employees));
      }
    } catch (err) {}
  }, [employees]);

  // Carrega lista de funcionários diretamente do Supabase e sincroniza em tempo real
  useEffect(() => {
    let isMounted = true;

    const fetchEmployeesFromSupabase = async () => {
      try {
        const { data, error } = await supabase
          .from('employees')
          .select('*')
          .order('name', { ascending: true });

        if (error) {
          console.error('[Supabase] Erro ao carregar funcionários:', error);
          return;
        }

        if (data && isMounted) {
          if (data.length > 0) {
            const mapped = data.map(mapRowToEmployee);
            setEmployees(mapped);
            try {
              localStorage.setItem(STORAGE_KEY_EMPLOYEES, JSON.stringify(mapped));
            } catch (err) {}
          } else {
            console.warn('[Supabase] Array vazio retornado para employees (possível bloqueio por RLS). Mantendo cache local.');
          }
        }
      } catch (err) {
        console.error('[Supabase] Falha de conexão ao carregar funcionários:', err);
      }
    };

    fetchEmployeesFromSupabase();

    // Inscrição Realtime compartilhada para novos funcionários, edições e exclusões
    const unsubscribe = realtimeHub.subscribe('employees', (payload) => {
      if (!isMounted) return;
      if (payload.eventType === 'INSERT' && payload.new) {
        const newEmp = mapRowToEmployee(payload.new);
        setEmployees((prev) => {
          if (prev.some((e) => e.id === newEmp.id)) return prev;
          return [...prev, newEmp].sort((a, b) => a.name.localeCompare(b.name));
        });
      } else if (payload.eventType === 'UPDATE' && payload.new) {
        const updatedEmp = mapRowToEmployee(payload.new);
        setEmployees((prev) =>
          prev.map((e) => (e.id === updatedEmp.id ? { ...e, ...updatedEmp } : e))
        );
      } else if (payload.eventType === 'DELETE' && payload.old) {
        const deletedId = (payload.old as any).id;
        setEmployees((prev) => prev.filter((e) => e.id !== deletedId));
      }
    });

    // Também ouve evento customizado de login para recarregar imediatamente
    const handleLoginEvent = () => {
      fetchEmployeesFromSupabase();
    };
    window.addEventListener('spine_user_logged_in', handleLoginEvent);

    return () => {
      isMounted = false;
      window.removeEventListener('spine_user_logged_in', handleLoginEvent);
      unsubscribe();
    };
  }, []);

  // Employee Actions (Salva no Supabase + Local)
  const addEmployee = async (newEmpData: Omit<Employee, 'id'>) => {
    const id = `emp-${Date.now()}`;
    const newEmp: Employee = {
      ...newEmpData,
      id,
    };
    setEmployees((prev) => [newEmp, ...prev]);

    // Persiste no Supabase com payload sanitizado
    try {
      // APENAS campos que existem na tabela employees do Supabase
      const dbPayload: Record<string, any> = {
        id: newEmp.id,
        name: newEmp.name || '',
        email: newEmp.email || '',
        role: newEmp.role || 'Colaborador',
        department: newEmp.department || 'Design',
        initials: newEmp.initials || '',
        status: newEmp.status || 'online',
      };

      // Campos opcionais — só inclui se tiver valor válido
      if (Array.isArray(newEmp.tags) && newEmp.tags.length > 0) dbPayload.tags = newEmp.tags;
      if (typeof newEmp.currentWorkload === 'number') dbPayload.current_workload = newEmp.currentWorkload;
      if (newEmp.labelId) dbPayload.label_id = newEmp.labelId;
      if (newEmp.labelColor) dbPayload.label_color = newEmp.labelColor;
      if (newEmp.roleType) dbPayload.role_type = newEmp.roleType;
      if (newEmp.username) dbPayload.username = newEmp.username;
      if (newEmp.location) dbPayload.location = newEmp.location;
      if (typeof newEmp.needsPasswordChange === 'boolean') dbPayload.needs_password_change = newEmp.needsPasswordChange;
      if (newEmp.password) dbPayload.password = newEmp.password;
      // Codifica avatarUrl em location (persistência garantida sem depender de coluna avatar_url)
      const encodedLoc = encodeEmployeeLocationWithAvatar(newEmp.location || 'Brasil', newEmp.avatarUrl || '');
      dbPayload.location = encodedLoc;

      const { data, error } = await supabase.from('employees').insert(dbPayload).select();
      if (error) {
        console.error('[addEmployee] Erro no insert principal:', {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
          payload: JSON.stringify(dbPayload),
        });
        // Tenta fallback com apenas os campos essenciais se alguma coluna opcional falhar
        const basicPayload: Record<string, any> = {
          id: newEmp.id,
          name: newEmp.name || '',
          email: newEmp.email || '',
          role: newEmp.role || 'Colaborador',
          department: newEmp.department || 'Design',
          initials: newEmp.initials || '',
          status: newEmp.status || 'online',
          location: encodedLoc,
        };
        console.log('[addEmployee] Tentando fallback com basicPayload:', JSON.stringify(basicPayload));
        const { error: fallbackErr } = await supabase.from('employees').insert(basicPayload);
        if (fallbackErr) {
          console.error('[addEmployee] Fallback também falhou:', {
            message: fallbackErr.message,
            details: fallbackErr.details,
            hint: fallbackErr.hint,
            code: fallbackErr.code,
          });
          addToast('Erro Supabase ⚠️', `Falha ao gravar no Supabase: ${fallbackErr.message}`, 'error');
        } else {
          addToast('Funcionário Salvo ☁️', `${newEmp.name} gravado com sucesso.`, 'success');
        }
      } else {
        addToast('Funcionário Salvo no Supabase ☁️', `${newEmp.name} gravado no banco de dados.`, 'success');
      }
    } catch (sbErr: any) {
      console.error('Supabase employee insert exception:', sbErr);
      addToast('Erro Supabase ⚠️', `Exceção ao gravar no Supabase: ${sbErr.message}`, 'error');
    }

    addActivity('Admin', 'AD', `adicionou ${newEmp.name} como colaborador`, 'purple');
    return newEmp;
  };

  const updateEmployee = async (id: string, updates: Partial<Employee>): Promise<boolean> => {
    setEmployees((prev) =>
      prev.map((emp) => (emp.id === id ? { ...emp, ...updates } : emp))
    );

    // Atualiza no Supabase
    try {
      const currentEmp = employees.find((e) => e.id === id);
      const baseLoc = updates.location !== undefined ? updates.location : (currentEmp?.location || 'Brasil');
      const baseAvatar = updates.avatarUrl !== undefined ? updates.avatarUrl : (currentEmp?.avatarUrl || '');
      const encodedLoc = encodeEmployeeLocationWithAvatar(baseLoc, baseAvatar);

      const payload: any = { id };
      if (updates.name !== undefined) payload.name = updates.name;
      if (updates.role !== undefined) payload.role = updates.role;
      if (updates.roleType !== undefined) payload.role_type = updates.roleType;
      if (updates.department !== undefined) payload.department = updates.department;
      if (updates.initials !== undefined) payload.initials = updates.initials;
      if (updates.status !== undefined) payload.status = updates.status;
      if (updates.tags !== undefined) payload.tags = updates.tags;
      if (updates.currentWorkload !== undefined) payload.current_workload = updates.currentWorkload;
      if (updates.email !== undefined) payload.email = updates.email;
      if (updates.username !== undefined) payload.username = updates.username;
      payload.location = encodedLoc;
      if (updates.labelId !== undefined) payload.label_id = updates.labelId;
      if (updates.labelColor !== undefined) payload.label_color = updates.labelColor;
      if (updates.needsPasswordChange !== undefined) payload.needs_password_change = updates.needsPasswordChange;
      if (updates.password !== undefined) payload.password = updates.password;

      // update (não upsert): a pessoa já existe, e o upsert também exige permissão de inserir
      const { id: _id, ...changes } = payload;
      const { data: savedRows, error: sbErr } = await supabase
        .from('employees')
        .update(changes)
        .eq('id', id)
        .select('*');
      if (sbErr || !savedRows || savedRows.length === 0) {
        throw new Error(sbErr?.message || 'O banco não aceitou a alteração (sem permissão ou cadastro não encontrado).');
      }
      // O que ficou gravado de fato passa a valer na tela
      const saved = mapRowToEmployee(savedRows[0]);
      setEmployees((prev) => prev.map((emp) => (emp.id === id ? { ...emp, ...saved } : emp)));
    } catch (sbErr: any) {
      console.error('Supabase employee update error:', sbErr);
      // Volta a tela para o que está no banco, para não parecer salvo quando não foi
      const { data: row } = await supabase.from('employees').select('*').eq('id', id).maybeSingle();
      if (row) {
        const fromDb = mapRowToEmployee(row);
        setEmployees((prev) => prev.map((emp) => (emp.id === id ? { ...emp, ...fromDb } : emp)));
      }
      addToast('Não foi salvo', sbErr?.message || 'Falha ao salvar no banco.', 'error');
      return false;
    }

    addToast('Perfil Atualizado', 'Dados do funcionário salvos no Supabase.');
    return true;
  };

  const deleteEmployee = async (id: string) => {
    const empToDelete = employees.find((e) => e.id === id);
    setEmployees((prev) => prev.filter((e) => e.id !== id));

    try {
      // 1. Obtém token de sessão se existir
      let sessionToken = '';
      try {
        const { data: { session } } = await supabase.auth.getSession();
        sessionToken = session?.access_token || '';
      } catch (err) {}

      const headers: Record<string, string> = {};
      if (sessionToken) headers['Authorization'] = `Bearer ${sessionToken}`;

      // 2. Chama a Edge Function para deletar tanto do Auth (Authentication > Users) quanto da tabela employees
      await supabase.functions.invoke('manage-employee', {
        headers,
        body: {
          operation: 'delete',
          employee_id: id,
          email: empToDelete?.email,
          auth_user_id: empToDelete?.auth_user_id,
        },
      });

      // 3. Garante a remoção direta na tabela employees como redundância
      await supabase.from('employees').delete().eq('id', id);
    } catch (sbErr) {
      console.warn('Supabase employee delete warning:', sbErr);
    }

    addToast('Funcionário Removido', `Removido ${empToDelete?.name || 'colaborador'} do sistema e do acesso.`, 'info');
  };

  return (
    <EmployeesContext.Provider
      value={{
        employees,
        addEmployee,
        updateEmployee,
        deleteEmployee,
        setEmployees,
      }}
    >
      {children}
    </EmployeesContext.Provider>
  );
};

export const useEmployees = (): EmployeesContextType => {
  const context = useContext(EmployeesContext);
  if (!context) {
    throw new Error('useEmployees must be used within an EmployeesProvider');
  }
  return context;
};
