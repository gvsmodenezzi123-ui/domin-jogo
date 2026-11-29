import { describe, expect, it } from 'vitest';
import { devCodeOk } from '../devCode.js';

describe('Versão 3.5: o código do painel DEV', () => {
  it('aceita shinhakkai (sem ligar para maiúsculas e espaços) e recusa o resto', () => {
    expect(devCodeOk('shinhakkai')).toBe(true);
    expect(devCodeOk('  ShinHakkai ')).toBe(true);
    expect(devCodeOk('shin hakkai')).toBe(false);
    expect(devCodeOk('')).toBe(false);
  });
});
