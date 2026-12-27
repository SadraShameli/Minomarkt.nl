import { postgresAdapter } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';
import { expect, it, vi } from 'vitest';

import {
    dropEmptyRefusal,
    reportLostConnections,
} from '~/content/hooks/report-lost-connections';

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

it('leaves no refusal without a reason when the database is away', async () => {
    const lost = vi.fn();
    process.on('unhandledRejection', lost);
    const { init } = dropEmptyRefusal(postgresAdapter({ pool: {} }));
    init({ payload: {} as Payload }).rejectInitializing();
    await new Promise(setImmediate);
    process.off('unhandledRejection', lost);
    expect(lost).not.toHaveBeenCalled();
});
