import { captureError } from '@minomarkt/observability/logger';
import {
    AmountPart,
    OrderState,
    PaymentOutcome,
    PaymentState,
    PayMethod,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Channel, MeasuringChoice } from '@minomarkt/shared/values/people';
import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import googleAnalytics from '~/integrations/google-analytics';
import { sendOutsideCopy, SendResult } from '~/lib/outside-copy';
import {
    AdConsent,
    GoogleFault,
    OrderEvent,
    OrderEventName,
    throwFault,
} from '~/modules/google-analytics/schemas';

import {
    amountRow,
    hoursAgo,
    makeRecord,
    NOT_CHOSEN,
    NOW,
    ORDER,
    PretendOrder,
    YES,
} from './pretend-order';

vi.mock('@minomarkt/observability/logger', () => ({
    captureError: vi.fn(),
}));

const PLACED = `${ORDER}:${OrderEventName.OrderPlaced}`;
const PURCHASE = `${ORDER}:${OrderEventName.Purchase}`;
const service = OutsideCopyService.GoogleAnalytics;

let order: PretendOrder;

function send(subject = PLACED) {
    return sendOutsideCopy(order.scope, googleAnalytics, subject);
}

function sentEvent() {
    return OrderEvent.parse(order.track.mock.calls.at(-1)?.[0]);
}

beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    order = new PretendOrder();
});

afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
});

describe('an order that is placed', () => {
    it('is sent whole', async () => {
        order.amounts = [
            amountRow(),
            amountRow({ part: AmountPart.Deposit, net_cents: 50 }),
        ];
        expect(await send()).toBe(SendResult.Done);
        expect(sentEvent()).toEqual({
            event: 'order_placed',
            actor_id: '1234567890.1700000000',
            properties: {
                timestamp_micros: hoursAgo(1).getTime() * 1000,
                consent: {
                    ad_user_data: AdConsent.Denied,
                    ad_personalization: AdConsent.Denied,
                },
                params: {
                    transaction_id: '1042',
                    currency: 'EUR',
                    value: 22,
                    payment_type: 'mollie_wc_gateway_ideal',
                    items: [
                        {
                            item_id: '17',
                            item_name: 'Invented toast',
                            price: 11,
                            quantity: 2,
                        },
                    ],
                    engagement_time_msec: 1,
                    session_id: '1700000001',
                },
            },
        });
    });

    it('counts once, also when it waited for its payment', async () => {
        order.records = [
            makeRecord({
                state: OrderState.WaitingForPayment,
                received_at: null,
            }),
        ];
        await send();
        order.records = [makeRecord()];
        await send();
        expect(order.track).toHaveBeenCalledOnce();
        expect(order.copies).toMatchObject([
            { service, subject: PLACED, sent_at: NOW, error: null },
        ]);
    });

    it('gives the ad signals after a yes to marketing', async () => {
        order.records = [makeRecord({ measuring: YES })];
        await send();
        expect(sentEvent().properties.consent).toEqual({
            ad_user_data: AdConsent.Granted,
            ad_personalization: AdConsent.Granted,
        });
    });

    it('is paid with cash', async () => {
        order.records = [makeRecord({ way_to_pay: WayToPay.Cash })];
        await send();
        expect(sentEvent().properties.params.payment_type).toBe('cod');
    });

    it('is paid online after it was to be paid in the shop (N1)', async () => {
        order.records = [makeRecord({ way_to_pay: WayToPay.Cash })];
        order.payments = [
            {
                made_at: hoursAgo(1),
                method: PayMethod.Ideal,
                outcome: PaymentOutcome.Booked,
                paid_at: hoursAgo(1),
                state: PaymentState.Paid,
            },
        ];
        await send();
        expect(sentEvent().properties.params.payment_type).toBe(
            'mollie_wc_gateway_ideal',
        );
    });

    it('takes the way that was paid with, not the last attempt', async () => {
        order.payments = [
            { method: PayMethod.CreditCard, state: PaymentState.Failed },
            { method: PayMethod.Ideal, state: PaymentState.Paid },
        ];
        await send();
        expect(sentEvent().properties.params.payment_type).toBe(
            'mollie_wc_gateway_ideal',
        );
    });

    it('counts the booked wallet even after a double payment', async () => {
        order.payments = [
            {
                method: PayMethod.CreditCard,
                outcome: PaymentOutcome.PaidBack,
                state: PaymentState.Paid,
            },
            {
                method: PayMethod.GooglePay,
                outcome: PaymentOutcome.Booked,
                state: PaymentState.Paid,
            },
        ];
        await send();
        expect(sentEvent().properties.params.payment_type).toBe(
            'mollie_wc_gateway_googlepay',
        );
    });

    it('waits shortly for its payment to start', async () => {
        order.payments = [];
        order.records = [makeRecord({ placed_at: NOW })];
        await send();
        expect(order.track).not.toHaveBeenCalled();
        expect(order.copies).toEqual([]);

        order.records = [makeRecord()];
        await send();
        expect(sentEvent().properties.params).not.toHaveProperty(
            'payment_type',
        );
    });

    it.each([
        ['staff entered it', { channel: Channel.Dashboard }],
        [
            'statistics were refused',
            {
                measuring: {
                    statistics: MeasuringChoice.Refused,
                    marketing: true,
                },
            },
        ],
        ['its values are gone', { measuring: null }],
        [
            'the visitor has no number',
            { measuring: { ...NOT_CHOSEN, clientId: null } },
        ],
        ['it is too old', { placed_at: hoursAgo(73) }],
    ])('is never sent when %s', async (_, changes) => {
        order.records = [makeRecord(changes)];
        expect(await send()).toBe(SendResult.Done);
        expect(order.track).not.toHaveBeenCalled();
        expect(order.copies).toEqual([]);
    });
});

