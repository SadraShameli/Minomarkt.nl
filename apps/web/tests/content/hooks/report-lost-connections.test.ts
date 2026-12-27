import { EventEmitter } from 'node:events';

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
    const pool = new EventEmitter();
    const lost = new Error('terminating connection');
    reportLostConnections({ db: { pool } } as unknown as Payload);
    pool.emit('error', lost);
    expect(captureError).toHaveBeenCalledExactlyOnceWith(lost, {
        tag: 'content-database',
    });
    expect(forNobody).toHaveBeenCalledOnce();
});
