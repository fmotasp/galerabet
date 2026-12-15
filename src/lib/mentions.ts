// Menções de pessoas em textos (comentários): "@Nome Sobrenome".
// O nome completo do colaborador é o que vai no texto, então a detecção não depende de ids escondidos.

export interface MentionCandidate {
  id: string;
  name: string;
}

const normalize = (s: string) =>
  (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

// Depois do nome não pode vir letra/número (evita "@Ana" casar com "@Anabela")
const isBoundary = (ch: string | undefined) => !ch || !/[\p{L}\p{N}_]/u.test(ch);

/** Colaboradores mencionados no texto (cada um uma vez, na ordem em que aparecem). */
export function findMentionedPeople<T extends MentionCandidate>(text: string, people: T[]): T[] {
  if (!text || !text.includes('@')) return [];
  const haystack = normalize(text);
  // Nomes mais longos primeiro: "@Ana Paula" ganha de "@Ana"
  const sorted = [...people].filter((p) => p.name && p.name.trim()).sort((a, b) => b.name.length - a.name.length);
  const found: { person: T; index: number }[] = [];
  const taken: Array<[number, number]> = [];

  for (const person of sorted) {
    const needle = `@${normalize(person.name.trim())}`;
    let from = 0;
    while (from < haystack.length) {
      const idx = haystack.indexOf(needle, from);
      if (idx === -1) break;
      const end = idx + needle.length;
      const overlaps = taken.some(([s, e]) => idx < e && end > s);
      if (!overlaps && isBoundary(haystack[end])) {
        taken.push([idx, end]);
        if (!found.some((f) => f.person.id === person.id)) found.push({ person, index: idx });
        break;
      }
      from = idx + 1;
    }
  }

  return found.sort((a, b) => a.index - b.index).map((f) => f.person);
}

export type MentionPart = { type: 'text'; value: string } | { type: 'mention'; value: string; personId: string };

/** Quebra o texto em pedaços de texto comum e menções, para destacar as menções na tela. */
export function splitMentions(text: string, people: MentionCandidate[]): MentionPart[] {
  if (!text) return [];
  if (!text.includes('@')) return [{ type: 'text', value: text }];
  const haystack = normalize(text);
  // normalize() mantém o comprimento de textos digitados normalmente (acentos pré-compostos);
  // se não mantiver, não arrisca índices errados e devolve o texto puro
  if (haystack.length !== text.length) {
    return [{ type: 'text', value: text }];
  }
  const sorted = [...people].filter((p) => p.name && p.name.trim()).sort((a, b) => b.name.length - a.name.length);
  const ranges: Array<{ start: number; end: number; personId: string }> = [];

  for (const person of sorted) {
    const needle = `@${normalize(person.name.trim())}`;
    let from = 0;
    while (from < haystack.length) {
      const idx = haystack.indexOf(needle, from);
      if (idx === -1) break;
      const end = idx + needle.length;
      if (isBoundary(haystack[end]) && !ranges.some((r) => idx < r.end && end > r.start)) {
        ranges.push({ start: idx, end, personId: person.id });
      }
      from = end;
    }
  }

  if (ranges.length === 0) return [{ type: 'text', value: text }];
  ranges.sort((a, b) => a.start - b.start);
  const parts: MentionPart[] = [];
  let cursor = 0;
  for (const r of ranges) {
    if (r.start > cursor) parts.push({ type: 'text', value: text.slice(cursor, r.start) });
    parts.push({ type: 'mention', value: text.slice(r.start, r.end), personId: r.personId });
    cursor = r.end;
  }
  if (cursor < text.length) parts.push({ type: 'text', value: text.slice(cursor) });
  return parts;
}

/**
 * Se o cursor está logo depois de "@algo" (sem espaço duplo nem quebra de linha), devolve o termo
 * digitado e onde o "@" começa, para abrir a lista de sugestões.
 */
export function getActiveMentionQuery(text: string, caret: number): { query: string; start: number } | null {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf('@');
  if (at === -1) return null;
  // "@" precisa estar no começo ou depois de espaço/pontuação (não em e-mails como a@b.com)
  if (at > 0 && /[\p{L}\p{N}_.]/u.test(before[at - 1])) return null;
  const query = before.slice(at + 1);
  if (query.length > 40 || /\n|\s{2}/.test(query)) return null;
  return { query, start: at };
}

/** Filtra candidatos pelo termo digitado (qualquer parte do nome, sem acento). */
export function filterMentionCandidates<T extends MentionCandidate>(people: T[], query: string, limit = 6): T[] {
  const q = normalize(query.trim());
  const list = q
    ? people.filter((p) => normalize(p.name).split(/\s+/).some((w) => w.startsWith(q)) || normalize(p.name).startsWith(q))
    : people;
  return list.slice(0, limit);
}
