import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Role } from '@minomarkt/shared/values/people';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { throwProblem } from '../../../src/lib/problem.ts';
import { requireRole } from '../../../src/modules/staff/access/require-staff.ts';
import analyse from '../../../src/telegram/commands/analyse.ts';
import cijfers from '../../../src/telegram/commands/cijfers.ts';
import type { ShopContext } from '../../../src/telegram/context.ts';
import { answerShort, deliverFile } from '../../../src/telegram/deliver.ts';
import { periodForm } from '../../../src/telegram/forms/period.ts';
import { toText } from '../../../src/telegram/screen-text.ts';
import figures from '../../../src/telegram/screens/figures.ts';
import { readAskedReport } from '../../../src/workflows/reports/asked-report.ts';
import { makeReport } from '../../../src/workflows/reports/make-report.ts';

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock(
    '../../../src/modules/staff/access/require-staff.ts',
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import('../../../src/modules/staff/access/require-staff.ts')
        >()),
        requireRole: vi.fn(),
    }),
);
vi.mock('../../../src/telegram/deliver.ts', () => ({
    answerFirst: vi.fn(),
    answerShort: vi.fn(),
    deliver: vi.fn(),
    deliverFile: vi.fn(),
}));
vi.mock(
    '../../../src/workflows/reports/asked-report.ts',
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import('../../../src/workflows/reports/asked-report.ts')
        >()),
        readAskedReport: vi.fn(),
    }),
);
vi.mock('../../../src/workflows/reports/make-report.ts', () => ({
    FileRefusal: { ChoosePdf: 'choose_pdf', RenderFailed: 'render_failed' },
    makeReport: vi.fn(),
}));

const TODAY = { choice: 'today' };
const OWN = { choice: 'own', from: '2026-12-01', to: '2026-12-31' };

function contextOf(role: Role, words = ''): ShopContext {
    return {
        shop: {
            asked: { kind: 'command', name: 'cijfers', words },
            person: { id: 'staff_1', name: 'Eva', role },
            scope: {} as MedusaContainer,
        },
    } as ShopContext;
}

function askedQuestion() {
    const asked = vi.mocked(readAskedReport).mock.lastCall?.[1];
    return asked && 'question' in asked ? asked.question : null;
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({
        now: new Date('2027-01-09T12:00:00Z'),
        toFake: ['Date'],
    });
    vi.mocked(readAskedReport).mockResolvedValue({
        view: {
            blocks: [],
            contents: 'Zonder geannuleerde bestellingen.',
            dateName: 'Afhaaldag',
            madeAt: '2027-01-09T12:00:00.000Z',
            title: 'Verkoopcijfers',
        },
        warning: null,
    });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('/cijfers', () => {
    const open = async (role: Role, words?: string) => {
        const screen = await cijfers.command?.open(contextOf(role, words));
        return screen ? toText(screen) : '';
    };

    it('gives staff only today, also with a typed period', async () => {
        const text = await open(Role.Staff, '2026-12-01 2026-12-31');
        expect(askedQuestion()).toEqual(TODAY);
        for (const label of ['7 dagen', 'Periode…', 'Analyse', 'Mino Punten']) {
            expect(text).not.toContain(label);
        }
        expect(text).toContain('[PDF] [PNG] [Tabel]');
    });

    it('gives staff only today with a button of the owner', async () => {
        await figures.screens?.[0]?.open(contextOf(Role.Staff), {
            page: 1,
            subject: 'own.2026-12-01.2026-12-31',
        });
        expect(askedQuestion()).toEqual(TODAY);
    });

    it.each(['2026-12-01 2026-12-31', '1-12-2026 t/m 31-12-2026'])(
        'gives the owner the period "%s"',
        async (words) => {
            expect(await open(Role.Owner, words)).toContain('Periode…');
            expect(askedQuestion()).toEqual(OWN);
        },
    );

    it.each(['2026-12-31 2026-12-01', '2026-12-31', 'vorige maand graag'])(
        'explains the days after "%s"',
        async (words) => {
            expect(await open(Role.Owner, words)).toContain(
                '/cijfers 2027-01-03 2027-01-09',
            );
            expect(readAskedReport).not.toHaveBeenCalled();
        },
    );

    it('asks for two days and refuses an end before the start', async () => {
        const [, to] = periodForm.fields;
        const context = contextOf(Role.Owner);
        const earlier = { from: '2026-12-01' };
        expect(await to?.check?.(context, '2026-11-30', earlier)).toContain(
            'latere dag',
        );
        expect(await to?.check?.(context, '2026-12-31', earlier)).toBeNull();
        await periodForm.finish(context, { ...earlier, to: OWN.to }, '');
        expect(askedQuestion()).toEqual(OWN);
    });
});

describe('a file', () => {
    const press = (subject: string) =>
        figures.actions?.[0]?.start(contextOf(Role.Owner), {
            page: 1,
            subject,
        });

    it('is sent with the period of the screen', async () => {
        vi.mocked(makeReport).mockResolvedValue({
            file: {
                content: Buffer.from('x'),
                name: 'mino-figures-period.pdf',
                type: 'pdf',
            },
        });
        await press('pdf.own.2026-12-01.2026-12-31');
        expect(requireRole).toHaveBeenCalledWith(
            expect.anything(),
            expect.anything(),
            'figures.period',
            'telegram',
        );
        expect(makeReport).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                asked: { question: OWN, report: 'figures' },
                channel: 'telegram',
                type: 'pdf',
            }),
        );
        expect(deliverFile).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ name: 'mino-figures-period.pdf' }),
        );
    });

    it('says to choose PDF when an image is too long', async () => {
        vi.mocked(makeReport).mockImplementation(async () =>
            throwProblem(ProblemCode.NotPossibleNow, {
                at: null,
                person: null,
                state: 'choose_pdf',
            }),
        );
        await press('png.total');
        expect(answerShort).toHaveBeenCalledWith(
            expect.anything(),
            expect.stringContaining('Kies PDF.'),
        );
        expect(deliverFile).not.toHaveBeenCalled();
    });
});

describe('/analyse', () => {
    it.each([
        ['', 'day'],
        ['month', 'month'],
    ])('with "%s" shows the last full %s', async (subject, kind) => {
        await analyse.screens?.[0]?.open(contextOf(Role.Owner), {
            page: 1,
            subject,
        });
        expect(askedQuestion()).toEqual({ kind });
    });
});