describe('an order that is picked up', () => {
    it('is a purchase at that moment, once', async () => {
        order.records = [
            makeRecord({
                state: OrderState.PickedUp,
                placed_at: hoursAgo(100),
                picked_up_at: hoursAgo(2),
            }),
        ];
        await send(PURCHASE);
        await send(PURCHASE);
        expect(order.track).toHaveBeenCalledOnce();
        expect(sentEvent()).toMatchObject({
            event: 'purchase',
            properties: { timestamp_micros: hoursAgo(2).getTime() * 1000 },
        });
    });

    it('is no purchase before that', async () => {
        await send(PURCHASE);
        expect(order.track).not.toHaveBeenCalled();
    });
});

describe('an event that Google does not take', () => {
    it('waits and is sent later', async () => {
        order.track.mockImplementationOnce(async () =>
            throwFault(GoogleFault.TryAgain, 'invented', 503),
        );
        expect(await send()).toBe(SendResult.Waiting);
        expect(order.copies).toMatchObject([{ attempts: 1, sent_at: null }]);
        expect(await send()).toBe(SendResult.Done);
        expect(order.copies).toMatchObject([{ error: null, sent_at: NOW }]);
    });

    it('is closed when the visitor refused meanwhile', async () => {
        order.track.mockImplementationOnce(async () =>
            throwFault(GoogleFault.TryAgain, 'invented'),
        );
        await send();
        order.records = [makeRecord({ measuring: null })];
        await send();
        expect(order.track).toHaveBeenCalledOnce();
        expect(order.copies).toMatchObject([
            { fingerprint: null, sent_at: NOW, error: null },
        ]);
    });

    it('goes to Sentry once and never again when it is wrong', async () => {
        order.track.mockImplementationOnce(async () =>
            throwFault(GoogleFault.Wrong, 'invented', 400),
        );
        await send();
        await send();
        expect(order.track).toHaveBeenCalledOnce();
        expect(captureError).toHaveBeenCalledOnce();
        expect(order.copies).toMatchObject([
            { fingerprint: null, sent_at: NOW },
        ]);
    });

    it('leaves no row while Google is not set up', async () => {
        order.track.mockImplementationOnce(async () =>
            throwFault(GoogleFault.Off, 'invented'),
        );
        expect(await send()).toBe(SendResult.Done);
        expect(order.copies).toEqual([]);
    });
});

describe('events that got lost', () => {
    it('are found by their moment, without the known ones', async () => {
        order.records = [
            makeRecord(),
            makeRecord({ order_id: 'order_2' }),
            makeRecord({ order_id: 'order_3', measuring: null }),
        ];
        order.copies.push({ service, subject: PLACED });
        const found = await googleAnalytics.findMissing?.(
            hoursAgo(200),
            order.scope,
        );
        expect(found).toEqual([
            'order_2:order_placed',
            `${ORDER}:purchase`,
            'order_2:purchase',
        ]);
        expect(order.recordFilters).toMatchObject({
            channel: Channel.Site,
            picked_up_at: { $gte: hoursAgo(72) },
        });
    });
});
