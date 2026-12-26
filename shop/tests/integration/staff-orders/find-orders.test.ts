import { Modules } from '@medusajs/framework/utils';
import {
    AmountPart,
    BookingState,
    OrderState,
    PaymentOutcome,
    PaymentState,
    PayMethod,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { personKeys } from '../../../apps/medusa/src/lib/person-key.ts';
import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../../apps/medusa/src/modules/payments/index.ts';
import type { PaymentsService } from '../../../apps/medusa/src/modules/payments/service.ts';
import { PICKUP_MODULE } from '../../../apps/medusa/src/modules/pickup/index.ts';
import type { PickupService } from '../../../apps/medusa/src/modules/pickup/service.ts';
import {
    findOrders,
    OrderQuestion,
} from '../../../apps/medusa/src/workflows/staff-orders/read/find-orders.ts';
import { readOrder } from '../../../apps/medusa/src/workflows/staff-orders/read/read-order.ts';
import { type StartedShop, startShop } from '../start.ts';

interface Invented {
    readonly dish: string;
    readonly email: string;
    readonly isPaid?: boolean;
    readonly name: readonly [string, string];
    readonly number: number;
    readonly phone: string;
    readonly placedAt: string;
    readonly startsAt: string;
    readonly state: OrderState;
}

const OLD = 312;
const PAID = 900_001;
const CASH = 900_002;

const ORDERS: readonly Invented[] = [
    {
        dish: 'Verdwenen stoofpot',
        email: 'noor@example.test',
        name: ['Noor', 'Verzonnen'],
        number: OLD,
        phone: '06 0000 0071',
        placedAt: '2026-05-01T10:00:00Z',
        startsAt: '2026-05-01T16:00:00Z',
        state: OrderState.PickedUp,
    },
    {
        dish: 'Soep 100% groente',
        email: 'sem@example.test',
        isPaid: true,
        name: ['Sem', 'Voorbeeld'],
        number: PAID,
        phone: '+31600000072',
        placedAt: '2027-01-08T23:30:00Z',
        startsAt: '2027-01-09T17:00:00Z',
        state: OrderState.Received,
    },
    {
        dish: 'Broodje',
        email: 'lot@example.test',
        name: ['Lot', 'Voorbeeld'],
        number: CASH,
        phone: '+31600000073',
        placedAt: '2027-01-09T09:00:00Z',
        startsAt: '2027-01-09T17:15:00Z',
        state: OrderState.Received,
    },
];

let shop: StartedShop;

async function place(given: Invented): Promise<void> {
    const { scope } = shop;
    const order = await scope.resolve(Modules.ORDER).createOrders({
        currency_code: 'eur',
        email: given.email,
        items: [{ quantity: 1, title: given.dish, unit_price: 5 }],
        shipping_address: {
            address_1: 'Verzonnenstraat 12',
            country_code: 'nl',
            first_name: given.name[0],
            last_name: given.name[1],
            phone: given.phone,
        },
    });
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const { emailKey, phoneKey } = personKeys(given);
    await orders.createOrderRecords({
        access_key: `invented-${given.number}`,
        channel: Channel.Site,
        email_key: emailKey,
        order_id: order.id,
        phone_key: phoneKey,
        placed_at: new Date(given.placedAt),
        state: given.state,
        visible_number: given.number,
        way_to_pay: given.isPaid ? WayToPay.Online : WayToPay.Cash,
    });
    await orders.createOrderLineAmounts({
        amount: 1,
        coupon_cents: 0,
        gross_cents: 500,
        line_item_id: order.items?.[0]?.id ?? '',
        name: given.dish,
        net_cents: 500,
        order_id: order.id,
        package_cents: 0,
        part: AmountPart.Goods,
        points_cents: 0,
        vat_cents: 41,
        vat_rate: 900,
    });
    const startsAt = new Date(given.startsAt);
    await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .createPickupBookings({
            day: given.startsAt.slice(0, 10),
            ends_at: new Date(startsAt.getTime() + 15 * 60_000),
            order_id: order.id,
            starts_at: startsAt,
            state: BookingState.Active,
        });
    if (given.isPaid) {
        await scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .createMolliePayments({
                amount_cents: 500,
                key: `mino-${given.number}`,
                method: PayMethod.Ideal,
                order_id: order.id,
                outcome: PaymentOutcome.Booked,
                paid_at: new Date(given.placedAt),
                state: PaymentState.Paid,
            });
    }
}

async function find(question: Record<string, unknown>): Promise<number[]> {
    const { orders } = await findOrders(
        shop.scope,
        OrderQuestion.parse(question),
    );
    return orders.map(({ number }) => Number(number));
}

beforeAll(async () => {
    shop = await startShop();
    for (const order of ORDERS) {
        await place(order);
    }
});

afterAll(() => shop.stop());

describe('findOrders', () => {
    it('shows all orders without a filter, newest first', async () => {
        expect(await find({})).toEqual([CASH, PAID, OLD]);
        expect(await find({ page: 2 })).toEqual([]);
    });

    it.each([
        ['the old number', { words: '312' }, [OLD]],
        ['the number with a sign', { words: `#${PAID}` }, [PAID]],
        ['a part of a name', { words: 'voorb' }, [CASH, PAID]],
        ['first and last name', { words: 'sem voorbeeld' }, [PAID]],
        ['an email', { words: 'LOT@example.test' }, [CASH]],
        ['a phone with 06', { words: '0600000072' }, [PAID]],
        ['a phone with +31', { words: '+31 6 00000071' }, [OLD]],
        ['a part of a phone', { words: '00073' }, [CASH]],
        ['one character', { words: 'q' }, []],
        ['one character of a name', { words: 'v' }, [CASH, PAID, OLD]],
        ['a dish', { dish: 'stoof' }, [OLD]],
        ['a sign of a pattern', { dish: '100%' }, [PAID]],
        ['the Dutch day of ordering', { orderedOn: '2027-01-09' }, [CASH, PAID]],
        ['a pickup day', { pickupDay: '2026-05-01' }, [OLD]],
        ['a pickup time', { pickupTime: '18:15' }, [CASH]],
        ['a state', { state: OrderState.PickedUp }, [OLD]],
        ['paid', { payState: PayState.Paid }, [PAID]],
        ['still to pay', { payState: PayState.ToPay }, [CASH, OLD]],
    ])('finds by %s', async (_name, question, numbers) => {
        expect(await find(question)).toEqual(numbers);
    });

    it.each([
        [{ dish: 'soep', words: 'voorbeeld' }, [PAID]],
        [{ payState: PayState.ToPay, pickupDay: '2027-01-09' }, [CASH]],
        [{ orderedOn: '2027-01-09', state: OrderState.Received, words: 'sem' }, [PAID]],
        [{ dish: 'soep', words: 'noor' }, []],
    ])('joins filters %#', async (question, numbers) => {
        expect(await find(question)).toEqual(numbers);
    });

    it('never matches the address of the shop', async () => {
        expect(await find({ words: 'Verzonnenstraat' })).toEqual([]);
    });
});

describe('readOrder', () => {
    it('reads the same order by number and by id', async () => {
        const byNumber = await readOrder(shop.scope, String(PAID));
        expect(byNumber).toMatchObject({
            contact: { firstName: 'Sem', phone: '+31600000072' },
            customerId: null,
            lines: [{ name: 'Soep 100% groente', pieces: 1 }],
            number: String(PAID),
            pickup: { day: '2027-01-09', end: '18:15', start: '18:00' },
        });
        expect(await readOrder(shop.scope, byNumber.id)).toEqual(byNumber);
    });
});
