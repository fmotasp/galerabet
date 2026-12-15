import React, { useState, useEffect, useRef } from 'react';
import { Trash2, Building2, Plus, Link2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Project, BrandColor } from '../../types';
import { Modal } from '../ui';
import { confirmDialog, alertDialog } from '../../lib/dialogs';
import { normalizeHex, sanitizeHexInput } from '../../lib/colorUtils';
import { usePermissions } from '../../hooks/usePermissions';
import { Restricted } from '../ui/Restricted';
import { ACTIVE_CLIENT_STATUS, INACTIVE_CLIENT_STATUS, isClientInactive } from '../../lib/clientStatus';

// Figma · Novo cliente: rótulo 13, campo rounded-xl bg-canvas px-3.5 py-3, títulos de seção em rosa
const labelCls = 'block text-[13px] leading-[19px] font-medium text-white mb-2';
const fieldCls =
  'w-full !bg-canvas !border !border-transparent focus:!border-brand rounded-xl px-3.5 py-3 text-sm font-medium text-white placeholder:text-fg-subtle transition-colors';
const sectionCls = 'text-[11px] leading-4 font-semibold uppercase tracking-[0.06em] text-brand mb-4';

/** Campo de link com o ícone de corrente à esquerda (seção "Links de materiais oficiais"). */
const LinkField: React.FC<{
  id: string;
  label: string;
  type?: 'url' | 'text';
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ id, label, type = 'url', placeholder, value, onChange }) => (
  <div>
    <label htmlFor={id} className={labelCls}>{label}</label>
    <div className="relative">
      <Link2 className="w-5 h-5 text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
      <input
        id={id}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${fieldCls} pl-11`}
      />
    </div>
  </div>
);

export const ProjectModal: React.FC = () => {
  const {
    isNewProjectModalOpen,
    setIsNewProjectModalOpen,
    editingProject,
    setEditingProject,
    addProject,
    updateProject,
    deleteProject,
  } = useApp();
  const canDeleteClient = usePermissions().can('registrations', 'delete');

  const logoFileInputRef = useRef<HTMLInputElement>(null);
  const isOpen = isNewProjectModalOpen || editingProject !== null;

  const [formData, setFormData] = useState<{
    name: string;
    category: string;
    description: string;
    labelColor: string;
    logoUrl: string;
    brandManualUrl: string;
    logosPackUrl: string;
    typographyUrl: string;
    additionalMaterialsUrl: string;
    colorPalette: BrandColor[];
    active: boolean;
  }>({
    active: true,
    name: '',
    category: 'Geral',
    description: '',
    labelColor: 'blue',
    logoUrl: '',
    brandManualUrl: '',
    logosPackUrl: '',
    typographyUrl: '',
    additionalMaterialsUrl: '',
    colorPalette: [
      { name: 'Primária', hex: '#E4007E' },
      { name: 'Secundária', hex: '#E94E18' },
    ],
  });

  useEffect(() => {
    if (editingProject) {
      setFormData({
        active: !isClientInactive(editingProject),
        name: editingProject.name || '',
        category: editingProject.category || 'Geral',
        description: editingProject.description || '',
        labelColor: editingProject.labelColor || 'blue',
        logoUrl: editingProject.logoUrl || '',
        brandManualUrl: editingProject.brandManualUrl || '',
        logosPackUrl: editingProject.logosPackUrl || '',
        typographyUrl: editingProject.typographyUrl || '',
        additionalMaterialsUrl: editingProject.additionalMaterialsUrl || '',
        tarjasUrl: editingProject.tarjasUrl || '',
        psdBaseUrl: editingProject.psdBaseUrl || '',
        colorPalette:
          editingProject.colorPalette && editingProject.colorPalette.length > 0
            ? editingProject.colorPalette
            : [
                { name: 'Primária', hex: '#E4007E' },
                { name: 'Secundária', hex: '#E94E18' },
              ],
      });
    } else {
      setFormData({
        active: true,
        name: '',
        category: 'Geral',
        description: '',
        labelColor: 'blue',
        logoUrl: '',
        brandManualUrl: '',
        logosPackUrl: '',
        typographyUrl: '',
        additionalMaterialsUrl: '',
        tarjasUrl: '',
        psdBaseUrl: '',
        colorPalette: [
          { name: 'Primária', hex: '#E4007E' },
          { name: 'Secundária', hex: '#E94E18' },
        ],
      });
    }
  }, [editingProject, isOpen]);

  if (!isOpen) return null;

  const handleClose = () => {
    setIsNewProjectModalOpen(false);
    setEditingProject(null);
  };

  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        void alertDialog('Por favor, selecione uma imagem de até 5MB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData((prev) => ({ ...prev, logoUrl: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAddColor = () => {
    setFormData((prev) => ({
      ...prev,
      colorPalette: [
        ...prev.colorPalette,
        { name: `Cor ${prev.colorPalette.length + 1}`, hex: '#3B82F6' },
      ],
    }));
  };

  const handleUpdateColor = (index: number, field: keyof BrandColor, value: string) => {
    setFormData((prev) => {
      const nextPalette = [...prev.colorPalette];
      nextPalette[index] = { ...nextPalette[index], [field]: value };
      return { ...prev, colorPalette: nextPalette };
    });
  };

  const handleRemoveColor = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      colorPalette: prev.colorPalette.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    // Todo código de cor precisa ser um hexadecimal válido; os curtos/sem # são completados
    const invalidColor = formData.colorPalette.find((c) => c.hex && !normalizeHex(c.hex));
    if (invalidColor) {
      await alertDialog(`O código de cor "${invalidColor.hex}" está incompleto. Use 6 dígitos, por exemplo #E4007E.`, 'Código de cor inválido');
      return;
    }
    const palette = formData.colorPalette
      .filter((c) => Boolean(c.hex))
      .map((c) => ({ ...c, hex: normalizeHex(c.hex) as string }));

    const payload: Omit<Project, 'id'> = {
      name: formData.name.trim(),
      category: formData.category.trim() || 'Geral',
      description: formData.description.trim(),
      // Ativo/Inativo; outros status antigos do cliente continuam como estavam.
      status: !formData.active
        ? INACTIVE_CLIENT_STATUS
        : editingProject && !isClientInactive(editingProject)
        ? editingProject.status
        : ACTIVE_CLIENT_STATUS,
      progress: editingProject ? editingProject.progress : 0,
      currentSprint: editingProject ? editingProject.currentSprint : 'Sprint Atual',
      iconType: editingProject ? editingProject.iconType : 'rocket',
      iconColor: editingProject ? editingProject.iconColor : 'bg-blue-600',
      teamMemberIds: editingProject ? editingProject.teamMemberIds : [],
      labelColor: formData.labelColor,
      logoUrl: formData.logoUrl,
      colorPalette: palette,
      brandManualUrl: formData.brandManualUrl.trim(),
      logosPackUrl: formData.logosPackUrl.trim(),
      typographyUrl: formData.typographyUrl.trim(),
      additionalMaterialsUrl: formData.additionalMaterialsUrl.trim(),
      tarjasUrl: formData.tarjasUrl.trim(),
      psdBaseUrl: formData.psdBaseUrl.trim(),
    };

    if (editingProject) {
      updateProject(editingProject.id, payload);
    } else {
      addProject(payload);
    }

    handleClose();
  };

  const initials = formData.name.trim()
    ? formData.name.trim().split(/\s+/).map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : '';

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      size="full"
      className="sm:max-w-[1000px]"
      icon={<Building2 />}
      title={editingProject ? 'Editar cliente' : 'Novo cliente'}
      description="Dados, paleta e materiais oficiais da marca"
      footer={
        <>
          {editingProject ? (
            <Restricted allowed={canDeleteClient} align="left">
            <button
              type="button"
              onClick={async () => {
                if (await confirmDialog({ message: `Deseja realmente excluir o cliente ${editingProject.name}?`, tone: 'danger' })) {
                  deleteProject(editingProject.id);
                  handleClose();
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-[14px] text-sm font-semibold text-danger hover:bg-danger-soft transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              Excluir cliente
            </button>
            </Restricted>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleClose}
              className="px-5 py-3 rounded-[14px] text-sm font-semibold text-white hover:bg-surface transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="project-form"
              className="px-5 py-3 rounded-[14px] bg-brand-gradient text-white text-sm font-semibold hover:brightness-110 transition-all cursor-pointer"
            >
              {editingProject ? 'Salvar alterações' : 'Salvar cliente'}
            </button>
          </div>
        </>
      }
    >
      <form id="project-form" onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Coluna 1: Dados principais e paleta */}
        <div className="space-y-5 min-w-0">
          <div>
            <h3 className={sectionCls}>Dados principais</h3>

            {/* Logo do Cliente */}
            <div className="flex items-end gap-3.5">
              <button
                type="button"
                onClick={() => logoFileInputRef.current?.click()}
                title="Enviar logo (até 5MB)"
                aria-label="Enviar logo do cliente"
                className={`w-16 h-16 rounded-[18px] flex items-center justify-center overflow-hidden shrink-0 cursor-pointer transition-all hover:brightness-110 ${
                  formData.logoUrl ? 'bg-canvas' : 'bg-brand-gradient text-white'
                }`}
              >
                {formData.logoUrl ? (
                  <img
                    src={formData.logoUrl}
                    alt="Preview Logo"
                    className="w-full h-full object-contain p-1"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '';
                      setFormData((p) => ({ ...p, logoUrl: '' }));
                    }}
                  />
                ) : initials ? (
                  <span className="text-[15px] font-semibold">{initials}</span>
                ) : (
                  <Building2 className="w-6 h-6" aria-hidden="true" />
                )}
              </button>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <label htmlFor="project-logo-url" className="text-[13px] leading-[19px] font-medium text-white">
                    Logo / Imagem do Cliente
                  </label>
                  <div className="flex items-center gap-3 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => logoFileInputRef.current?.click()}
                      className="text-brand hover:text-white transition-colors cursor-pointer"
                    >
                      Enviar imagem
                    </button>
                    {formData.logoUrl && (
                      <button
                        type="button"
                        onClick={() => setFormData((p) => ({ ...p, logoUrl: '' }))}
                        className="text-fg-muted hover:text-danger transition-colors cursor-pointer"
                      >
                        Remover
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="file"
                  ref={logoFileInputRef}
                  onChange={handleLogoFileUpload}
                  accept="image/png, image/jpeg, image/webp, image/svg+xml"
                  className="hidden"
                />
                <div className="relative">
                  <Link2 className="w-5 h-5 text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    id="project-logo-url"
                    type="text"
                    placeholder="Ou cole a URL da imagem/logo..."
                    value={formData.logoUrl}
                    onChange={(e) => setFormData((p) => ({ ...p, logoUrl: e.target.value }))}
                    className={`${fieldCls} pl-11`}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Nome e Segmento */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 gap-y-5">
            <div>
              <label htmlFor="project-name" className={labelCls}>
                Nome do cliente<span className="text-danger ml-1">*</span>
              </label>
              <input
                id="project-name"
                type="text"
                required
                placeholder="Ex: Galera Bet, Nike, Luva Bet..."
                value={formData.name}
                onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                className={fieldCls}
              />
            </div>

            <div>
              <label htmlFor="project-category" className={labelCls}>Segmento</label>
              <input
                id="project-category"
                type="text"
                placeholder="Ex: Apostas, Esportes, Moda..."
                value={formData.category}
                onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
                className={fieldCls}
              />
            </div>
          </div>

          {/* Ativo / Inativo */}
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-canvas px-4 py-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-white">{formData.active ? 'Cliente ativo' : 'Cliente inativo'}</p>
              <p className="text-xs text-fg-muted">
                {formData.active
                  ? 'Aparece nos filtros de tarefas e relatórios.'
                  : 'Fica fora dos filtros de tarefas e relatórios. As tarefas antigas continuam salvas.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={formData.active}
              aria-label="Cliente ativo"
              onClick={() => setFormData((prev) => ({ ...prev, active: !prev.active }))}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${formData.active ? 'bg-positive' : 'bg-line-strong'}`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${formData.active ? 'translate-x-5' : ''}`}
              />
            </button>
          </div>

          <div>
            <label htmlFor="project-description" className={labelCls}>Observações</label>
            <textarea
              id="project-description"
              rows={2}
              placeholder="Observações importantes sobre o cliente ou tom de voz..."
              value={formData.description}
              onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
              className={`${fieldCls} resize-none`}
            />
          </div>

          {/* Paleta de cores */}
          <div>
            <p className={labelCls}>Paleta de cores</p>
            <div className="space-y-2">
              {formData.colorPalette.map((color, index) => {
                const invalid = !!color.hex && !normalizeHex(color.hex);
                return (
                  <div key={index} className="flex items-center gap-2.5">
                    {/* Amostra: o seletor nativo fica invisível por cima da cor */}
                    <div
                      className="relative w-10 h-10 rounded-[10px] shrink-0 overflow-hidden"
                      style={{ backgroundColor: normalizeHex(color.hex) ?? '#808080' }}
                    >
                      <input
                        type="color"
                        // O seletor só aceita #RRGGBB; código incompleto/ inválido mostra cinza neutro, nunca outra cor da marca
                        value={normalizeHex(color.hex) ?? '#808080'}
                        onChange={(e) => handleUpdateColor(index, 'hex', e.target.value.toUpperCase())}
                        aria-label={`Escolher cor ${index + 1}`}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                    </div>

                    <input
                      type="text"
                      placeholder="#HEX"
                      value={color.hex}
                      maxLength={7}
                      spellCheck={false}
                      onChange={(e) => handleUpdateColor(index, 'hex', sanitizeHexInput(e.target.value))}
                      // Ao sair do campo, completa o código curto (#F00 -> #FF0000)
                      onBlur={(e) => {
                        const full = normalizeHex(e.target.value);
                        if (full && full !== e.target.value) handleUpdateColor(index, 'hex', full);
                      }}
                      aria-label={`Código da cor ${index + 1}`}
                      aria-invalid={invalid}
                      className={`${invalid ? fieldCls.replace('!border-transparent', '!border-danger') : fieldCls} !w-[120px] shrink-0 uppercase`}
                    />

                    <input
                      type="text"
                      placeholder="Nome (Ex: Primária, Secundária)"
                      value={color.name}
                      onChange={(e) => handleUpdateColor(index, 'name', e.target.value)}
                      aria-label={`Nome da cor ${index + 1}`}
                      className={`${fieldCls} flex-1 min-w-0`}
                    />

                    <button
                      type="button"
                      onClick={() => handleRemoveColor(index)}
                      title="Remover cor"
                      aria-label="Remover cor"
                      className="w-8 h-8 shrink-0 inline-flex items-center justify-center rounded-lg text-fg-muted hover:text-danger hover:bg-danger-soft transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-[18px] h-[18px]" />
                    </button>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={handleAddColor}
              className="mt-3 inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold text-white hover:bg-panel transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Adicionar cor
            </button>
          </div>
        </div>

        {/* Coluna 2: Links de materiais oficiais */}
        <div className="min-w-0">
          <h3 className={sectionCls}>Links de materiais oficiais</h3>
          <div className="space-y-5">
            <LinkField
              id="project-brand-manual"
              label="Link do Manual da Marca (Brand Guidelines)"
              placeholder="https://drive.google.com/... ou link do Notion/Figma/PDF"
              value={formData.brandManualUrl}
              onChange={(v) => setFormData((prev) => ({ ...prev, brandManualUrl: v }))}
            />
            <LinkField
              id="project-logos-pack"
              label="Link do Pack de Logos (Vetores, SVG, PNG, AI)"
              placeholder="https://drive.google.com/drive/folders/... ou pasta de logos"
              value={formData.logosPackUrl}
              onChange={(v) => setFormData((prev) => ({ ...prev, logosPackUrl: v }))}
            />
            <LinkField
              id="project-typography"
              label="Tipografia / Fontes da Marca (Opcional)"
              type="text"
              placeholder="Ex: Poppins / Montserrat ou link de download"
              value={formData.typographyUrl}
              onChange={(v) => setFormData((prev) => ({ ...prev, typographyUrl: v }))}
            />
            <LinkField
              id="project-tarjas"
              label="Link para Tarjas (Google Drive)"
              placeholder="https://drive.google.com/drive/folders/... (link da pasta de tarjas)"
              value={formData.tarjasUrl || ''}
              onChange={(v) => setFormData((prev) => ({ ...prev, tarjasUrl: v }))}
            />
            <LinkField
              id="project-psd-base"
              label="Link para PSD Base (Google Drive)"
              placeholder="https://drive.google.com/drive/folders/... (link da pasta de PSD Base)"
              value={formData.psdBaseUrl || ''}
              onChange={(v) => setFormData((prev) => ({ ...prev, psdBaseUrl: v }))}
            />
          </div>
        </div>
      </form>
    </Modal>
  );
};
