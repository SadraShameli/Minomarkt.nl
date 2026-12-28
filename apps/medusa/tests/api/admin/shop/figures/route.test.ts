import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ActorKind, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET as FILE } from '~/api/admin/shop/figures/file/route';
import { GET as OWNER } from '~/api/admin/shop/figures/owner/route';
import { GET as REQUESTED } from '~/api/admin/shop/figures/requests/[name]/route';
import { GET as FIGURES } from '~/api/admin/shop/figures/route';
import { GET as STANDARD } from '~/api/admin/shop/figures/standard/[name]/route';
import { GET as TAX_FILE } from '~/api/admin/shop/tax/file/route';
import { GET as MOLLIE } from '~/api/admin/shop/tax/mollie/route';
import { GET as TAX } from '~/api/admin/shop/tax/route';
import { findRule } from '~/api/rules/index';
import { readProblem } from '~/lib/problem';

const calls = vi.hoisted(() => ({
    compareWithMollie: vi.fn(),
    makeReport: vi.fn(),
    noteStoredDownload: vi.fn(),
    openStoredFile: vi.fn(),
    readAskedReport: vi.fn(),
    readFileState: vi.fn(),
    requireStaff:
        vi.fn<(scope: unknown, id: unknown, action?: StaffAction) => unknown>(),
}));

vi.mock('~/modules/staff/access/require-staff', () => ({
    requireStaff: calls.requireStaff,
}));
vi.mock('~/workflows/reports/make-report', () => ({
    makeReport: calls.makeReport,
    noteStoredDownload: calls.noteStoredDownload,
}));
vi.mock('~/workflows/reports/stored-file', () => ({
    openStoredFile: calls.openStoredFile,
    readFileState: calls.readFileState,
}));
vi.mock('~/workflows/documents/render-document', () => ({
    FileKind: { Html: 'html', Pdf: 'pdf', Png: 'png' },
}));
vi.mock('~/workflows/reports/read/mollie', () => ({
    compareWithMollie: calls.compareWithMollie,
}));
vi.mock(import('~/workflows/reports/asked-report'), async (original) => ({
    ...(await original()),
    readAskedReport: calls.readAskedReport,
}));

type Handler = typeof FIGURES | typeof FILE;

const PERIOD = { from: '2027-01-01', to: '2027-01-31' };
const PERSON = { id: 'staff_1', name: 'Sam', role: Role.Owner };
const ACTOR = {
    kind: ActorKind.Staff,
    name: 'Sam',
    role: Role.Owner,
    staffId: 'staff_1',
};

const response = {
    json: vi.fn(),
    send: vi.fn(),
    set: vi.fn(),
    setHeader: vi.fn(),
    status: vi.fn(),
    type: vi.fn(),
};

function ask(handler: Handler, query: object = {}, name?: string) {
    return handler(
        {
            auth_context: {},
            params: name === undefined ? {} : { name },
            query,
            scope: {},
        } as unknown as AuthenticatedMedusaRequest,
        response as unknown as MedusaResponse,
    );
}

function askedAction(): StaffAction | undefined {
    return calls.requireStaff.mock.calls[0]?.[2];
}

async function codeOf(work: Promise<unknown>): Promise<string | undefined> {
    const fault = await work.then(
        () => null,
        (error: unknown) => error,
    );
    return readProblem(fault)?.code;
}

beforeEach(() => {
    vi.resetAllMocks();
    response.set.mockReturnValue(response);
    response.status.mockReturnValue(response);
    response.type.mockReturnValue(response);
    calls.requireStaff.mockResolvedValue(PERSON);
    calls.readAskedReport.mockResolvedValue({ view: { title: 'Cijfers' } });
    calls.makeReport.mockResolvedValue({
        file: { content: Buffer.from('a'), name: 'a.csv', type: 'csv' },
    });
});

