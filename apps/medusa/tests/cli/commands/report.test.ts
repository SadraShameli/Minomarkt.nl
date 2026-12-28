import {
    OWNER_CONFIRMS,
    registerStaff,
} from '@minomarkt/medusa/tests/cli/register-staff';
import { runCli, runForRows } from '@minomarkt/medusa/tests/cli/run-cli';
import type { ReportView } from '@minomarkt/shared/shapes/report';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readDeposits } from '~/workflows/reports/read/deposits';

const calls = vi.hoisted(() => ({
    readView: vi.fn(),
    runJobOnce: vi.fn(),
    sync: vi.fn(),
    writeLog: vi.fn(),
}));

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/lib/jobs/run-job', () => ({
    JobOutcome: {
        AlreadyRan: 'already_ran',
        Done: 'done',
        Failed: 'failed',
        Unknown: 'unknown',
    },
    runJobOnce: calls.runJobOnce,
}));
vi.mock('~/modules/staff/access/log', async (load) => ({
    ...(await load<object>()),
    writeLog: calls.writeLog,
}));
vi.mock('~/workflows/google/sync-google-menu', () => ({
    syncGoogleMenu: calls.sync,
}));
vi.mock('~/workflows/messages/open-chats', () => ({
    readOpenChats: async () => [{ label: 'Keuken' }, { label: 'Balie' }],
}));
vi.mock('~/workflows/reports/read/deposits', () => ({
    DISH_COLUMNS: ['Gerecht', 'Statiegeld'],
    readDeposits: vi.fn(),
}));
vi.mock('~/workflows/reports/read/evening', () => ({
    readEveningReport: calls.readView,
}));
vi.mock('~/workflows/reports/read/morning', () => ({
    readMorningReport: calls.readView,
}));

const view: ReportView = {
    blocks: [
        {
            columns: ['Gerecht', 'Statiegeld'],
            kind: 'table',
            rows: Array.from({ length: 12 }, (_, place) => [
                { kind: 'text', value: `Drankje ${place + 1}` },
                { kind: 'cents', value: 15 },
            ]),
            title: 'Gerechten met statiegeld',
        },
        {
            columns: ['Categorie', 'Met statiegeld'],
            kind: 'table',
            rows: [[{ kind: 'text', value: 'Dranken' }, null]],
            title: 'Per categorie',
        },
    ],
    contents: 'Prijzen van nu.',
    dateName: 'Stand van nu',
    madeAt: '2027-01-09T08:00:00.000Z',
    title: 'Voorbeeldrapport',
};
const label = (displayName: string) =>
    [{ description: '', displayName, languageCode: 'nl' }] as const;
const price = (units: string, nanos: number) => ({
    dietaryRestriction: [],
    price: { currencyCode: 'EUR', nanos, units },
});
const menu = {
    labels: label('Menukaart'),
    sections: [
        {
            items: [
                {
                    attributes: price('12', 50_000_000),
                    labels: label('Pizza Voorbeeld'),
                    options: [
                        {
                            attributes: price('15', 500_000_000),
                            labels: label('Pizza Voorbeeld, groot'),
                        },
                    ],
                },
            ],
            labels: label('Pizza'),
        },
    ],
    sourceUrl: 'https://example.test/menu/',
};

beforeEach(() => {
    vi.clearAllMocks();
    registerStaff();
    calls.readView.mockResolvedValue(view);
    vi.mocked(readDeposits).mockResolvedValue(view);
});

describe('the command report', () => {
    it.each([
        ['morning', 'morning-report'],
        ['evening', 'evening-report'],
    ])('%s starts its job once, and logs it', async (word, job) => {
        calls.runJobOnce.mockResolvedValue({
            outcome: 'done',
            result: { chats: 2 },
        });
        const { output } = await runCli('report', word, ...OWNER_CONFIRMS);
        expect(output).toContain(`${job} is klaar.`);
        expect(calls.runJobOnce).toHaveBeenCalledWith(expect.anything(), job);
        expect(calls.writeLog).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ result: 'done', subject: job }),
        );
    });

    it('says that a report was sent already', async () => {
        calls.runJobOnce.mockResolvedValue({ outcome: 'already_ran' });
        const { exitCode, output } = await runCli(
            'report',
            'morning',
            ...OWNER_CONFIRMS,
        );
        expect(exitCode).toBe(1);
        expect(output).toContain('al gelukt');
    });

    it('shows the whole report and the chats with --dry-run', async () => {
        const { output } = await runCli('report', 'morning', '--dry-run');
        expect(output).toContain('zou gaan naar: Keuken, Balie.');
        expect(output).toContain('Drankje 12');
        expect(output).toContain('Stand van nu');
        expect(calls.runJobOnce).not.toHaveBeenCalled();
    });
});

describe('the command google-menu', () => {
    it('prints the menu with --dry-run, and only previews', async () => {
        calls.sync.mockResolvedValue({
            categories: 1,
            dishes: 1,
            menu,
            state: 'preview',
        });
        const { output } = await runCli('google-menu', '--dry-run');
        expect(calls.sync).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
            previewOnly: true,
        });
        expect(output).toContain('Er is niets naar Google gestuurd');
        expect(output).toContain('Pizza Voorbeeld: €12,05');
        expect(output).toContain('Pizza Voorbeeld, groot: €15,50');
        expect(calls.writeLog).not.toHaveBeenCalled();
    });

    it('sends the menu and logs who did it', async () => {
        calls.sync.mockResolvedValue({
            categories: 1,
            dishes: 1,
            state: 'sent',
        });
        const { output } = await runCli('google-menu', ...OWNER_CONFIRMS);
        expect(output).toContain('Google heeft de menukaart geaccepteerd');
        expect(calls.writeLog).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                person: expect.objectContaining({
                    staffId: 'staff_owner',
                }) as unknown,
                result: 'done',
                subject: 'google-menu',
            }),
        );
    });

    it('fails with the reason, and logs that too', async () => {
        calls.sync.mockResolvedValue({ state: 'off' });
        const { exitCode, output } = await runCli(
            'google-menu',
            ...OWNER_CONFIRMS,
        );
        expect(exitCode).toBe(1);
        expect(output).toContain('staat uit');
        expect(calls.writeLog).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ result: 'failed' }),
        );
    });
});

describe('the command deposits', () => {
    it('lists only the dishes', async () => {
        const rows = await runForRows('deposits', '--category', 'dranken');
        expect(rows).toHaveLength(12);
        expect(rows).toContainEqual({
            gerecht: 'Drankje 1',
            statiegeld: '0.15',
        });
        expect(readDeposits).toHaveBeenCalledWith(expect.anything(), {
            category: 'dranken',
            period: null,
        });
    });
});
