import type { MedusaContainer } from '@medusajs/framework/types';
import { ActionCode } from '@minomarkt/emails/chat/buttons';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    JobState,
    OrderState,
    PaperLayout,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import printer, { printerScreen } from '~/telegram/commands/printer';
import type { ShopContext } from '~/telegram/context';
import {
    answerFirst,
    answerShort,
    deliverFile,
    isOnScreen,
} from '~/telegram/deliver';
import { toText } from '~/telegram/screen-text';
import receipt, {
    receiptScreen,
    requestIdOf,
} from '~/telegram/screens/receipt';
import { downloadReceipt } from '~/workflows/documents/render-document';
import { printAgain } from '~/workflows/printing/print-receipt';
import type { PrintJobView } from '~/workflows/printing/read/board-shape';
import { readPrinting } from '~/workflows/printing/read/printing';

import { inventShort } from '../invent-short.ts';

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/telegram/access', () => ({
    AskedKind: { Command: 'command' },
    openPersonal: vi.fn(),
}));
vi.mock('~/telegram/deliver', () => ({
    answerFirst: vi.fn(),
    answerShort: vi.fn(),
    deliverFile: vi.fn(),
    isOnScreen: vi.fn(),
}));
vi.mock('~/workflows/documents/render-document', () => ({
    downloadReceipt: vi.fn(),
    FileKind: { Html: 'html', Pdf: 'pdf', Png: 'png' },
}));
vi.mock('~/workflows/messages/shop-details', () => ({
    readShopDetails: async () => ({
        dashboardUrl: 'https://dashboard.example.test/app',
    }),
}));
vi.mock('~/workflows/printing/print-receipt', () => ({
    printAgain: vi.fn(),
}));
vi.mock('~/workflows/printing/print-settings', () => ({
    printingOf: () => ({
        listJobsForBoard: async () => ({ jobs: [], waiting: 0 }),
    }),
    readPrintSettings: async () => ({ paper: 'thermal' }),
}));
vi.mock('~/workflows/printing/read/printing', () => ({
    readBoard: async (_scope: unknown, asked: Promise<object>) => ({
        ...(await asked),
        stations: [],
    }),
    readPrinting: vi.fn(),
}));
vi.mock('~/workflows/staff-orders/read/find-record', () => ({
    findRecord: async (_scope: unknown, number: string) =>
        number === '9'
            ? throwProblem(ProblemCode.NotFound, {})
            : { order_id: 'order_1042' },
}));
vi.mock('~/workflows/staff-orders/read/order-in-short', () => ({
    readInShort: async () => [inventShort(1042)],
}));

const PAGE = 'https://dashboard.example.test/app/bonnen';
const CHANGED = '2027-01-09T16:00:00.000Z';
const scope = {} as MedusaContainer;

function job(state: JobState, number: string | null = '1042'): PrintJobView {
    return {
        attempt: 1,
        changedAt: CHANGED,
        id: `job_${state}`,
        madeAt: CHANGED,
        message: '',
        order: number === null ? null : ({ number } as PrintJobView['order']),
        orderId: 'order_1042',
        paper: PaperLayout.Thermal,
        printerNumber: '',
        requestId: 'invented',
        state,
        stationId: 'station_1',
        steps: [],
    };
}

function board(...jobs: PrintJobView[]) {
    vi.mocked(readPrinting).mockResolvedValue({
        jobs,
        stations: [],
    } as unknown as Awaited<ReturnType<typeof readPrinting>>);
}

function contextWith(words = ''): ShopContext {
    return {
        shop: {
            asked: { kind: 'command', name: 'printer', words },
            bot: 'kitchen',
            person: { id: 'staff_1', name: 'Sam', role: Role.Staff },
            scope,
        },
        update: { update_id: 7 },
    } as unknown as ShopContext;
}

async function send(words: string): Promise<string> {
    const screen = await printer.command?.open(contextWith(words));
    return screen ? toText(screen) : '';
}

function press(code: ActionCode, subject: string) {
    const handler = receipt.actions?.find((action) => action.code === code);
    return handler?.start(contextWith(), { page: 1, subject });
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(isOnScreen).mockResolvedValue(true);
    vi.mocked(printAgain).mockResolvedValue({ id: 'job_queued' });
    board(job(JobState.Queued));
});

