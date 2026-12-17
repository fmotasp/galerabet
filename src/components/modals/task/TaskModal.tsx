import React, { useEffect, useRef } from 'react';
import { AlignLeft, ListChecks, Paperclip, MessageSquare, History, Folder, Loader2, Tag } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { TaskModalHeader } from './components/TaskModalHeader';
import { TaskStatusAndDates } from './components/TaskStatusAndDates';
import { TaskMembersAndClients } from './components/TaskMembersAndClients';
import { TaskDescriptionSection } from './components/TaskDescriptionSection';
import { TaskReferenceImagesSection } from './components/TaskReferenceImagesSection';
import { TaskChecklistSection } from './components/TaskChecklistSection';
import { TaskCommentsSection } from './components/TaskCommentsSection';
import { TaskDriveAttachmentsTab } from './components/TaskDriveAttachmentsTab';
import { TaskActivityTimelineTab, formatRelativeDate } from './components/TaskActivityTimelineTab';
import { Segmented } from '../../ui/Page';
import { TaskLightboxModal } from './components/TaskLightboxModal';
import type { MediaPreview } from '../../../lib/attachmentMedia';
import { useTaskModalForm } from './hooks/useTaskModalForm';
import { useTaskDriveFiles } from './hooks/useTaskDriveFiles';
import { confirmDialog } from '../../../lib/dialogs';
import { useFocusTrap } from '../../../hooks/useFocusTrap';
import { buildTaskCopy } from '../../../lib/taskCopy';
import { ARCHIVED_STATUS, isArchivedStatus } from '../../../lib/taskArchive';
import { usePermissions } from '../../../hooks/usePermissions';

// Apenas estes usuários podem alterar os pontos da demanda; os demais mantêm o padrão (1)
const POINTS_EDITORS = ['giovanni dias', 'felipe mota'];

