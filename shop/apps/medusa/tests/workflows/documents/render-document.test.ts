import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    DocumentKind,
    OrderState,
    PaperLayout,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    inventOrder,
    inventReceipt,
    SOUP,
} from '../../../../../packages/print/tests/samples.ts';
import { readProblem, throwProblem } from '../../../src/lib/problem.ts';
import { PrintRefusal } from '../../../src/modules/printing/refusals.ts';
import {
    downloadReceipt,
    FileKind,
    renderTest,
} from '../../../src/workflows/documents/render-document.ts';

const known = vi.hoisted(() => ({
    documentFor: vi.fn(),
    readCustomerOrder: vi.fn(),
    writeLog: vi.fn(),
}));
const ask = vi.fn<typeof fetch>();
const scope = {
    resolve: () => ({ findOfOrder: async () => null }),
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

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock('@minomarkt/print/styles/stylesheets', () => ({
    readStylesheet: async () => '@page{margin:0}',
}));
vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => ({
        RENDER_URL: 'http://render.example.test',
        SITE_KEY: 'invented-site-key',
    }),
}));
vi.mock('../../../src/modules/staff/access/log.ts', () => ({
    writeLog: known.writeLog,
    writeRefused: vi.fn(),
}));
vi.mock('../../../src/workflows/orders/read/customer-order.ts', () => ({
    readCustomerOrder: known.readCustomerOrder,
}));
vi.mock('../../../src/workflows/staff-orders/read/find-record.ts', () => ({
    findRecord: async () => ({ order_id: 'order_invented' }),
}));
vi.mock('../../../src/workflows/documents/make-document.ts', () => ({
    documentFor: known.documentFor,
}));
vi.mock(
    '../../../src/workflows/documents/receipt-source.ts',
    async () => ({
        readSeller: async () => ({ name: 'Voorbeeldzaak' }),
        refusePrint: (state: string) =>
            throwProblem(ProblemCode.NotPossibleNow, {
                at: null,
                person: null,
                state,
            }),
    }),
);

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
        const [address, request] = ask.mock.calls[0] ?? [];
        expect(String(address)).toBe(`http://render.example.test${path}`);
        const body = JSON.parse(String(request?.body));
        expect(body.html).toContain('<style>@page{margin:0}</style></head>');
        expect(body.html).not.toContain('<script');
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
        known.readCustomerOrder.mockResolvedValue(
            orderIn(OrderState.PickedUp),
        );
        const closed = await download(FileKind.Html);
        expect(open.content).toContain('Sam Voorbeeld');
        expect(closed.content).not.toContain('Sam Voorbeeld');
    });

    it('refuses in a clear way when the render service is down', async () => {
        ask.mockRejectedValue(new Error('offline'));
        const error = await download(FileKind.Pdf).catch(
            (reason: unknown) => reason,
        );
        expect(readProblem(error)).toMatchObject({
            code: ProblemCode.NotPossibleNow,
            values: { state: PrintRefusal.RenderFailed },
        });
        expect(known.documentFor).toHaveBeenCalledOnce();
    });

    it('does not exist for a document of another order', async () => {
        const error = await download(
            FileKind.Pdf,
            PaperLayout.A4,
            'doc_other',
        ).catch((reason: unknown) => reason);
        expect(readProblem(error)?.code).toBe(ProblemCode.NotFound);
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
