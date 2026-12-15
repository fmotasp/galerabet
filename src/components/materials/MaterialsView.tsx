import React, { useState } from 'react';
import {
  Palette,
  BookOpen,
  FolderArchive,
  Check,
  Search,
  Plus,
  Type,
  ImageIcon,
  Layers,
  MoreHorizontal,
} from 'lucide-react';
import { useApp, useProjects } from '../../context/AppContext';
import { normalizeHex } from '../../lib/colorUtils';
import { PageHeader, SectionLabel, EmptyState } from '../ui';

export const MaterialsView: React.FC = () => {
  const { projects } = useProjects();
  const {
    setIsNewProjectModalOpen,
    setEditingProject,
    addToast,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  const handleCopyColor = async (hex: string, clientName: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(hex);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = hex;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
      }
      setCopiedHex(hex);
      addToast('Cor Copiada!', `${hex} copiado para a área de transferência (${clientName}).`, 'success');
      setTimeout(() => setCopiedHex(null), 2000);
    } catch (e) {
      addToast('Erro ao copiar', 'Não foi possível copiar o código HEX.', 'error');
    }
  };

  const isSystemConfig = (p: any) =>
    p.id === 'system-settings' ||
    p.id === 'google-drive-token' ||
    p.id.startsWith('system-') ||
    p.id.startsWith('google-') ||
    p.category?.toLowerCase() === 'system' ||
    p.status === 'system';

  const validClients = projects.filter((p) => !isSystemConfig(p));

  const filteredClients = validClients.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      p.name.toLowerCase().includes(q) ||
      (p.category && p.category.toLowerCase().includes(q)) ||
      (p.description && p.description.toLowerCase().includes(q)) ||
      (p.colorPalette &&
        p.colorPalette.some(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.hex.toLowerCase().includes(q) ||
            (c.pantone && c.pantone.toLowerCase().includes(q))
        ))
    );
  });

  const openEditor = (client: any) => {
    setEditingProject(client);
    setIsNewProjectModalOpen(true);
  };

  const isUrl = (v: string) => v.startsWith('http') || v.startsWith('www');
  const toHref = (v: string) => (v.startsWith('www') ? `https://${v}` : v);
  const hostOf = (v?: string) => {
    if (!v) return 'Link';
    try {
      return new URL(toHref(v)).hostname.replace(/^www\./, '');
    } catch {
      return 'Link';
    }
  };

  const copyFont = (font: string) => {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(font);
    }
    addToast('Tipografia Copiada!', `Fonte "${font}" copiada.`, 'info');
  };

  return (
    <div className="flex flex-col gap-5 pb-6 animate-in fade-in duration-200">
      <PageHeader
        title="Material Auxiliar"
        subtitle="Manuais de marca, packs de logos, paletas de cores e tipografias dos clientes"
        actions={
          <div className="relative w-full sm:w-80">
            <Search className="w-[18px] h-[18px] text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar cliente, cor ou categoria..."
              aria-label="Buscar material"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 w-full rounded-full border border-line bg-surface pl-10 pr-14 text-[13px] text-white placeholder:text-fg-subtle focus:outline-none focus:border-brand transition-colors"
            />
            <kbd aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md bg-panel px-1.5 py-0.5 font-sans text-[10px] font-medium text-fg-muted">⌘ K</kbd>
          </div>
        }
      />

      {/* Grade de clientes */}
      {filteredClients.length === 0 ? (
        <div className="rounded-panel bg-surface">
          <EmptyState
            icon={Palette}
            title="Nenhum cliente ou material"
            description={
              searchQuery
                ? 'Nenhum resultado corresponde à sua pesquisa. Tente outro termo.'
                : 'Cadastre seus clientes na aba de Cadastros para que seus materiais e identidades visuais apareçam aqui.'
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {filteredClients.map((client) => {
            const hasColors = Boolean(client.colorPalette && client.colorPalette.length > 0);
            const hasManual = Boolean(client.brandManualUrl);
            const hasLogos = Boolean(client.logosPackUrl || client.logoUrl);
            const hasTypography = Boolean(client.typographyUrl);
            const hasTarjas = Boolean(client.tarjasUrl);
            const hasPsdBase = Boolean(client.psdBaseUrl);

            const typography = client.typographyUrl?.trim() || '';
            const typographyIsLink = hasTypography && isUrl(typography);
            const fonts = hasTypography && !typographyIsLink
              ? typography.split(/\s*[,/;|+]\s*/).map((f) => f.trim()).filter(Boolean)
              : [];

            const files: Array<{ key: string; label: string; href: string; icon: React.ReactNode }> = [];
            if (hasManual) files.push({ key: 'manual', label: 'Manual da marca', href: client.brandManualUrl!, icon: <BookOpen className="w-[18px] h-[18px]" /> });
            if (hasLogos) files.push({ key: 'logos', label: 'Pack de logos', href: (client.logosPackUrl || client.logoUrl)!, icon: <FolderArchive className="w-[18px] h-[18px]" /> });
            if (typographyIsLink) files.push({ key: 'typography', label: 'Tipografia oficial', href: toHref(typography), icon: <Type className="w-[18px] h-[18px]" /> });
            if (hasTarjas) files.push({ key: 'tarjas', label: 'Tarjas', href: client.tarjasUrl!, icon: <ImageIcon className="w-[18px] h-[18px]" /> });
            if (hasPsdBase) files.push({ key: 'psd', label: 'PSD Base', href: client.psdBaseUrl!, icon: <Layers className="w-[18px] h-[18px]" /> });

            const missing: string[] = [];
            if (!hasColors) missing.push('Cores');
            if (!hasManual) missing.push('Manual');
            if (!hasLogos) missing.push('Logos');
            if (!hasTypography) missing.push('Tipografia');
            if (!hasTarjas) missing.push('Tarjas');
            if (!hasPsdBase) missing.push('PSD Base');

            const materialCount = [hasColors, hasManual, hasLogos, hasTypography, hasTarjas, hasPsdBase].filter(Boolean).length;

            return (
              <div key={client.id} className="flex flex-col gap-4 rounded-panel bg-surface p-6">
                {/* Cabeçalho: logo, nome, categoria e editar */}
                <div className="flex items-center gap-3">
                  {client.logoUrl ? (
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-[14px] bg-canvas p-1.5">
                      <img src={client.logoUrl} alt={client.name} className="h-full w-full object-contain" />
                    </div>
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-brand-gradient text-sm font-semibold text-white">
                      {client.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-[15px] leading-[22px] font-semibold text-white" title={client.name}>
                      {client.name}
                    </h3>
                    <p className="truncate text-xs leading-[17px] text-fg-muted">
                      {client.category || 'Cliente'} · {materialCount} {materialCount === 1 ? 'material' : 'materiais'}
                      {client.totalTasks !== undefined && client.totalTasks > 0 && ` · ${client.totalTasks} demandas`}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Editar materiais deste cliente"
                    title="Editar materiais deste cliente"
                    onClick={() => openEditor(client)}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-fg-muted hover:bg-line hover:text-white transition-colors cursor-pointer"
                  >
                    <MoreHorizontal className="w-[18px] h-[18px]" />
                  </button>
                </div>

                {client.description && (
                  <p className="-mt-1 line-clamp-2 text-[13px] leading-[19px] text-fg-muted">{client.description}</p>
                )}

                {/* Paleta de cores */}
                {hasColors && (
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <SectionLabel>Paleta de cores</SectionLabel>
                      <span className="text-[11px] text-fg-subtle">Clique na cor p/ copiar</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {client.colorPalette!.map((c, i) => {
                        // Dados antigos podem estar sem # ou no formato curto: mostra e copia sempre o código completo
                        const hex = normalizeHex(c.hex) ?? c.hex;
                        const isCopied = copiedHex === hex;
                        return (
                          <button
                            aria-label={`Copiar cor ${hex}`}
                            key={i}
                            type="button"
                            onClick={() => handleCopyColor(hex, client.name)}
                            className="group/color min-w-[72px] flex-1 basis-[72px] text-left cursor-pointer"
                            title={`Copiar ${hex}${c.name ? ` (${c.name})` : ''}`}
                          >
                            <div
                              className="relative h-14 w-full overflow-hidden rounded-xl border border-white/10 transition-transform group-hover/color:scale-[1.03] group-active/color:scale-95"
                              style={{ backgroundColor: hex }}
                            >
                              {isCopied && (
                                <div className="absolute inset-0 flex items-center justify-center gap-1 bg-black/60 text-[11px] font-semibold text-white animate-in fade-in">
                                  <Check className="w-3 h-3 stroke-[3]" />
                                  <span>Copiado!</span>
                                </div>
                              )}
                            </div>
                            <span className="mt-2 block truncate text-xs uppercase text-fg-muted">{hex}</span>
                            {c.name && <span className="block truncate text-[11px] text-fg-subtle">{c.name}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Tipografia (nome da fonte) */}
                {fonts.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    {fonts.map((font) => (
                      <button
                        key={font}
                        type="button"
                        onClick={() => copyFont(font)}
                        className="flex flex-col items-start rounded-[14px] bg-canvas p-3.5 text-left hover:bg-line/60 transition-colors cursor-pointer"
                        title={`Copiar fonte: ${font}`}
                      >
                        <span className="text-lg leading-[26px] font-semibold text-white" style={{ fontFamily: `"${font}", var(--font-sans)` }}>Aa</span>
                        <span className="mt-1 w-full truncate text-[13px] leading-[19px] font-medium text-white">{font}</span>
                        <span className="mt-1 text-xs text-fg-muted">Tipografia</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Arquivos e links */}
                {files.length > 0 && (
                  <div className="flex flex-col gap-2">
                    {files.map((f) => (
                      <div key={f.key} className="flex items-center gap-3 rounded-xl bg-canvas px-3 py-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-brand-soft text-brand">
                          {f.icon}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] leading-[19px] font-medium text-white">{f.label}</p>
                          <p className="truncate text-xs leading-[17px] text-fg-muted">{hostOf(f.href)}</p>
                        </div>
                        <a
                          href={f.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 rounded-full border border-line-strong px-4 py-2 text-[13px] font-medium text-white hover:bg-line transition-colors"
                          title={`Abrir ${f.label}`}
                        >
                          Baixar
                        </a>
                      </div>
                    ))}
                  </div>
                )}

                {/* Materiais que faltam: atalho para o editor */}
                {missing.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {missing.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => openEditor(client)}
                        className="inline-flex items-center gap-1 rounded-full border border-dashed border-line-strong px-2.5 py-1 text-xs text-fg-muted hover:text-white hover:border-line-hover transition-colors cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        {m}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
