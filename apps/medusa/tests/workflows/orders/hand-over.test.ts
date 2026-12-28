import { describe, expect, it, vi } from 'vitest';

import { chooseDelivery, DeliveryWay } from '~/workflows/orders/hand-over';

vi.mock('~/workflows/orders/whole-order', () => ({
    withMoneyFirst: (_orderId: string, steps: () => unknown) => steps(),
    withWholeOrder: (_orderId: string, steps: () => unknown) => steps(),
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlert: vi.fn(),
    raiseAlertAlone: vi.fn(),
}));
vi.mock('~/workflows/messages/queue-message', () => ({
    MESSAGE_OFF: 'off',
    queueMessage: vi.fn(() => ({ config: vi.fn() })),
}));

const NOW = new Date('2027-01-09T17:00:00Z');
const open = { canceled_at: null, delivered_at: null, id: 'ful_open' };
const cancelled = { canceled_at: NOW, delivered_at: null, id: 'ful_old' };
const items = (delivered: number) => [
    { detail: { delivered_quantity: delivered } },
];

describe('chooseDelivery', () => {
    it('delivers the order the first time', () => {
        expect(
            chooseDelivery({
                fulfillments: [undefined, cancelled, open],
                items: items(0),
            }),
        ).toEqual({ delivery: DeliveryWay.Order, fulfillmentId: 'ful_open' });
    });

    it('delivers only the fulfilment after a step was put back (42)', () => {
        expect(
            chooseDelivery({ fulfillments: [open], items: items(2) }),
        ).toMatchObject({ delivery: DeliveryWay.OnlyFulfillment });
    });

    it('leaves a delivered fulfilment as it is', () => {
        expect(
            chooseDelivery({
                fulfillments: [{ ...open, delivered_at: NOW }],
                items: items(2),
            }),
        ).toMatchObject({ delivery: DeliveryWay.Done });
    });

    it('finds nothing when every fulfilment is cancelled', () => {
        expect(
            chooseDelivery({ fulfillments: [cancelled], items: items(0) }),
        ).toBeNull();
    });
});
