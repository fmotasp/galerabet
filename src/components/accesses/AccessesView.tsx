import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  Copy,
  Check,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  UserRound,
  MoreHorizontal,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  FileText,
  Image as ImageIcon,
  Folder,
  FolderOpen,
  File,
  Film,
} from 'lucide-react';
import { useAccesses } from '../../hooks/useAccesses';
import { AccessModal } from '../modals/AccessModal';
import { Access } from '../../types';
import { listDriveFolderContents, extractDriveFileOrFolderId, getDriveFileDetails, DriveFileItem } from '../../lib/googleDrive';
import { useApp } from '../../context/AppContext';
import { confirmDialog } from '../../lib/dialogs';
import { EmptyState } from '../ui/EmptyState';
import { usePermissions } from '../../hooks/usePermissions';
import { Restricted } from '../ui/Restricted';
import { ErrorState } from '../ui/ErrorState';
import { Button } from '../ui';

/*
 * Acessos como um cofre: lista compacta à esquerda (logins e pastas de provedores)
 * e o "cartão de credencial" do item escolhido à direita.
 */

type AccessKind = 'login' | 'folder' | 'link';
type DriveStatus = 'loading' | 'done' | 'error' | 'not-folder';

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

const isDriveUrl = (url?: string) => Boolean(url && url.includes('drive.google.com'));

const kindOf = (a: Access): AccessKind => {
  if (a.password || a.login) return 'login';
  if (isDriveUrl(a.siteUrl)) return 'folder';
  return 'link';
};

const KIND_LABEL: Record<AccessKind, string> = {
  login: 'Logins',
  folder: 'Pastas de provedores',
  link: 'Links',
};

const getInitials = (title: string) => {
  const words = title
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
};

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

const withProtocol = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

const domainOf = (url?: string) => {
  if (!url) return '';
  try {
    return new URL(withProtocol(url)).hostname.replace(/^www\./, '');
  } catch {
    return url.replace(/^https?:\/\//, '').split('/')[0];
  }
};

const normalizeCategory = (cat?: string) => (cat === 'F12' ? 'F12 Bet' : cat || 'Geral');

/** Categorias que não aparecem na página de Acessos. */
const HIDDEN_CATEGORIES = ['Provedor'];

/** Ícone do acesso: capa enviada, ícone do site, pasta ou iniciais em degradê. */
const AccessIcon: React.FC<{ access: Access; size: 'sm' | 'lg' }> = ({ access, size }) => {
  const kind = kindOf(access);
  const domain = domainOf(access.siteUrl);
  const candidates = [
    access.coverImageUrl || '',
    kind !== 'folder' && domain && !isDriveUrl(access.siteUrl)
      ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`
      : '',
  ].filter(Boolean);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    setIndex(0);
  }, [access.id, access.coverImageUrl]);
  const src = candidates[index];

  const box = size === 'lg' ? 'h-14 w-14 rounded-[18px]' : 'h-9 w-9 rounded-[11px]';
  const isFavicon = Boolean(src && src.includes('s2/favicons'));

  if (src) {
    return (
      <span
        className={cx(
          box,
          'shrink-0 overflow-hidden flex items-center justify-center border border-line',
          isFavicon ? 'bg-white p-1.5' : 'bg-canvas p-1'
        )}
      >
        <img
          src={src}
          alt=""
          className="h-full w-full object-contain"
          onError={() => setIndex((i) => i + 1)}
        />
      </span>
    );
  }
  if (kind === 'folder') {
    return (
      <span className={cx(box, 'shrink-0 flex items-center justify-center bg-panel text-brand border border-line')}>
        <Folder className={size === 'lg' ? 'w-6 h-6' : 'w-4 h-4'} fill="currentColor" />
      </span>
    );
  }
  return (
    <span className={cx(box, 'shrink-0 flex items-center justify-center bg-brand-gradient font-semibold text-white', size === 'lg' ? 'text-lg' : 'text-xs')}>
      {getInitials(access.title)}
    </span>
  );
};

/** Botão de copiar que confirma com um "check" por um instante. */
const CopyButton: React.FC<{ value: string; label: string }> = ({ value, label }) => {
  const { addToast } = useApp();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Copiar ${label.toLowerCase()}`}
      title={`Copiar ${label.toLowerCase()}`}
      onClick={() => {
        if (!value) return;
        navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
        addToast(`${label} copiado`, 'Pronto para colar.', 'success');
      }}
      className={cx(
        'inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold transition-colors cursor-pointer shrink-0',
        copied ? 'bg-positive/15 text-positive' : 'bg-panel text-fg-muted hover:text-white hover:bg-line'
      )}
    >
      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? 'Copiado' : 'Copiar'}
    </button>
  );
};

