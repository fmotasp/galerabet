import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  Copy,
  Eye,
  EyeOff,
  Link as LinkIcon,
  Key,
  KeyRound,
  Building2,
  MoreHorizontal,
  ExternalLink,
} from 'lucide-react';
import { useAccesses } from '../../hooks/useAccesses';
import { AccessModal } from '../modals/AccessModal';
import { Access } from '../../types';
import { listDriveFolderContents, extractDriveFileOrFolderId, getDriveFileDetails, DriveFileItem } from '../../lib/googleDrive';
import { ChevronDown, ChevronUp, FileText, Image as ImageIcon, Folder, File } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { confirmDialog } from '../../lib/dialogs';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { PageHeader, Pill, Button } from '../ui';

/** Iniciais para o quadrado em degradê quando o acesso não tem imagem. */
const getInitials = (title: string) => {
  const words = title
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
};

/** "Atualizado há 3 dias" a partir de updatedAt/createdAt. */
const formatUpdated = (iso?: string) => {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const days = Math.floor((Date.now() - date.getTime()) / 86400000);
  if (days <= 0) return 'Atualizado hoje';
  if (days === 1) return 'Atualizado ontem';
  if (days < 7) return `Atualizado há ${days} dias`;
  if (days < 30) {
    const w = Math.floor(days / 7);
    return `Atualizado há ${w} ${w === 1 ? 'semana' : 'semanas'}`;
  }
  if (days < 365) {
    const m = Math.floor(days / 30);
    return `Atualizado há ${m} ${m === 1 ? 'mês' : 'meses'}`;
  }
  const y = Math.floor(days / 365);
  return `Atualizado há ${y} ${y === 1 ? 'ano' : 'anos'}`;
};

const iconBtn =
  'inline-flex h-8 w-8 items-center justify-center rounded-full text-fg-muted hover:text-white hover:bg-line transition-colors cursor-pointer shrink-0';

const CredentialRow: React.FC<{
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
}> = ({ icon, label, children, actions }) => (
  <div className="flex items-center gap-3 rounded-xl bg-canvas px-3 py-2.5">
    <span className="shrink-0 text-fg-muted">{icon}</span>
    <div className="min-w-0 flex-1">
      <span className="block text-xs leading-[17px] text-fg-muted">{label}</span>
      <div className="min-w-0 text-[13px] leading-[19px] font-medium text-white">{children}</div>
    </div>
    {actions && <div className="flex items-center gap-0.5 shrink-0">{actions}</div>}
  </div>
);

