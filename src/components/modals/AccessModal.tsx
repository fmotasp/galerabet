import React, { useState, useEffect, useRef } from 'react';
import { X, Upload, Loader2, Image as ImageIcon, KeyRound, Link2, ChevronDown } from 'lucide-react';
import { Access } from '../../types';
import { useAccesses } from '../../hooks/useAccesses';
import { uploadAccessCoverToDrive } from '../../lib/googleDrive';
import { useApp } from '../../context/AppContext';

// Figma · Novo acesso: rótulo 13, campo rounded-xl bg-canvas px-3.5 py-3
const labelCls = 'block text-[13px] leading-[19px] font-medium text-white mb-2';
const fieldCls =
  'w-full !bg-canvas !border !border-transparent focus:!border-brand rounded-xl px-3.5 py-3 text-sm font-medium text-white placeholder:text-fg-subtle transition-colors';
const Required = () => <span className="text-danger ml-1">*</span>;

interface AccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  accessToEdit: Access | null;
}

export const AccessModal: React.FC<AccessModalProps> = ({ isOpen, onClose, accessToEdit }) => {
  const { addAccess, updateAccess, accessCategories, fetchAccessCategories } = useAccesses();
  const { addToast } = useApp();
  
  const [title, setTitle] = useState('');
  const [siteUrl, setSiteUrl] = useState('');
  const [category, setCategory] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [coverFileId, setCoverFileId] = useState('');
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchAccessCategories();
  }, [fetchAccessCategories]);

  useEffect(() => {
    if (accessToEdit) {
      setTitle(accessToEdit.title);
      setSiteUrl(accessToEdit.siteUrl || '');
      setCategory(accessToEdit.category || '');
      setLogin(accessToEdit.login);
      setPassword(accessToEdit.password || '');
      setCoverImageUrl(accessToEdit.coverImageUrl || '');
      setCoverFileId(accessToEdit.coverFileId || '');
    } else {
      setTitle('');
      setSiteUrl('');
      setCategory('');
      setLogin('');
      setPassword('');
      setCoverImageUrl('');
      setCoverFileId('');
    }
  }, [accessToEdit]);

  if (!isOpen) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      addToast('Erro', 'Por favor, selecione apenas arquivos de imagem.', 'error');
      return;
    }

    setIsUploading(true);
    try {
      const result = await uploadAccessCoverToDrive(file);
      if (result) {
        setCoverImageUrl(result.url);
        setCoverFileId(result.fileId);
        addToast('Sucesso', 'Imagem de capa carregada.', 'success');
      } else {
        throw new Error('Falha no upload');
      }
    } catch (err) {
      console.error(err);
      addToast('Erro', 'Ocorreu um erro ao enviar a imagem.', 'error');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title) {
      addToast('Atenção', 'Preencha pelo menos o Nome/Título do acesso.', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const accessData = {
        title,
        siteUrl,
        category,
        login,
        password,
        coverImageUrl,
        coverFileId,
      };

      if (accessToEdit) {
        await updateAccess(accessToEdit.id, accessData);
      } else {
        await addAccess(accessData);
      }
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="access-modal-title">
      <div className="fixed inset-0 bg-black/85 backdrop-blur-xs" onClick={onClose} />

      {/* Casca do modal (igual a ui/Modal): raio 28, cabeçalho com ícone em degradê, rodapé em superfície 2 */}
      <div className="relative w-full max-w-[640px] bg-surface rounded-modal shadow-[0_24px_64px_rgba(0,0,0,0.5)] flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center gap-3.5 px-6 py-[22px] border-b border-line shrink-0">
          <div className="w-11 h-11 rounded-[14px] bg-brand-gradient text-white flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="access-modal-title" className="text-[15px] leading-[22px] font-semibold text-white">
              {accessToEdit ? 'Editar acesso' : 'Novo acesso'}
            </h2>
            <p className="text-[13px] leading-[19px] font-medium text-fg-muted mt-0.5">Guarde credenciais e links importantes do sistema</p>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            onClick={onClose}
            className="h-9 w-9 shrink-0 inline-flex items-center justify-center rounded-full bg-panel text-white hover:bg-line transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          <form id="access-form" onSubmit={handleSubmit} className="space-y-5">
            {/* Cover Image */}
            <div
              role="button"
              tabIndex={0}
              aria-label="Capa do Acesso (Google Drive)"
              onClick={() => !isUploading && fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isUploading) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`relative w-full rounded-[18px] border border-dashed border-line-strong overflow-hidden transition-colors cursor-pointer ${
                coverImageUrl ? 'h-40' : 'bg-canvas hover:border-brand'
              }`}
            >
              {coverImageUrl ? (
                <>
                  <img src={coverImageUrl} alt="Capa" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/50 opacity-0 hover:opacity-100 flex items-center justify-center transition-opacity">
                    <span className="text-white text-sm font-semibold flex items-center gap-2">
                      <Upload className="w-4 h-4" /> Trocar imagem
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-3.5 p-[18px]">
                  <div className="w-14 h-14 rounded-[14px] bg-panel text-white flex items-center justify-center shrink-0">
                    {isUploading ? (
                      <Loader2 className="w-5 h-5 animate-spin text-brand" aria-hidden="true" />
                    ) : (
                      <ImageIcon className="w-5 h-5" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm leading-[21px] font-semibold text-white">Capa do Acesso (Google Drive)</p>
                    <p className="text-xs leading-[17px] text-fg-muted mt-0.5">
                      {isUploading ? 'Enviando para o Drive...' : 'Clique para selecionar imagem · JPG, PNG ou GIF'}
                    </p>
                  </div>
                </div>
              )}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept="image/*"
                className="hidden"
                disabled={isUploading}
              />
            </div>

            {/* Title */}
            <div>
              <label htmlFor="access-title" className={labelCls}>
                Título<Required />
              </label>
              <input
                id="access-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: galera.bet ou Conta Comercial"
                className={fieldCls}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 gap-y-5">
              {/* Site */}
              <div>
                <label htmlFor="access-site" className={labelCls}>Site / URL</label>
                <div className="relative">
                  <Link2 className="w-5 h-5 text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    id="access-site"
                    type="url"
                    value={siteUrl}
                    onChange={(e) => setSiteUrl(e.target.value)}
                    placeholder="Ex: https://galera.bet"
                    className={`${fieldCls} pl-11`}
                  />
                </div>
              </div>

              {/* Category */}
              <div>
                <label htmlFor="access-category" className={labelCls}>Categoria</label>
                <div className="relative">
                  <select
                    id="access-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={`${fieldCls} appearance-none pr-10 cursor-pointer`}
                  >
                    <option value="">Nenhuma</option>
                    {accessCategories.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                  <ChevronDown className="w-5 h-5 text-white absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                </div>
              </div>

              {/* Login */}
              <div>
                <label htmlFor="access-login" className={labelCls}>
                  Login<Required />
                </label>
                <input
                  id="access-login"
                  type="text"
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                  placeholder="Usuário ou E-mail"
                  className={fieldCls}
                />
              </div>

              {/* Password */}
              <div>
                <label htmlFor="access-password" className={labelCls}>
                  Senha<Required />
                </label>
                <div className="relative">
                  <input
                    id="access-password"
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Senha de acesso"
                    className={`${fieldCls} pr-11 font-mono`}
                  />
                  <KeyRound className="w-5 h-5 text-fg-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                </div>
              </div>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 bg-panel shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-3 rounded-[14px] text-sm font-semibold text-white hover:bg-surface transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="access-form"
            disabled={isSubmitting || isUploading}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-[14px] bg-brand-gradient text-white text-sm font-semibold hover:brightness-110 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {accessToEdit ? 'Salvar alterações' : 'Salvar acesso'}
          </button>
        </div>
      </div>
    </div>
  );
};