/** Uma linha do cartão de credencial (Site, Usuário, Senha). */
const Field: React.FC<{
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
}> = ({ icon, label, children, actions }) => (
  <div className="flex items-center gap-3.5 px-4 py-3.5">
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-panel text-fg-muted">{icon}</span>
    <div className="min-w-0 flex-1">
      <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-fg-subtle">{label}</span>
      <div className="mt-0.5 min-w-0 text-sm font-medium text-white">{children}</div>
    </div>
    {actions && <div className="flex items-center gap-1.5 shrink-0">{actions}</div>}
  </div>
);

const driveFileIcon = (mimeType: string) => {
  if (mimeType === 'application/vnd.google-apps.folder') return <Folder className="w-4 h-4 text-brand" fill="currentColor" />;
  if (mimeType.startsWith('image/')) return <ImageIcon className="w-4 h-4 text-positive" />;
  if (mimeType.startsWith('video/')) return <Film className="w-4 h-4 text-brand-alt" />;
  if (mimeType.includes('pdf')) return <FileText className="w-4 h-4 text-danger" />;
  if (mimeType.includes('spreadsheet') || mimeType.includes('csv')) return <FileText className="w-4 h-4 text-positive" />;
  return <File className="w-4 h-4 text-fg-muted" />;
};

/** Painel da direita: o "cartão" do acesso escolhido. */
const AccessDetail: React.FC<{
  access: Access;
  files?: DriveFileItem[];
  driveStatus?: DriveStatus;
  searchQuery: string;
  onEdit: (a: Access) => void;
  onDelete: (id: string) => void;
  /** Sem permissão: Editar / Excluir aparecem cinza e avisam ao clicar. */
  canEdit: boolean;
  canDelete: boolean;
  onBack: () => void;
}> = ({ access, files, driveStatus, searchQuery, onEdit, onDelete, canEdit, canDelete, onBack }) => {
  const [showPassword, setShowPassword] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const kind = kindOf(access);
  const isDrive = isDriveUrl(access.siteUrl);
  const updated = formatUpdated(access.updatedAt || access.createdAt);
  const displayUrl = (access.siteUrl || '').replace(/^https?:\/\//, '').replace(/\/$/, '');

  // A senha volta a ficar oculta sozinha depois de 20 segundos.
  useEffect(() => {
    if (!showPassword) return;
    const t = setTimeout(() => setShowPassword(false), 20000);
    return () => clearTimeout(t);
  }, [showPassword]);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const openSite = () => access.siteUrl && window.open(withProtocol(access.siteUrl), '_blank', 'noopener,noreferrer');

  const q = searchQuery.trim().toLowerCase();
  const visibleFiles = files && q && !access.title.toLowerCase().includes(q) ? files.filter((f) => f.name.toLowerCase().includes(q)) : files;

  return (
    <div className="flex flex-col gap-5 animate-in fade-in duration-150">
      <button
        type="button"
        onClick={onBack}
        className="lg:hidden inline-flex items-center gap-1 self-start text-[13px] font-medium text-fg-muted hover:text-white cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" /> Voltar para o cofre
      </button>

      {/* Cabeçalho do item */}
      <div className="flex items-start gap-4">
        <AccessIcon access={access} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-xl font-bold tracking-[-0.01em] text-white" title={access.title}>{access.title}</h2>
            <span className="rounded-full border border-line-strong px-2.5 py-0.5 text-[11px] font-semibold text-fg-muted">
              {normalizeCategory(access.category)}
            </span>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-[13px] text-fg-muted">
            {kind === 'login' ? <ShieldCheck className="w-3.5 h-3.5 text-positive" /> : kind === 'folder' ? <FolderOpen className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
            {kind === 'login' ? 'Login salvo no cofre' : kind === 'folder' ? 'Pasta compartilhada no Drive' : 'Link salvo'}
            {updated && <span className="text-fg-subtle">· {updated}</span>}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {access.siteUrl && (
            <Button size="sm" onClick={openSite} leftIcon={<ExternalLink className="w-3.5 h-3.5" />} className="hidden sm:inline-flex">
              {isDrive ? 'Abrir pasta' : 'Abrir site'}
            </Button>
          )}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              aria-label="Mais ações"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-panel text-fg-muted hover:text-white hover:bg-line transition-colors cursor-pointer"
            >
              <MoreHorizontal className="w-[18px] h-[18px]" />
            </button>
            {menuOpen && (
              <div role="menu" className="absolute right-0 top-full z-20 mt-1.5 w-40 rounded-xl border border-line bg-popover p-1 shadow-xl">
                <Restricted allowed={canEdit} className="w-full" align="right">
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => { setMenuOpen(false); onEdit(access); }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-white hover:bg-line cursor-pointer"
                >
                  <Pencil className="w-4 h-4 text-fg-muted" /> Editar
                </button>
                </Restricted>
                <Restricted allowed={canDelete} className="w-full" align="right">
                <button
                  role="menuitem"
                  type="button"
                  onClick={async () => {
                    setMenuOpen(false);
                    if (await confirmDialog({ message: `Excluir o acesso "${access.title}"?`, tone: 'danger' })) onDelete(access.id);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-danger hover:bg-danger-soft cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" /> Excluir
                </button>
                </Restricted>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Cartão de credencial */}
      <div className="relative overflow-hidden rounded-[20px] border border-line bg-canvas">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <span className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-fg-muted">
            <LockKeyhole className="w-3.5 h-3.5 text-brand" />
            {kind === 'login' ? 'Credenciais' : 'Endereço'}
          </span>
          {kind === 'login' && <span className="text-[11px] text-fg-subtle">Copie sem precisar revelar</span>}
        </div>
        <div className="divide-y divide-line">
          {access.siteUrl && (
            <Field
              icon={<Globe className="w-4 h-4" />}
              label={isDrive ? 'Pasta' : 'Site'}
              actions={
                <>
                  <button
                    type="button"
                    aria-label="Abrir"
                    title="Abrir em nova aba"
                    onClick={openSite}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-panel text-fg-muted hover:text-white hover:bg-line transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                  <CopyButton value={access.siteUrl} label="Link" />
                </>
              }
            >
              <button type="button" onClick={openSite} title={access.siteUrl} className="block max-w-full truncate text-left hover:text-brand transition-colors cursor-pointer">
                {isDrive ? 'Google Drive' : displayUrl}
              </button>
            </Field>
          )}
          {access.login && (
            <Field icon={<UserRound className="w-4 h-4" />} label="Usuário" actions={<CopyButton value={access.login} label="Usuário" />}>
              <span className="block truncate" title={access.login}>{access.login}</span>
            </Field>
          )}
          {access.password && (
            <Field
              icon={<KeyRound className="w-4 h-4" />}
              label="Senha"
              actions={
                <>
                  <button
                    type="button"
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    title={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-panel text-fg-muted hover:text-white hover:bg-line transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <CopyButton value={access.password} label="Senha" />
                </>
              }
            >
              <span className={cx('block truncate font-mono', !showPassword && 'tracking-[0.25em] text-fg-muted')}>
                {showPassword ? access.password : '•'.repeat(Math.min(Math.max(access.password.length, 8), 16))}
              </span>
            </Field>
          )}
        </div>
      </div>

      {/* Arquivos da pasta do Drive */}
      {isDrive && driveStatus !== 'not-folder' && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold text-white">Arquivos da pasta</h3>
            {visibleFiles && <span className="text-xs text-fg-muted">{visibleFiles.length} {visibleFiles.length === 1 ? 'item' : 'itens'}</span>}
          </div>
          {driveStatus === 'loading' || (!files && driveStatus !== 'error') ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" aria-busy="true">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-11 rounded-xl bg-canvas animate-pulse" />
              ))}
            </div>
          ) : driveStatus === 'error' ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line-strong px-4 py-6 text-center">
              <FolderOpen className="w-6 h-6 text-fg-subtle" />
              <p className="max-w-sm text-[13px] text-fg-muted">
                O sistema não tem permissão para listar os arquivos desta pasta. Abra no Drive para ver o conteúdo.
              </p>
              <Button size="sm" variant="secondary" onClick={openSite} leftIcon={<ExternalLink className="w-3.5 h-3.5" />}>
                Abrir pasta no Drive
              </Button>
            </div>
          ) : !visibleFiles || visibleFiles.length === 0 ? (
            <p className="rounded-xl bg-canvas px-4 py-5 text-center text-[13px] text-fg-muted">
              {q ? 'Nenhum arquivo com esse nome nesta pasta.' : 'A pasta está vazia.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {visibleFiles.map((file) => (
                <a
                  key={file.id}
                  href={file.webViewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`Abrir ${file.name} no Drive`}
                  className="group/file flex items-center gap-3 rounded-xl border border-line bg-canvas px-3 py-2.5 hover:border-line-hover hover:bg-panel transition-colors"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-panel">{driveFileIcon(file.mimeType)}</span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-white">{file.name}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 text-fg-subtle opacity-0 group-hover/file:opacity-100 transition-opacity" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const AccessesView: React.FC = () => {
  const { accesses: allAccesses, isLoadingAccesses, loadError, fetchAccesses, deleteAccess } = useAccesses();
  const { can } = usePermissions();
  // Os provedores ficam fora desta página (os cadastros continuam salvos no banco).
  const accesses = useMemo(() => allAccesses.filter((a) => !HIDDEN_CATEGORIES.includes(normalizeCategory(a.category))), [allAccesses]);
  const { globalSearchQuery } = useApp();

  const [localSearch, setLocalSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileDetail, setMobileDetail] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAccess, setEditingAccess] = useState<Access | null>(null);
  const [driveIndex, setDriveIndex] = useState<Record<string, DriveFileItem[]>>({});
  const [driveStatus, setDriveStatus] = useState<Record<string, DriveStatus>>({});
  const requestedDrive = useRef<Set<string>>(new Set());
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchAccesses();
  }, [fetchAccesses]);

  // ⌘K / Ctrl+K foca a busca do cofre.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Lê o conteúdo das pastas do Drive (permite buscar pelo nome dos arquivos).
  useEffect(() => {
    const pending = accesses.filter((a) => isDriveUrl(a.siteUrl) && !requestedDrive.current.has(a.id));
    if (pending.length === 0) return;
    pending.forEach((a) => requestedDrive.current.add(a.id));
    setDriveStatus((prev) => ({ ...prev, ...Object.fromEntries(pending.map((a) => [a.id, 'loading' as DriveStatus])) }));

    (async () => {
      for (const a of pending) {
        try {
          const extracted = extractDriveFileOrFolderId(a.siteUrl!);
          if (!extracted) {
            setDriveStatus((prev) => ({ ...prev, [a.id]: 'not-folder' }));
            continue;
          }
          let folderId = extracted.id;
          if (!extracted.isFolder) {
            const details = await getDriveFileDetails(folderId);
            if (!details) {
              // Sem permissão para ler o item (ex.: pasta no Drive pessoal de alguém).
              setDriveStatus((prev) => ({ ...prev, [a.id]: 'error' }));
              continue;
            }
            if (details.mimeType !== 'application/vnd.google-apps.folder') {
              setDriveStatus((prev) => ({ ...prev, [a.id]: 'not-folder' }));
              continue;
            }
            folderId = details.id;
          }
          const contents = await listDriveFolderContents(folderId);
          setDriveIndex((prev) => ({ ...prev, [a.id]: contents }));
          setDriveStatus((prev) => ({ ...prev, [a.id]: 'done' }));
        } catch {
          setDriveStatus((prev) => ({ ...prev, [a.id]: 'error' }));
        }
      }
    })();
  }, [accesses]);

  const searchQuery = (globalSearchQuery || localSearch).trim();
  const q = searchQuery.toLowerCase();

  const categories = useMemo(
    () => Array.from(new Set(accesses.map((a) => a.category).filter(Boolean).map((c) => normalizeCategory(c)))).sort(),
    [accesses]
  );

  const counts = useMemo(() => {
    const c = { login: 0, folder: 0, link: 0 };
    accesses.forEach((a) => c[kindOf(a)]++);
    return c;
  }, [accesses]);

  const filtered = useMemo(() => {
    return accesses
      .filter((acc) => {
        if (selectedCategory !== 'all' && normalizeCategory(acc.category) !== selectedCategory) return false;
        if (!q) return true;
        const fileMatch = driveIndex[acc.id]?.some((f) => f.name.toLowerCase().includes(q));
        return (
          acc.title.toLowerCase().includes(q) ||
          (acc.login || '').toLowerCase().includes(q) ||
          (acc.siteUrl || '').toLowerCase().includes(q) ||
          fileMatch
        );
      })
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [accesses, selectedCategory, q, driveIndex]);

  const groups = useMemo(
    () =>
      (['login', 'folder', 'link'] as AccessKind[])
        .map((kind) => ({ kind, items: filtered.filter((a) => kindOf(a) === kind) }))
        .filter((g) => g.items.length > 0),
    [filtered]
  );

  // Mantém sempre um item escolhido entre os visíveis.
  const ordered = groups.flatMap((g) => g.items);
  const selected = ordered.find((a) => a.id === selectedId) || ordered[0] || null;

  const fileMatchesFor = (acc: Access) =>
    q && !acc.title.toLowerCase().includes(q) ? driveIndex[acc.id]?.filter((f) => f.name.toLowerCase().includes(q)).length || 0 : 0;

  const select = (id: string) => {
    setSelectedId(id);
    setMobileDetail(true);
  };

  // Setas ↑/↓ andam pela lista.
  const onListKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const i = selected ? ordered.findIndex((a) => a.id === selected.id) : -1;
    const next = ordered[Math.min(ordered.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))];
    if (next) {
      setSelectedId(next.id);
      document.getElementById(`access-row-${next.id}`)?.focus();
    }
  };

  const openNew = () => {
    setEditingAccess(null);
    setIsModalOpen(true);
  };

  return (
    <div className="flex flex-col gap-5 pb-6 animate-in fade-in duration-200">
      {/* Cabeçalho do cofre */}
      <div className="relative overflow-hidden rounded-panel bg-surface p-5 sm:p-6">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-brand-gradient opacity-[0.12] blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-brand-gradient text-white shadow-[0_8px_24px_-8px_rgba(228,0,126,0.6)]">
              <LockKeyhole className="w-6 h-6" />
            </span>
            <div className="min-w-0">
              <h1 className="text-2xl leading-8 font-bold tracking-[-0.01em] text-white">Acessos</h1>
              <p className="mt-0.5 text-sm text-fg-muted">Cofre da equipe com os logins e senhas das plataformas.</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[12px] font-medium">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-panel px-2.5 py-1 text-white">
                  <KeyRound className="w-3.5 h-3.5 text-brand" /> {counts.login} {counts.login === 1 ? 'login' : 'logins'}
                </span>
                {counts.folder > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-panel px-2.5 py-1 text-white">
                    <Folder className="w-3.5 h-3.5 text-brand" /> {counts.folder} {counts.folder === 1 ? 'pasta' : 'pastas'}
                  </span>
                )}
                {counts.link > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-panel px-2.5 py-1 text-white">
                    <Globe className="w-3.5 h-3.5 text-brand" /> {counts.link} {counts.link === 1 ? 'link' : 'links'}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 text-fg-subtle">
                  <ShieldCheck className="w-3.5 h-3.5 text-positive" /> Senhas ocultas por padrão
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-80">
              <Search className="w-[18px] h-[18px] absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted pointer-events-none" />
              <input
                ref={searchRef}
                type="text"
                placeholder="Buscar no cofre…"
                aria-label="Buscar acesso"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                className="h-10 w-full rounded-full border border-line bg-canvas pl-10 pr-14 text-[13px] text-white placeholder:text-fg-subtle focus:outline-none focus:border-brand transition-colors"
              />
              <kbd aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md bg-panel px-1.5 py-0.5 font-sans text-[10px] font-medium text-fg-muted">⌘ K</kbd>
            </div>
            <Restricted allowed={can('accesses', 'create')} align="right">
              <Button onClick={openNew} leftIcon={<Plus className="w-4 h-4" />}>
                Novo acesso
              </Button>
            </Restricted>
          </div>
        </div>
      </div>

      {isLoadingAccesses ? (
        <div className="grid gap-5 lg:grid-cols-[340px_1fr]" aria-busy="true">
          <div className="h-[480px] rounded-panel bg-surface animate-pulse" />
          <div className="hidden lg:block h-[480px] rounded-panel bg-surface animate-pulse" />
        </div>
      ) : loadError ? (
        <div className="rounded-panel bg-surface">
          <ErrorState title="Não foi possível carregar os acessos" onRetry={() => fetchAccesses(true)} />
        </div>
      ) : accesses.length === 0 ? (
        <div className="rounded-panel bg-surface">
          <EmptyState icon={LockKeyhole} title="O cofre está vazio" description="Guarde aqui o primeiro login ou pasta da equipe." />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[340px_1fr] lg:items-start">
          {/* Lista do cofre */}
          <div className={cx('rounded-panel bg-surface p-3 flex-col gap-3 lg:sticky lg:top-4', mobileDetail ? 'hidden lg:flex' : 'flex')}>
            {categories.length > 1 && (
            <div className="flex items-center gap-1 overflow-x-auto hide-scrollbar rounded-full bg-canvas p-1">
              {['all', ...categories].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSelectedCategory(c)}
                  className={cx(
                    'flex-1 shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer',
                    selectedCategory === c ? 'bg-ink text-on-ink' : 'text-fg-muted hover:text-white'
                  )}
                >
                  {c === 'all' ? 'Todos' : c}
                </button>
              ))}
            </div>
            )}

            {ordered.length === 0 ? (
              <p className="px-3 py-8 text-center text-[13px] text-fg-muted">Nada no cofre com “{searchQuery}”.</p>
            ) : (
              <div className="flex flex-col gap-3 lg:max-h-[calc(100vh-300px)] lg:overflow-y-auto pr-0.5" onKeyDown={onListKeyDown}>
                {groups.map((group) => (
                  <div key={group.kind} className="flex flex-col gap-0.5">
                    <div className="flex items-center justify-between px-2.5 pb-1 pt-1">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-fg-subtle">{KIND_LABEL[group.kind]}</span>
                      <span className="text-[11px] text-fg-subtle">{group.items.length}</span>
                    </div>
                    {group.items.map((acc) => {
                      const active = selected?.id === acc.id;
                      const matches = fileMatchesFor(acc);
                      const subtitle =
                        matches > 0
                          ? `${matches} ${matches === 1 ? 'arquivo encontrado' : 'arquivos encontrados'}`
                          : acc.login
                          ? acc.login
                          : isDriveUrl(acc.siteUrl)
                          ? driveIndex[acc.id]
                            ? `${driveIndex[acc.id].length} ${driveIndex[acc.id].length === 1 ? 'item' : 'itens'} na pasta`
                            : 'Pasta no Drive'
                          : domainOf(acc.siteUrl) || 'Sem endereço';
                      return (
                        <button
                          key={acc.id}
                          id={`access-row-${acc.id}`}
                          type="button"
                          onClick={() => select(acc.id)}
                          aria-current={active ? 'true' : undefined}
                          className={cx(
                            'group relative flex w-full items-center gap-3 rounded-[14px] px-2.5 py-2 text-left transition-colors cursor-pointer',
                            active ? 'bg-panel' : 'hover:bg-panel/60'
                          )}
                        >
                          {active && <span aria-hidden="true" className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-brand-gradient" />}
                          <AccessIcon access={acc} size="sm" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-semibold text-white">{acc.title}</span>
                            <span className={cx('block truncate text-xs', matches > 0 ? 'text-brand' : 'text-fg-muted')}>{subtitle}</span>
                          </span>
                          {acc.password ? (
                            <KeyRound className="w-3.5 h-3.5 shrink-0 text-fg-subtle" aria-label="Tem senha" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-fg-subtle opacity-0 group-hover:opacity-100 transition-opacity" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Detalhe */}
          <div className={cx('rounded-panel bg-surface p-5 sm:p-6 min-w-0', mobileDetail ? 'block' : 'hidden lg:block')}>
            {selected ? (
              <AccessDetail
                key={selected.id}
                access={selected}
                files={driveIndex[selected.id]}
                driveStatus={driveStatus[selected.id]}
                searchQuery={searchQuery}
                onEdit={(a) => {
                  setEditingAccess(a);
                  setIsModalOpen(true);
                }}
                onDelete={deleteAccess}
                canEdit={can('accesses', 'edit')}
                canDelete={can('accesses', 'delete')}
                onBack={() => setMobileDetail(false)}
              />
            ) : (
              <EmptyState icon={LockKeyhole} title="Escolha um item do cofre" description="Os detalhes do acesso aparecem aqui." />
            )}
          </div>
        </div>
      )}

      {isModalOpen && (
        <AccessModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} accessToEdit={editingAccess} />
      )}
    </div>
  );
};