describe('who may see which report', () => {
    it.each<[string, Handler, object, string | undefined, unknown]>([
        ['today', FIGURES, {}, undefined, undefined],
        ['the morning', FIGURES, { report: 'morning' }, undefined, undefined],
        [
            '7 days',
            FIGURES,
            { choice: '7_days' },
            undefined,
            StaffAction.FiguresPeriod,
        ],
        [
            'last month',
            FIGURES,
            { choice: 'own', ...PERIOD },
            undefined,
            StaffAction.FiguresPeriod,
        ],
        ['deposits', REQUESTED, {}, 'deposits', undefined],
        ['preorders', REQUESTED, {}, 'preorders', undefined],
        ['reviews', REQUESTED, {}, 'reviews', undefined],
        ['points', REQUESTED, {}, 'points', StaffAction.FiguresPeriod],
        [
            'search words',
            REQUESTED,
            {},
            'search-words',
            StaffAction.FiguresPeriod,
        ],
        [
            'visitors',
            OWNER,
            { kind: 'day' },
            undefined,
            StaffAction.FiguresPeriod,
        ],
        [
            'a standard report',
            STANDARD,
            { period: 'last_month' },
            'sales',
            StaffAction.FiguresPeriod,
        ],
        ['tax', TAX, PERIOD, undefined, StaffAction.TaxDownload],
        ['Mollie', MOLLIE, PERIOD, undefined, StaffAction.TaxDownload],
    ])(
        '%s asks for the right action',
        async (_what, handler, query, name, action) => {
            await ask(handler, query, name);
            expect(askedAction()).toBe(action);
            expect(response.json).toHaveBeenCalledOnce();
        },
    );

    it.each<[string, Handler, object, unknown]>([
        ['today', FILE, {}, StaffAction.FiguresDownload],
        ['a period', FILE, { choice: '30_days' }, StaffAction.FiguresPeriod],
        [
            'the file with all orders',
            FILE,
            { report: 'orders', ...PERIOD },
            StaffAction.FiguresPeriod,
        ],
        [
            'search words',
            FILE,
            { report: 'search-words' },
            StaffAction.FiguresPeriod,
        ],
        ['tax', TAX_FILE, PERIOD, StaffAction.TaxDownload],
        [
            'tax lines',
            TAX_FILE,
            { report: 'tax-lines', ...PERIOD },
            StaffAction.TaxDownload,
        ],
    ])(
        'a file of %s asks for the right action',
        async (_what, handler, query, action) => {
            await ask(handler, { type: 'csv', ...query });
            expect(askedAction()).toBe(action);
            expect(response.send).toHaveBeenCalledOnce();
        },
    );

    it('reads nothing for a person who may not', async () => {
        calls.requireStaff.mockRejectedValue(new Error('Refused'));
        await expect(ask(FIGURES, { choice: 'total' })).rejects.toThrow();
        await expect(
            ask(FILE, { choice: 'total', type: 'pdf' }),
        ).rejects.toThrow();
        expect(calls.readAskedReport).not.toHaveBeenCalled();
        expect(calls.makeReport).not.toHaveBeenCalled();
    });
});

describe('the question in the address', () => {
    it('is read into the report', async () => {
        await ask(
            STANDARD,
            { ...PERIOD, column: '3', compare: 'before', descending: '1' },
            'dishes',
        );
        expect(calls.readAskedReport.mock.calls[0]?.[1]).toMatchObject({
            name: 'dishes',
            question: {
                compare: 'before',
                period: PERIOD,
                sort: { column: 3, descending: true },
            },
            report: 'standard',
        });
    });

    it.each<[Handler, object, string | undefined]>([
        [REQUESTED, {}, 'tax'],
        [REQUESTED, {}, 'unknown'],
        [FIGURES, { report: 'points' }, undefined],
        [FILE, { report: 'tax', type: 'csv', ...PERIOD }, undefined],
    ])('does not open another report', async (handler, query, name) => {
        await expect(codeOf(ask(handler, query, name))).resolves.toBe(
            ProblemCode.NotFound,
        );
    });

    it('is refused with 91 days of search words', async () => {
        await expect(
            ask(REQUESTED, { days: '91' }, 'search-words'),
        ).rejects.toThrow();
        expect(calls.readAskedReport).not.toHaveBeenCalled();
    });
});

describe('a file of the background', () => {
    it('is answered with its id', async () => {
        calls.makeReport.mockResolvedValue({ id: 'repfile_1' });
        await ask(FILE, { report: 'orders', type: 'csv', ...PERIOD });
        expect(response.status).toHaveBeenCalledWith(202);
        expect(response.json).toHaveBeenCalledWith({ id: 'repfile_1' });
    });

    it('gives its state first', async () => {
        await ask(FILE, { id: 'repfile_1' });
        expect(calls.readFileState).toHaveBeenCalledWith(
            {},
            'repfile_1',
            ACTOR,
        );
        expect(calls.openStoredFile).not.toHaveBeenCalled();
    });

    it('is written in the log when it is downloaded', async () => {
        calls.openStoredFile.mockResolvedValue({
            content: Buffer.from('a'),
            kind: 'orders',
            name: 'a.csv',
            type: 'csv',
        });
        await ask(FILE, { download: '1', id: 'repfile_1' });
        expect(calls.noteStoredDownload).toHaveBeenCalledOnce();
        expect(response.setHeader.mock.calls).toEqual([
            ['Cache-Control', 'no-store, private'],
            ['X-Robots-Tag', 'noindex'],
            ['Content-Disposition', 'attachment; filename="a.csv"'],
        ]);
        expect(response.type).toHaveBeenCalledWith('text/csv; charset=utf-8');
        expect(response.send).toHaveBeenCalledOnce();
    });
});

describe('the rules of the addresses', () => {
    it.each([
        ['/admin/shop/figures', Role.Staff],
        ['/admin/shop/figures/file', Role.Staff],
        ['/admin/shop/figures/requests/points', Role.Staff],
        ['/admin/shop/figures/owner', Role.Owner],
        ['/admin/shop/figures/standard/sales', Role.Owner],
        ['/admin/shop/tax', Role.Owner],
        ['/admin/shop/tax/file', Role.Owner],
        ['/admin/shop/tax/mollie', Role.Owner],
        ['/admin/shop/tax/rates', Role.Owner],
    ])('%s is for the %s', (address, role) => {
        expect(findRule('GET', address)?.role).toBe(role);
    });
});
