import { describe, expect, it } from 'vitest';
import { parseIsbn } from '../utils/isbn';

describe('parseIsbn', () => {
  it('ISBN-13 avec tirets et espaces', () => {
    expect(parseIsbn('978-2-07-036822-8')).toBe('9782070368228');
    expect(parseIsbn(' 978 2070368228 ')).toBe('9782070368228');
  });

  it('ISBN-10 converti en ISBN-13, clé X comprise', () => {
    expect(parseIsbn('207036822X')).toBe('9782070368228');
    expect(parseIsbn('080442957x')).toBe('9780804429573');
  });

  it('une faute de frappe (mauvaise clé) n’est pas un ISBN', () => {
    expect(parseIsbn('9782070368229')).toBeNull();
    expect(parseIsbn('2070368221')).toBeNull();
  });

  it('un autre code-barres n’est pas un ISBN', () => {
    expect(parseIsbn('3017620422003')).toBeNull();
    expect(parseIsbn('')).toBeNull();
  });
});
