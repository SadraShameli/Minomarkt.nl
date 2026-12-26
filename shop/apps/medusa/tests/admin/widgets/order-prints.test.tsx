import type { AdminOrder } from '@medusajs/framework/types';
import { DocumentKind, OrderState } from '@minomarkt/shared/values/order';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import OrderPrints from '../../../src/admin/widgets/order-prints.tsx';
import { inventBoard } from '../routes/bonnen/invent-job.ts';

const known = vi.hoisted(() => ({
    downloadFile: vi.fn(),
    printAgain: vi.fn(),
    readPrintBoard: vi.fn(),
    askShop: vi.fn(),
}));

vi.mock('../../../src/admin/components/access/ask-shop.ts', () => ({
    askShop: known.askShop,
}));
vi.mock(
    '../../../src/admin/components/access/use-confirmed-action.tsx',
    () => ({
        useConfirmedAction: () => ({ isRunning: false, run: vi.fn() }),
    }),
);
vi.mock('../../../src/admin/lib/printing/api.ts', async (load) => ({
    ...(await load<object>()),
    downloadFile: known.downloadFile,
    printAgain: known.printAgain,
    readPrintBoard: known.readPrintBoard,
}));
vi.mock('@minomarkt/shared/shapes/order', async (load) => ({
    ...(await load<object>()),
    OrderForStaff: { parse: (order: unknown) => order },
}));

const ORDER = {
    id: 'order_1',
    receipts: [
        {
            id: 'doc_1',
            kind: DocumentKind.Receipt,
            madeOn: '2027-01-09T14:06:00.000Z',
            number: 'BON-2027-00001',
        },
        {
            id: 'doc_2',
            kind: DocumentKind.RefundReceipt,
            madeOn: '2027-01-09T15:06:00.000Z',
            number: 'TERUG-2027-00001',
        },
    ],
    receivedAt: '2027-01-09T14:06:00.000Z',
    state: OrderState.Received,
};

function show(order: object = {}, board = inventBoard()): void {
    known.askShop.mockResolvedValue({
        answer: { ...ORDER, ...order },
        isDone: true,
    });
    known.readPrintBoard.mockResolvedValue(board);
    render(
        <QueryClientProvider client={new QueryClient()}>
            <OrderPrints data={{ id: 'order_1' } as AdminOrder} />
        </QueryClientProvider>,
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    known.printAgain.mockResolvedValue({ answer: { id: 'j' }, isDone: true });
    known.downloadFile.mockResolvedValue({ answer: 'bon', isDone: true });
});

describe('the prints of an order', () => {
    it('shows its jobs and asks a new print', async () => {
        show();
        expect(await screen.findByText('states.held')).toBeDefined();
        fireEvent.click(
            screen.getByRole('button', { name: 'order.printAgain' }),
        );
        await waitFor(() => {
            expect(known.printAgain).toHaveBeenCalledExactlyOnceWith(
                'order_1',
            );
        });
    });

    it('downloads each receipt, also of a refund', async () => {
        show();
        fireEvent.click(
            await screen.findByRole('button', {
                name: 'order.pdf: kinds.refund_receipt TERUG-2027-00001',
            }),
        );
        await waitFor(() => {
            expect(known.downloadFile).toHaveBeenCalledWith(
                '/admin/shop/orders/order_1/receipt?kind=pdf&paper=a4&document=doc_2',
            );
        });
    });

    it('offers a receipt to an old order that has none yet', async () => {
        show({ receipts: [] });
        expect(
            await screen.findByRole('button', {
                name: 'order.image: kinds.receipt',
            }),
        ).toBeDefined();
    });

    it('says why an order cannot be printed', async () => {
        show({ state: OrderState.Cancelled });
        expect(
            await screen.findByText('reasons.order_not_printable'),
        ).toBeDefined();
    });

    it('warns when the VAT number is missing', async () => {
        show({}, inventBoard({ hasVatNumber: false }));
        expect(await screen.findByText('settings.noVatNumber')).toBeDefined();
    });
});
