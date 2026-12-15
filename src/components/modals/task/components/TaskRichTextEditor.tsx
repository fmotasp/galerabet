import React from 'react';
import {
  Heading1,
  Type,
  Bold,
  Italic,
  Strikethrough,
  List,
  ListOrdered,
  Link as LinkIcon,
  Image as ImageIcon,
  Code,
} from 'lucide-react';
import { sanitizeHtml } from '../../../../lib/sanitizeHtml';
import { autolinkHtml, splitLinks, toHref } from '../../../../lib/linkify';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const LINK_CLASS = 'text-brand hover:underline font-semibold break-all';

export const markdownToHtml = (md: string = ''): string => {
  if (!md) return '';
  let html = md;

  // Code blocks
  html = html.replace(/```([\s\S]*?)```/g, '<pre class="bg-panel text-white p-3 rounded-xl text-xs font-mono my-2 overflow-x-auto">$1</pre>');
  // Headers
  html = html.replace(/^### (.*$)/gim, '<h3 class="text-sm font-bold text-white mt-3 mb-1">$1</h3>');
  html = html.replace(/^## (.*$)/gim, '<h2 class="text-base font-bold text-white mt-4 mb-1.5">$1</h2>');
  html = html.replace(/^# (.*$)/gim, '<h1 class="text-lg font-semibold text-white mt-4 mb-2">$1</h1>');

  // Bold & Italic
  html = html.replace(/\*\*\*([^*]+?)\*\*\*/g, '<b><i>$1</i></b>');
  html = html.replace(/\*\*([^*]+?)\*\*/g, '<strong class="font-semibold text-white">$1</strong>');
  html = html.replace(/\*([^*]+?)\*/g, '<em class="italic">$1</em>');
  html = html.replace(/~~(.*?)~~/g, '<strike class="line-through text-fg-subtle">$1</strike>');

  // Images & Links
  html = html.replace(/!\[(.*?)\]\((.*?)\)/g, '<img src="$2" alt="$1" style="max-width:100%; border-radius: 12px; margin: 8px 0; box-shadow: 0 1px 3px rgba(0,0,0,0.1);" />');
  html = html.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-brand hover:underline font-semibold break-all">$1</a>');

  // Links soltos (http, https ou www) viram clicáveis; texto já dentro de <a> ou atributos não é tocado
  html = autolinkHtml(html);

  // Bullet lists (- item or * item)
  html = html.replace(/^\s*[-*]\s+(.*$)/gim, '<div class="flex items-start gap-2 my-0.5"><span class="text-indigo-500 font-bold">•</span><span>$1</span></div>');

  // Line breaks to <br />
  html = html.replace(/\n/g, '<br />');

  // O texto do usuário vira HTML acima: filtra scripts, handlers e URLs perigosas antes de renderizar
  return sanitizeHtml(html);
};

export const htmlToMarkdown = (html: string = ''): string => {
  if (!html) return '';
  let md = html;

  md = md.replace(/<br\s*[\/]?>/gi, '\n');
  md = md.replace(/<div>/gi, '\n').replace(/<\/div>/gi, '');
  md = md.replace(/<p>/gi, '').replace(/<\/p>/gi, '\n');

  md = md.replace(/<h1>(.*?)<\/h1>/gi, '# $1\n');
  md = md.replace(/<h2>(.*?)<\/h2>/gi, '## $1\n');
  md = md.replace(/<h3>(.*?)<\/h3>/gi, '### $1\n');

  md = md.replace(/<b><i>(.*?)<\/i><\/b>/gi, '***$1***');
  md = md.replace(/<b>(.*?)<\/b>/gi, '**$1**');
  md = md.replace(/<strong>(.*?)<\/strong>/gi, '**$1**');
  md = md.replace(/<i>(.*?)<\/i>/gi, '*$1*');
  md = md.replace(/<em>(.*?)<\/em>/gi, '*$1*');
  md = md.replace(/<strike>(.*?)<\/strike>/gi, '~~$1~~');
  md = md.replace(/<del>(.*?)<\/del>/gi, '~~$1~~');

  md = md.replace(/<a\s+[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gi, '[$2]($1)');
  md = md.replace(/<img\s+[^>]*src="([^"]*)"[^>]*alt="([^"]*)"[^>]*\/?>/gi, '![$2]($1)');
  md = md.replace(/<img\s+[^>]*src="([^"]*)"[^>]*\/?>/gi, '![Imagem]($1)');

  md = md.replace(/<li>(.*?)<\/li>/gi, '- $1\n');
  md = md.replace(/<ul>/gi, '').replace(/<\/ul>/gi, '');
  md = md.replace(/<ol>/gi, '').replace(/<\/ol>/gi, '');

  md = md.replace(/<[^>]+>/g, '');

  return md.trim();
};

export const TaskRichTextEditor: React.FC<{
  value: string;
  onChange: (markdown: string) => void;
  placeholder?: string;
}> = ({ value, onChange, placeholder }) => {
  const editorRef = React.useRef<HTMLDivElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const isInternalChange = React.useRef(false);

  React.useEffect(() => {
    if (editorRef.current && !isInternalChange.current) {
      editorRef.current.innerHTML = markdownToHtml(value);
    }
    isInternalChange.current = false;
  }, [value]);

  const handleInput = () => {
    if (editorRef.current) {
      isInternalChange.current = true;
      const html = editorRef.current.innerHTML;
      const md = htmlToMarkdown(html);
      onChange(md);
    }
  };

  const exec = (command: string, arg?: string) => {
    document.execCommand(command, false, arg);
    handleInput();
  };

  const toggleCase = () => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    const selectedText = selection.toString();
    if (!selectedText) return;

    const isUpper = selectedText === selectedText.toUpperCase();
    const newText = isUpper ? selectedText.toLowerCase() : selectedText.toUpperCase();

    document.execCommand('insertText', false, newText);
    handleInput();
  };

  // Links são reconhecidos sozinhos ao digitar (espaço/Enter depois da URL) e ao colar.
  // O botão continua para transformar um texto selecionado em link.
  const addLink = () => {
    const selection = window.getSelection();
    const selected = selection?.toString().trim() || '';
    const selectedIsUrl = selected && splitLinks(selected).length === 1 && splitLinks(selected)[0].type === 'link';
    if (selectedIsUrl) {
      exec('createLink', toHref(selected));
      return;
    }
    const url = prompt(selected ? `Link para "${selected}":` : 'Cole ou digite o link:');
    if (!url || !url.trim()) return;
    const href = toHref(url.trim());
    if (selected) {
      exec('createLink', href);
    } else {
      exec('insertHTML', `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" class="${LINK_CLASS}">${escapeHtml(url.trim())}</a>&nbsp;`);
    }
  };

  // Se a palavra logo antes do cursor é um link, transforma em <a> (chamado ao digitar espaço ou Enter)
  const linkifyWordBeforeCaret = (insertSpace: boolean): boolean => {
    const selection = window.getSelection();
    if (!selection || !selection.isCollapsed || selection.rangeCount === 0) return false;
    const range = selection.getRangeAt(0);
    const node = range.startContainer;
    if (node.nodeType !== Node.TEXT_NODE || !editorRef.current?.contains(node)) return false;
    if (node.parentElement?.closest('a')) return false;

    const textNode = node as Text;
    const before = (textNode.textContent || '').slice(0, range.startOffset);
    const match = before.match(/(?:^|\s)((?:https?:\/\/|www\.)[^\s<>"']+)$/i);
    if (!match) return false;
    const parts = splitLinks(match[1]);
    if (parts[0]?.type !== 'link') return false;

    const word = match[1];
    const urlText = parts[0].value;
    const start = range.startOffset - word.length;
    const trailingLen = word.length - urlText.length;

    const linkRange = document.createRange();
    linkRange.setStart(textNode, start);
    linkRange.setEnd(textNode, start + urlText.length);
    const anchor = document.createElement('a');
    anchor.href = parts[0].href;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.className = LINK_CLASS;
    linkRange.surroundContents(anchor);

    // O cursor volta para depois do link (e da pontuação que ficou fora), fora do <a>
    let after = anchor.nextSibling;
    if (!after || after.nodeType !== Node.TEXT_NODE) {
      after = document.createTextNode('');
      anchor.parentNode?.insertBefore(after, anchor.nextSibling);
    }
    const afterText = after as Text;
    let caret = trailingLen;
    if (insertSpace) {
      afterText.insertData(trailingLen, ' ');
      caret += 1;
    }
    const caretRange = document.createRange();
    caretRange.setStart(afterText, Math.min(caret, afterText.length));
    caretRange.collapse(true);
    selection.removeAllRanges();
    selection.addRange(caretRange);
    return true;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === ' ' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (linkifyWordBeforeCaret(true)) {
        e.preventDefault();
        handleInput();
      }
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      if (linkifyWordBeforeCaret(false)) handleInput();
    }
  };

  // Colar: texto entra puro, mas links colados já entram clicáveis
  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    if (!text) return;
    const selection = window.getSelection();
    const selected = selection?.toString() || '';
    const parts = splitLinks(text.trim());
    const isSingleUrl = parts.length === 1 && parts[0].type === 'link';

    if (isSingleUrl && selected.trim()) {
      // Colar um link com texto selecionado transforma a seleção em link
      exec('createLink', (parts[0] as { href: string }).href);
      return;
    }
    if (parts.some((p) => p.type === 'link')) {
      const html = autolinkHtml(escapeHtml(text), LINK_CLASS).replace(/\r?\n/g, '<br>');
      document.execCommand('insertHTML', false, html);
      handleInput();
      return;
    }
    document.execCommand('insertText', false, text);
  };


  return (
    <div className="rounded-2xl overflow-hidden border !border-line-strong focus-within:!border-brand transition-all bg-canvas">

      <div className="flex items-center flex-wrap gap-1 p-2 bg-panel border-b !border-line text-fg-muted select-none">
        <button aria-label="Título H1"
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec('formatBlock', '<h1>');
          }}
          className="p-1.5 hover:bg-surface hover:text-white rounded-lg font-bold text-xs transition-colors flex items-center gap-0.5"
          title="Título H1"
        >
          <Heading1 className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            toggleCase();
          }}
          className="px-2 py-1 hover:bg-surface hover:text-white rounded-lg font-bold text-xs transition-colors flex items-center gap-0.5 bg-surface"
          title="Alternar MAIÚSCULO / Normal"
        >
          <Type className="w-3.5 h-3.5" />
          <span className="text-[11px] font-semibold">Tt</span>
        </button>

        <div className="h-4 w-px bg-line-strong mx-0.5" />

        <button aria-label="Negrito"
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec('bold');
          }}
          className="p-1.5 hover:bg-surface hover:text-white rounded-lg font-bold text-xs transition-colors"
          title="Negrito"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>

        <button aria-label="Itálico"
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec('italic');
          }}
          className="p-1.5 hover:bg-surface hover:text-white rounded-lg font-bold text-xs transition-colors"
          title="Itálico"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>

        <button aria-label="Tachado"
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec('strikeThrough');
          }}
          className="p-1.5 hover:bg-surface hover:text-white rounded-lg font-bold text-xs transition-colors"
          title="Tachado"
        >
          <Strikethrough className="w-3.5 h-3.5" />
        </button>

        <div className="h-4 w-px bg-line-strong mx-0.5" />

        <button aria-label="Lista com Marcadores"
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec('insertUnorderedList');
          }}
          className="p-1.5 hover:bg-surface hover:text-white rounded-lg font-bold text-xs transition-colors"
          title="Lista com Marcadores"
        >
          <List className="w-3.5 h-3.5" />
        </button>

        <button aria-label="Lista Numerada"
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec('insertOrderedList');
          }}
          className="p-1.5 hover:bg-surface hover:text-white rounded-lg font-bold text-xs transition-colors"
          title="Lista Numerada"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </button>

        <div className="h-4 w-px bg-line-strong mx-0.5" />

        <button aria-label="Inserir Link"
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            addLink();
          }}
          className="p-1.5 hover:bg-surface hover:text-white rounded-lg font-bold text-xs transition-colors"
          title="Transformar seleção em link (links colados ou digitados já viram link sozinhos)"
        >
          <LinkIcon className="w-3.5 h-3.5" />
        </button>



        <button aria-label="Bloco de Código"
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec('formatBlock', '<pre>');
          }}
          className="p-1.5 hover:bg-surface hover:text-white rounded-lg font-bold text-xs transition-colors"
          title="Bloco de Código"
        >
          <Code className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Editable Canvas */}
      <div
        ref={editorRef}
        contentEditable
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onClick={(e) => {
          // Cmd/Ctrl + clique abre o link enquanto edita (clique simples continua posicionando o cursor)
          const link = (e.target as HTMLElement).closest('a');
          if (link && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            window.open(link.getAttribute('href') || '', '_blank', 'noopener,noreferrer');
          }
        }}
        className="w-full h-[250px] overflow-y-auto custom-scrollbar px-4 py-3 text-sm text-white focus:outline-none leading-[21px] bg-canvas"
        data-placeholder={placeholder || 'Escreva a descrição da tarefa...'}
      />
    </div>
  );
};
