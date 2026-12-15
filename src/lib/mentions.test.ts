import { describe, it, expect } from 'vitest';
import { findMentionedPeople, splitMentions, getActiveMentionQuery, filterMentionCandidates } from './mentions';

const people = [
  { id: '1', name: 'Ana' },
  { id: '2', name: 'Ana Paula Souza' },
  { id: '3', name: 'Giovanni Dias' },
  { id: '4', name: 'João Mota' },
];

describe('findMentionedPeople', () => {
  it('encontra menções pelo nome completo, sem repetir', () => {
    const r = findMentionedPeople('@Giovanni Dias olha isso, @giovanni dias de novo', people);
    expect(r.map((p) => p.id)).toEqual(['3']);
  });

  it('prefere o nome mais longo e respeita o fim da palavra', () => {
    expect(findMentionedPeople('oi @Ana Paula Souza', people).map((p) => p.id)).toEqual(['2']);
    expect(findMentionedPeople('oi @Anabela', people)).toEqual([]);
    expect(findMentionedPeople('oi @Ana, tudo bem?', people).map((p) => p.id)).toEqual(['1']);
  });

  it('ignora acentos e mantém a ordem do texto', () => {
    expect(findMentionedPeople('@joao mota e @Ana', people).map((p) => p.id)).toEqual(['4', '1']);
  });

  it('sem @ não menciona ninguém', () => {
    expect(findMentionedPeople('Giovanni Dias', people)).toEqual([]);
  });
});

describe('splitMentions', () => {
  it('separa texto e menções preservando o texto original', () => {
    const parts = splitMentions('Valeu @João Mota!', people);
    expect(parts).toEqual([
      { type: 'text', value: 'Valeu ' },
      { type: 'mention', value: '@João Mota', personId: '4' },
      { type: 'text', value: '!' },
    ]);
  });
});

describe('getActiveMentionQuery', () => {
  it('detecta o termo depois do @ no cursor', () => {
    expect(getActiveMentionQuery('oi @gio', 7)).toEqual({ query: 'gio', start: 3 });
    expect(getActiveMentionQuery('@', 1)).toEqual({ query: '', start: 0 });
  });

  it('não abre em e-mails nem depois de quebra de linha', () => {
    expect(getActiveMentionQuery('a@b.com', 7)).toBeNull();
    expect(getActiveMentionQuery('@gio\noi', 7)).toBeNull();
  });
});

describe('filterMentionCandidates', () => {
  it('filtra por começo de qualquer parte do nome', () => {
    expect(filterMentionCandidates(people, 'dia').map((p) => p.id)).toEqual(['3']);
    expect(filterMentionCandidates(people, 'joa').map((p) => p.id)).toEqual(['4']);
  });
});