export const TaskModal: React.FC = () => {
  const {
    isNewTaskModalOpen,
    setIsNewTaskModalOpen,
    editingTask,
    setEditingTask,
    addTask,
    updateTask,
    deleteTask,
    moveTaskStatus,
    restoreTask,
    projects,
    employees,
    currentSprint,
    spineStatuses,
    addToast,
    currentUser,
  } = useApp();
  const canDeleteTask = usePermissions().can('tasks', 'delete');

  const canEditPoints = POINTS_EDITORS.some((n) => (currentUser?.name || '').toLowerCase().includes(n));

  const isOpen = isNewTaskModalOpen || editingTask !== null;
  // Anexos e referências: qual lista aparece (as duas ficam na mesma seção da página)
  // Cada tarefa abre em Referências, ou em Finais quando só há arquivos finais (até a pessoa escolher)
  const [pickedFilesView, setPickedFilesView] = React.useState<'references' | 'finals' | null>(null);
  useEffect(() => {
    setPickedFilesView(null);
  }, [editingTask?.id]);
  const commentsSectionRef = useRef<HTMLElement>(null);

  const {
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
    handleAddChecklistItem,
    handleToggleChecklistItem,
    handleDeleteChecklistItem,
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
    handleUploadReferenceImages,
    handleDeleteReferenceImage,
    handleSubmit,
    handleStatusChange,
  } = useTaskModalForm({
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
  });

  const {
    selectedAttachmentFiles,
    setSelectedAttachmentFiles,
    isPostingAttachment,
    uploadTotalCount,
    uploadProgressCount,
    openingDriveFolder,
    deletingFileIds,
    openAttachmentMenuId,
    setOpenAttachmentMenuId,
    handleUploadSelectedFileAttachment,
    handleOpenDeliveredFolder,
    handleDownloadSingleFile,
    handleRenameAttachment,
    handleToggleCoverImage,
    handleDeleteAttachment,
  } = useTaskDriveFiles({
    editingTask,
    currentDriveFolderId,
    setCurrentDriveFolderId,
    currentDriveFolderUrl,
    setCurrentDriveFolderUrl,
    attachments,
    setAttachments,
    updateTask,
    setEditingTask,
    addToast,
  });

  const [pendingAction, setPendingAction] = React.useState<'copy' | 'park' | 'restore' | null>(null);
  const isArchived = Boolean(editingTask && isArchivedStatus(editingTask.status));

  // Faz uma cópia do que está no formulário agora e abre a cópia
  const handleCopyTask = async () => {
    if (!editingTask || pendingAction) return;
    setPendingAction('copy');
    try {
      const source = {
        ...editingTask,
        title: formData.title || editingTask.title,
        category: formData.category || editingTask.category,
        points: formData.points,
        members: taskMembers,
      };
      const copy = await addTask(buildTaskCopy(source, { description: formData.description, checklists }));
      if (copy) {
        setEditingTask(copy);
        addToast('Cópia criada', `"${copy.title}" está no Backlog e já foi aberta.`);
      }
    } catch (err) {
      console.error('Falha ao copiar a tarefa:', err);
      addToast('Não foi possível copiar', 'Tente de novo em instantes.', 'error');
    } finally {
      setPendingAction(null);
    }
  };

  // Arquivar: leva a tarefa para a coluna Arquivado e fecha a janela
  const handleArchiveTask = async () => {
    if (!editingTask || pendingAction) return;
    setPendingAction('park');
    try {
      await Promise.resolve(moveTaskStatus(editingTask.id, ARCHIVED_STATUS));
      handleClose();
    } finally {
      setPendingAction(null);
    }
  };

  const handleRestoreTask = async () => {
    if (!editingTask || pendingAction) return;
    setPendingAction('restore');
    try {
      await restoreTask(editingTask.id, spineStatuses.map((st) => st.id));
      handleClose();
    } finally {
      setPendingAction(null);
    }
  };

  const trapRef = useFocusTrap<HTMLDivElement>(isOpen);
  const formRef = useRef<HTMLFormElement>(null);

  // Lista de onde a prévia foi aberta (referências ou finais), para trocar de arquivo com as setas.
  const [previewGallery, setPreviewGallery] = React.useState<MediaPreview[]>([]);
  const openPreview = (preview: MediaPreview, gallery: MediaPreview[]) => {
    setPreviewGallery(gallery);
    setPreviewingReference(preview);
  };

  // Atalhos: Esc fecha (menus e diálogos abertos têm prioridade) e Ctrl/Cmd + Enter salva
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleClose]);

  if (!isOpen) return null;

  const handleDeleteTask = async () => {
    if (!editingTask) return;
    if (await confirmDialog({ message: `Tem certeza que deseja excluir a tarefa "${formData.title}"?`, tone: 'danger' })) {
      deleteTask(editingTask.id);
      handleClose();
    }
  };

  // "Comentário" no menu de um arquivo final: rola até os comentários e põe o cursor no campo
  const goToComments = () => {
    commentsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => document.getElementById('task-comment-input')?.focus(), 350);
  };

  // Linha de dados abaixo do título: quem criou, quando, e a última alteração (vem do histórico)
  const shortDate = (value?: string) => {
    if (!value) return '';
    const d = new Date(value);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');
  };
  const createdAction = timelineActions.find((a) => a.type === 'created');
  const createdBy = createdAction?.user;
  const createdOn = shortDate(createdAction?.date || editingTask?.createdAt);
  const lastChange = timelineActions[0]?.date ? formatRelativeDate(timelineActions[0].date) : '';
  const metaLine = [
    createdBy || createdOn ? `criada${createdBy ? ` por ${createdBy}` : ''}${createdOn ? ` em ${createdOn}` : ''}` : '',
    lastChange ? `última alteração ${lastChange}` : '',
  ].filter(Boolean);

  const filesView: 'references' | 'finals' =
    pickedFilesView ?? (referenceImages.length === 0 && attachments.length > 0 ? 'finals' : 'references');
  const setFilesView = (v: 'references' | 'finals') => setPickedFilesView(v);

  const checklistDone = checklists.filter((c) => c.completed).length;
  const driveFolderLink =
    currentDriveFolderUrl ||
    editingTask?.driveFolderUrl ||
    (editingTask?.driveFolderId ? `https://drive.google.com/drive/folders/${editingTask.driveFolderId}` : '');
  const tags = ((editingTask?.tags || []) as string[]).filter(Boolean);

  const sectionTitle = (icon: React.ReactNode, title: string, extra?: React.ReactNode) => (
    <h3 className="flex items-center gap-2 text-sm font-semibold text-white min-w-0">
      <span className="text-fg-muted shrink-0">{icon}</span>
      <span className="truncate">{title}</span>
      {extra}
    </h3>
  );
  const countBadge = (n: number) => (
    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-brand-gradient inline-flex items-center justify-center text-[11px] font-semibold text-white tabular-nums">
      {n}
    </span>
  );
  const detailLabel = 'block text-[11px] leading-[14px] font-semibold uppercase tracking-[0.06em] text-fg-muted mb-2';

  return (
    <div role="dialog" aria-modal="true" aria-label={formData.title ? `Tarefa: ${formData.title}` : 'Tarefa'} className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6 overflow-hidden animate-in fade-in duration-200">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/85 transition-opacity duration-300 cursor-pointer"
        onClick={handleClose}
      />

      <div
        ref={trapRef}
        // Soltar um arquivo fora das áreas de envio não pode abrir a imagem no lugar do sistema
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) e.preventDefault();
        }}
        onDrop={(e) => {
          if (e.dataTransfer.types.includes('Files')) e.preventDefault();
        }}
        className="relative w-full max-w-2xl lg:max-w-4xl xl:max-w-[1152px] h-[calc(100vh-2rem)] sm:h-auto sm:max-h-[95vh] sm:min-h-[600px] bg-surface text-white rounded-t-modal sm:rounded-modal shadow-[0_24px_80px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col z-10 animate-in slide-in-from-bottom sm:zoom-in-95 duration-300 ease-out">
        {/* Mobile Drag Handle Indicator */}
        <div className="w-full flex justify-center pt-3 pb-1 sm:hidden shrink-0 bg-surface">
          <div className="w-12 h-1.5 bg-line-strong rounded-full" />
        </div>

        <TaskModalHeader
          editingTask={editingTask}
          formData={formData}
          setFormData={setFormData}
          spineStatuses={spineStatuses}
          attachments={attachments}
          referenceImages={referenceImages}
          timelineActions={timelineActions}
          activeDrawerTab={activeDrawerTab}
          setActiveDrawerTab={setActiveDrawerTab}
          copiedLink={copiedLink}
          handleShareTask={handleShareTask}
          handleClose={handleClose}
          selectedLabels={selectedLabels}
          onCopyTask={handleCopyTask}
          onArchiveTask={handleArchiveTask}
          onRestoreTask={handleRestoreTask}
          onDeleteTask={handleDeleteTask}
          canDeleteTask={canDeleteTask}
          isArchived={isArchived}
          pendingAction={pendingAction}
        />

        {/* Página única: tudo rola junto (sem abas) */}
        <form ref={formRef} onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
          <div className="px-4 sm:px-7 pt-4 sm:pt-5 pb-7">
            {/* Título + linha de dados */}
            <div className="mb-6">
              <label htmlFor="input-task-title" className="sr-only">
                Título da Tarefa (obrigatório)
              </label>
              <input
                id="input-task-title"
                type="text"
                required
                placeholder={editingTask ? 'Título da Demanda' : 'Ex: Criar arte da Santa Ceia'}
                value={formData.title}
                onChange={(e) => {
                  const newTitle = e.target.value;
                  setFormData((prev) => ({ ...prev, title: newTitle }));
                }}
                className="w-full -mx-2 px-2 py-1 !bg-transparent hover:!bg-panel/60 focus:!bg-canvas !rounded-xl text-[22px] sm:text-[26px] leading-[32px] !font-semibold text-white placeholder:text-fg-subtle focus:outline-none transition-colors"
              />
              {editingTask && metaLine.length > 0 && (
                <p className="mt-1.5 text-[13px] text-fg-muted">{metaLine.join(' · ')}</p>
              )}
            </div>

            <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_300px] lg:grid-cols-[minmax(0,1fr)_360px] items-start">
              {/* Conteúdo */}
              <div className="flex flex-col gap-8 min-w-0">
                <TaskDescriptionSection
                  key={editingTask?.id || 'new'}
                  description={formData.description}
                  onChange={(val) => setFormData((prev) => ({ ...prev, description: val }))}
                  isEditingDescription={isEditingDescription}
                  setIsEditingDescription={setIsEditingDescription}
                />

                {editingTask && (
                  <>
                    <section aria-label="Checklist" className="min-w-0">
                      <div className="flex items-center justify-between gap-3 mb-3">
                        {sectionTitle(<ListChecks className="w-4 h-4" />, 'Checklist')}
                        {checklists.length > 0 && (
                          <span className="text-xs text-fg-muted tabular-nums">
                            {checklistDone} de {checklists.length}
                          </span>
                        )}
                      </div>
                      <TaskChecklistSection
                        checklists={checklists}
                        onAddChecklistItem={handleAddChecklistItem}
                        onToggleChecklistItem={handleToggleChecklistItem}
                        onDeleteChecklistItem={handleDeleteChecklistItem}
                      />
                    </section>

                    <section aria-label="Anexos e referências" className="min-w-0">
                      <div className="flex items-center justify-between gap-3 mb-3">
                        {sectionTitle(<Paperclip className="w-4 h-4" />, 'Anexos e referências')}
                        <button
                          type="button"
                          disabled={openingDriveFolder}
                          onClick={() => {
                            if (filesView === 'references' && driveFolderLink) {
                              window.open(driveFolderLink, '_blank', 'noopener,noreferrer');
                            } else {
                              handleOpenDeliveredFolder();
                            }
                          }}
                          className="shrink-0 inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline cursor-pointer disabled:opacity-50"
                          title={filesView === 'references' ? 'Abrir a pasta da demanda no Google Drive' : 'Abrir a pasta de arquivos entregues no Google Drive'}
                        >
                          {openingDriveFolder ? <Loader2 className="w-4 h-4 animate-spin" /> : <Folder className="w-4 h-4" />}
                          Pasta no Drive
                        </button>
                      </div>

                      <Segmented
                        size="sm"
                        ariaLabel="Tipo de arquivo"
                        className="!bg-panel mb-3"
                        value={filesView}
                        onChange={setFilesView}
                        options={[
                          { value: 'references', label: `Referências (${referenceImages.length})` },
                          { value: 'finals', label: `Finais (${attachments.length})` },
                        ]}
                      />

                      {filesView === 'references' ? (
                        <TaskReferenceImagesSection
                          referenceImages={referenceImages}
                          isUploadingReference={isUploadingReference}
                          uploadingReferenceName={uploadingReferenceName}
                          deletingFileIds={deletingFileIds}
                          driveFolderId={editingTask?.driveFolderId}
                          driveFolderUrl={editingTask?.driveFolderUrl}
                          onFilesUpload={handleUploadReferenceImages}
                          onDeleteReference={handleDeleteReferenceImage}
                          onPreview={openPreview}
                          showDriveButton={false}
                        />
                      ) : (
                        <TaskDriveAttachmentsTab
                          attachments={attachments}
                          loadingAttachments={loadingAttachments}
                          isPostingAttachment={isPostingAttachment}
                          uploadTotalCount={uploadTotalCount}
                          uploadProgressCount={uploadProgressCount}
                          openingDriveFolder={openingDriveFolder}
                          deletingFileIds={deletingFileIds}
                          openAttachmentMenuId={openAttachmentMenuId}
                          setOpenAttachmentMenuId={setOpenAttachmentMenuId}
                          handleUploadSelectedFileAttachment={handleUploadSelectedFileAttachment}
                          handleOpenDeliveredFolder={handleOpenDeliveredFolder}
                          handleDownloadSingleFile={handleDownloadSingleFile}
                          handleRenameAttachment={handleRenameAttachment}
                          handleToggleCoverImage={handleToggleCoverImage}
                          handleDeleteAttachment={handleDeleteAttachment}
                          editingTask={editingTask}
                          selectedAttachmentFiles={selectedAttachmentFiles}
                          setSelectedAttachmentFiles={setSelectedAttachmentFiles}
                          setActiveBottomTab={(tab) => {
                            if (tab === 'comments') goToComments();
                          }}
                          setNewCommentText={setNewCommentText}
                          onPreview={openPreview}
                          addToast={addToast}
                          showDriveButton={false}
                        />
                      )}
                    </section>

                    <section ref={commentsSectionRef} aria-label="Comentários" className="min-w-0 scroll-mt-4">
                      <div className="mb-3">
                        {sectionTitle(<MessageSquare className="w-4 h-4" />, 'Comentários', countBadge(comments.length))}
                      </div>
                      <TaskCommentsSection
                        comments={comments}
                        newCommentText={newCommentText}
                        setNewCommentText={setNewCommentText}
                        isPostingComment={isPostingComment}
                        onAddComment={handleAddComment}
                        onDeleteComment={handleDeleteComment}
                        currentUser={currentUser}
                        employees={employees}
                      />
                    </section>
                  </>
                )}
              </div>

              {/* Detalhes (no celular vem depois do conteúdo) */}
              <aside className="flex flex-col gap-4 min-w-0 md:sticky md:top-0 md:max-h-[calc(95vh-112px)] md:overflow-y-auto custom-scrollbar">
                <div className="rounded-[20px] bg-panel p-4 sm:p-5 flex flex-col gap-[18px]">
                  <h4 className="text-[15px] leading-[22px] font-semibold text-white">Detalhes</h4>

                  <TaskStatusAndDates
                    formData={formData}
                    setFormData={setFormData}
                    spineStatuses={spineStatuses}
                    onStatusChange={handleStatusChange}
                    pointsSlot={
                      canEditPoints ? (
                        <label htmlFor="input-task-points" className="w-20 shrink-0" title="Padrão: 1 ponto por demanda. Ex.: demanda com 10 tarefas = 10 pontos.">
                          <span className="block text-[11px] leading-[14px] font-semibold uppercase tracking-[0.06em] text-fg-muted mb-2">Pontos</span>
                          <input
                            id="input-task-points"
                            type="number"
                            min={1}
                            step={1}
                            value={formData.points}
                            onChange={(e) => {
                              const n = Math.floor(Number(e.target.value));
                              setFormData((prev) => ({ ...prev, points: Number.isFinite(n) && n >= 1 ? n : 1 }));
                            }}
                            className="w-full h-11 px-3.5 !bg-canvas !rounded-xl text-sm text-white tabular-nums focus:outline-none"
                          />
                        </label>
                      ) : null
                    }
                    middleSlot={
                      <TaskMembersAndClients
                        taskMembers={taskMembers}
                        employees={employees}
                        projects={projects}
                        selectedLabels={selectedLabels}
                        handleAddMember={handleAddMember}
                        handleRemoveMember={handleRemoveMember}
                        handleToggleLabel={handleToggleLabel}
                      />
                    }
                  />

                  {tags.length > 0 && (
                    <div>
                      <span className={detailLabel}>Etiquetas</span>
                      <div className="flex flex-wrap gap-1.5">
                        {tags.map((t) => (
                          <span key={t} className="inline-flex items-center gap-1 rounded-full bg-canvas px-2.5 py-1 text-xs font-medium text-white">
                            <Tag className="w-3 h-3 text-fg-muted" />
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-3.5 bg-brand-gradient text-white text-sm font-semibold rounded-[14px] transition-all hover:opacity-95 hover:shadow-[0_8px_24px_rgba(228,0,126,0.3)] active:scale-[0.98] flex justify-center items-center gap-2 cursor-pointer"
                  >
                    {editingTask ? 'Salvar Alterações' : 'Criar Tarefa'}
                  </button>
                </div>

                {editingTask && (
                  <div className="rounded-[20px] bg-panel p-4 sm:p-5">
                    <div className="mb-3">{sectionTitle(<History className="w-4 h-4" />, 'Histórico')}</div>
                    <TaskActivityTimelineTab
                      editingTask={editingTask}
                      timelineActions={timelineActions}
                      loadingActions={loadingActions}
                      variant="compact"
                    />
                  </div>
                )}
              </aside>
            </div>
          </div>
        </form>
      </div>

      <TaskLightboxModal
        previewingReference={previewingReference}
        gallery={previewGallery}
        onNavigate={setPreviewingReference}
        onClose={() => setPreviewingReference(null)}
      />
    </div>
  );
};
