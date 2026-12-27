import type { AdminOrder } from '@medusajs/framework/types';
import {
    callOf,
    type PretendFetch,
    readBody,
} from '@minomarkt/medusa/tests/admin/pretend-shop';
import {
    MessageChannel,
    MessageKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import OrderMessages from '~/admin/widgets/order-messages-place';
import type { OrderMessagesView } from '~/workflows/order-messages/shapes';

const ask = vi.fn<PretendFetch>();

const VIEW: OrderMessagesView = {
    choices: [
        {
            kind: MessageKind.OrderDetails,
            label: 'Bestelgegevens',
            way: MessageChannel.Email,
        },
    ],
    noteOpening: 'Bericht van Voorbeeldwinkel over bestelling 1042:',
    noteWay: MessageChannel.Email,
    sent: [
        {
            at: '2027-01-09T12:00:00.000Z',
            channel: MessageChannel.Email,
            hasAddress: true,
            id: 'msg_1',
            label: 'Afhaalbevestiging',
            state: MessageState.Sent,
        },
        {
            at: '2027-01-09T13:00:00.000Z',
            channel: MessageChannel.Email,
            hasAddress: false,
            id: 'msg_2',
            label: 'Klaar om op te halen',
            state: MessageState.NotNeeded,
        },
    ],
};

function show(changes: Partial<OrderMessagesView> = {}) {
    ask.mockResolvedValueOnce(Response.json({ ...VIEW, ...changes }));
    render(
        <QueryClientProvider client={new QueryClient()}>
            <OrderMessages data={{ id: 'order_1' } as AdminOrder} />
        </QueryClientProvider>,
    );
}

async function openNote(): Promise<HTMLElement> {
    fireEvent.click(await screen.findByRole('button', { name: 'note.open' }));
    return screen.findByLabelText('note.label');
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', ask);
});

describe('the messages of an order', () => {
    it('shows what was sent and with which result', async () => {
        show();
        expect(await screen.findByText('Afhaalbevestiging')).toBeTruthy();
        expect(screen.getByText('results.sent')).toBeTruthy();
        expect(screen.getByText('results.noAddress')).toBeTruthy();
    });

    it('says that nothing was sent yet', async () => {
        show({ sent: [] });
        expect(await screen.findByText('none')).toBeTruthy();
    });

    it('sends a note once and shows the new list', async () => {
        show();
        const field = await openNote();
        fireEvent.change(field, { target: { value: ' Tot straks! ' } });
        ask.mockResolvedValueOnce(Response.json({ ...VIEW, sent: [] }));
        fireEvent.click(screen.getByRole('button', { name: 'note.send' }));
        await waitFor(() => expect(ask).toHaveBeenCalledTimes(2));
        const [address, request] = callOf(ask, 1);
        expect(address).toBe('/admin/shop/orders/order_1/messages');
        expect(readBody(request)).toEqual({
            key: expect.stringMatching(/^[\w-]{36}$/) as unknown,
            note: 'Tot straks!',
        });
        expect(await screen.findByText('none')).toBeTruthy();
    });

    it('keeps the key after a refusal, so nothing goes out twice', async () => {
        show();
        const field = await openNote();
        fireEvent.change(field, { target: { value: 'Tot straks!' } });
        ask.mockImplementation(async () => new Response(null, { status: 503 }));
        const button = screen.getByRole('button', { name: 'note.send' });
        fireEvent.click(button);
        await waitFor(() => expect(ask).toHaveBeenCalledTimes(2));
        await waitFor(() =>
            expect(button.hasAttribute('disabled')).toBe(false),
        );
        fireEvent.click(button);
        await waitFor(() => expect(ask).toHaveBeenCalledTimes(3));
        const [, first, second] = ask.mock.calls.map(
            ([, request]) => request.body,
        );
        expect(first).toBe(second);
    });

    it('warns for a note that is too long for an SMS', async () => {
        show({ noteWay: MessageChannel.Sms });
        const field = await openNote();
        fireEvent.change(field, { target: { value: 'Tot straks!' } });
        expect(screen.queryByText('note.tooLong')).toBeNull();
        fireEvent.change(field, { target: { value: 'lang '.repeat(100) } });
        expect(screen.getByText('note.tooLong')).toBeTruthy();
    });

    it('does not warn for the same note by mail', async () => {
        show();
        const field = await openNote();
        fireEvent.change(field, { target: { value: 'lang '.repeat(100) } });
        expect(screen.queryByText('note.tooLong')).toBeNull();
    });

    it('says to call when nothing can reach the customer', async () => {
        show({ noteWay: null });
        fireEvent.click(
            await screen.findByRole('button', { name: 'note.open' }),
        );
        expect(await screen.findByText('nobody')).toBeTruthy();
    });
});
