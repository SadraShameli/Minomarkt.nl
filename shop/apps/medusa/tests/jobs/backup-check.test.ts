import type { MedusaContainer } from '@medusajs/framework/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { checkBackups, config } from '../../src/jobs/backup-check.ts';
import type {
    CopiesState,
    PartState,
} from '../../src/workflows/running/read-backup-state.ts';

const mocks = vi.hoisted(() => ({
    readChanges: vi.fn(),
    readCopies: vi.fn(),
    readLastCopies: vi.fn(),
    run: vi.fn(),
    writeErrorSettings: vi.fn(),
}));

vi.mock('../../src/lib/jobs/run-job.ts', () => ({
    defineJob: ({ name, times }: { name: string; times: string }) => ({
        config: { name, schedule: times },
    }),
}));
vi.mock('../../src/workflows/messages/raise-alert.ts', () => ({
    raiseAlertAlone: () => ({ run: mocks.run }),
}));
vi.mock('../../src/workflows/running/read-backup-state.ts', () => ({
    BACKUP_CHECK: 'backup-check',
    readChanges: mocks.readChanges,
    readCopies: mocks.readCopies,
    readLastCopies: mocks.readLastCopies,
}));
vi.mock('../../src/workflows/running/write-error-settings.ts', () => ({
    writeErrorSettings: mocks.writeErrorSettings,
}));

const scope = {} as MedusaContainer;
const good: PartState = { good: true, lastGoodAt: '2027-01-09T04:00:00.000Z' };
const late: PartState = { good: false, lastGoodAt: null };

function copiesOf(day: string, parts: Partial<CopiesState> = {}): CopiesState {
    return { copy: good, day, photos: good, restoreTest: good, ...parts };
}

function alerts() {
    return mocks.run.mock.calls.map(([{ input }]) => [
        input.subject.id,
        input.values.part,
    ]);
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: new Date('2027-01-09T05:00:00.000Z') });
    vi.stubEnv('SHOP_MODE', 'live');
    mocks.readChanges.mockResolvedValue(good);
    mocks.readLastCopies.mockResolvedValue(copiesOf('2027-01-08'));
    mocks.readCopies.mockResolvedValue(copiesOf('2027-01-09'));
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
});

describe('the job that watches the copies', () => {
    it('runs every 5 minutes', () => {
        expect(config).toEqual({
            name: 'backup-check',
            schedule: '*/5 * * * *',
        });
    });

    it('looks at everything from 06:00 Dutch time', async () => {
        vi.setSystemTime(new Date('2027-01-09T04:59:00.000Z'));
        expect(await checkBackups(scope)).toEqual({
            changes: good,
            copies: copiesOf('2027-01-08'),
        });
        expect(mocks.readCopies).not.toHaveBeenCalled();
        vi.setSystemTime(new Date('2027-01-09T05:00:00.000Z'));
        expect(await checkBackups(scope)).toEqual({
            changes: good,
            copies: copiesOf('2027-01-09'),
        });
    });

    it('looks at everything once a day', async () => {
        mocks.readLastCopies.mockResolvedValue(copiesOf('2027-01-09'));
        await checkBackups(scope);
        expect(mocks.readCopies).not.toHaveBeenCalled();
    });

    it('looks at once when nothing was looked at before', async () => {
        vi.setSystemTime(new Date('2027-01-09T00:45:00.000Z'));
        mocks.readLastCopies.mockResolvedValue(null);
        expect(await checkBackups(scope)).toEqual({
            changes: good,
            copies: copiesOf('2027-01-09'),
        });
    });

    it.each(['copy', 'photos', 'restoreTest'] as const)(
        'looks at every turn while %s is not good, also before 06:00',
        async (part) => {
            mocks.readLastCopies.mockResolvedValue(
                copiesOf('2027-01-09', { [part]: late }),
            );
            for (const time of ['01:00', '09:00']) {
                vi.setSystemTime(new Date(`2027-01-09T${time}:00.000Z`));
                expect(await checkBackups(scope)).toEqual({
                    changes: good,
                    copies: copiesOf('2027-01-09'),
                });
            }
        },
    );

    it('gives each late part its own alert of the day', async () => {
        mocks.readChanges.mockResolvedValue(late);
        mocks.readCopies.mockResolvedValue(
            copiesOf('2027-01-09', {
                copy: late,
                photos: late,
                restoreTest: late,
            }),
        );
        await checkBackups(scope);
        expect(alerts().sort()).toEqual([
            ['changes:2027-01-09', 'changes'],
            ['copy:2027-01-09', 'copy'],
            ['photos:2027-01-09', 'photos'],
            ['restore-test:2027-01-09', 'restore_test'],
        ]);
    });

    it('is quiet when all is good', async () => {
        await checkBackups(scope);
        expect(mocks.run).not.toHaveBeenCalled();
        expect(mocks.writeErrorSettings).toHaveBeenCalledOnce();
    });

    it('still gives the alert when Redis is away', async () => {
        mocks.writeErrorSettings.mockRejectedValue(new Error('no Redis'));
        mocks.readChanges.mockResolvedValue(late);
        await expect(checkBackups(scope)).rejects.toThrow('Not every part');
        expect(alerts()).toEqual([['changes:2027-01-09', 'changes']]);
    });

    it('asks no copies on the own computer', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        await checkBackups(scope);
        expect(mocks.writeErrorSettings).toHaveBeenCalledOnce();
        expect(mocks.readChanges).not.toHaveBeenCalled();
    });
});
