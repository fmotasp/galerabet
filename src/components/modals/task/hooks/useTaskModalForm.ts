import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Task, Employee, Project, Sprint, TaskMember, SpineStatusConfig, TaskAttachment, TaskComment, TaskStatus, TaskChecklistItem, TaskActivityItem } from '../../../../types';
import {
  listTaskBriefingFiles,
  listTaskDeliveredFiles,
  createDriveFolder,
  uploadFileToDrive,
  deleteDriveFolder,
} from '../../../../lib/googleDrive';
import { TaskModalFormData, TaskReferenceImage, TimelineActionItem } from '../types';
import { supabase } from '../../../../lib/supabase';
import { createNotifications } from '../../../../lib/notificationsService';
import { decodeTaskDescriptionWithChecklist } from '../../../../lib/taskUtils';
import { confirmDialog } from '../../../../lib/dialogs';
import { findMentionedPeople } from '../../../../lib/mentions';
import {
  clearTaskDraft,
  forgetOpenTask,
  loadTaskDraft,
  rememberOpenTask,
  resolveTaskDraft,
  saveTaskDraft,
  type TaskTextValues,
} from '../../../../lib/taskDrafts';
import type { MediaPreview } from '../../../../lib/attachmentMedia';

export const useTaskModalForm = ({
  isOpen,
  editingTask,
  setEditingTask,
  employees,
  projects,
  currentSprint,
  spineStatuses,
  currentUser,
  addTask,
  updateTask,
  moveTaskStatus,
  setIsNewTaskModalOpen,
  addToast,
}: {
  isOpen: boolean;
  editingTask: Task | null;
  setEditingTask: React.Dispatch<React.SetStateAction<Task | null>>;
  employees: Employee[];
  projects: Project[];
  currentSprint: Sprint | null;
  spineStatuses: SpineStatusConfig[];
  currentUser: any;
  addTask: (task: any) => Promise<unknown> | void;
  updateTask: (id: string, updates: any) => Promise<void> | void;
  moveTaskStatus?: (id: string, newStatus: TaskStatus) => Promise<void> | void;
  setIsNewTaskModalOpen: (open: boolean) => void;
  addToast: (title: string, message?: string, type?: any) => void;
}) => {
  const [activeDrawerTab, setActiveDrawerTab] = useState<'details' | 'attachments' | 'history'>('details');
  const [loadingActions] = useState(false);

  const getCurrentActor = () => {
    let actor = currentUser;
    if (!actor || !actor.name) {
      try {
        const saved = localStorage.getItem('spine_logged_user');
        if (saved) {
          actor = JSON.parse(saved);
        }
      } catch (err) {}
    }

    const matchedEmp = employees.find(
      (e) =>
        (actor?.id && e.id === actor.id) ||
        (actor?.email && e.email?.toLowerCase() === actor.email.toLowerCase()) ||
        (actor?.name && e.name.toLowerCase() === actor.name.toLowerCase())
    );

    return {
      id: matchedEmp?.id || actor?.id || 'unassigned',
      name: matchedEmp?.name || actor?.name || 'Membro',
      initials: matchedEmp?.initials || actor?.initials || 'MB',
      avatarUrl: matchedEmp?.avatarUrl || actor?.avatarUrl || '',
    };
  };

  const DEFAULT_TASK_DESCRIPTION = `**Briefing:** 
**Identidade:** 
**Copy principal:** 
**Copy secundário:** 
**Dados:** 
**Observação:** 
**Tamanho:** 
**Referência:** `;

  const [formData, setFormData] = useState<TaskModalFormData>({
    title: '',
    description: DEFAULT_TASK_DESCRIPTION,
    category: '',
    assigneeId: employees[0]?.id || '',
    projectId: '',
    sprintId: currentSprint?.id || 'sprint-1',
    dueDate: '',
    deliveredAt: '',
    status: 'backlog' as TaskStatus,
    points: 1,
    isFlagged: false,
  });

  const [comments, setComments] = useState<TaskComment[]>([]);
  const [loadingComments] = useState(false);
  const [newCommentText, setNewCommentText] = useState('');
  const [isPostingComment, setIsPostingComment] = useState(false);

  const [checklists, setChecklists] = useState<TaskChecklistItem[]>([]);

  const [attachments, setAttachments] = useState<TaskAttachment[]>([]);
  const [loadingAttachments] = useState(false);
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [currentDriveFolderId, setCurrentDriveFolderId] = useState<string>('');
  const [currentDriveFolderUrl, setCurrentDriveFolderUrl] = useState<string>('');

  const [referenceImages, setReferenceImages] = useState<TaskReferenceImage[]>([]);
  const referenceImagesRef = useRef<TaskReferenceImage[]>([]);
  useEffect(() => {
    referenceImagesRef.current = referenceImages;
  }, [referenceImages]);
  const [isUploadingReference, setIsUploadingReference] = useState(false);
  const [uploadingReferenceName, setUploadingReferenceName] = useState('');
  const [previewingReference, setPreviewingReference] = useState<MediaPreview | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);
  const [taskMembers, setTaskMembers] = useState<TaskMember[]>(() => {
    const actor = getCurrentActor();
    if (actor.name && actor.name !== 'Membro') {
      return [{
        id: actor.id,
        name: actor.name,
        initials: actor.initials,
        avatarUrl: actor.avatarUrl,
      }];
    }
    return [];
  });

  const DEFAULT_CLIENT_LABELS = [
    { id: 'lbl-galera', name: 'GALERABET', color: 'blue', hex: '#002B66' },
    { id: 'lbl-f12', name: 'F12BET', color: 'green', hex: '#0D3827' },
    { id: 'lbl-luva', name: 'LUVABET', color: 'purple', hex: '#2D1E5E' },
    { id: 'lbl-brasilbet', name: 'BRASILBET', color: 'green', hex: '#0A3D2E' },
  ];

  const handleShareTask = async () => {
    if (!editingTask) return;
    try {
      const taskUrl = `${window.location.origin}${window.location.pathname}?task=${encodeURIComponent(editingTask.id)}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(taskUrl);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = taskUrl;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
      }
      setCopiedLink(true);
      addToast('Link da Tarefa Copiado! 🔗', 'O link direto desta tarefa foi copiado para sua área de transferência.', 'success');
      setTimeout(() => setCopiedLink(false), 2500);
    } catch (err) {
      addToast('Erro ao copiar link', 'Não foi possível copiar o link automaticamente.', 'error');
    }
  };

  const handleClose = () => {
    forgetOpenTask();
    setIsNewTaskModalOpen(false);
    setEditingTask(null);
    setActiveDrawerTab('details');

    // Remove ?task= da URL para manter a barra de endereços limpa ao fechar
    try {
      if (window.location.search.includes('task=')) {
        const url = new URL(window.location.href);
        url.searchParams.delete('task');
        const cleanUrl = url.pathname + (url.search ? url.search : '') + (url.hash ? url.hash : '');
        window.history.replaceState({}, document.title, cleanUrl);
      }
    } catch (err) {}
  };

  const handleAddMember = (empId: string) => {
    if (!empId || empId === 'unassigned') return;
    const emp = employees.find((e) => e.id === empId);
    if (!emp) return;
    if (taskMembers.some((m) => m.id === emp.id)) return;

    isMembersDirtyRef.current = true;

    const newMember: TaskMember = {
      id: emp.id,
      name: emp.name,
      initials: emp.initials,
      avatarUrl: emp.avatarUrl,
    };

    const nextMembers = [...taskMembers, newMember];
    setTaskMembers(nextMembers);

    const primaryAssigneeId = nextMembers[0]?.id || 'unassigned';
    setFormData((prev) => ({
      ...prev,
      assigneeId: primaryAssigneeId,
    }));

    if (editingTask) {
      const actor = getCurrentActor();
      const memberActivity: TaskActivityItem = {
        id: `act-member-${Date.now()}`,
        type: 'member_added',
        user: actor.name,
        userInitials: actor.initials,
        avatarUrl: actor.avatarUrl,
        description: `adicionou ${emp.name} à demanda`,
        timestamp: new Date().toISOString(),
        details: emp.name,
      };
      const nextActivityLog = [...(editingTask.activityLog || []), memberActivity];

      updateTask(editingTask.id, {
        members: nextMembers,
        assigneeId: primaryAssigneeId,
        assigneeName: nextMembers[0]?.name || 'Sem membro',
        assigneeInitials: nextMembers[0]?.initials || 'SM',
        activityLog: nextActivityLog,
      });
      setEditingTask((prev) =>
        prev
          ? {
              ...prev,
              members: nextMembers,
              assigneeId: primaryAssigneeId,
              assigneeName: nextMembers[0]?.name || 'Sem membro',
              assigneeInitials: nextMembers[0]?.initials || 'SM',
              activityLog: nextActivityLog,
            }
          : null
      );

      // Notificar o membro recém-adicionado
      try {
        const actorEmployeeId = currentUser?.employeeId || currentUser?.id || '';
        if (emp.id !== actorEmployeeId) {
          createNotifications({
            recipientIds: [emp.id],
            actorId: actorEmployeeId,
            actorName: actor.name,
            actorInitials: actor.initials,
            type: 'task_member_added',
            taskId: editingTask.id,
            taskTitle: editingTask.title,
          });
        }
      } catch (_) {}
    }
  };

  const handleRemoveMember = (memberId: string) => {
    isMembersDirtyRef.current = true;

    const nextMembers = taskMembers.filter((m) => m.id !== memberId);
    setTaskMembers(nextMembers);

    const primaryAssigneeId = nextMembers[0]?.id || 'unassigned';
    setFormData((prev) => ({
      ...prev,
      assigneeId: primaryAssigneeId,
    }));

    if (editingTask) {
      updateTask(editingTask.id, {
        members: nextMembers,
        assigneeId: primaryAssigneeId,
        assigneeName: nextMembers[0]?.name || 'Sem membro',
        assigneeInitials: nextMembers[0]?.initials || 'SM',
      });
      setEditingTask((prev) =>
        prev
          ? {
              ...prev,
              members: nextMembers,
              assigneeId: primaryAssigneeId,
              assigneeName: nextMembers[0]?.name || 'Sem membro',
              assigneeInitials: nextMembers[0]?.initials || 'SM',
            }
          : null
      );

    }
  };

  const handleToggleLabel = (clientName: string) => {
    if (!clientName) return;
    const formattedName = clientName.trim();
    const isAlreadySelected = selectedLabels.some(
      (l) => l.toLowerCase() === formattedName.toLowerCase()
    );

    const nextLabels = isAlreadySelected
      ? selectedLabels.filter((l) => l.toLowerCase() !== formattedName.toLowerCase())
      : [...selectedLabels, formattedName];

    setSelectedLabels(nextLabels);

    const clientObj = projects.find(
      (p) => p.name.toLowerCase().trim() === formattedName.toLowerCase()
    );

    const newProjectId = clientObj?.id || (nextLabels.length > 0 ? nextLabels[0] : '');
    const newProjectName = clientObj?.name || (nextLabels.length > 0 ? nextLabels[0] : '');

    setFormData((prev) => ({
      ...prev,
      projectId: newProjectId,
      category: nextLabels.join(', ') || 'Geral',
    }));

    // Regra automática de membros por cliente:
    // Luva ou F12 -> Guilherme Moraes
    // Galera Bet ou Brasil Bet -> Mauricio
    const guilhermeEmp = employees.find((e) =>
      e.name.toLowerCase().includes('guilherme moraes')
    );
    const mauricioEmp = employees.find((e) =>
      e.name.toLowerCase().includes('mauricio')
    );

    const hasGuilhermeClient = nextLabels.some((lbl) => {
      const lower = lbl.toLowerCase();
      return lower.includes('luva') || lower.includes('f12');
    });

    const hasMauricioClient = nextLabels.some((lbl) => {
      const lower = lbl.toLowerCase();
      return lower.includes('galera') || lower.includes('brasil');
    });

    let updatedMembers = [...taskMembers];
    let membersChanged = false;

    // Gerenciar Guilherme Moraes
    if (guilhermeEmp) {
      const alreadyIn = updatedMembers.some((m) => m.id === guilhermeEmp.id);
      if (hasGuilhermeClient && !alreadyIn) {
        updatedMembers.push({
          id: guilhermeEmp.id,
          name: guilhermeEmp.name,
          initials: guilhermeEmp.initials,
          avatarUrl: guilhermeEmp.avatarUrl,
        });
        membersChanged = true;
      } else if (!hasGuilhermeClient && alreadyIn) {
        updatedMembers = updatedMembers.filter((m) => m.id !== guilhermeEmp.id);
        membersChanged = true;
      }
    }

    // Gerenciar Mauricio
    if (mauricioEmp) {
      const alreadyIn = updatedMembers.some((m) => m.id === mauricioEmp.id);
      if (hasMauricioClient && !alreadyIn) {
        updatedMembers.push({
          id: mauricioEmp.id,
          name: mauricioEmp.name,
          initials: mauricioEmp.initials,
          avatarUrl: mauricioEmp.avatarUrl,
        });
        membersChanged = true;
      } else if (!hasMauricioClient && alreadyIn) {
        updatedMembers = updatedMembers.filter((m) => m.id !== mauricioEmp.id);
        membersChanged = true;
      }
    }

    if (membersChanged) {
      isMembersDirtyRef.current = true;
      setTaskMembers(updatedMembers);
      const primaryAssigneeId = updatedMembers[0]?.id || 'unassigned';
      setFormData((prev) => ({
        ...prev,
        assigneeId: primaryAssigneeId,
      }));
    }

    if (editingTask) {
      const updatedLabels = nextLabels.map((name) => {
        const found = projects.find((p) => p.name.toLowerCase() === name.toLowerCase());
        return {
          id: found?.labelId || `lbl-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          name,
          color: found?.labelColor || '#E4007E',
        };
      });

      const primaryAssigneeId = updatedMembers[0]?.id || 'unassigned';
      const taskUpdatePayload: any = {
        labels: updatedLabels,
        projectId: newProjectId,
        projectName: newProjectName,
        category: nextLabels.join(', ') || 'Geral',
      };

      if (membersChanged) {
        taskUpdatePayload.members = updatedMembers;
        taskUpdatePayload.assigneeId = primaryAssigneeId;
        taskUpdatePayload.assigneeName = updatedMembers[0]?.name || 'Sem membro';
        taskUpdatePayload.assigneeInitials = updatedMembers[0]?.initials || 'SM';

        setEditingTask((prev) =>
          prev
            ? {
                ...prev,
                members: updatedMembers,
                assigneeId: primaryAssigneeId,
                assigneeName: updatedMembers[0]?.name || 'Sem membro',
                assigneeInitials: updatedMembers[0]?.initials || 'SM',
              }
            : null
        );
      }

      updateTask(editingTask.id, taskUpdatePayload);
    }
  };

  // Safe date helper functions
  const safeParseTimestamp = (val?: string | number | null, fallback = Date.now()): number => {
    if (!val) return fallback;
    if (typeof val === 'number') {
      return isNaN(val) ? fallback : val;
    }
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed.includes('/')) {
        const parts = trimmed.split(' ')[0].split('/');
        if (parts.length === 3) {
          const isoLike = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
          const parsed = new Date(isoLike).getTime();
          if (!isNaN(parsed)) return parsed;
        }
      }
      const t = new Date(trimmed).getTime();
      if (!isNaN(t)) return t;
    }
    return fallback;
  };

  const safeFormatISO = (val?: string | number | null, fallback = Date.now()): string => {
    const ts = safeParseTimestamp(val, fallback);
    try {
      const d = new Date(ts);
      return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
    } catch {
      return new Date().toISOString();
    }
  };

  // Unified Timeline Calculation
  const timelineActions = useMemo(() => {
    if (!editingTask) return [];
    const list: TimelineActionItem[] = [];

    // 1. Process explicit activityLog items if recorded
    if (editingTask.activityLog && editingTask.activityLog.length > 0) {
      editingTask.activityLog.forEach((act) => {
        const userName = (act.user || '').trim().toLowerCase();
        const userIn = (act.userInitials || '').trim().toUpperCase();
        // Ignorar registros automáticos do sistema ou genéricos como Equipe
        if (userName === 'sistema' || userIn === 'SYS' || userName === 'equipe' || userIn === 'EQ') {
          return;
        }

        const ts = safeParseTimestamp(act.timestamp, Date.now());
        let itemType: TimelineActionItem['type'] = 'general';
        if (act.type === 'created') itemType = 'created';
        else if (act.type === 'status_changed') itemType = 'status';
        else if (act.type === 'delivered') itemType = 'delivery';
        else if (act.type === 'attachment_added') itemType = 'file';
        else if (act.type === 'comment_added') itemType = 'comment';
        else if (act.type === 'edited') itemType = 'edited';
        else if (act.type === 'member_added') itemType = 'member';

        list.push({
          id: act.id,
          type: itemType,
          user: act.user || editingTask.assigneeName || 'Membro',
          userInitials: act.userInitials || editingTask.assigneeInitials || 'MB',
          avatarUrl: act.avatarUrl,
          title: act.description,
          details: act.details,
          date: safeFormatISO(ts),
          rawTimestamp: ts,
        });
      });
    }

    // 2. Add comments to timeline if not already represented
    if (comments && comments.length > 0) {
      comments.forEach((c) => {
        if (!list.some((l) => l.id === c.id)) {
          const cTs = safeParseTimestamp(c.date, Date.now());
          list.push({
            id: c.id,
            type: 'comment',
            user: c.authorName || 'Membro',
            userInitials: c.authorInitials || 'MB',
            title: 'Comentário adicionado',
            details: c.text,
            date: safeFormatISO(cTs),
            rawTimestamp: cTs,
          });
        }
      });
    }

    // 3. Add attachments to timeline if not already represented
    if (attachments && attachments.length > 0) {
      attachments.forEach((a) => {
        const attId = `file-${a.id}`;
        if (!list.some((l) => l.id === attId || l.id === a.id)) {
          const aTs = safeParseTimestamp(a.date, Date.now());
          list.push({
            id: attId,
            type: 'file',
            user: a.authorName || editingTask.assigneeName || 'Membro',
            userInitials: a.authorInitials || editingTask.assigneeInitials || 'MB',
            title: `Arquivo anexado: "${a.name}"`,
            details: a.bytes ? `${(a.bytes / (1024 * 1024)).toFixed(2)} MB` : undefined,
            date: safeFormatISO(aTs),
            rawTimestamp: aTs,
          });
        }
      });
    }

    // 4. Ensure there is ALWAYS a 'created' entry in the timeline
    const hasCreatedAction = list.some((l) => l.type === 'created');
    if (!hasCreatedAction) {
      // Find the creator in activityLog, or fall back to author / assignee
      const createdLog = editingTask.activityLog?.find(
        (a) => a.type === 'created' || (a.description && a.description.toLowerCase().includes('criada'))
      );
      
      const creationDate = editingTask.createdAt || (editingTask as Task & { created_at?: string }).created_at;
      const cTs = safeParseTimestamp(creationDate, Date.now());

      let creatorName = createdLog?.user;
      let creatorInitials = createdLog?.userInitials;
      let creatorAvatar = createdLog?.avatarUrl;

      if (!creatorName || creatorName === 'Membro' || creatorName === 'Equipe') {
        // Tenta achar o colaborador no array de membros ou employees
        const firstMember = editingTask.members && editingTask.members.length > 0 ? editingTask.members[0] : null;
        creatorName = firstMember?.name || editingTask.assigneeName || 'Membro';
        creatorInitials = firstMember?.initials || editingTask.assigneeInitials || 'MB';
        creatorAvatar = firstMember?.avatarUrl;
      }

      const matchedEmp = employees.find((e) => e.name.toLowerCase().trim() === (creatorName || '').toLowerCase().trim());
      if (matchedEmp) {
        creatorInitials = matchedEmp.initials;
        creatorAvatar = matchedEmp.avatarUrl || creatorAvatar;
      }

      list.push({
        id: `created-${editingTask.id}`,
        type: 'created',
        user: creatorName || 'Membro',
        userInitials: creatorInitials || 'MB',
        avatarUrl: creatorAvatar,
        title: 'Demanda criada',
        details: 'Criada no quadro',
        date: safeFormatISO(cTs),
        rawTimestamp: cTs,
      });
    }

    return list.sort((a, b) => b.rawTimestamp - a.rawTimestamp);
  }, [editingTask, comments, attachments, employees]);

  const prevIsOpenRef = useRef(false);
  const prevEditingTaskIdRef = useRef<string | null>(null);
  const isStatusDirtyRef = useRef(false);
  const isMembersDirtyRef = useRef(false);
  // Texto salvo da tarefa aberta (base do rascunho). null = ainda carregando: não grava rascunho.
  const draftBaseRef = useRef<TaskTextValues | null>(null);
  // Descrição mostrada antes do carregamento completo; se o usuário já digitou, o carregamento não apaga
  const initialDescriptionRef = useRef('');

  // Devolve ao formulário o que foi digitado e não salvo (página atualizada, aba fechada, app reaberto)
  const applyTaskDraft = (taskId: string | null, base: TaskTextValues) => {
    const draft = loadTaskDraft(taskId);
    const restored = resolveTaskDraft(draft, base);
    draftBaseRef.current = base;
    if (!restored) {
      if (draft) clearTaskDraft(taskId);
      return;
    }
    setFormData((prev) => ({
      ...prev,
      ...(restored.title !== undefined ? { title: restored.title } : {}),
      ...(restored.description !== undefined ? { description: restored.description } : {}),
    }));
    if (restored.description !== undefined) setIsEditingDescription(true);
    if (restored.comment) setNewCommentText(restored.comment);
    addToast('Rascunho recuperado ✍️', 'O texto que você digitou e não salvou voltou para a tarefa.', 'info');
  };

  useEffect(() => {
    const justOpened = isOpen && !prevIsOpenRef.current;
    const taskChanged = editingTask?.id !== prevEditingTaskIdRef.current;

    if (justOpened || taskChanged) {
      isStatusDirtyRef.current = false;
      isMembersDirtyRef.current = false;
      draftBaseRef.current = null;
      setNewCommentText('');
      if (editingTask) {
        rememberOpenTask(editingTask.id);
        initialDescriptionRef.current = editingTask.description || '';
        const hasPriority = editingTask.labels?.some(l => l.name.toUpperCase().trim() === 'PRIORIDADE') || false;
        
        setFormData({
          title: editingTask.title || '',
          description: editingTask.description || '',
          category: editingTask.category || 'Geral',
          assigneeId: editingTask.assigneeId || employees[0]?.id || 'unassigned',
          projectId: editingTask.projectId || projects[0]?.id || '',
          sprintId: editingTask.sprintId || currentSprint?.id || 'sprint-1',
          dueDate: editingTask.dueDate || '',
          deliveredAt: editingTask.deliveredAt || '',
          status: editingTask.status || 'backlog',
          points: editingTask.points || 1,
          isFlagged: !!editingTask.isFlagged,
          isPriority: hasPriority,
        });

        setCurrentDriveFolderId(editingTask.driveFolderId || '');
        setCurrentDriveFolderUrl(editingTask.driveFolderUrl || '');

        if (editingTask.members && editingTask.members.length > 0) {
          // Enriquecer membros com avatarUrl atualizado dos funcionários cadastrados
          const enrichedMembers = editingTask.members.map((m) => {
            const matchedEmp = employees.find(
              (emp) =>
                (m.id && emp.id && emp.id === m.id) ||
                (m.name && emp.name && emp.name.toLowerCase().trim() === m.name.toLowerCase().trim())
            );
            return {
              ...m,
              avatarUrl: matchedEmp?.avatarUrl || m.avatarUrl || '',
              name: m.name || matchedEmp?.name || 'Membro',
              initials: m.initials || matchedEmp?.initials || 'MB',
            };
          });
          setTaskMembers(enrichedMembers);
        } else if (editingTask.assigneeId && editingTask.assigneeId !== 'unassigned') {
          const foundEmp = employees.find((e) => e.id === editingTask.assigneeId);
          setTaskMembers([
            {
              id: editingTask.assigneeId,
              name: editingTask.assigneeName || foundEmp?.name || 'Membro',
              initials: editingTask.assigneeInitials || foundEmp?.initials || 'MB',
              avatarUrl: foundEmp?.avatarUrl,
            },
          ]);
        } else {
          setTaskMembers([]);
        }

        const initLabels: string[] = [];
        if (editingTask.labels && editingTask.labels.length > 0) {
          editingTask.labels.forEach((l) => {
            if (l.name && l.name.toUpperCase().trim() !== 'GERAL' && l.name.toUpperCase().trim() !== 'PRIORIDADE') {
              initLabels.push(l.name.toUpperCase().trim());
            }
          });
        } else if (editingTask.category && editingTask.category.toUpperCase().trim() !== 'GERAL') {
          editingTask.category.split(',').forEach((c) => {
            const tr = c.toUpperCase().trim();
            if (tr && tr !== 'GERAL' && tr !== 'PRIORIDADE') initLabels.push(tr);
          });
        }
        setSelectedLabels([...new Set(initLabels)]);

        setIsEditingDescription(!editingTask.description);
        setReferenceImages(editingTask.referenceImages || []);
        setComments(editingTask.comments || []);
        setChecklists(editingTask.checklists || []);
        setAttachments(editingTask.attachments || []);

        // Lazy load dos campos pesados que foram omitidos no Kanban para economizar tráfego
        const openedTaskId = editingTask.id;
        const openedTitle = editingTask.title || '';
        if (editingTask.id) {
          Promise.resolve(
            supabase.from('tasks')
              .select('description, attachments, reference_images, comments, activity_log, checklists')
              .eq('id', editingTask.id)
              .single()
          )
            .then(({ data, error }) => {
              if (data && !error) {
                const rawDesc = data.description || '';
                const { cleanDescription: desc, checklists: decodedChecks } = decodeTaskDescriptionWithChecklist(rawDesc);
                const atts = typeof data.attachments === 'string' ? JSON.parse(data.attachments) : (data.attachments || []);
                const refs = typeof data.reference_images === 'string' ? JSON.parse(data.reference_images) : (data.reference_images || []);
                const comms = typeof data.comments === 'string' ? JSON.parse(data.comments) : (data.comments || []);
                let checks = typeof data.checklists === 'string' ? JSON.parse(data.checklists) : (data.checklists || []);
                if (!checks || checks.length === 0) checks = decodedChecks;
                const logs = typeof data.activity_log === 'string' ? JSON.parse(data.activity_log) : (data.activity_log || []);

                setFormData(prev => (prev.description === initialDescriptionRef.current ? { ...prev, description: desc } : prev));
                setIsEditingDescription(!desc);
                setAttachments(atts);
                setReferenceImages(refs);
                setComments(comms);
                setChecklists(checks);

                setEditingTask(prev => prev ? {
                  ...prev,
                  description: desc,
                  attachments: atts,
                  referenceImages: refs,
                  comments: comms,
                  checklists: checks,
                  activityLog: logs
                } : null);
                if (prevEditingTaskIdRef.current === openedTaskId) applyTaskDraft(openedTaskId, { title: openedTitle, description: desc });
              } else if (prevEditingTaskIdRef.current === openedTaskId) {
                applyTaskDraft(openedTaskId, { title: openedTitle, description: initialDescriptionRef.current });
              }
            })
            .catch(() => {
              if (prevEditingTaskIdRef.current === openedTaskId) {
                applyTaskDraft(openedTaskId, { title: openedTitle, description: initialDescriptionRef.current });
              }
            });
        }

        const folderId = editingTask.driveFolderId;
        const taskTitle = editingTask.title;

        if (folderId || taskTitle) {
          listTaskBriefingFiles(folderId, taskTitle)
            .then((driveFiles) => {
              if (driveFiles && driveFiles.length > 0) {
                const mappedRefs = driveFiles.map((f) => ({
                  id: `ref-${f.id}`,
                  name: f.name,
                  url: `https://drive.google.com/thumbnail?id=${f.id}&sz=w1000`,
                  date: f.createdTime ? new Date(f.createdTime).toLocaleDateString('pt-BR') : 'Referência',
                  driveFileId: f.id,
                }));

                let merged: any[] = [];
                setReferenceImages((prev) => {
                  const map = new Map<string, any>();
                  prev.forEach((r) => map.set(r.driveFileId || r.name || r.id, r));
                  mappedRefs.forEach((mr) => map.set(mr.driveFileId || mr.name || mr.id, mr));
                  merged = Array.from(map.values());
                  return merged;
                });
                // Chamar side-effect fora do setState updater
                Promise.resolve().then(() => {
                  updateTask(editingTask.id, { referenceImages: merged });
                });
              }
            })
            .catch((e) => console.warn('Could not sync briefing files from drive:', e));

          listTaskDeliveredFiles(folderId, taskTitle)
            .then((driveDelFiles) => {
              if (driveDelFiles && driveDelFiles.length > 0) {
                const mappedAtts: TaskAttachment[] = driveDelFiles.map((f) => ({
                  id: f.id,
                  name: f.name,
                  url: f.webContentLink || f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
                  mimeType: f.mimeType,
                  bytes: f.size ? Number(f.size) : 0,
                  date: f.createdTime || new Date().toISOString(),
                  previews: f.thumbnailLink ? [{ url: f.thumbnailLink, width: 300, height: 300 }] : [],
                  driveFileId: f.id,
                }));

                let merged: any[] = [];
                setAttachments((prev) => {
                  const map = new Map<string, TaskAttachment>();
                  prev.forEach((a) => map.set(a.driveFileId || a.id || a.name, a));
                  mappedAtts.forEach((ma) => {
                    const key = ma.driveFileId || ma.id || ma.name;
                    const saved = map.get(key);
                    // Mantém a miniatura capturada no envio (ex.: quadro do vídeo), que o Drive não conhece.
                    map.set(key, saved?.thumbnailUrl?.startsWith('data:image') ? { ...ma, thumbnailUrl: saved.thumbnailUrl } : ma);
                  });
                  merged = Array.from(map.values());
                  return merged;
                });
                Promise.resolve().then(() => {
                  updateTask(editingTask.id, { attachments: merged });
                });
              }
            })
            .catch((e) => console.warn('Could not sync delivered files from drive:', e));
        }
      } else if (isOpen) {
        const actor = getCurrentActor();
        const initialMember: TaskMember | null = actor.name && actor.name !== 'Membro' ? {
          id: actor.id,
          name: actor.name,
          initials: actor.initials,
          avatarUrl: actor.avatarUrl,
        } : (employees[0] ? {
          id: employees[0].id,
          name: employees[0].name,
          initials: employees[0].initials,
          avatarUrl: employees[0].avatarUrl,
        } : null);

        const initialMembers = initialMember ? [initialMember] : [];

        setFormData({
          title: '',
          description: DEFAULT_TASK_DESCRIPTION,
          category: '',
          assigneeId: initialMember?.id || 'unassigned',
          projectId: '',
          sprintId: currentSprint?.id || 'sprint-1',
          dueDate: '',
          deliveredAt: '',
          status: 'backlog',
          points: 1,
          isFlagged: false,
        });
        setCurrentDriveFolderId('');
        setCurrentDriveFolderUrl('');
        setSelectedLabels([]);
        setTaskMembers(initialMembers);
        setIsEditingDescription(true);
        setReferenceImages([]);
        setComments([]);
        setChecklists([]);
        setAttachments([]);
        rememberOpenTask(null);
        applyTaskDraft(null, { title: '', description: DEFAULT_TASK_DESCRIPTION });
      }
    }

    prevIsOpenRef.current = isOpen;
    prevEditingTaskIdRef.current = editingTask?.id || null;
  }, [isOpen, editingTask?.id]);

  // Grava o rascunho a cada alteração de título, descrição ou comentário ainda não salvos
  useEffect(() => {
    if (!isOpen || !draftBaseRef.current) return;
    saveTaskDraft(
      editingTask?.id || null,
      { title: formData.title, description: formData.description, comment: newCommentText },
      draftBaseRef.current
    );
  }, [isOpen, editingTask?.id, formData.title, formData.description, newCommentText]);

  // Sincroniza o status do formulário se a tarefa for alterada externamente (ex: Realtime/Kanban) sem sujar o form
  useEffect(() => {
    if (editingTask && !isStatusDirtyRef.current && editingTask.status && editingTask.status !== formData.status) {
      setFormData((prev) => ({
        ...prev,
        status: editingTask.status,
      }));
    }
  }, [editingTask?.status]);

  const handleAddComment = async (e?: React.FormEvent | React.MouseEvent | React.KeyboardEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!editingTask || !newCommentText.trim() || isPostingComment) return;

    setIsPostingComment(true);
    const actor = getCurrentActor();
    const newComment: TaskComment = {
      id: `comment-${Date.now()}`,
      authorName: actor.name || 'Usuário',
      authorInitials: actor.initials || 'U',
      text: newCommentText.trim(),
      date: new Date().toISOString(),
    };
    const nextComments = [newComment, ...comments];
    setComments(nextComments);

    const commentActivity: TaskActivityItem = {
      id: `act-comment-${newComment.id}`,
      type: 'comment_added',
      user: actor.name,
      userInitials: actor.initials,
      description: 'adicionou um comentário',
      timestamp: newComment.date,
      details: newComment.text.slice(0, 80),
    };
    const nextActivityLog = [...(editingTask.activityLog || []), commentActivity];

    try {
      await updateTask(editingTask.id, {
        comments: nextComments,
        activityLog: nextActivityLog,
      });
      setEditingTask((prev) => (prev ? { ...prev, comments: nextComments, activityLog: nextActivityLog } : null));
      setNewCommentText('');
      addToast('Comentário Adicionado', 'Seu comentário foi salvo.', 'success');
    } finally {
      setIsPostingComment(false);
    }

    // Notificações: quem foi mencionado (@Nome) recebe "te mencionou"; os demais membros, "comentou"
    try {
      const actorEmployeeId = currentUser?.employeeId || currentUser?.id || actor.id || '';
      const mentionedIds = findMentionedPeople(newComment.text, employees)
        .map((e) => e.id)
        .filter((id) => id && id !== actorEmployeeId);
      if (mentionedIds.length > 0) {
        createNotifications({
          recipientIds: mentionedIds,
          actorId: actorEmployeeId,
          actorName: actor.name,
          actorInitials: actor.initials,
          actorAvatarUrl: actor.avatarUrl || undefined,
          type: 'task_mentioned',
          taskId: editingTask.id,
          taskTitle: editingTask.title,
          detail: newComment.text.slice(0, 80),
        });
      }

      const memberIds = (editingTask.members || [])
        .map((m: any) => m.id)
        .filter((mid: string) => mid && mid !== actorEmployeeId && !mentionedIds.includes(mid));
      if (memberIds.length > 0) {
        createNotifications({
          recipientIds: memberIds,
          actorId: actorEmployeeId,
          actorName: actor.name,
          actorInitials: actor.initials,
          actorAvatarUrl: actor.avatarUrl || undefined,
          type: 'task_comment_added',
          taskId: editingTask.id,
          taskTitle: editingTask.title,
          detail: newComment.text.slice(0, 60),
        });
      }
    } catch (_) {}
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!editingTask) return;
    if (await confirmDialog({ message: 'Deseja excluir seu comentário?', tone: 'danger' })) {
      const nextComments = comments.filter((c) => c.id !== commentId);
      setComments(nextComments);
      await updateTask(editingTask.id, { comments: nextComments });
      addToast('Comentário Excluído', 'Seu comentário foi removido.', 'info');
    }
  };

  const handleAddChecklistItem = async (title: string) => {
    if (!title.trim()) return;
    const newItem: TaskChecklistItem = {
      id: `check-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      title: title.trim(),
      completed: false,
    };
    const nextList = [...checklists, newItem];
    setChecklists(nextList);
    if (editingTask) {
      await updateTask(editingTask.id, {
        description: formData.description,
        checklists: nextList,
        checklistsCount: nextList.length,
      });
      setEditingTask((prev) => (prev ? { ...prev, checklists: nextList, checklistsCount: nextList.length } : null));
    }
  };

  const handleToggleChecklistItem = async (itemId: string) => {
    const nextList = checklists.map((item) =>
      item.id === itemId ? { ...item, completed: !item.completed } : item
    );
    setChecklists(nextList);
    if (editingTask) {
      await updateTask(editingTask.id, {
        description: formData.description,
        checklists: nextList,
        checklistsCount: nextList.length,
      });
      setEditingTask((prev) => (prev ? { ...prev, checklists: nextList, checklistsCount: nextList.length } : null));
    }
  };

  const handleDeleteChecklistItem = async (itemId: string) => {
    const nextList = checklists.filter((item) => item.id !== itemId);
    setChecklists(nextList);
    if (editingTask) {
      await updateTask(editingTask.id, {
        description: formData.description,
        checklists: nextList,
        checklistsCount: nextList.length,
      });
      setEditingTask((prev) => (prev ? { ...prev, checklists: nextList, checklistsCount: nextList.length } : null));
    }
  };

  const readFileAsDataUrl = (file: File) =>
    new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = (event) => resolve((event.target?.result as string) || '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });

  // Envia uma ou várias imagens de referência (clique, arrastar ou colar), uma de cada vez,
  // sempre somando à lista mais recente (o ref evita perder imagens enviadas em sequência)
  const handleUploadReferenceImages = async (files: File[]) => {
    const images = files.filter(
      (f) => f.type.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg|heic|avif)$/i.test(f.name)
    );
    if (images.length === 0) {
      if (files.length > 0) {
        addToast('Formato não suportado ⚠️', 'Referências aceitam apenas imagens (PNG, JPG, WEBP, GIF).', 'warning');
      }
      return;
    }
    if (images.length < files.length) {
      addToast('Alguns arquivos foram ignorados', 'Somente imagens entram nas referências. Para outros arquivos use a aba Entrega.', 'info');
    }

    setIsUploadingReference(true);
    let driveFolderId = currentDriveFolderId || editingTask?.driveFolderId || '';
    let driveFolderUrl = currentDriveFolderUrl || editingTask?.driveFolderUrl || '';

    try {
      for (const file of images) {
        setUploadingReferenceName(images.length > 1 ? `${file.name} (${images.indexOf(file) + 1}/${images.length})` : file.name);
        const dataUrl = await readFileAsDataUrl(file);
        if (!dataUrl) continue;

        let driveFileId = '';
        try {
          const taskName = editingTask?.title || formData.title || `Demanda ${Date.now()}`;
          if (!driveFolderId) {
            addToast('Google Drive 📁', `Localizando / Criando pasta "${taskName}" no Drive...`, 'info');
            const folderRes = await createDriveFolder(taskName);
            if (folderRes) {
              driveFolderId = folderRes.id;
              driveFolderUrl = folderRes.webViewLink;
              setCurrentDriveFolderId(driveFolderId);
              setCurrentDriveFolderUrl(driveFolderUrl);
              if (editingTask) {
                updateTask(editingTask.id, { driveFolderId, driveFolderUrl });
              }
              addToast('Pasta Única no Drive ✅', 'Vinculada à pasta da demanda.', 'success');
            }
          }

          if (driveFolderId) {
            const upRes = await uploadFileToDrive(file, driveFolderId, 'reference');
            if (upRes && upRes.id) driveFileId = upRes.id;
          }
        } catch (err) {
          console.warn('Drive upload error:', err);
        }

        const newRef: TaskReferenceImage = {
          id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          url: driveFileId ? `https://drive.google.com/thumbnail?id=${driveFileId}&sz=w1000` : dataUrl,
          date: new Date().toLocaleDateString('pt-BR'),
          driveFileId,
        };

        const nextRefs = [...referenceImagesRef.current, newRef];
        referenceImagesRef.current = nextRefs;
        setReferenceImages(nextRefs);

        if (editingTask) {
          await updateTask(editingTask.id, {
            referenceImages: nextRefs,
            coverImageUrl: editingTask.coverImageUrl || nextRefs[0].url,
          });
        }
      }

      addToast(
        images.length > 1 ? `${images.length} Referências Adicionadas! 🖼️` : 'Referência Adicionada! 🖼️',
        images.length > 1 ? 'Imagens anexadas à demanda com sucesso.' : `"${images[0].name}" anexada à demanda com sucesso.`,
        'success'
      );
    } finally {
      setIsUploadingReference(false);
      setUploadingReferenceName('');
    }
  };

  const handleUploadReferenceImage = (file: File) => handleUploadReferenceImages([file]);

  const handleDeleteReferenceImage = async (refId: string) => {
    const targetRef = referenceImages.find((r) => r.id === refId);
    if (!targetRef) return;

    if (targetRef.driveFileId) {
      deleteDriveFolder(targetRef.driveFileId).catch(() => {});
    }

    const nextRefs = referenceImages.filter((r) => r.id !== refId);
    setReferenceImages(nextRefs);

    if (editingTask) {
      await updateTask(editingTask.id, {
        referenceImages: nextRefs,
      });
      addToast('Referência Excluída', `"${targetRef.name}" removida.`, 'info');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      addToast('Título Obrigatório ⚠️', 'Por favor, informe o título da tarefa antes de salvar.', 'warning');
      return;
    }

    // Validação obrigatória de prazo previsto
    if (!formData.dueDate || !formData.dueDate.trim() || formData.dueDate === 'Sem prazo') {
      addToast('Prazo Previsto Obrigatório ⚠️', 'Por favor, informe o prazo previsto da tarefa antes de salvar.', 'error');
      return;
    }

    // Validação obrigatória de cliente
    if (selectedLabels.length === 0 && !formData.projectId) {
      addToast('Cliente Obrigatório ⚠️', 'Por favor, selecione um cliente para a tarefa antes de salvar.', 'error');
      return;
    }

    const primaryAssignee = taskMembers[0] || (formData.assigneeId ? employees.find((e) => e.id === formData.assigneeId) : null);

    const labelsPayload = selectedLabels.map((name) => {
      const found = projects.find((p) => p.name.toLowerCase() === name.toLowerCase());
      return {
        id: found?.labelId || `lbl-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        name,
        color: found?.labelColor || '#E4007E',
      };
    });
    
    if (formData.isPriority) {
      labelsPayload.push({
        id: `lbl-${Date.now()}-priority`,
        name: 'Prioridade',
        color: '#f59e0b'
      });
    }

    const firstRefUrl = (referenceImages && referenceImages.length > 0) ? referenceImages[0].url : undefined;
    const resolvedCover = editingTask?.coverImageUrl || firstRefUrl;

    const taskPayload: any = {
      title: formData.title,
      description: formData.description,
      category: selectedLabels.join(', ') || formData.category || 'Geral',
      projectId: formData.projectId || (selectedLabels.length > 0 ? selectedLabels[0] : ''),
      projectName: projects.find((p) => p.id === formData.projectId)?.name || (selectedLabels.length > 0 ? selectedLabels[0] : 'Geral'),
      sprintId: formData.sprintId,
      dueDate: formData.dueDate,
      deliveredAt: formData.deliveredAt,
      
      points: Number(formData.points) || 1,
      isFlagged: formData.isFlagged,
      labels: labelsPayload,
      referenceImages,
      attachments,
      comments,
      checklists,
      coverImageUrl: resolvedCover,
      driveFolderId: currentDriveFolderId,
      driveFolderUrl: currentDriveFolderUrl,
    };

    if (isStatusDirtyRef.current || !editingTask) {
      taskPayload.status = formData.status;
    }

    if (isMembersDirtyRef.current || !editingTask) {
      taskPayload.members = taskMembers;
      taskPayload.assigneeId = primaryAssignee?.id || 'unassigned';
      taskPayload.assigneeName = primaryAssignee?.name || 'Sem membro';
      taskPayload.assigneeInitials = primaryAssignee?.initials || 'SM';
    }

    if (editingTask) {
      await updateTask(editingTask.id, taskPayload);
      addToast('Alterações Salvas! ✅', `Tarefa "${taskPayload.title}" atualizada no Sistema e Supabase.`, 'success');
    } else {
      await addTask(taskPayload);
    }

    clearTaskDraft(editingTask?.id || null);
    handleClose();
  };

  return {
    activeDrawerTab,
    setActiveDrawerTab,
    loadingActions,
    formData,
    setFormData,
    comments,
    setComments,
    loadingComments,
    newCommentText,
    setNewCommentText,
    isPostingComment,
    checklists,
    setChecklists,
    attachments,
    setAttachments,
    loadingAttachments,
    isEditingDescription,
    setIsEditingDescription,
    currentDriveFolderId,
    setCurrentDriveFolderId,
    currentDriveFolderUrl,
    setCurrentDriveFolderUrl,
    referenceImages,
    setReferenceImages,
    isUploadingReference,
    uploadingReferenceName,
    previewingReference,
    setPreviewingReference,
    copiedLink,
    selectedLabels,
    setSelectedLabels,
    taskMembers,
    timelineActions,
    handleShareTask,
    handleClose,
    handleAddMember,
    handleRemoveMember,
    handleToggleLabel,
    handleAddComment,
    handleDeleteComment,
    handleAddChecklistItem,
    handleToggleChecklistItem,
    handleDeleteChecklistItem,
    handleUploadReferenceImage,
    handleUploadReferenceImages,
    handleDeleteReferenceImage,
    handleSubmit,
    handleStatusChange: () => {
      isStatusDirtyRef.current = true;
    },
  };
};
