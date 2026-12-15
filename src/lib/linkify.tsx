import React from 'react';

// Reconhece links digitados ou colados no texto (http://, https:// ou www.) sem precisar do botão "Inserir link".
// Pontuação no fim ("veja https://x.com." ou "(https://x.com)") fica fora do link.
const URL_REGEX = /\b((?:https?:\/\/|www\.)[^\s<>"']+)/gi;

const trimTrailing = (url: string): { url: string; trailing: string } => {
  let end = url.length;
  while (end > 0) {
    const ch = url[end - 1];
    if (/[.,;:!?'"]/.test(ch)) {
      end--;
      continue;
    }
    // Fecha-parêntese só sai se não houver abre-parêntese correspondente dentro do link
    if (ch === ')') {
      const opens = (url.slice(0, end).match(/\(/g) || []).length;
      const closes = (url.slice(0, end).match(/\)/g) || []).length;
      if (closes > opens) {
        end--;
        continue;
      }
    }
    break;
  }
  return { url: url.slice(0, end), trailing: url.slice(end) };
};

export const toHref = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

export type LinkPart = { type: 'text'; value: string } | { type: 'link'; value: string; href: string };

/** Quebra o texto em pedaços de texto e links reconhecidos. */
export function splitLinks(text: string): LinkPart[] {
  if (!text) return [];
  const parts: LinkPart[] = [];
  let cursor = 0;
  for (const match of text.matchAll(URL_REGEX)) {
    const start = match.index ?? 0;
    // A pontuação final que ficou fora do link volta como texto comum no próximo pedaço
    const { url } = trimTrailing(match[1]);
    if (!url || url.length < 5 || /^www\.$/i.test(url)) continue;
    if (start > cursor) parts.push({ type: 'text', value: text.slice(cursor, start) });
    parts.push({ type: 'link', value: url, href: toHref(url) });
    cursor = start + url.length;
  }
  if (cursor < text.length) parts.push({ type: 'text', value: text.slice(cursor) });
  return parts;
}

/** Texto puro com os links viram elementos <a> clicáveis (abrem em nova aba). */
export function linkifyText(text: string, className = 'text-sky-400 hover:text-sky-300 underline font-semibold'): React.ReactNode[] {
  return splitLinks(text).map((part, i) =>
    part.type === 'link' ? (
      <a
        key={i}
        href={part.href}
        target="_blank"
        rel="noopener noreferrer"
        className={`${className} break-all`}
        onClick={(e) => e.stopPropagation()}
      >
        {part.value}
      </a>
    ) : (
      <React.Fragment key={i}>{part.value}</React.Fragment>
    )
  );
}

// O texto vem de HTML: "&" já está como "&amp;", que também é o certo dentro do atributo
const escapeAttr = (s: string) => s.replace(/"/g, '&quot;');

/**
 * Transforma URLs soltas de um HTML em <a>, sem mexer em texto que já está dentro de um <a>
 * nem em atributos de tags (src/href). O resultado ainda deve passar pelo sanitizeHtml.
 */
export function autolinkHtml(html: string, className = 'text-sky-400 hover:text-sky-300 font-bold underline break-all'): string {
  if (!html) return '';
  const tokens = html.split(/(<[^>]+>)/g);
  let insideAnchor = 0;
  return tokens
    .map((token) => {
      if (token.startsWith('<')) {
        if (/^<a[\s>]/i.test(token)) insideAnchor++;
        else if (/^<\/a\s*>/i.test(token)) insideAnchor = Math.max(0, insideAnchor - 1);
        return token;
      }
      if (insideAnchor > 0 || !token) return token;
      return splitLinks(token)
        .map((part) =>
          part.type === 'link'
            ? `<a href="${escapeAttr(part.href)}" target="_blank" rel="noopener noreferrer" class="${className}">${part.value}</a>`
            : part.value
        )
        .join('');
    })
    .join('');
}
