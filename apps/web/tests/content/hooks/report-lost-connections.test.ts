import type { Payload } from 'payload';
import { expect, it, vi } from 'vitest';

import { reportLostConnections } from '~/content/hooks/report-lost-connections';

const { captureError, forNobody } = vi.hoisted(() => ({
    captureError: vi.fn(),
    forNobody: vi.fn((work: () => unknown) => work()),
}));

vi.mock('@minomarkt/observability/caller', () => ({ forNobody }));
vi.mock('@minomarkt/observability/logger', () => ({ captureError }));

it('reports a connection that broke while nobody used it', () => {
    const on = vi.fn<(event: string, hear: (error: Error) => void) => void>();
    const lost = new Error('terminating connection');
    reportLostConnections({ db: { pool: { on } } } as unknown as Payload);
    const [event, hear] = on.mock.lastCall ?? [];
    hear?.(lost);
    expect(event).toBe('error');
    expect(captureError).toHaveBeenCalledExactlyOnceWith(lost, {
        tag: 'content-database',
    });
    expect(forNobody).toHaveBeenCalledOnce();
});
