import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  FolderArchive,
  Image as ImageIcon,
  Layers,
  Palette,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Type,
  FolderOpen,
} from 'lucide-react';
import { useApp, useProjects } from '../../context/AppContext';
import { usePermissions } from '../../hooks/usePermissions';
import { Restricted } from '../ui/Restricted';
import {
  dominantColorFromPixels,
  hexToRgb,
  normalizeHex,
  readableTextOn,
  relativeLuminance,
} from '../../lib/colorUtils';
import { EmptyState } from '../ui';

/*
 * Material Auxiliar como galeria de marcas: cada cliente tem uma capa com a própria
 * cor e o próprio logo, e abre uma página de marca no estilo de um manual de identidade.
 */

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

const NEUTRAL = '#2A2A2E';

const isSystemConfig = (p: any) =>
  p.id === 'system-settings' ||
  p.id === 'google-drive-token' ||
  p.id.startsWith('system-') ||
  p.id.startsWith('google-') ||
  p.category?.toLowerCase() === 'system' ||
  p.status === 'system';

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

const copyText = async (text: string) => {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.style.position = 'fixed';
  textArea.style.left = '-999999px';
  document.body.appendChild(textArea);
  textArea.select();
  document.execCommand('copy');
  textArea.remove();
};

/**
 * Lê o logo uma vez (cache por imagem): a cor de destaque, para clientes sem paleta,
 * e se ele tem fundo transparente, para poder desenhá-lo solto sobre a cor da marca.
 */
type LogoInfo = { color: string | null; transparent: boolean; whiteSrc?: string };

/**
 * Para logos com fundo próprio: tira a cor do fundo (a dos cantos) e devolve o resto em branco,
 * com borda suave. Devolve undefined se não der para ler a imagem.
 */
const whiteSilhouette = (img: HTMLImageElement): string | undefined => {
  const scale = Math.min(1, 320 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return undefined;
  ctx.drawImage(img, 0, 0, w, h);
  const frame = ctx.getImageData(0, 0, w, h);
  const d = frame.data;
  const corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + w - 1) * 4];
  const bg = [0, 1, 2].map((c) => corners.reduce((sum, i) => sum + d[i + c], 0) / corners.length);
  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.hypot(d[i] - bg[0], d[i + 1] - bg[1], d[i + 2] - bg[2]);
    // até 24 = fundo; de 24 a 90 = borda suave; acima = logo
    const alpha = Math.max(0, Math.min(1, (dist - 24) / 66)) * (d[i + 3] / 255);
    d[i] = 255;
    d[i + 1] = 255;
    d[i + 2] = 255;
    d[i + 3] = Math.round(alpha * 255);
  }
  ctx.putImageData(frame, 0, 0);
  return canvas.toDataURL('image/png');
};
const logoInfoCache = new Map<string, LogoInfo>();
const useLogoInfo = (logoUrl?: string): LogoInfo | null => {
  const [info, setInfo] = useState<LogoInfo | null>(() => (logoUrl ? logoInfoCache.get(logoUrl) ?? null : null));
  useEffect(() => {
    if (!logoUrl) return;
    const cached = logoInfoCache.get(logoUrl);
    if (cached) {
      setInfo(cached);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      let result: LogoInfo = { color: null, transparent: false };
      try {
        const size = 48;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(img, 0, 0, size, size);
          const data = ctx.getImageData(0, 0, size, size).data;
          let clear = 0;
          for (let i = 3; i < data.length; i += 4) if (data[i] < 128) clear++;
          // Qualquer canto transparente (ex.: logo redondo) já conta como logo "recortado".
          const alphaAt = (x: number, y: number) => data[(y * size + x) * 4 + 3];
          const cornerClear = [alphaAt(0, 0), alphaAt(size - 1, 0), alphaAt(0, size - 1), alphaAt(size - 1, size - 1)].some((a) => a < 128);
          const transparent = cornerClear || clear / (size * size) > 0.01;
          result = { color: dominantColorFromPixels(data), transparent, whiteSrc: transparent ? undefined : whiteSilhouette(img) };
        }
      } catch {
        // imagem de outro site sem permissão de leitura: fica com o padrão
      }
      logoInfoCache.set(logoUrl, result);
      if (!cancelled) setInfo(result);
    };
    img.onerror = () => logoInfoCache.set(logoUrl, { color: null, transparent: false });
    img.src = logoUrl;
    return () => {
      cancelled = true;
    };
  }, [logoUrl]);
  return info;
};