describe('the receipt of one order', () => {
    it('can be printed again and downloaded', () => {
        const text = toText(
            receiptScreen(inventShort(1042), [job(JobState.Submitted)], PAGE),
        );
        for (const part of [
            'Bon #1042',
            'Bon afgedrukt',
            'Opnieuw afdrukken]',
            '[Download PDF]',
            '[Download PNG]',
        ]) {
            expect(text).toContain(part);
        }
    });

    it('has no button to print again while a job is uncertain', () => {
        const screen = receiptScreen(
            inventShort(1042),
            [job(JobState.Cancelled), job(JobState.Uncertain)],
            PAGE,
        );
        expect(toText(screen)).not.toContain('Opnieuw afdrukken');
        expect(screen.rows?.[0]).toEqual([
            expect.objectContaining({ url: PAGE }),
        ]);
    });

    it('has nothing to print before the order is received', () => {
        const order = inventShort(1042, undefined, {
            state: OrderState.WaitingForPayment,
        });
        const text = toText(receiptScreen(order, [], PAGE));
        expect(text).not.toContain('afdrukken]');
        expect(text).not.toContain('Download');
    });
});

describe('printing again', () => {
    it('asks once per tap, with the same number the second time', async () => {
        await press(ActionCode.PrintAgain, '1042');
        await press(ActionCode.PrintAgain, '1042');
        const [first, second] = vi.mocked(printAgain).mock.calls;
        expect(first?.[1]).toMatchObject({
            channel: 'telegram',
            key: 'telegram:kitchen:7',
            orderId: 'order_1042',
        });
        expect(second?.[1].requestId).toBe(first?.[1].requestId);
        expect(z.uuid().safeParse(requestIdOf('a')).success).toBe(true);
        expect(requestIdOf('a')).not.toBe(requestIdOf('b'));
    });

    it.each([
        ['job_active', 'al een actieve printtaak'],
        ['job_uncertain', 'Kijk eerst bij de printer'],
        ['no_station', 'geen printer gekozen'],
    ])('says why it is refused: %s', async (state, text) => {
        vi.mocked(printAgain).mockImplementation(async () =>
            throwProblem(ProblemCode.NotPossibleNow, {
                at: null,
                person: null,
                state,
            }),
        );
        await press(ActionCode.PrintAgain, '1042');
        expect(answerShort).toHaveBeenCalledExactlyOnceWith(
            expect.anything(),
            expect.stringContaining(text),
        );
    });
});

describe('downloading', () => {
    it('answers first and sends a protected file', async () => {
        vi.mocked(downloadReceipt).mockResolvedValue({
            content: Buffer.from('pdf'),
            kind: 'pdf',
            name: 'bon-1042.pdf',
            type: 'application/pdf',
        });
        await press(ActionCode.ReceiptFile, '1042.pdf');
        expect(answerFirst).toHaveBeenCalledBefore(vi.mocked(downloadReceipt));
        expect(downloadReceipt).toHaveBeenCalledWith(
            scope,
            expect.objectContaining({ channel: 'telegram' }),
            '1042',
            { kind: 'pdf', paper: 'thermal', print: false },
        );
        expect(deliverFile).toHaveBeenCalledWith(expect.anything(), {
            bytes: Buffer.from('pdf'),
            isProtected: true,
            name: 'bon-1042.pdf',
        });
    });

    it.each(['1042.html', '1042', 'x.pdf'])(
        'refuses a made-up button: %s',
        async (subject) => {
            await expect(
                press(ActionCode.ReceiptFile, subject),
            ).rejects.toThrow();
            expect(downloadReceipt).not.toHaveBeenCalled();
        },
    );
});

describe('/printer', () => {
    it('shows printers and what waits, one button per order', () => {
        const text = toText(
            printerScreen({
                jobs: [
                    job(JobState.Queued),
                    job(JobState.Submitted),
                    job(JobState.Submitted, null),
                ],
                page: 1,
                stations: [
                    {
                        id: 'station_1',
                        lastSeenAt: CHANGED,
                        message: '',
                        name: 'Keuken',
                        on: true,
                        paper: PaperLayout.Thermal,
                    },
                ],
                total: 1,
                waiting: 140,
            }),
        );
        expect(text).toContain('Keuken · laatst gezien 9 jan 2027 17:00');
        expect(text).toContain('Bonnen · 140 open');
        expect(text).toContain('Bestelling niet te lezen');
        expect(text.match(/\[🖨️ #1042\]/g)).toHaveLength(1);
    });

    it('opens the receipt of a number, with or without "status"', async () => {
        expect(await send('status 1042')).toContain('Bon #1042');
        expect(await send('#1042')).toContain('Bon #1042');
        expect(await send('status')).toContain('Bonprinter');
        expect(printAgain).not.toHaveBeenCalled();
    });

    it('prints again and says how the new job stands', async () => {
        expect(await send('opnieuw 1042')).toContain(
            'Bon #1042 · Bon wacht op de printer',
        );
        expect(printAgain).toHaveBeenCalledOnce();
    });

    it('explains itself and names an unknown order', async () => {
        expect(await send('opnieuw')).toContain('/printer opnieuw 1652');
        expect(await send('status morgen')).toContain('/printer status 1652');
        expect(await send('opnieuw 9')).toContain('niet gevonden');
        expect(printAgain).not.toHaveBeenCalled();
    });
});
