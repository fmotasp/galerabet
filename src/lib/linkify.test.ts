import { describe, it, expect } from 'vitest';
import { splitLinks, autolinkHtml } from './linkify';

describe('splitLinks', () => {
  it('reconhece http, https e www', () => {
    const parts = splitLinks('veja https://drive.google.com/x?id=1 e www.site.com.br');
    expect(parts.filter((p) => p.type === 'link')).toEqual([
      { type: 'link', value: 'https://drive.google.com/x?id=1', href: 'https://drive.google.com/x?id=1' },
      { type: 'link', value: 'www.site.com.br', href: 'https://www.site.com.br' },
    ]);
  });

  it('deixa a pontuação final fora do link', () => {
    const parts = splitLinks('Link: https://a.com/b. Obrigado!');
    expect(parts).toEqual([
      { type: 'text', value: 'Link: ' },
      { type: 'link', value: 'https://a.com/b', href: 'https://a.com/b' },
      { type: 'text', value: '. Obrigado!' },
    ]);
  });

  it('parênteses em volta do link ficam de fora, mas os do próprio link ficam', () => {
    expect(splitLinks('(https://a.com)')[1]).toEqual({ type: 'link', value: 'https://a.com', href: 'https://a.com' });
    expect(splitLinks('https://pt.wikipedia.org/wiki/Arte_(desambiguação)')[0]).toMatchObject({
      value: 'https://pt.wikipedia.org/wiki/Arte_(desambiguação)',
    });
  });

  it('texto sem link volta inteiro', () => {
    expect(splitLinks('sem link aqui')).toEqual([{ type: 'text', value: 'sem link aqui' }]);
  });
});

describe('autolinkHtml', () => {
  it('cria links em URLs soltas', () => {
    const html = autolinkHtml('Ref: https://a.com<br />fim', 'x');
    expect(html).toBe('Ref: <a href="https://a.com" target="_blank" rel="noopener noreferrer" class="x">https://a.com</a><br />fim');
  });

  it('não cria link dentro de link nem em atributos', () => {
    const input = '<a href="https://a.com">https://a.com</a> <img src="https://b.com/i.png" />';
    expect(autolinkHtml(input, 'x')).toBe(input);
  });
});