type Brand = {
  client: any;
  colors: { hex: string; name?: string; pantone?: string }[];
  fonts: string[];
  files: { key: string; label: string; hint: string; href: string; icon: React.ReactNode }[];
  missing: string[];
  materialCount: number;
};

const buildBrand = (client: any): Brand => {
  const colors = (client.colorPalette || [])
    .map((c: any) => ({ ...c, hex: normalizeHex(c.hex) ?? c.hex }))
    .filter((c: any) => Boolean(c.hex));
  const typography = client.typographyUrl?.trim() || '';
  const typographyIsLink = Boolean(typography) && isUrl(typography);
  const fonts = typography && !typographyIsLink ? typography.split(/\s*[,/;|+]\s*/).map((f: string) => f.trim()).filter(Boolean) : [];

  const files: Brand['files'] = [];
  const logos = client.logosPackUrl || '';
  if (client.brandManualUrl) files.push({ key: 'manual', label: 'Manual da marca', hint: 'Regras de uso, cores e tipografia', href: client.brandManualUrl, icon: <BookOpen className="w-5 h-5" /> });
  if (logos) files.push({ key: 'logos', label: 'Pack de logos', hint: 'Versões e formatos do logo', href: logos, icon: <FolderArchive className="w-5 h-5" /> });
  if (typographyIsLink) files.push({ key: 'typography', label: 'Fontes da marca', hint: 'Arquivos de tipografia', href: toHref(typography), icon: <Type className="w-5 h-5" /> });
  if (client.tarjasUrl) files.push({ key: 'tarjas', label: 'Tarjas', hint: 'Tarjas e selos prontos', href: client.tarjasUrl, icon: <ImageIcon className="w-5 h-5" /> });
  if (client.psdBaseUrl) files.push({ key: 'psd', label: 'PSD base', hint: 'Arquivo-base para peças', href: client.psdBaseUrl, icon: <Layers className="w-5 h-5" /> });
  if (client.additionalMaterialsUrl) files.push({ key: 'extra', label: 'Materiais adicionais', hint: hostOf(client.additionalMaterialsUrl), href: client.additionalMaterialsUrl, icon: <FolderOpen className="w-5 h-5" /> });
  (client.kvDriveItems || []).forEach((kv: any, i: number) =>
    files.push({ key: `kv-${kv.id || i}`, label: kv.title || `KV ${i + 1}`, hint: 'Key visual', href: kv.url, icon: <Sparkles className="w-5 h-5" /> })
  );

  const missing: string[] = [];
  if (colors.length === 0) missing.push('Cores');
  if (!client.brandManualUrl) missing.push('Manual');
  if (!logos) missing.push('Logos');
  if (!typography) missing.push('Tipografia');
  if (!client.tarjasUrl) missing.push('Tarjas');
  if (!client.psdBaseUrl) missing.push('PSD base');

  const materialCount = [colors.length > 0, client.brandManualUrl, logos, typography, client.tarjasUrl, client.psdBaseUrl].filter(Boolean).length + (client.kvDriveItems?.length || 0);

  return { client, colors, fonts, files, missing, materialCount };
};

/**
 * Cor de destaque para ícones e detalhes sobre o fundo escuro: a cor mais viva da paleta
 * que ainda aparece no tema escuro (a primária pode ser um azul quase preto, por exemplo).
 */
const pickVivid = (hexes: string[], fallback: string) => {
  let best: { hex: string; score: number } | null = null;
  for (const hex of hexes) {
    const rgb = hexToRgb(hex);
    if (!rgb) continue;
    const max = Math.max(...rgb);
    const min = Math.min(...rgb);
    const sat = max === 0 ? 0 : (max - min) / max;
    const lum = relativeLuminance(hex);
    if (lum < 0.06 || sat < 0.25) continue;
    const score = sat + Math.min(lum, 0.5);
    if (!best || score > best.score) best = { hex, score };
  }
  return best?.hex || fallback;
};

/** Cor principal da marca: 1ª cor da paleta, senão a cor do logo, senão neutro. */
const useBrandAccent = (brand: Brand) => {
  const fromPalette = brand.colors[0]?.hex || null;
  const fromLogo = useLogoInfo(brand.client.logoUrl)?.color;
  return fromPalette || fromLogo || NEUTRAL;
};

/**
 * Logo solto sobre a cor da marca, sempre em branco. Logos recortados ganham um filtro branco;
 * logos com fundo próprio têm o fundo removido antes (whiteSilhouette).
 */