const AccessRow: React.FC<{ access: Access; preloadedDriveFiles?: DriveFileItem[]; forceExpand?: boolean; onEdit: (a: Access) => void; onDelete: (id: string) => void }> = ({ access, preloadedDriveFiles, forceExpand, onEdit, onDelete }) => {
  const { addToast } = useApp();
  const [showPassword, setShowPassword] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [isLoadingDrive, setIsLoadingDrive] = useState(false);
  const [hasFetchedDrive, setHasFetchedDrive] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isDriveLink = access.siteUrl && access.siteUrl.includes('drive.google.com');

  useEffect(() => {
    if (forceExpand && isDriveLink) {
      setIsExpanded(true);
    } else if (!forceExpand) {
      setIsExpanded(false);
    }
  }, [forceExpand, isDriveLink]);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const toggleExpand = async () => {
    if (!isExpanded && isDriveLink && !hasFetchedDrive) {
      if (preloadedDriveFiles) {
        setDriveFiles(preloadedDriveFiles);
        setHasFetchedDrive(true);
        setIsExpanded(true);
        return;
      }
      setIsLoadingDrive(true);
      try {
        const extracted = extractDriveFileOrFolderId(access.siteUrl!);
        if (extracted) {
          let folderId = extracted.id;

          // Se não foi identificado explicitamente como pasta na URL, pode ser um open?id=... que é pasta
          if (!extracted.isFolder) {
            const details = await getDriveFileDetails(folderId);
            if (details && details.mimeType === 'application/vnd.google-apps.folder') {
               folderId = details.id;
            } else {
               // Se for um arquivo mesmo, não mostra nada (queremos só pastas de jogos)
               setDriveFiles([]);
               setHasFetchedDrive(true);
               setIsLoadingDrive(false);
               return;
            }
          }

          const contents = await listDriveFolderContents(folderId);
          setDriveFiles(contents);
        } else {
          setDriveFiles([]);
        }
        setHasFetchedDrive(true);
      } catch (err) {
        addToast('Erro', 'Não foi possível carregar os arquivos do Drive.', 'error');
      } finally {
        setIsLoadingDrive(false);
      }
    }
    setIsExpanded(!isExpanded);
  };

  const renderDriveIcon = (mimeType: string) => {
    if (mimeType === 'application/vnd.google-apps.folder') return <Folder className="w-4 h-4 text-brand" fill="currentColor" />;
    if (mimeType.includes('image')) return <ImageIcon className="w-4 h-4 text-positive" />;
    if (mimeType.includes('pdf')) return <FileText className="w-4 h-4 text-danger" />;
    if (mimeType.includes('spreadsheet') || mimeType.includes('csv')) return <FileText className="w-4 h-4 text-positive" />;
    return <File className="w-4 h-4 text-fg-muted" />;
  };

  const handleCopy = (text: string, label: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    addToast(`${label} copiado!`, 'O texto foi copiado para a área de transferência.', 'success');
  };

  const handleVisitSite = () => {
    let url = access.siteUrl || '';
    if (!url) return;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = `https://${url}`;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const hasUrl = !!access.siteUrl;
  const displayUrl = (access.siteUrl || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
  const updatedLabel = formatUpdated(access.updatedAt || access.createdAt);
  const filesToShow = preloadedDriveFiles || driveFiles;

  return (
    <div className="flex flex-col gap-3.5 rounded-panel bg-surface p-5">
      {/* Cabeçalho: logo, nome, atualização, categoria e menu */}
      <div className="flex items-center gap-3">
        {access.coverImageUrl && !coverFailed ? (
          <img
            src={access.coverImageUrl}
            alt=""
            className="h-11 w-11 shrink-0 rounded-[14px] object-cover bg-canvas"
            onError={() => setCoverFailed(true)}
          />
        ) : (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-brand-gradient text-sm font-semibold text-white">
            {getInitials(access.title)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold text-white" title={access.title}>{access.title}</h3>
          {updatedLabel && <p className="mt-0.5 truncate text-xs text-fg-muted">{updatedLabel}</p>}
        </div>
        <Pill className="max-w-[45%] shrink-0">
          <span className="truncate">{access.category || 'Geral'}</span>
        </Pill>
        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            aria-label="Mais ações"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className={iconBtn}
            title="Mais ações"
          >
            <MoreHorizontal className="w-[18px] h-[18px]" />
          </button>
          {menuOpen && (
            <div role="menu" className="absolute right-0 top-full z-20 mt-1 w-40 rounded-xl border border-line bg-popover p-1 shadow-xl">
              <button
                role="menuitem"
                type="button"
                onClick={() => { setMenuOpen(false); onEdit(access); }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-white hover:bg-line cursor-pointer"
              >
                <Edit2 className="w-4 h-4 text-fg-muted" /> Editar
              </button>
              <button
                role="menuitem"
                type="button"
                onClick={async () => { setMenuOpen(false); if (await confirmDialog({ message: 'Excluir este acesso?', tone: 'danger' })) onDelete(access.id); }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-danger hover:bg-danger-soft cursor-pointer"
              >
                <Trash2 className="w-4 h-4" /> Excluir
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Link */}
      {hasUrl && (
        <CredentialRow
          icon={<LinkIcon className="w-[18px] h-[18px]" />}
          label="Link"
          actions={
            <>
              <button type="button" aria-label="Acessar site" onClick={handleVisitSite} className={iconBtn} title={isDriveLink ? 'Acessar via Drive' : 'Acessar site'}>
                <ExternalLink className="w-4 h-4" />
              </button>
              <button type="button" aria-label="Copiar Link" onClick={() => handleCopy(access.siteUrl || '', 'Link')} className={iconBtn} title="Copiar Link">
                <Copy className="w-[18px] h-[18px]" />
              </button>
            </>
          }
        >
          <button type="button" onClick={handleVisitSite} className="block max-w-full truncate text-left hover:text-brand transition-colors cursor-pointer" title={access.siteUrl}>
            {displayUrl}
          </button>
        </CredentialRow>
      )}

      {/* Usuário */}
      {access.login && (
        <CredentialRow
          icon={<Building2 className="w-[18px] h-[18px]" />}
          label="Usuário"
          actions={
            <button type="button" aria-label="Copiar Login" onClick={() => handleCopy(access.login, 'Login')} className={iconBtn} title="Copiar Login">
              <Copy className="w-[18px] h-[18px]" />
            </button>
          }
        >
          <span className="block truncate" title={access.login}>{access.login}</span>
        </CredentialRow>
      )}

      {/* Senha */}
      {access.password && (
        <CredentialRow
          icon={<KeyRound className="w-[18px] h-[18px]" />}
          label="Senha"
          actions={
            <>
              <button type="button" aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShowPassword(!showPassword)} className={iconBtn} title={showPassword ? 'Ocultar Senha' : 'Mostrar Senha'}>
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
              <button type="button" aria-label="Copiar Senha" onClick={() => handleCopy(access.password || '', 'Senha')} className={iconBtn} title="Copiar Senha">
                <Copy className="w-[18px] h-[18px]" />
              </button>
            </>
          }
        >
          <span className="block truncate font-mono">{showPassword ? access.password : '••••••••'}</span>
        </CredentialRow>
      )}

      {/* Arquivos da pasta do Drive */}
      {isDriveLink && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            aria-label="Ver arquivos"
            aria-expanded={isExpanded}
            onClick={toggleExpand}
            className="flex items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium text-fg-muted hover:bg-canvas hover:text-white transition-colors cursor-pointer"
            title="Ver arquivos"
          >
            <span className="flex items-center gap-2">
              <Folder className="w-4 h-4" />
              {isExpanded ? 'Ocultar arquivos' : 'Ver arquivos da pasta'}
            </span>
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {isExpanded && (
            isLoadingDrive ? (
              <div className="flex items-center justify-center rounded-xl bg-canvas py-4">
                <div className="w-4 h-4 border-2 border-brand border-t-transparent rounded-full animate-spin"></div>
                <span className="ml-2 text-[13px] text-fg-muted">Carregando arquivos do Drive...</span>
              </div>
            ) : filesToShow.length === 0 ? (
              <div className="rounded-xl bg-canvas px-3 py-4 text-center text-[13px] text-fg-muted">Nenhum arquivo encontrado nesta pasta ou permissão negada.</div>
            ) : (
              <div className="max-h-64 overflow-y-auto rounded-xl bg-canvas p-1.5">
                {filesToShow.map(file => (
                  <div key={file.id} className="group/file flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-surface transition-colors">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="shrink-0 flex items-center justify-center">{renderDriveIcon(file.mimeType)}</span>
                      <span className="truncate text-[13px] font-medium text-white" title={file.name}>{file.name}</span>
                    </div>
                    <a
                      href={file.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 rounded-full border border-line-strong px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 group-hover/file:opacity-100 focus:opacity-100 hover:bg-line transition-opacity"
                      title="Acessar no Drive"
                    >
                      Abrir
                    </a>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};

const pillClass = (active: boolean) =>
  `flex items-center gap-1.5 shrink-0 rounded-full px-3.5 py-2 text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
    active ? 'bg-ink text-on-ink' : 'bg-surface text-white hover:bg-line'
  }`;

export const AccessesView: React.FC = () => {
  const { accesses, isLoadingAccesses, loadError, fetchAccesses, deleteAccess } = useAccesses();
  const { globalSearchQuery, registeredClients } = useApp();

  const [localSearch, setLocalSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAccess, setEditingAccess] = useState<Access | null>(null);
  const [driveIndex, setDriveIndex] = useState<Record<string, DriveFileItem[]>>({});

  useEffect(() => {
    fetchAccesses();
  }, [fetchAccesses]);

  useEffect(() => {
    const fetchAllDrive = async () => {
      const driveAccesses = accesses.filter(a => a.siteUrl && a.siteUrl.includes('drive.google.com'));
      const newIndex = { ...driveIndex };
      for (const a of driveAccesses) {
        if (!newIndex[a.id]) {
          try {
            const extracted = extractDriveFileOrFolderId(a.siteUrl!);
            if (extracted) {
              let folderId = extracted.id;
              if (!extracted.isFolder) {
                const details = await getDriveFileDetails(folderId);
                if (details && details.mimeType === 'application/vnd.google-apps.folder') {
                  folderId = details.id;
                } else continue;
              }
              const contents = await listDriveFolderContents(folderId);
              newIndex[a.id] = contents;
              setDriveIndex(prev => ({ ...prev, [a.id]: contents }));
            }
          } catch (e) {}
        }
      }
    };
    if (accesses.length > 0) fetchAllDrive();
  }, [accesses]);

  const searchQuery = globalSearchQuery || localSearch;

  const normalizeCategory = (cat: string) => {
    if (cat === 'F12') return 'F12 Bet';
    return cat;
  };
  const categories = Array.from(new Set(accesses.map(a => a.category).filter(Boolean).map(normalizeCategory))) as string[];

  const filteredAccesses = accesses.filter((acc) => {
    // 1. Filter by category
    if (selectedCategory !== 'all') {
      const cat = normalizeCategory(acc.category || 'Geral');
      if (selectedCategory === 'Geral' && acc.category) return false;
      if (selectedCategory !== 'Geral' && cat !== selectedCategory) return false;
    }

    // 2. Filter by search
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    const matchDrive = driveIndex[acc.id] && driveIndex[acc.id].some(f => f.name.toLowerCase().includes(q));
    return (
      acc.title.toLowerCase().includes(q) ||
      acc.login.toLowerCase().includes(q) ||
      matchDrive
    );
  }).sort((a, b) => a.title.localeCompare(b.title));

  const handleEdit = (access: Access) => {
    setEditingAccess(access);
    setIsModalOpen(true);
  };

  const handleAddNew = () => {
    setEditingAccess(null);
    setIsModalOpen(true);
  };

  return (
    <div className="flex flex-col gap-5 pb-6 animate-in fade-in duration-200">
      <PageHeader
        title="Acessos"
        subtitle="Gerencie credenciais e links importantes do sistema"
        actions={
          <>
            <div className="relative w-full sm:w-80">
              <Search className="w-[18px] h-[18px] absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted pointer-events-none" />
              <input
                type="text"
                placeholder="Buscar acesso..."
                aria-label="Buscar acesso"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                className="h-10 w-full rounded-full border border-line bg-surface pl-10 pr-14 text-[13px] text-white placeholder:text-fg-subtle focus:outline-none focus:border-brand transition-colors"
              />
              <kbd aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md bg-panel px-1.5 py-0.5 font-sans text-[10px] font-medium text-fg-muted">⌘ K</kbd>
            </div>
            <Button onClick={handleAddNew} leftIcon={<Plus className="w-4 h-4" />}>
              Novo acesso
            </Button>
          </>
        }
      />

      {/* Categorias */}
      <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar">
        <button onClick={() => setSelectedCategory('all')} className={pillClass(selectedCategory === 'all')}>
          Todos
        </button>
        {categories.map((c) => {
          const clientData = registeredClients?.find(client => client.name.toLowerCase() === c.toLowerCase() || client.id === c);
          return (
            <button key={c} onClick={() => setSelectedCategory(c)} className={pillClass(selectedCategory === c)}>
              {clientData?.icon ? (
                <img
                  src={clientData.icon}
                  alt={c}
                  className="w-4 h-4 rounded-md object-contain shrink-0"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              ) : null}
              {c}
            </button>
          );
        })}
        <button onClick={() => setSelectedCategory('Geral')} className={pillClass(selectedCategory === 'Geral')}>
          Geral
        </button>
      </div>

      {/* Grade de acessos */}
      {isLoadingAccesses ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} aria-hidden="true" className="h-[290px] rounded-panel bg-surface animate-pulse" />
          ))}
        </div>
      ) : loadError ? (
        <div className="rounded-panel bg-surface">
          <ErrorState title="Não foi possível carregar os acessos" onRetry={() => fetchAccesses(true)} />
        </div>
      ) : filteredAccesses.length === 0 ? (
        <div className="rounded-panel bg-surface">
          <EmptyState icon={Key} title="Nenhum acesso encontrado" description="Nenhum registro corresponde aos critérios atuais de busca." />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-start">
          {filteredAccesses.map((acc) => {
            const q = searchQuery.toLowerCase();
            let filteredDriveFiles = driveIndex[acc.id];

            if (q && filteredDriveFiles) {
              const providerMatches = acc.title.toLowerCase().includes(q) || acc.login.toLowerCase().includes(q);
              // If the provider itself doesn't match the search, filter the files!
              if (!providerMatches) {
                filteredDriveFiles = filteredDriveFiles.filter(f => f.name.toLowerCase().includes(q));
              }
            }

            return (
              <AccessRow
                key={acc.id}
                access={acc}
                preloadedDriveFiles={filteredDriveFiles}
                forceExpand={!!q}
                onEdit={handleEdit}
                onDelete={deleteAccess}
              />
            );
          })}
        </div>
      )}

      {/* Modal */}
      {isModalOpen && (
        <AccessModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          accessToEdit={editingAccess}
        />
      )}
    </div>
  );
};
