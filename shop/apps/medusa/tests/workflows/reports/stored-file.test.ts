import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ActorKind, Role } from '@minomarkt/shared/values/people';
import {
    ReportFileState,
    ReportFileType,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import type { StaffActor } from '../../../src/modules/staff/access/log.ts';
import {
    actionFor,
    AskedReport,
    kindOf,
    ReportName,
} from '../../../src/workflows/reports/asked-report.ts';
import {
    keepFile,
    markFileFailed,
    openStoredFile,
    readFileState,
} from '../../../src/workflows/reports/stored-file.ts';

vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => ({
        SETTINGS_KEY: 'invented-key-with-enough-characters',
    }),
}));

const NOW = new Date('2027-01-09T13:30:00.000Z');
const FILE = {
    content: Buffer.from('Naam;Bedrag'),
    name: 'mino-orders-2027.csv',
    type: ReportFileType.Csv,
};

const owner: StaffActor = {
    kind: ActorKind.Staff,
    name: 'Sam',
    role: Role.Owner,
    staffId: 'staff_owner',
};

let row: Record<string, unknown>;

const scope = {
    resolve: () => ({
        listReportFiles: async ({ id }: { id: string }) =>
            id === row.id ? [row] : [],
        updateReportFiles: async (changes: object) => {
            Object.assign(row, changes);
        },
    }),
} as unknown as MedusaContainer;

async function codeOf(work: Promise<unknown>): Promise<string | undefined> {
    const fault = await work.then(
        () => null,
        (error: unknown) => error,
    );
    return readProblem(fault)?.code;
}

beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    row = {
        content: null,
        created_at: NOW,
        ends_at: null,
        file_type: null,
        id: 'file_1',
        kind: ReportName.Orders,
        name: null,
        person: owner.staffId,
        state: ReportFileState.Working,
    };
});

afterEach(() => {
    vi.useRealTimers();
});

describe('a file of the background', () => {
    it('opens for the person who asked, and is encrypted', async () => {
        await keepFile(scope, 'file_1', FILE);
        expect(String(row.content)).not.toContain(
            FILE.content.toString('base64'),
        );
        await expect(
            openStoredFile(scope, 'file_1', owner),
        ).resolves.toEqual({ ...FILE, kind: ReportName.Orders });
    });

    it.each<[string, StaffActor]>([
        ['another owner', { ...owner, staffId: 'staff_other' }],
        ['a person who lost the role', { ...owner, role: Role.Staff }],
    ])('does not exist for %s', async (_who, person) => {
        await keepFile(scope, 'file_1', FILE);
        await expect(
            codeOf(openStoredFile(scope, 'file_1', person)),
        ).resolves.toBe(ProblemCode.NotFound);
        await expect(
            codeOf(readFileState(scope, 'file_1', person)),
        ).resolves.toBe(ProblemCode.NotFound);
    });

    it('is refused after 24 hours, also before the clean-up', async () => {
        await keepFile(scope, 'file_1', FILE);
        vi.setSystemTime(new Date('2027-01-10T13:29:59.000Z'));
        await expect(
            openStoredFile(scope, 'file_1', owner),
        ).resolves.toMatchObject({ name: FILE.name });
        vi.setSystemTime(new Date('2027-01-10T13:30:00.000Z'));
        await expect(
            codeOf(openStoredFile(scope, 'file_1', owner)),
        ).resolves.toBe(ProblemCode.NotFound);
    });

    it('is failed after 30 minutes of work', async () => {
        const state = async () =>
            (await readFileState(scope, 'file_1', owner)).state;
        await expect(state()).resolves.toBe(ReportFileState.Working);
        vi.setSystemTime(new Date('2027-01-09T14:00:01.000Z'));
        await expect(state()).resolves.toBe(ReportFileState.Failed);
    });

    it('cannot be opened when it failed or is not ready', async () => {
        await expect(
            codeOf(openStoredFile(scope, 'file_1', owner)),
        ).resolves.toBe(ProblemCode.NotPossibleNow);
        await markFileFailed(scope, 'file_1');
        await expect(
            codeOf(openStoredFile(scope, 'file_1', owner)),
        ).resolves.toBe(ProblemCode.NotPossibleNow);
    });

    it('is at most 50 MB', async () => {
        const content = Buffer.alloc(50 * 1024 * 1024 + 1);
        await expect(
            keepFile(scope, 'file_1', { ...FILE, content }),
        ).rejects.toThrow('50 MB');
    });
});

describe('who may have which report', () => {
    const period = { from: '2027-01-01', to: '2027-01-31' };

    it.each([
        [{ report: 'figures', question: { choice: 'today' } }, true],
        [{ report: 'figures', question: { choice: '7_days' } }, false],
        [{ report: 'morning' }, true],
        [{ report: 'evening' }, true],
        [{ report: 'preorders' }, true],
        [{ report: 'deposits', question: {} }, true],
        [{ report: 'reviews', question: {} }, true],
        [{ report: 'points', question: {} }, false],
        [{ report: 'search-words', question: {} }, false],
        [{ report: 'owner', question: { kind: 'day' } }, false],
        [{ report: 'orders', question: { period } }, false],
        [
            { report: 'standard', name: 'sales', question: { period } },
            false,
        ],
    ])('%j is for staff: %s', (asked, isForStaff) => {
        expect(actionFor(kindOf(AskedReport.parse(asked)))).toBe(
            isForStaff
                ? StaffAction.FiguresDownload
                : StaffAction.FiguresPeriod,
        );
    });

    it.each(['tax', 'tax-lines'])('%s is a tax file', (report) => {
        const asked = AskedReport.parse({ report, question: { period } });
        expect(actionFor(kindOf(asked))).toBe(StaffAction.TaxDownload);
    });
});
