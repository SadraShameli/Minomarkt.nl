import type { MedusaContainer } from '@medusajs/framework/types';
import { sentAddress, sentBody } from '@minomarkt/medusa/tests/sent-request';
import { captureError } from '@minomarkt/observability/logger';
import {
    inventOrder,
    inventReceipt,
    SOUP,
} from '@minomarkt/print/tests/samples';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Locale } from '@minomarkt/shared/values/locale';
import {
    DocumentKind,
    OrderState,
    PaperLayout,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem, throwProblem } from '~/lib/problem';
import { PrintRefusal } from '~/modules/printing/refusals';
import {
    downloadReceipt,
    FileKind,
    renderFile,
    renderReceipt,
    renderTest,
} from '~/workflows/documents/render-document';

const known = vi.hoisted(() => ({
    documentFor: vi.fn(),
    receiptAsCustomerRead: vi.fn(),
    readCustomerOrder: vi.fn(),
    writeLog: vi.fn(),
}));
const ask = vi.fn<typeof fetch>();
const scope = {
    resolve: () => ({
        findOfOrder: async () => null,
    }),
} as unknown as MedusaContainer;
const STAFF = {
    actor: {
        kind: ActorKind.Staff,
        name: 'Sam',
        role: Role.Staff,
        staffId: 'staff_invented',
    },
    channel: Channel.Dashboard,
} as const;
const receipt = inventReceipt(inventOrder([SOUP]));
const DOCUMENT = {
    content: receipt,
    fingerprint: 'content',
    id: 'doc_invented',
    kind: DocumentKind.Receipt,
    number: receipt.number,
};

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('@minomarkt/print/styles/stylesheets', () => ({
    readLetters: async () => '@font-face{}',
    readStylesheet: async () => '@page{margin:0}',
}));
vi.mock('~/environment', () => ({
    readEnvironment: () => ({
        RENDER_URL: 'http://render.example.test',
        SITE_KEY: 'invented-site-key',
    }),
}));
vi.mock('~/modules/staff/access/log', () => ({
    writeLog: known.writeLog,
    writeRefused: vi.fn(),
}));
vi.mock('~/workflows/orders/read/as-customer-read', () => ({
    receiptAsCustomerRead: known.receiptAsCustomerRead,
}));
vi.mock('~/workflows/orders/read/customer-order', () => ({
    readCustomerOrder: known.readCustomerOrder,
}));
vi.mock('~/workflows/staff-orders/read/find-record', () => ({
    findRecord: async () => ({ order_id: 'order_invented' }),
}));
vi.mock('~/workflows/documents/make-document', () => ({
    documentFor: known.documentFor,
}));
vi.mock('~/workflows/documents/receipt-source', async () => ({
    readSeller: async () => ({ name: 'Voorbeeldzaak' }),
    refusePrint: (state: string) =>
        throwProblem(ProblemCode.NotPossibleNow, {
            at: null,
            person: null,
            state,
        }),
}));

function orderIn(state: OrderState) {
    return { ...inventOrder([SOUP]), state };
}

