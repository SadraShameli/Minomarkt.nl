import {
    callOf,
    type PretendFetch,
    readBody,
} from '@minomarkt/medusa/tests/admin/pretend-shop';
import { OrderState } from '@minomarkt/shared/values/order';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SeveralOrders } from '~/admin/components/orders/several-orders';

import { showInDashboard } from './pretend-dashboard';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, values: Record<string, string> = {}) =>
            [key, ...Object.values(values)].join(' '),
    }),
}));

const ask = vi.fn<PretendFetch>();
const onDone = vi.fn();
const scrollIntoView = vi.fn();
const CHOSEN = [
    { id: 'order_1', number: '1042', state: OrderState.Received },
    { id: 'order_2', number: '1043', state: OrderState.Received },
];

function cancelled(number: string, toCall: object | null) {
    return {
        leftCents: 0,
        number,
        orderId: `order_${number}`,
        outcome: 'cancelled',
        problem: null,
        toCall,
    };
}

async function cancel(answer: unknown): Promise<void> {
    ask.mockResolvedValueOnce(Response.json(answer));
    showInDashboard(<SeveralOrders chosen={CHOSEN} onDone={onDone} />);
    fireEvent.click(
        await screen.findByRole('button', { name: /several\.cancel/ }),
    );
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', ask);
    Element.prototype.scrollIntoView = scrollIntoView;
});

describe('several orders that are cancelled', () => {
    it('names who must be called, until the list is closed', async () => {
        await cancel([
            cancelled('1042', { name: 'Noor Voorbeeld', phone: '0612345678' }),
            cancelled('1043', null),
        ]);
        expect(readBody(callOf(ask, 0)[1])).toMatchObject({
            orders: [{ orderId: 'order_1' }, { orderId: 'order_2' }],
        });
        expect(screen.getByText('several.toCall:')).toBeTruthy();
        expect(scrollIntoView).toHaveBeenCalledOnce();
        expect(screen.getByText('Noor Voorbeeld')).toBeTruthy();
        expect(
            screen
                .getByRole('link', { name: '0612345678' })
                .getAttribute('href'),
        ).toBe('tel:0612345678');
        expect(screen.queryByText(/#1043/)).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'several.close' }));
        expect(screen.queryByText('several.toCall:')).toBeNull();
    });

    it('says nothing about calling when everybody gets a message', async () => {
        await cancel([cancelled('1042', null), cancelled('1043', null)]);
        expect(screen.queryByText('several.toCall:')).toBeNull();
    });
});