const BrandLogo: React.FC<{ client: any; className?: string; textClass?: string }> = ({
  client,
  className,
  textClass,
}) => {
  const info = useLogoInfo(client.logoUrl);
  if (!client.logoUrl) {
    return (
      <span className={cx('font-bold tracking-tight text-white', textClass)}>
        {client.name.slice(0, 2).toUpperCase()}
      </span>
    );
  }
  const mono = info?.transparent;
  return (
    <img
      src={info?.whiteSrc || client.logoUrl}
      alt={client.name}
      className={cx('object-contain transition-opacity duration-200', !mono && !info?.whiteSrc && 'rounded-2xl', className, !info && 'opacity-0')}
      style={mono ? { filter: 'brightness(0) invert(1)' } : undefined}
    />
  );
};

/** Capa da marca na galeria. */
const BrandCover: React.FC<{ brand: Brand; onOpen: () => void }> = ({ brand, onOpen }) => {
  const accent = useBrandAccent(brand);
  const { client } = brand;

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex flex-col overflow-hidden rounded-panel bg-surface text-left transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
      aria-label={`Abrir a marca ${client.name}`}
    >
      {/* Capa na cor da empresa */}
      <div className="relative flex h-40 items-center justify-center overflow-hidden px-10 py-8" style={{ backgroundColor: accent }}>
        <div className="flex h-full w-full items-center justify-center transition-transform duration-300 group-hover:scale-105">
          <BrandLogo client={client} className="max-h-[76px] max-w-[70%]" textClass="text-4xl" />
        </div>
        <span
          className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/25 opacity-0 transition-opacity group-hover:opacity-100"
          style={{ color: readableTextOn(accent) === '#FFFFFF' ? '#fff' : '#111' }}
        >
          <ArrowUpRight className="w-4 h-4" />
        </span>
      </div>

      {/* Nome, materiais e paleta */}
      <div className="flex items-center gap-3 px-4 py-3.5">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-semibold text-white" title={client.name}>{client.name}</h3>
          <p className="truncate text-xs text-fg-muted">
            {brand.materialCount > 0 ? `${brand.materialCount} ${brand.materialCount === 1 ? 'material' : 'materiais'}` : 'Sem materiais ainda'}
          </p>
        </div>
        {brand.colors.length > 0 && (
          <div className="flex shrink-0 -space-x-1.5">
            {brand.colors.slice(0, 5).map((c, i) => (
              <span key={i} className="h-5 w-5 rounded-full ring-2 ring-surface" style={{ backgroundColor: c.hex }} title={c.hex} />
            ))}
          </div>
        )}
      </div>
    </button>
  );
};

