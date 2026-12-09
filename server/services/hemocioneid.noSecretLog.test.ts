import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ofetch } from 'ofetch';

// P0: o sync logava o valor do secret de backoffice do Hemocione ID
// (commit 77b9b92, 'add logs to test'). Os logs da Vercel guardam esse valor.

const FAKE_SECRET = 'fake-backoffice-secret-p0-7f3a';

vi.stubGlobal('useRuntimeConfig', () => ({
  hemocioneId: {
    // Porta 9 (discard) em 127.0.0.1: falha local, sem rede externa.
    apiUrl: 'http://127.0.0.1:9',
    backOfficeSecret: FAKE_SECRET,
  },
}));

const spies: ReturnType<typeof vi.spyOn>[] = [];

function loggedText() {
  return spies
    .flatMap((spy) => spy.mock.calls)
    .map((args) => args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' '))
    .join('\n');
}

beforeEach(() => {
  for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    spies.push(vi.spyOn(console, method).mockImplementation(() => {}));
  }
});

afterEach(() => {
  spies.splice(0).forEach((spy) => spy.mockRestore());
});

describe('sync do Hemocione ID — sem secret no log (P0)', () => {
  it('não loga o secret quando o sync dá certo', async () => {
    const fetchSpy = vi.fn().mockResolvedValue([]);
    vi.stubGlobal('$fetch', fetchSpy);
    const { handleHemocioneIdsPoints } = await import('./hemocioneid');

    await handleHemocioneIdsPoints('2026-11-01');

    // O secret ainda vai no header da chamada: só não pode ir para o log.
    expect(fetchSpy.mock.calls[0][1].headers['x-secret']).toBe(FAKE_SECRET);
    expect(loggedText()).not.toContain(FAKE_SECRET);
  });

  it('não loga o secret quando o Hemocione ID falha', async () => {
    vi.stubGlobal('$fetch', ofetch.create({ retry: 0, timeout: 2000 }));
    const { handleHemocioneIdsPoints } = await import('./hemocioneid');

    await expect(handleHemocioneIdsPoints('2026-11-01')).rejects.toThrow();

    expect(loggedText()).not.toContain(FAKE_SECRET);
  });
});
