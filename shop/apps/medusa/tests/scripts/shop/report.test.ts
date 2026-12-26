import type { MedusaContainer } from '@medusajs/framework/types';
import type { ReportView } from '@minomarkt/shared/shapes/report';
import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import deposits from '../../../src/scripts/shop/deposits.ts';
import googleMenu from '../../../src/scripts/shop/google-menu.ts';
import mails from '../../../src/scripts/shop/mails.ts';
import report from '../../../src/scripts/shop/report.ts';
import { WITHOUT_WORD } from '../../../src/scripts/shop-runner/define-command.ts';
import { readDeposits } from '../../../src/workflows/reports/read/deposits.ts';

const calls = vi.hoisted(() => ({
    readView: vi.fn(),
    runJobOnce: vi.fn(),
    sync: vi.fn(),
    writeLog: vi.fn(),
}));

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock('../../../src/lib/jobs/run-job.ts', () => ({
    JobOutcome: {
        AlreadyRan: 'already_ran',
        Done: 'done',
        Failed: 'failed',
        Unknown: 'unknown',
    },
    runJobOnce: calls.runJobOnce,
}));
vi.mock('../../../src/modules/staff/access/log.ts', async (load) => ({
    ...(await load<
        typeof import('../../../src/modules/staff/access/log.ts')
    >()),
    writeLog: calls.writeLog,
}));
vi.mock('../../../src/workflows/google/sync-google-menu.ts', () => ({
    syncGoogleMenu: () => ({ run: calls.sync }),
}));
vi.mock('../../../src/workflows/messages/open-chats.ts', () => ({
    readOpenChats: async () => [{ label: 'Keuken' }, { label: 'Balie' }],
}));
vi.mock('../../../src/workflows/reports/read/deposits.ts', () => ({
    DISH_COLUMNS: ['Gerecht', 'Statiegeld'],
    readDeposits: vi.fn(),
}));
vi.mock('../../../src/workflows/reports/read/evening.ts', () => ({
    readEveningReport: calls.readView,
}));
vi.mock('../../../src/workflows/reports/read/morning.ts', () => ({
    readMorningReport: calls.readView,
}));

const context = {
    page: 1,
    person: {
        email: 'owner@example.test',
        id: 'staff_owner',
        name: 'Invented Owner',
        role: Role.Owner,
        secondStepDone: true,
        telegramNumbers: [],
        userId: 'user_owner',
    },
    scope: {} as MedusaContainer,
};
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

const google = googleMenu.works[WITHOUT_WORD];

function testOf(work: (typeof report.works)[string] | undefined) {
    if (!work?.changes) {
        throw new Error('This command changes something.');
    }
    return work.test(context, {});
}

function linesOf(answer: object | undefined): string {
    return answer && 'lines' in answer && Array.isArray(answer.lines)
        ? answer.lines.join('\n')
        : '';
}

beforeEach(() => {
    vi.clearAllMocks();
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
        const work = report.works[word];
        expect(work?.action).toBe(StaffAction.JobRun);
        expect(linesOf(await work?.run(context, {}))).toContain(
            `${job} is klaar.`,
        );
        expect(calls.runJobOnce).toHaveBeenCalledWith(context.scope, job);
        expect(calls.writeLog).toHaveBeenCalledWith(
            context.scope,
            expect.objectContaining({ result: 'done', subject: job }),
        );
    });

    it('says that a report was sent already', async () => {
        calls.runJobOnce.mockResolvedValue({ outcome: 'already_ran' });
        await expect(
            report.works.morning?.run(context, {}),
        ).rejects.toThrow('al gelukt');
    });

    it('shows with test the whole report and the chats', async () => {
        const text = linesOf(await testOf(report.works.morning));
        expect(text).toContain('zou gaan naar: Keuken, Balie.');
        expect(text).toContain('Drankje 12');
        expect(text).toContain('Stand van nu');
        expect(calls.runJobOnce).not.toHaveBeenCalled();
    });
});

describe('the command google-menu', () => {
    it('prints the menu with test, and asks for a preview only', async () => {
        calls.sync.mockResolvedValue({
            result: { categories: 1, dishes: 1, menu, state: 'preview' },
        });
        const text = linesOf(await testOf(google));
        expect(calls.sync).toHaveBeenCalledExactlyOnceWith({
            input: { previewOnly: true },
        });
        expect(text).toContain('Er is niets naar Google gestuurd');
        expect(text).toContain('Pizza Voorbeeld: € 12,05');
        expect(text).toContain('Pizza Voorbeeld, groot: € 15,50');
        expect(calls.writeLog).not.toHaveBeenCalled();
    });

    it('sends the menu and logs who did it', async () => {
        calls.sync.mockResolvedValue({
            result: { categories: 1, dishes: 1, state: 'sent' },
        });
        expect(linesOf(await google?.run(context, {}))).toContain(
            'Google heeft de menukaart geaccepteerd',
        );
        expect(calls.writeLog).toHaveBeenCalledWith(
            context.scope,
            expect.objectContaining({
                person: expect.objectContaining({ staffId: 'staff_owner' }),
                result: 'done',
                subject: 'google-menu',
            }),
        );
    });

    it('fails with the reason, and logs that too', async () => {
        calls.sync.mockResolvedValue({ result: { state: 'off' } });
        await expect(google?.run(context, {})).rejects.toThrow('staat uit');
        expect(calls.writeLog).toHaveBeenCalledWith(
            context.scope,
            expect.objectContaining({ result: 'failed' }),
        );
    });
});

describe('the command deposits', () => {
    it('lists only the dishes', async () => {
        const answer = await deposits.works[WITHOUT_WORD]?.run(context, {
            category: 'dranken',
        });
        const rows = answer && 'rows' in answer ? answer.rows : [];
        expect(rows).toHaveLength(12);
        expect(rows[0]).toEqual({ gerecht: 'Drankje 1', statiegeld: '0.15' });
        expect(readDeposits).toHaveBeenCalledWith(context.scope, {
            category: 'dranken',
            period: null,
        });
    });
});

describe('the command mails', () => {
    it('follows the rules of the runner', () => {
        const { export: exported, list, send } = mails.works;
        expect(list?.changes).toBe(false);
        expect(exported?.changes).toBe(false);
        expect(send?.changes && typeof send.test).toBe('function');
        for (const { summary } of Object.values(mails.works)) {
            expect(summary).not.toBe('');
        }
    });
});
