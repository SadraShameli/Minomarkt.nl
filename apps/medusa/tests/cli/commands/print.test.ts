import {
    OWNER_CONFIRMS,
    registerStaff,
} from '@minomarkt/medusa/tests/cli/register-staff';
import { runCli } from '@minomarkt/medusa/tests/cli/run-cli';
import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { throwProblem } from '~/lib/problem';

const { findRecord, printAgain, readPrinting } = vi.hoisted(() => ({
    findRecord: vi.fn(),
    printAgain: vi.fn(),
    readPrinting: vi.fn(),
}));

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/workflows/printing/print-receipt', () => ({
    printAgain,
}));
vi.mock('~/workflows/printing/print-settings', () => ({
    printingOf: () => ({
        listJobsForBoard: async () => ({ jobs: [], waiting: 0 }),
    }),
}));
vi.mock('~/workflows/printing/read/printing', () => ({
    readBoard: async (_scope: unknown, asked: Promise<object>) => ({
        ...(await asked),
        stations: [],
    }),
    readPrinting,
}));
vi.mock('~/workflows/staff-orders/read/find-record', () => ({
    findRecord,
}));

const AGAIN = ['print', 'again', '--order', '1042'];
const CHANGED = '2027-01-09T16:00:00.000Z';

function board(states: readonly string[], stationId: string | null = 's_1') {
    readPrinting.mockResolvedValue({
        jobs: states.map((state, place) => ({
            changedAt: CHANGED,
            id: `job_${place}`,
            order: { number: '1042' },
            state,
        })),
        settings: { automaticRelease: true, stationId },
        stations: [],
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    registerStaff();
    findRecord.mockResolvedValue({ order_id: 'order_1', state: 'received' });
    board(['submitted']);
});

describe('print status', () => {
    it('shows the queue, or the receipts of one order', async () => {
        expect((await runCli('print', 'status')).output).toContain('Printers');
        expect(
            (await runCli('print', 'status', '--order', '#1042')).output,
        ).toBe('Bon afgedrukt · 9 jan 2027 17:00\n');
    });
});

describe('print again', () => {
    it('prints and says how the job stands', async () => {
        printAgain.mockResolvedValue({ id: 'job_0' });
        board(['queued']);
        expect((await runCli(...AGAIN, ...OWNER_CONFIRMS)).output).toBe(
            'Bon #1042: Bon wacht op de printer.\n',
        );
    });

    it('says in words why it is refused', async () => {
        printAgain.mockImplementation(async () =>
            throwProblem(ProblemCode.NotPossibleNow, {
                at: null,
                person: null,
                state: 'job_uncertain',
            }),
        );
        const { exitCode, output } = await runCli(...AGAIN, ...OWNER_CONFIRMS);
        expect(exitCode).toBe(1);
        expect(output).toContain('Kijk eerst bij de printer');
    });

    it.each([
        [['submitted'], 's_1', 'zou opnieuw naar de printer gaan'],
        [['held'], 's_1', 'zou opnieuw naar de printer gaan'],
        [['queued'], 's_1', 'heeft al een actieve printtaak'],
        [['uncertain'], 's_1', 'niet zeker'],
        [['submitted'], null, 'geen printer gekozen'],
    ])('--dry-run tells what would happen: %s %s', async (jobs, id, text) => {
        board(jobs, id);
        expect((await runCli(...AGAIN, '--dry-run')).output).toContain(text);
        expect(printAgain).not.toHaveBeenCalled();
    });
});
