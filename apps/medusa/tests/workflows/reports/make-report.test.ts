import type { MedusaContainer } from '@medusajs/framework/types';
import { matching } from '@minomarkt/medusa/tests/matching';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import {
    ReportFileType,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '~/lib/problem';
import { AskedReport } from '~/workflows/reports/asked-report';
import { makeReport } from '~/workflows/reports/make-report';
import { readCheckedTax } from '~/workflows/reports/make-tax-report';
import { count, tableBlock } from '~/workflows/reports/read/view';

const known = vi.hoisted(() => ({
    askRender: vi.fn(),
    readFigures: vi.fn(),
    readTax: vi.fn(),
    run: vi.fn<
        (name: string, asked: { input: { type?: unknown } }) => unknown
    >(),
    writeLog: vi.fn<(scope: unknown, entry: { action: string }) => unknown>(),
}));

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock('@medusajs/framework/workflows-sdk', async (original) => ({
    ...(await original<object>()),
    createWorkflow: (name: string) => () => ({
        run: (asked: { input: { type?: unknown } }) => known.run(name, asked),
    }),
}));
vi.mock('~/workflows/access/log-action', () => ({
    logAction: vi.fn(),
}));
vi.mock('~/workflows/documents/render-document', () => ({
    askRender: known.askRender,
}));
vi.mock('~/workflows/reports/file-style', () => ({
    FILE_STYLE: 'body{margin:0}',
}));
vi.mock('~/modules/staff/access/log', () => ({
    writeLog: known.writeLog,
}));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async () => ({ legalName: 'Voorbeeldwinkel' }),
}));
vi.mock('~/workflows/reports/read/staff-figures', () => ({
    readStaffFigures: known.readFigures,
}));
vi.mock('~/workflows/reports/read/tax', () => ({
    AMOUNTS: [],
    KIND_NAMES: {},
    readTax: known.readTax,
}));

const scope = {} as MedusaContainer;
const JANUARY = { from: '2027-01-01', to: '2027-01-31' };

function viewWith(rows: number) {
    return {
        blocks: [
            tableBlock(
                'Per dag',
                ['Aantal'],
                Array.from({ length: rows }, (_, place) => [count(place)]),
            ),
        ],
        contents: 'Met btw.',
        dateName: 'Afhaaldag',
        madeAt: '2027-01-09T13:30:00.000Z',
        title: 'Verkoopcijfers',
    };
}

function make(type: ReportFileType, asked: object) {
    return makeReport(scope, {
        actor: {
            kind: ActorKind.Staff,
            name: 'Sam',
            role: Role.Owner,
            staffId: 'staff_owner',
        },
        asked: AskedReport.parse(asked),
        channel: Channel.Dashboard,
        type,
    });
}

const FIGURES = {
    report: 'figures',
    question: { choice: 'own', ...JANUARY },
};

beforeEach(() => {
    vi.clearAllMocks();
    known.askRender.mockResolvedValue(Buffer.from('file'));
    known.readFigures.mockResolvedValue(viewWith(1));
    known.readTax.mockResolvedValue({ differences: [], view: viewWith(1) });
});

describe('making a file', () => {
    it.each([
        [ReportFileType.Pdf, 'pdf'],
        [ReportFileType.Png, 'image'],
    ])('as %s asks the render service for %s', async (type, path) => {
        const answer = await make(type, FIGURES);
        expect(known.askRender).toHaveBeenCalledWith(
            path,
            expect.objectContaining({
                html: matching(
                    expect.stringContaining('<style>body{margin:0}'),
                ),
            }),
        );
        expect(answer).toMatchObject({
            file: {
                name: `mino-figures-period-2027-01-01-tot-2027-01-31.${type}`,
            },
        });
    });

    it('as a table works without the render service', async () => {
        known.askRender.mockRejectedValue(new Error('offline'));
        await expect(make(ReportFileType.Csv, FIGURES)).resolves.toHaveProperty(
            'file',
        );
        expect(known.askRender).not.toHaveBeenCalled();
    });

    it('is written in the log without its content', async () => {
        await make(ReportFileType.Csv, FIGURES);
        expect(known.writeLog).toHaveBeenCalledWith(
            scope,
            expect.objectContaining({
                action: StaffAction.FiguresDownload,
                details: {
                    from: JANUARY.from,
                    report: 'figures-period',
                    type: ReportFileType.Csv,
                    until: JANUARY.to,
                },
            }),
        );
    });

    it('sends a long image to PDF and says when nothing works', async () => {
        const stateOf = async () => {
            const fault = await make(ReportFileType.Png, FIGURES).catch(
                (error: unknown) => error,
            );
            return readProblem(fault);
        };
        known.askRender.mockRejectedValueOnce(
            new Error('Too large', { cause: 422 }),
        );
        await expect(stateOf()).resolves.toMatchObject({
            code: ProblemCode.NotPossibleNow,
            values: { state: 'choose_pdf' },
        });
        known.askRender.mockRejectedValueOnce(new Error('offline'));
        await expect(stateOf()).resolves.toMatchObject({
            values: { state: 'render_failed' },
        });
        expect(known.writeLog).not.toHaveBeenCalled();
    });

    it('goes to the background above 10,000 rows', async () => {
        known.readFigures.mockResolvedValue(viewWith(10_001));
        const answer = await make(ReportFileType.Csv, FIGURES);
        expect(answer).toHaveProperty('id');
        expect(known.run).toHaveBeenCalledWith(
            'make-report',
            expect.anything(),
        );
    });

    it('always makes the file with all orders in the background', async () => {
        const answer = await make(ReportFileType.Pdf, {
            report: 'orders',
            question: { period: JANUARY },
        });
        expect(answer).toHaveProperty('id');
        expect(known.run.mock.calls[0]?.[1].input.type).toBe(
            ReportFileType.Csv,
        );
    });
});

describe('a tax file', () => {
    const TAX = { report: 'tax', question: { period: JANUARY } };

    beforeEach(() => {
        known.readTax.mockResolvedValue({
            differences: [
                { expectedCents: 100, foundCents: 90 },
                { expectedCents: 5, foundCents: 10 },
            ],
            view: viewWith(1),
        });
    });

    it('has the warning on its first line', async () => {
        const answer = await make(ReportFileType.Csv, TAX);
        const content = 'file' in answer ? answer.file.content : '';
        expect(content.toString().slice(1)).toMatch(/^Let op/);
        expect(known.writeLog.mock.calls[0]?.[1].action).toBe(
            StaffAction.TaxDownload,
        );
    });

    it('raises one alert per period and difference', async () => {
        await readCheckedTax(scope, JANUARY);
        await readCheckedTax(scope, JANUARY);
        const inputs = known.run.mock.calls.map(([, { input }]) => input);
        expect(inputs[0]).toEqual({
            subject: {
                event: '15',
                id: '2027-01-01:2027-01-31',
                type: 'tax',
            },
            values: {
                differenceCents: 15,
                from: JANUARY.from,
                until: JANUARY.to,
            },
        });
        expect(inputs[1]).toEqual(inputs[0]);
    });

    it('raises nothing when everything is equal', async () => {
        known.readTax.mockResolvedValue({
            differences: [],
            view: viewWith(1),
        });
        await readCheckedTax(scope, JANUARY);
        expect(known.run).not.toHaveBeenCalled();
    });
});
