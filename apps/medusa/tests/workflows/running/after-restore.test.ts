import { createMedusaContainer } from '@medusajs/framework/utils';
import { runCli } from '@minomarkt/medusa/tests/cli/run-cli';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { afterRestore } from '~/workflows/running/after-restore';

const RESTORED_AT = '2027-01-09T20:30:00.000Z';

const calls = vi.hoisted(() => ({
    done: [] as string[],
    missing: [] as object[],
    outcome: 'done',
}));

vi.mock('~/lib/jobs/run-job', () => ({
    JobOutcome: { AlreadyRan: 'already_ran', Done: 'done' },
    runJobOnce: async (_: unknown, name: string) => {
        calls.done.push(name);
        return { outcome: calls.outcome };
    },
}));
vi.mock('~/lib/redis', () => ({
    withRedis: async (work: (redis: unknown) => unknown) =>
        work({
            send: async (command: string) => calls.done.push(command),
        }),
}));
vi.mock('~/modules/documents/index', () => ({
    DOCUMENTS_MODULE: 'documents',
}));
vi.mock('~/modules/system/index', () => ({
    SYSTEM_MODULE: 'system',
}));
vi.mock('~/modules/system/settings/read', () => ({
    forgetSettings: vi.fn(),
}));
vi.mock('~/workflows/payments/sync-payments', () => ({
    SYNC_PAYMENTS: 'sync-payments',
}));
vi.mock('~/workflows/running/missing-payments', () => ({
    readMissingPayments: async () => {
        calls.done.push('list');
        return calls.missing;
    },
}));
vi.mock('~/workflows/system/restart', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    const step = sdk.createStep('restart', async () => {
        calls.done.push('restart');
        return new sdk.StepResponse(null);
    });
    return { restart: { runAsStep: () => step() } };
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
            'jobs on',
            'restart',
        ]);
        expect(result).toEqual(calls.missing);
    });

    it('leaves the jobs off when the payments were not booked', async () => {
        calls.outcome = 'failed';
        await expect(run()).rejects.toThrow('not booked');
        expect(calls.done).not.toContain('jobs on');
        expect(calls.done).not.toContain('restart');
    });
});

describe('the command', () => {
    const MOMENT = '2027-01-09T21:30:00+01:00';

    beforeEach(() => {
        vi.useFakeTimers({
            now: new Date('2027-01-09T21:00:00.000Z'),
            toFake: ['Date'],
        });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it.each([
        [['--restored', 'yesterday', '--confirm']],
        [['--restored', MOMENT]],
        [['--restored', '2027-01-10T21:30:00+01:00', '--confirm']],
    ])('does nothing with %j', async (flags) => {
        const { exitCode } = await runCli('after-restore', ...flags);
        expect(exitCode).toBe(1);
        expect(calls.done).toEqual([]);
    });

    it('only says what it would do with --dry-run', async () => {
        const { exitCode, output } = await runCli(
            'after-restore',
            '--restored',
            MOMENT,
            '--dry-run',
        );
        expect(exitCode).toBe(0);
        expect(output).toContain(RESTORED_AT);
        expect(calls.done).toEqual([]);
    });
});