function download(
    kind: FileKind,
    paper: PaperLayout = PaperLayout.A4,
    document?: string,
) {
    return downloadReceipt(scope, STAFF, '1234', {
        document,
        kind,
        paper,
        print: false,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', ask);
    ask.mockImplementation(async () => new Response('file'));
    known.receiptAsCustomerRead.mockImplementation(
        async (_scope: unknown, _orderId: string, one: unknown) => one,
    );
    known.documentFor.mockResolvedValue(DOCUMENT);
    known.readCustomerOrder.mockResolvedValue(orderIn(OrderState.Received));
});

describe('the file of a receipt', () => {
    it.each([
        [FileKind.Pdf, PaperLayout.A4, '/pdf', 'a4.pdf'],
        [FileKind.Pdf, PaperLayout.Thermal, '/pdf', '80mm.pdf'],
        [FileKind.Png, PaperLayout.A4, '/image', 'a4.png'],
        [FileKind.Png, PaperLayout.Thermal, '/image', '80mm.png'],
    ])('as %s on %s comes from %s', async (kind, paper, path, end) => {
        const file = await download(kind, paper);
        expect(file.name).toBe(
            `minomarkt-bon-2027-01-09-bestelling-1234-${end}`,
        );
        expect(sentAddress(ask)).toBe(
            new URL(path, 'http://render.example.test').href,
        );
        const body = sentBody(ask);
        expect(body).toHaveProperty(
            'html',
            expect.stringContaining(
                '<style>@page{margin:0}\n@font-face{}</style></head>',
            ),
        );
        expect(body).toHaveProperty(
            'html',
            expect.not.stringContaining('<script'),
        );
        expect(known.writeLog).toHaveBeenCalledOnce();
    });

    it('is shown on the screen without the render service or a log', async () => {
        const { content } = await download(FileKind.Html);
        expect(content).toContain('Linzensoep');
        expect(ask).not.toHaveBeenCalled();
        expect(known.writeLog).not.toHaveBeenCalled();
    });

    it('names the person only while the order is open', async () => {
        const open = await download(FileKind.Html);
        known.readCustomerOrder.mockResolvedValue(orderIn(OrderState.PickedUp));
        const closed = await download(FileKind.Html);
        expect(open.content).toContain('Sam Voorbeeld');
        expect(closed.content).not.toContain('Sam Voorbeeld');
    });

    it('refuses in a clear way when the render service is down', async () => {
        ask.mockRejectedValue(new Error('offline'));
        const error = await download(FileKind.Pdf).catch(
            (error: unknown) => error,
        );
        expect(readProblem(error)).toMatchObject({
            code: ProblemCode.NotPossibleNow,
            values: { state: PrintRefusal.RenderFailed },
        });
        expect(known.documentFor).toHaveBeenCalledOnce();
    });

    it('reports why the render service made no file', async () => {
        ask.mockResolvedValue(
            Response.json(
                { cause: 'Error: Target closed', text: 'No file' },
                { status: 500 },
            ),
        );
        await expect(download(FileKind.Pdf)).rejects.toThrow();
        expect(captureError).toHaveBeenCalledWith(
            expect.objectContaining({
                message: expect.stringContaining(
                    'Error: Target closed',
                ) as unknown,
            }),
        );
    });

    it('is also refused as failed when its image is too long', async () => {
        ask.mockResolvedValue(new Response('', { status: 422 }));
        const error = await download(FileKind.Png).catch(
            (error: unknown) => error,
        );
        expect(readProblem(error)?.values).toMatchObject({
            state: PrintRefusal.RenderFailed,
        });
        expect(captureError).toHaveBeenCalledOnce();
    });

    it('does not exist for a document of another order', async () => {
        const error = await download(
            FileKind.Pdf,
            PaperLayout.A4,
            'doc_other',
        ).catch((error: unknown) => error);
        expect(readProblem(error)?.code).toBe(ProblemCode.NotFound);
    });
});

describe('the language of a receipt', () => {
    const forWhom = (isForStaff: boolean) =>
        renderReceipt(scope, 'order_invented', {
            document: undefined,
            isForStaff,
            language: isForStaff ? Locale.Dutch : Locale.Arabic,
            kind: FileKind.Html,
            paper: PaperLayout.A4,
            print: false,
        });

    it('uses the page language for the customer', async () => {
        const { file } = await forWhom(false);
        expect(file.content).toContain('<html dir="rtl" lang="ar">');
        expect(file.content).toContain('(Totaal)');
        expect(known.receiptAsCustomerRead).toHaveBeenCalledWith(
            scope,
            'order_invented',
            expect.anything(),
            Locale.Arabic,
            orderIn(OrderState.Received),
        );
    });

    it('is Dutch for the staff', async () => {
        const { file } = await forWhom(true);
        expect(file.content).toContain('<html dir="ltr" lang="nl">');
        expect(known.receiptAsCustomerRead).not.toHaveBeenCalled();
    });
});

describe('a page that knows what to say about a long image', () => {
    const refuseLongImage = (): never => {
        throw new Error('Choose PDF');
    };
    const render = (kind: 'pdf' | 'png', status: number) => {
        ask.mockResolvedValue(new Response('', { status }));
        return renderFile(kind, '<html>', PaperLayout.A4, refuseLongImage);
    };

    it('says it, and tells Sentry nothing', async () => {
        await expect(render(FileKind.Png, 422)).rejects.toThrow('Choose PDF');
        expect(captureError).not.toHaveBeenCalled();
    });

    it.each([
        [FileKind.Pdf, 422],
        [FileKind.Png, 503],
    ])('says that %s failed after %i', async (kind, status) => {
        const error = await render(kind, status).catch(
            (error: unknown) => error,
        );
        expect(readProblem(error)?.values).toMatchObject({
            state: PrintRefusal.RenderFailed,
        });
        expect(captureError).toHaveBeenCalledOnce();
    });
});

describe('the test receipt', () => {
    it('opens the print window when that is asked', async () => {
        const question = { kind: FileKind.Html, paper: PaperLayout.Thermal };
        const seen = await renderTest({ ...question, print: false });
        const printed = await renderTest({ ...question, print: true });
        expect(seen.content).toContain('Bonprinter werkt.');
        expect(seen.content).not.toContain('<script>');
        expect(printed.content).toContain('print();');
    });
});
