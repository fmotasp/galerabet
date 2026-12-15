import React, { useState, useEffect, useRef } from 'react';
import { Trash2, AlertCircle, Eye, EyeOff, Copy, Check, UsersRound, Loader2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Employee } from '../../types';
import { supabase } from '../../lib/supabase';
import { Modal } from '../ui';
import { uploadEmployeeAvatarToDrive } from '../../lib/googleDrive';
import { AvatarCropDialog, validateAvatarFile } from '../common/AvatarCropDialog';
import { confirmDialog } from '../../lib/dialogs';

// Figma · Novo funcionário: rótulo 13, campo rounded-xl bg-canvas px-3.5 py-3
const labelCls = 'block text-[13px] leading-[19px] font-medium text-white mb-2';
const fieldCls =
  'w-full !bg-canvas !border !border-transparent focus:!border-brand rounded-xl px-3.5 py-3 text-sm font-medium text-white placeholder:text-fg-subtle transition-colors disabled:opacity-50';
const Required = () => <span className="text-danger ml-1">*</span>;

export const EmployeeModal: React.FC = () => {
  const {
    isNewEmployeeModalOpen,
    setIsNewEmployeeModalOpen,
    editingEmployee,
    setEditingEmployee,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    addToast,
    currentUser,
    setCurrentUser,
  } = useApp();

  const isOpen = isNewEmployeeModalOpen || editingEmployee !== null;

  const [showPassword, setShowPassword] = useState(true);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Designer',
    department: 'Design',
    labelColor: 'purple',
  });

  const [validationError, setValidationError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Avatar state
  const [avatarUrl, setAvatarUrl] = useState('');
  const [avatarPreview, setAvatarPreview] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarToCrop, setAvatarToCrop] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const LABEL_COLORS = [
    { id: 'purple', name: 'Roxo', bg: 'bg-purple-600', hex: '#89609e' },
    { id: 'blue', name: 'Azul', bg: 'bg-blue-600', hex: '#0079bf' },
    { id: 'green', name: 'Verde', bg: 'bg-emerald-600', hex: '#61bd4f' },
    { id: 'yellow', name: 'Amarelo', bg: 'bg-amber-500', hex: '#f2d600' },
    { id: 'orange', name: 'Laranja', bg: 'bg-orange-500', hex: '#ff9f1a' },
    { id: 'red', name: 'Vermelho', bg: 'bg-rose-600', hex: '#eb5a46' },
    { id: 'sky', name: 'Ciano', bg: 'bg-sky-500', hex: '#00c2e0' },
    { id: 'pink', name: 'Rosa', bg: 'bg-pink-500', hex: '#ff78cb' },
    { id: 'black', name: 'Escuro', bg: 'bg-slate-800', hex: '#344563' },
  ];

  // Rastreia o ID do colaborador atualmente carregado no modal para não re-inicializar a cada render/update
  const loadedEmployeeIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (!isOpen) {
      loadedEmployeeIdRef.current = undefined;
      return;
    }

    const currentEmpId = editingEmployee ? editingEmployee.id : '__new__';
    if (loadedEmployeeIdRef.current === currentEmpId) {
      return;
    }
    loadedEmployeeIdRef.current = currentEmpId;

    if (editingEmployee) {
      const currentPassword = editingEmployee.password || (editingEmployee.needsPasswordChange === true ? '123456' : '');
      setFormData({
        name: editingEmployee.name,
        email: editingEmployee.email || '',
        password: currentPassword,
        role: editingEmployee.role || 'Designer',
        department: editingEmployee.department || 'Design',
        labelColor: editingEmployee.labelColor || 'purple',
      });
      setAvatarUrl(editingEmployee.avatarUrl || '');
      setAvatarPreview(editingEmployee.avatarUrl || '');
      setAvatarFile(null);

      // Busca a senha mais recente direto no Supabase somente se não tivermos ainda em memória
      const loadEmployeePassword = async () => {
        try {
          let query = supabase.from('employees').select('password, needs_password_change');
          if (editingEmployee.id) {
            query = query.eq('id', editingEmployee.id);
          } else if (editingEmployee.email) {
            query = query.ilike('email', editingEmployee.email.trim());
          }
          const { data } = await query.maybeSingle();
          // Só atualiza se o modal ainda estiver com o mesmo colaborador aberto
          if (data && loadedEmployeeIdRef.current === currentEmpId) {
            if (data.password) {
              setFormData((prev) => ({ ...prev, password: data.password }));
            } else if (data.needs_password_change && !currentPassword) {
              setFormData((prev) => ({ ...prev, password: '123456' }));
            }
          }
        } catch (err) {
          console.warn('[EmployeeModal] Erro ao buscar senha:', err);
        }
      };
      loadEmployeePassword();
    } else {
      setFormData({
        name: '',
        email: '',
        password: '123456',
        role: 'Designer',
        department: 'Design',
        labelColor: 'purple',
      });
      setAvatarUrl('');
      setAvatarPreview('');
      setAvatarFile(null);
    }
    setShowPassword(true);
    setCopiedPassword(false);
    setValidationError('');
    setIsSubmitting(false);
  }, [editingEmployee?.id, isOpen]);

  if (!isOpen) return null;

  const handleClose = () => {
    setValidationError('');
    setIsSubmitting(false);
    setIsNewEmployeeModalOpen(false);
    setEditingEmployee(null);
  };

  const handleCopyPassword = () => {
    if (!formData.password) return;
    navigator.clipboard.writeText(formData.password);
    setCopiedPassword(true);
    setTimeout(() => setCopiedPassword(false), 2000);
    addToast('Senha Copiada 📋', 'Senha copiada para a área de transferência.', 'info');
  };

  // Foto escolhida: confere e abre o recorte; o envio ao Drive acontece ao salvar
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const error = validateAvatarFile(file);
    if (error) {
      addToast('Foto não aceita', error, 'warning');
      return;
    }
    setAvatarToCrop(file);
  };

  const handleAvatarCropped = (cropped: File) => {
    setAvatarFile(cropped);
    setAvatarToCrop(null);
    const reader = new FileReader();
    reader.onload = (ev) => setAvatarPreview(ev.target?.result as string);
    reader.readAsDataURL(cropped);
  };

  const handleRemoveAvatar = () => {
    setAvatarFile(null);
    setAvatarPreview('');
    setAvatarUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError('');

    const cleanName = formData.name.trim();
    const cleanEmail = formData.email.trim().toLowerCase();
    const cleanPassword = formData.password.trim();

    if (!cleanName) {
      setValidationError('Nome é obrigatório.');
      return;
    }

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setValidationError('E-mail válido é obrigatório.');
      return;
    }

    // Se for novo colaborador e não preencheu, o default é '123456'
    if (!editingEmployee && cleanPassword && cleanPassword.length < 6) {
      setValidationError('A senha deve conter pelo menos 6 caracteres.');
      return;
    }

    // Se estiver editando e o usuário digitou uma senha menor que 6 caracteres (e não deixou em branco)
    if (editingEmployee && cleanPassword && cleanPassword.length < 6) {
      // Se a senha carregada do banco já tinha menos de 6 caracteres (como f3l1p) e o usuário não mexeu nela, não bloqueia
      const originalPassword = (editingEmployee.password || '').trim();
      if (cleanPassword !== originalPassword) {
        setValidationError('A nova senha deve conter pelo menos 6 caracteres.');
        return;
      }
    }

    setIsSubmitting(true);

    // Upload avatar to Google Drive if a new file was selected
    let finalAvatarUrl = avatarUrl;
    if (avatarFile) {
      setIsUploadingAvatar(true);
      try {
        addToast('Enviando foto... 📸', 'Fazendo upload para o Google Drive.', 'info');
        const result = await uploadEmployeeAvatarToDrive(avatarFile, cleanName);
        if (result) {
          finalAvatarUrl = result.url;
          setAvatarUrl(result.url);
          addToast('Foto enviada! ✅', 'Avatar salvo no Google Drive.', 'success');
        } else {
          addToast('Aviso ⚠️', 'Não foi possível enviar a foto. Verifique a autenticação do Google Drive.', 'warning');
        }
      } catch (uploadErr) {
        console.warn('Avatar upload error:', uploadErr);
        addToast('Erro no upload ⚠️', 'Falha ao enviar a foto. O cadastro será salvo sem foto.', 'warning');
      } finally {
        setIsUploadingAvatar(false);
      }
    }

    const initials = cleanName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);

    const isDefaultPassword = cleanPassword === '123456';
    const computedNeedsPasswordChange = editingEmployee
      ? (isDefaultPassword ? true : false)
      : isDefaultPassword;

    const empPayload = {
      name: cleanName,
      email: cleanEmail,
      password: cleanPassword || '123456',
      role: formData.role.trim() || 'Colaborador',
      department: (formData.department.trim() || 'Design') as Employee['department'],
      initials,
      status: editingEmployee ? editingEmployee.status : ('online' as Employee['status']),
      tags: [formData.role.trim() || 'COLABORADOR'],
      currentWorkload: editingEmployee ? editingEmployee.currentWorkload : 50,
      assignedTaskCount: editingEmployee ? editingEmployee.assignedTaskCount : 0,
      collaboratorIds: [],
      location: editingEmployee ? editingEmployee.location : 'Brasil',
      labelColor: formData.labelColor,
      needsPasswordChange: computedNeedsPasswordChange,
      avatarUrl: finalAvatarUrl || undefined,
    };

    try {
      if (editingEmployee) {
        // Modo Edição: Atualiza os dados do funcionário (incluindo senha)
        await updateEmployee(editingEmployee.id, empPayload);

        // Se estiver editando o usuário logado atualmente, atualiza o currentUser na hora
        if (currentUser && (currentUser.id === editingEmployee.id || currentUser.email?.toLowerCase() === cleanEmail)) {
          setCurrentUser({
            ...currentUser,
            ...empPayload,
            avatarUrl: finalAvatarUrl || currentUser.avatarUrl,
          });
        }

        // Se o funcionário possui conta no Auth e a senha foi alterada, sincroniza no Supabase Auth
        if (editingEmployee.auth_user_id && cleanPassword && cleanPassword.length >= 6) {
          try {
            let sessionToken = '';
            try {
              const { data: refreshData } = await supabase.auth.refreshSession();
              sessionToken = refreshData?.session?.access_token || '';
            } catch (err) {}
            if (!sessionToken) {
              const { data: { session } } = await supabase.auth.getSession();
              sessionToken = session?.access_token || '';
            }
            const headers: Record<string, string> = {};
            if (sessionToken) headers['Authorization'] = `Bearer ${sessionToken}`;

            await supabase.functions.invoke('manage-employee', {
              headers,
              body: {
                operation: 'update_password',
                employee_id: editingEmployee.id,
                password: cleanPassword,
              },
            });
          } catch (authErr) {
            console.warn('[manage-employee] Falha ao sincronizar senha no Auth:', authErr);
          }
        }

        // Se for um funcionário legado ou sem vínculo ao Supabase Auth, provisiona o acesso
        if (!editingEmployee.auth_user_id) {
          let sessionToken = '';
          try {
            const { data: refreshData } = await supabase.auth.refreshSession();
            sessionToken = refreshData?.session?.access_token || '';
          } catch (err) {}
          if (!sessionToken) {
            const { data: { session } } = await supabase.auth.getSession();
            sessionToken = session?.access_token || '';
          }

          const headers: Record<string, string> = {};
          if (sessionToken) headers['Authorization'] = `Bearer ${sessionToken}`;

          const { data: funcData, error: funcErr } = await supabase.functions.invoke('manage-employee', {
            headers,
            body: {
              operation: 'create',
              employee_id: editingEmployee.id,
              email: cleanEmail,
              password: cleanPassword || '123456',
              name: cleanName,
              role: empPayload.role,
            },
          });

          let funcErrorMsg = '';
          if (funcErr) {
            try {
              if ((funcErr as any).context && typeof (funcErr as any).context.json === 'function') {
                const errBody = await (funcErr as any).context.json();
                funcErrorMsg = errBody?.error || funcErr.message;
              } else if ((funcErr as any).context && typeof (funcErr as any).context.text === 'function') {
                const errText = await (funcErr as any).context.text();
                try {
                  const parsed = JSON.parse(errText);
                  funcErrorMsg = parsed?.error || errText;
                } catch {
                  funcErrorMsg = errText || funcErr.message;
                }
              } else {
                funcErrorMsg = funcErr.message;
              }
            } catch {
              funcErrorMsg = funcErr.message;
            }
          } else if (funcData?.error) {
            funcErrorMsg = funcData.error;
          }

            if (funcErrorMsg) {
              console.warn('[manage-employee] Aviso ao configurar acesso do colaborador existente:', funcErrorMsg);
              addToast(
                'Atenção ⚠️',
                `Dados cadastrais salvos, mas o acesso não foi configurado: ${funcErrorMsg}`,
                'warning'
              );
            } else {
              if (funcData?.auth_user_id) {
                updateEmployee(editingEmployee.id, {
                  auth_user_id: funcData.auth_user_id,
                  needsPasswordChange: computedNeedsPasswordChange,
                });
              }
              addToast('Sucesso', 'Funcionário atualizado e acesso inicial configurado.', 'success');
            }
          }

          addToast('Sucesso', 'Funcionário atualizado com sucesso.', 'success');
        } else {
          // Modo Criação: Cadastra o funcionário no banco
          const createdEmp = await addEmployee(empPayload);
          const employeeId = (createdEmp as any)?.id || `emp-${Date.now()}`;

          // Obtém e tenta atualizar a sessão do Supabase Auth para enviar o token de autorização
          let sessionToken = '';
          try {
            const { data: refreshData } = await supabase.auth.refreshSession();
            sessionToken = refreshData?.session?.access_token || '';
          } catch {
            // Fallback para sessão atual em cache
          }

          if (!sessionToken) {
            const { data: { session } } = await supabase.auth.getSession();
            sessionToken = session?.access_token || '';
          }

        const headers: Record<string, string> = {};
        if (sessionToken) headers['Authorization'] = `Bearer ${sessionToken}`;

        // Chama a Edge Function para criar/vincular a identidade no Supabase Auth
        const { data: funcData, error: funcErr } = await supabase.functions.invoke('manage-employee', {
          headers,
          body: {
            operation: 'create',
            employee_id: employeeId,
            email: cleanEmail,
            password: cleanPassword || '123456',
            name: cleanName,
            role: empPayload.role,
          },
        });

        let funcErrorMsg = '';
        if (funcErr) {
          try {
            if ((funcErr as any).context && typeof (funcErr as any).context.json === 'function') {
              const errBody = await (funcErr as any).context.json();
              funcErrorMsg = errBody?.error || funcErr.message;
            } else if ((funcErr as any).context && typeof (funcErr as any).context.text === 'function') {
              const errText = await (funcErr as any).context.text();
              try {
                const parsed = JSON.parse(errText);
                funcErrorMsg = parsed?.error || errText;
              } catch {
                funcErrorMsg = errText || funcErr.message;
              }
            } else {
              funcErrorMsg = funcErr.message;
            }
          } catch {
            funcErrorMsg = funcErr.message;
          }
        } else if (funcData?.error) {
          funcErrorMsg = funcData.error;
        }

        if (funcErrorMsg) {
          console.warn('[manage-employee] Aviso ao provisionar credencial inicial:', funcErrorMsg);
          addToast(
            'Atenção ⚠️',
            `Funcionário cadastrado, mas a criação de credencial automática retornou: ${funcErrorMsg}.`,
            'warning'
          );
        } else {
          if (funcData?.auth_user_id) {
            updateEmployee(employeeId, {
              auth_user_id: funcData.auth_user_id,
              needsPasswordChange: computedNeedsPasswordChange,
            });
          }
          addToast('Sucesso', 'Funcionário cadastrado e credenciais configuradas.', 'success');
        }
      }

      handleClose();
    } catch (err) {
      console.warn('Erro ao processar funcionário:', err);
      addToast('Erro', 'Não foi possível concluir a operação. Tente novamente.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const initials = formData.name
    ? formData.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : '??';

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      size="xl"
      className="sm:max-w-[720px]"
      icon={<UsersRound />}
      title={editingEmployee ? 'Editar funcionário' : 'Novo funcionário'}
      description="Cadastro de colaboradores e gestores da equipe"
      footer={
        <>
          {editingEmployee ? (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={async () => {
                if (await confirmDialog({ message: `Tem certeza que deseja remover ${editingEmployee.name}?`, tone: 'danger' })) {
                  deleteEmployee(editingEmployee.id);
                  handleClose();
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-[14px] text-sm font-semibold text-danger hover:bg-danger-soft transition-colors cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              Excluir
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleClose}
              className="px-5 py-3 rounded-[14px] text-sm font-semibold text-white hover:bg-surface transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="employee-form"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-[14px] bg-brand-gradient text-white text-sm font-semibold hover:brightness-110 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {editingEmployee ? 'Salvar alterações' : 'Salvar funcionário'}
            </button>
          </div>
        </>
      }
    >
      {validationError && (
        <div className="mb-5 p-3.5 bg-danger-soft rounded-xl flex items-center gap-2.5 text-danger text-[13px] font-semibold animate-in fade-in duration-150">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      <form id="employee-form" onSubmit={handleSubmit} className="space-y-5">
        {/* Foto do perfil */}
        <div className="flex items-center gap-4">
          {avatarPreview ? (
            <img
              src={avatarPreview}
              alt="Avatar"
              className="w-16 h-16 rounded-full object-cover shrink-0"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                const current = target.src;
                const driveMatch =
                  current.match(/[?&]id=([a-zA-Z0-9_-]+)/) ||
                  current.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
                  current.match(/\/d\/([a-zA-Z0-9_-]+)/);
                if (driveMatch && driveMatch[1] && !current.includes('thumbnail?id=')) {
                  target.src = `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w400`;
                } else {
                  setAvatarPreview('');
                }
              }}
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-brand-gradient flex items-center justify-center text-white font-semibold text-xl shrink-0">
              {initials}
            </div>
          )}

          <div className="flex-1 min-w-0">
            <p className="text-sm leading-[21px] font-semibold text-white mb-2">Foto do perfil</p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSubmitting || isUploadingAvatar}
                className="px-5 py-2.5 rounded-full border border-line-strong text-sm font-semibold text-white hover:bg-panel transition-colors cursor-pointer disabled:opacity-50"
              >
                {avatarPreview ? 'Trocar foto' : 'Enviar foto'}
              </button>
              {avatarPreview && (
                <button
                  type="button"
                  onClick={handleRemoveAvatar}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 rounded-full text-sm font-semibold text-white hover:bg-panel hover:text-danger transition-colors cursor-pointer disabled:opacity-50"
                >
                  Remover
                </button>
              )}
            </div>
            <p className="text-xs leading-[17px] text-fg-subtle mt-2 truncate">
              {avatarFile
                ? `${avatarFile.name} · será enviada para o Drive`
                : avatarUrl
                ? 'Foto salva no Google Drive'
                : 'JPG, PNG ou WebP · você ajusta o enquadramento antes de salvar'}
            </p>
          </div>

          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileSelect}
          />
          <AvatarCropDialog
            file={avatarToCrop}
            onCancel={() => setAvatarToCrop(null)}
            onConfirm={handleAvatarCropped}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 gap-y-5">
          <div>
            <label htmlFor="employee-name" className={labelCls}>
              Nome completo<Required />
            </label>
            <input
              id="employee-name"
              type="text"
              required
              autoFocus
              disabled={isSubmitting}
              placeholder="Ex: Felipe Mota, Rafael Barbosa..."
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={fieldCls}
            />
          </div>

          <div>
            <label htmlFor="employee-email" className={labelCls}>
              E-mail<Required />
            </label>
            <input
              id="employee-email"
              type="email"
              required
              disabled={isSubmitting}
              placeholder="exemplo@gmail.com ou usuario@empresa.com"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className={fieldCls}
            />
          </div>

          <div>
            <label htmlFor="employee-role" className={labelCls}>Cargo</label>
            <input
              id="employee-role"
              type="text"
              list="role-suggestions"
              disabled={isSubmitting}
              placeholder="Ex: Designer, Video Maker, Gestor, Copywriter..."
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              className={fieldCls}
            />
            <datalist id="role-suggestions">
              <option value="Designer" />
              <option value="Video Maker" />
              <option value="Diretor de Arte" />
              <option value="Motion Designer" />
              <option value="Copywriter / Redator" />
              <option value="Gestor" />
              <option value="Social Media" />
              <option value="Desenvolvedor Frontend" />
              <option value="Administrador" />
            </datalist>
          </div>

          <div>
            <label htmlFor="employee-department" className={labelCls}>Equipe</label>
            <input
              id="employee-department"
              type="text"
              list="dept-suggestions"
              disabled={isSubmitting}
              placeholder="Ex: Design, Audiovisual, Gestão, Conteúdo..."
              value={formData.department}
              onChange={(e) => setFormData({ ...formData, department: e.target.value })}
              className={fieldCls}
            />
            <datalist id="dept-suggestions">
              <option value="Design" />
              <option value="Audiovisual" />
              <option value="Gestão" />
              <option value="Marketing" />
              <option value="Conteúdo" />
              <option value="Tecnologia" />
            </datalist>
          </div>
        </div>

        {editingEmployee ? (
          <div>
            <div className="flex items-center justify-between gap-3 mb-2">
              <label htmlFor="employee-password" className="text-[13px] leading-[19px] font-medium text-white">
                Senha atual do colaborador
              </label>
              <span className="text-[11px] font-semibold">
                {formData.password === '123456' ? (
                  <span className="text-gold bg-panel px-2.5 py-1 rounded-full">Padrão inicial (123456)</span>
                ) : formData.password ? (
                  <span className="text-positive bg-panel px-2.5 py-1 rounded-full">Nova senha pessoal ativa</span>
                ) : (
                  <span className="text-fg-muted bg-panel px-2.5 py-1 rounded-full">Senha alterada pelo usuário</span>
                )}
              </span>
            </div>
            <div className="relative">
              <input
                id="employee-password"
                type={showPassword ? 'text' : 'password'}
                name="new_employee_password"
                autoComplete="new-password"
                disabled={isSubmitting}
                placeholder={
                  formData.password
                    ? ''
                    : editingEmployee.needsPasswordChange !== false
                    ? 'Padrão: 123456'
                    : 'Senha personalizada (digite nova para redefinir)'
                }
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className={`${fieldCls} pr-24`}
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5 text-white">
                {formData.password && (
                  <button
                    aria-label="Copiar senha"
                    type="button"
                    onClick={handleCopyPassword}
                    title="Copiar senha"
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg hover:bg-panel transition-colors cursor-pointer"
                  >
                    {copiedPassword ? <Check className="w-[18px] h-[18px] text-positive" /> : <Copy className="w-[18px] h-[18px]" />}
                  </button>
                )}
                <button
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  title={showPassword ? 'Ocultar senha' : 'Exibir senha'}
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg hover:bg-panel transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                </button>
              </div>
            </div>
            <p className="mt-2 text-xs leading-[17px] text-fg-muted">
              {formData.password
                ? 'Esta é a senha atual de login deste membro. Você pode visualizá-la, copiá-la ou alterá-la digitando uma nova senha.'
                : 'O colaborador já alterou a senha inicial no Supabase Auth. Digite uma nova senha caso queira redefini-la agora.'}
            </p>
          </div>
        ) : (
          <div>
            <p className={labelCls}>Senha de Acesso (Login)</p>
            <div className="w-full bg-canvas rounded-xl px-3.5 py-3 text-sm font-medium text-white font-mono">123456</div>
            <p className="mt-2 text-xs leading-[17px] text-fg-muted">
              Senha padrão: 123456 · O usuário precisará alterar a senha no primeiro acesso.
            </p>
          </div>
        )}

        <div>
          <p className={labelCls}>Cor de identificação</p>
          <div className="flex flex-wrap gap-2 p-1.5 bg-canvas rounded-[14px] w-fit max-w-full">
            {LABEL_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={isSubmitting}
                onClick={() => setFormData({ ...formData, labelColor: c.id })}
                aria-label={c.name}
                aria-pressed={formData.labelColor === c.id}
                className={`w-8 h-8 rounded-[10px] ${c.bg} transition-all cursor-pointer ${
                  formData.labelColor === c.id
                    ? 'ring-2 ring-white ring-offset-2 ring-offset-canvas'
                    : 'opacity-70 hover:opacity-100'
                }`}
                title={c.name}
              />
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
};
