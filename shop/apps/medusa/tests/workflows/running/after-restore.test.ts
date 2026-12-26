import { createMedusaContainer } from '@medusajs/framework/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readRestoredAt } from '../../../src/scripts/after-restore.ts';
import { afterRestore } from '../../../src/workflows/running/after-restore.ts';

const RESTORED_AT = '2027-01-09T20:30:00.000Z';

const calls = vi.hoisted(() => ({
    done: [] as string[],
    missing: [] as object[],
    outcome: 'done',
    raise: vi.fn(),
}));

vi.mock('../../../src/lib/jobs/run-job.ts', () => ({
    JobOutcome: { AlreadyRan: 'already_ran', Done: 'done' },
    runJobOnce: async (_: unknown, name: string) => {
        calls.done.push(name);
        return { outcome: calls.outcome };
    },
}));
vi.mock('../../../src/lib/redis.ts', () => ({
    withRedis: async (work: (redis: unknown) => unknown) =>
        work({
            send: async (command: string) => calls.done.push(command),
        }),
}));
vi.mock('../../../src/modules/documents/index.ts', () => ({
    DOCUMENTS_MODULE: 'documents',
}));
vi.mock('../../../src/modules/system/index.ts', () => ({
    SYSTEM_MODULE: 'system',
}));
vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    forgetSettings: vi.fn(),
}));
vi.mock('../../../src/workflows/messages/raise-alert.ts', () => ({
    raiseAlertAlone: () => ({
        run: async ({ input }: { input: unknown }) => {
            calls.done.push('alert');
            calls.raise(input);
        },
    }),
}));
vi.mock('../../../src/workflows/payments/sync-payments.ts', () => ({
    SYNC_PAYMENTS: 'sync-payments',
}));
vi.mock('../../../src/workflows/running/missing-payments.ts', () => ({
    readMissingPayments: async () => {
        calls.done.push('list');
        return calls.missing;
    },
}));
vi.mock('../../../src/workflows/running/write-error-settings.ts', () => ({
    writeErrorSettings: vi.fn(),
}));
vi.mock('../../../src/workflows/system/restart.ts', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    const step = sdk.createStep('restart', async () => {
        calls.done.push('restart');
        return new sdk.StepResponse(null);
    });
    return { restart: { runAsStep: ({ input }: { input: object }) => step(input) } };
});

function run() {
    const container = createMedusaContainer();
    const known: Readonly<Record<string, unknown>> = {
        __pg_connection__: {
            raw: async (_: string, [skipped]: number[]) =>
                calls.done.push(`numbers +${skipped}`),
        },
        documents: {
            skipNumbers: async (_: unknown, skipped: number) =>
                calls.done.push(`documents +${skipped}`),
        },
        system: {
            changeSetting: async ({
                change,
            }: {
                change: (stored: object) => { jobsStopped: boolean };
            }) =>
                calls.done.push(
                    change({}).jobsStopped ? 'jobs off' : 'jobs on',
                ),
        },
    };
    for (const [name, value] of Object.entries(known)) {
        container.register(name, { resolve: () => value } as never);
    }
    return afterRestore(container).run({
        input: { restoredAt: RESTORED_AT },
    });
}

beforeEach(() => {
    calls.done.length = 0;
    calls.missing = [];
    calls.outcome = 'done';
    calls.raise.mockReset();
});

describe('after a restore', () => {
    it('does every step in its order', async () => {
        calls.missing = [{ id: 'tr_one' }];
        const { result } = await run();
        expect(calls.done).toEqual([
            'FLUSHDB',
            'jobs off',
            'numbers +100',
            'documents +100',
            'list',
            'sync-payments',
            'alert',
            'jobs on',
            'restart',
        ]);
        expect(calls.raise).toHaveBeenCalledWith(
            expect.objectContaining({
                kind: 'restore_check',
                values: { payments: 1 },
            }),
        );
        expect(result).toEqual(calls.missing);
    });

    it('raises no alert when every payment has its order', async () => {
        await run();
        expect(calls.raise).not.toHaveBeenCalled();
    });

    it('leaves the jobs off when the payments were not booked', async () => {
        calls.outcome = 'failed';
        await expect(run()).rejects.toThrow('not booked');
        expect(calls.done).not.toContain('jobs on');
        expect(calls.done).not.toContain('restart');
    });
});

describe('the command', () => {
    const NOW = new Date('2027-01-09T21:00:00.000Z');

    it('takes the moment that was put back', () => {
        expect(
            readRestoredAt(
                ['restored=2027-01-09T21:30:00+01:00', 'confirm'],
                NOW,
            ),
        ).toBe(RESTORED_AT);
    });

    it.each([
        [[]],
        [['restored=yesterday', 'confirm']],
        [['restored=2027-01-09T21:30:00+01:00']],
        [['restored=2027-01-10T21:30:00+01:00', 'confirm']],
    ])('refuses %j', (args) => {
        expect(() => readRestoredAt(args, NOW)).toThrow('Use:');
    });
});