/** Página da marca, no estilo de um manual de identidade. */
/** canEdit falso = os botões de edição aparecem cinza e avisam que o cargo não tem autorização. */
const BrandPage: React.FC<{ brand: Brand; onBack: () => void; onEdit: () => void; canEdit: boolean }> = ({
  brand,
  onBack,
  onEdit,
  canEdit,
}) => {
  const { addToast } = useApp();
  const accent = useBrandAccent(brand);
  const onAccent = readableTextOn(accent);
  const vivid = pickVivid([...brand.colors.map((c) => c.hex), accent], '#FFFFFF');
  const hasVivid = vivid !== '#FFFFFF';
  const [copied, setCopied] = useState<string | null>(null);
  const { client } = brand;

  const copy = async (value: string, what: string) => {
    try {
      await copyText(value);
      setCopied(value);
      setTimeout(() => setCopied((c) => (c === value ? null : c)), 1600);
      addToast(`${what} copiado`, `${value} · ${client.name}`, 'success');
    } catch {
      addToast('Erro ao copiar', 'Não foi possível copiar.', 'error');
    }
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [client.id]);

  return (
    <div className="flex flex-col gap-5 animate-in fade-in duration-200">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 self-start text-[13px] font-medium text-fg-muted hover:text-white cursor-pointer">
        <ArrowLeft className="w-4 h-4" /> Todas as marcas
      </button>

      {/* Capa da marca */}
      <section
        className="relative overflow-hidden rounded-panel px-6 py-8 sm:px-10 sm:py-10"
        style={{ backgroundColor: accent, color: onAccent }}
      >
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="flex h-28 w-36 shrink-0 items-center justify-center">
            <BrandLogo client={client} className="max-h-full max-w-full" textClass="text-5xl" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] opacity-70">Identidade visual</p>
            <h1 className="mt-1 text-3xl font-bold tracking-[-0.02em] sm:text-4xl">{client.name}</h1>
            {client.description && <p className="mt-2 max-w-2xl text-sm opacity-80 line-clamp-2">{client.description}</p>}
            <div className="mt-4 flex flex-wrap gap-2 text-[12px] font-semibold">
              <span className="rounded-full bg-black/20 px-3 py-1">{brand.colors.length} {brand.colors.length === 1 ? 'cor' : 'cores'}</span>
              <span className="rounded-full bg-black/20 px-3 py-1">{brand.files.length} {brand.files.length === 1 ? 'arquivo' : 'arquivos'}</span>
              {brand.fonts.length > 0 && <span className="rounded-full bg-black/20 px-3 py-1">{brand.fonts.length} {brand.fonts.length === 1 ? 'fonte' : 'fontes'}</span>}
            </div>
          </div>
          <Restricted allowed={canEdit} className="self-start sm:self-center" align="right">
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-2 self-start rounded-full bg-black/25 px-4 py-2 text-[13px] font-semibold backdrop-blur-sm hover:bg-black/35 transition-colors cursor-pointer sm:self-center"
          >
            <Pencil className="w-4 h-4" /> Editar marca
          </button>
          </Restricted>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-5">
          {/* Cores */}
          <section className="rounded-panel bg-surface p-5 sm:p-6">
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <h2 className="text-[15px] font-semibold text-white">Cores da marca</h2>
              {brand.colors.length > 0 && <span className="text-[11px] text-fg-subtle">Clique para copiar o HEX ou o RGB</span>}
            </div>
            {brand.colors.length === 0 ? (
              <Restricted allowed={canEdit} className="w-full">
              <button
                type="button"
                onClick={onEdit}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong py-8 text-[13px] text-fg-muted hover:text-white hover:border-line-hover cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Cadastrar a paleta de {client.name}
              </button>
              </Restricted>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {brand.colors.map((c, i) => {
                  const rgb = hexToRgb(c.hex);
                  const rgbText = rgb ? `rgb(${rgb.join(', ')})` : '';
                  const fg = readableTextOn(c.hex);
                  return (
                    <div key={i} className="overflow-hidden rounded-2xl border border-line bg-canvas">
                      <button
                        type="button"
                        onClick={() => copy(c.hex, 'HEX')}
                        className="relative flex h-28 w-full items-end p-3 text-left cursor-pointer transition-[filter] hover:brightness-110"
                        style={{ backgroundColor: c.hex, color: fg }}
                        aria-label={`Copiar ${c.hex}`}
                      >
                        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] opacity-80">
                          {c.name || (i === 0 ? 'Primária' : i === 1 ? 'Secundária' : `Cor ${i + 1}`)}
                        </span>
                        {copied === c.hex && (
                          <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-black/35 px-2 py-0.5 text-[11px] font-semibold text-white">
                            <Check className="w-3 h-3" /> Copiado
                          </span>
                        )}
                      </button>
                      <div className="flex flex-col gap-1 p-3">
                        <button type="button" onClick={() => copy(c.hex, 'HEX')} className="flex items-center justify-between gap-2 text-left cursor-pointer group/hex">
                          <span className="font-mono text-[13px] font-semibold text-white">{c.hex}</span>
                          <Copy className="w-3.5 h-3.5 text-fg-subtle group-hover/hex:text-white" />
                        </button>
                        {rgb && (
                          <button type="button" onClick={() => copy(rgbText, 'RGB')} className="flex items-center justify-between gap-2 text-left cursor-pointer group/rgb">
                            <span className="font-mono text-[11px] text-fg-muted">{rgb.join(' · ')}</span>
                            <Copy className="w-3 h-3 text-fg-subtle group-hover/rgb:text-white" />
                          </button>
                        )}
                        {c.pantone && <span className="text-[11px] text-fg-subtle">Pantone {c.pantone}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Tipografia */}
          {brand.fonts.length > 0 && (
            <section className="rounded-panel bg-surface p-5 sm:p-6">
              <h2 className="mb-4 text-[15px] font-semibold text-white">Tipografia</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {brand.fonts.map((font) => (
                  <button
                    key={font}
                    type="button"
                    onClick={() => copy(font, 'Fonte')}
                    className="flex flex-col items-start gap-2 rounded-2xl border border-line bg-canvas p-4 text-left hover:border-line-hover transition-colors cursor-pointer"
                    title={`Copiar o nome da fonte ${font}`}
                  >
                    <span className="text-5xl leading-none font-semibold" style={{ fontFamily: `"${font}", var(--font-sans)`, color: vivid }}>
                      Aa
                    </span>
                    <span className="text-[13px] text-fg-muted" style={{ fontFamily: `"${font}", var(--font-sans)` }}>
                      ABCDEFGHIJ abcdefghij 0123456789
                    </span>
                    <span className="mt-1 flex w-full items-center justify-between text-[13px] font-semibold text-white">
                      {font}
                      {copied === font ? <Check className="w-3.5 h-3.5 text-positive" /> : <Copy className="w-3.5 h-3.5 text-fg-subtle" />}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Arquivos */}
        <section className="flex flex-col gap-3 rounded-panel bg-surface p-5 sm:p-6 xl:self-start">
          <h2 className="text-[15px] font-semibold text-white">Arquivos da marca</h2>
          {brand.files.length === 0 && <p className="text-[13px] text-fg-muted">Nenhum arquivo cadastrado ainda.</p>}
          {brand.files.map((f) => (
            <a
              key={f.key}
              href={f.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-3.5 rounded-2xl border border-line bg-canvas p-3 hover:border-line-hover transition-colors"
            >
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px]"
                style={{ backgroundColor: hasVivid ? `${vivid}26` : 'var(--color-panel)', color: vivid }}
              >
                {f.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-white">{f.label}</span>
                <span className="block truncate text-xs text-fg-muted">{f.hint}</span>
              </span>
              <ArrowUpRight className="w-4 h-4 shrink-0 text-fg-subtle group-hover:text-white transition-colors" />
            </a>
          ))}
          {brand.missing.length > 0 && (
            <div className="mt-1 flex flex-col gap-2 border-t border-line pt-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-fg-subtle">Falta cadastrar</span>
              <div className="flex flex-wrap gap-1.5">
                {brand.missing.map((m) => (
                  <Restricted key={m} allowed={canEdit}>
                  <button
                    type="button"
                    onClick={onEdit}
                    className="inline-flex items-center gap-1 rounded-full border border-dashed border-line-strong px-2.5 py-1 text-xs text-fg-muted hover:text-white hover:border-line-hover transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> {m}
                  </button>
                  </Restricted>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export const MaterialsView: React.FC = () => {
  const { projects } = useProjects();
  const { setIsNewProjectModalOpen, setEditingProject } = useApp();
  const { can } = usePermissions();
  const [searchQuery, setSearchQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !openId) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openId]);

  const brands = useMemo(
    () =>
      projects
        .filter((p) => !isSystemConfig(p))
        .map(buildBrand)
        .sort((a, b) => b.materialCount - a.materialCount || a.client.name.localeCompare(b.client.name)),
    [projects]
  );

  const q = searchQuery.toLowerCase().trim();
  const filtered = brands.filter(({ client, colors }) => {
    if (!q) return true;
    return (
      client.name.toLowerCase().includes(q) ||
      (client.category && client.category.toLowerCase().includes(q)) ||
      colors.some((c) => c.hex.toLowerCase().includes(q) || (c.name || '').toLowerCase().includes(q) || (c.pantone || '').toLowerCase().includes(q))
    );
  });

  const openEditor = (client: any) => {
    setEditingProject(client);
    setIsNewProjectModalOpen(true);
  };

  const opened = openId ? brands.find((b) => b.client.id === openId) : null;
  if (opened) {
    return (
      <div className="pb-6">
        <BrandPage
          brand={opened}
          onBack={() => setOpenId(null)}
          onEdit={() => openEditor(opened.client)}
          canEdit={can('materials', 'edit')}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 pb-6 animate-in fade-in duration-200">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl leading-8 font-bold tracking-[-0.01em] text-white">Material Auxiliar</h1>
          <p className="mt-1 text-sm text-fg-muted">A identidade de cada cliente: cores, logos, fontes e arquivos da marca.</p>
        </div>
        <div className="relative w-full sm:w-80">
          <Search className="w-[18px] h-[18px] text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchRef}
            type="text"
            placeholder="Buscar marca ou cor…"
            aria-label="Buscar marca"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-10 w-full rounded-full border border-line bg-surface pl-10 pr-14 text-[13px] text-white placeholder:text-fg-subtle focus:outline-none focus:border-brand transition-colors"
          />
          <kbd aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md bg-panel px-1.5 py-0.5 font-sans text-[10px] font-medium text-fg-muted">⌘ K</kbd>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-panel bg-surface">
          <EmptyState
            icon={Palette}
            title={q ? 'Nenhuma marca encontrada' : 'Nenhuma marca ainda'}
            description={q ? 'Tente outro nome ou código de cor.' : 'Cadastre os clientes em Cadastros para que as marcas apareçam aqui.'}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((brand) => (
            <BrandCover key={brand.client.id} brand={brand} onOpen={() => setOpenId(brand.client.id)} />
          ))}
        </div>
      )}
    </div>
  );
};
