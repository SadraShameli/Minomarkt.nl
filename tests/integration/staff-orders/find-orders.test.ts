import { Modules } from '@medusajs/framework/utils';
import { personKeys } from '@minomarkt/medusa/src/lib/person-key';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import {
    findOrders,
    OrderQuestion,
} from '@minomarkt/medusa/src/workflows/staff-orders/read/find-orders';
import {
    byContact,
    byDish,
    byPickup,
} from '@minomarkt/medusa/src/workflows/staff-orders/read/order-search';
import { readOrder } from '@minomarkt/medusa/src/workflows/staff-orders/read/read-order';
import {
    AmountPart,
    BookingState,
    OrderState,
    PaymentOutcome,
    PaymentState,
    PayMethod,
    PayState,
    RefundSource,
    RefundWay,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ANSWERS_THE_QUESTION, useOfIndex } from '../query-plan.ts';
import { type StartedShop, startShop } from '../start.ts';

const MANY_ORDERS = [
    `insert into "order_address" ("id", "first_name", "last_name")
    select 'ordaddr_' || n, md5(n::text), md5('a' || n)
    from generate_series(1, 5000) as n`,
    `insert into "order" (
        "id", "currency_code", "email", "shipping_address_id"
    )
    select 'order_' || n, 'eur', md5(n::text), 'ordaddr_' || n
    from generate_series(1, 5000) as n`,
    `select gin_clean_pending_list("indexrelid")
    from "pg_index" join "pg_class" on "pg_class"."oid" = "indexrelid"
    where "relname" in (
        'IDX_order_address_first_name_words',
        'IDX_order_address_last_name_words',
        'IDX_order_email_words'
    )`,
    'analyze "order_address"',
    'analyze "order"',
];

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
let nextNumber = 910_000;

async function place(given: Invented): Promise<string> {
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
    await scope.resolve<PickupService>(PICKUP_MODULE).createPickupBookings({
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
                method: PayMethod.Ideal,
                order_id: order.id,
                outcome: PaymentOutcome.Booked,
                paid_at: new Date(given.placedAt),
                state: PaymentState.Paid,
            });
    }
    return order.id;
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
        ['the number', { words: '312' }, [OLD]],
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
        [
            'the Dutch day of ordering',
            { orderedOn: '2027-01-09' },
            [CASH, PAID],
        ],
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
        [
            {
                orderedOn: '2027-01-09',
                state: OrderState.Received,
                words: 'sem',
            },
            [PAID],
        ],
        [{ dish: 'soep', words: 'noor' }, []],
    ])('joins filters %#', async (question, numbers) => {
        expect(await find(question)).toEqual(numbers);
    });

    it('never matches the address of the shop', async () => {
        expect(await find({ words: 'Verzonnenstraat' })).toEqual([]);
    });
});

describe('the state of payment', () => {
    it.each([
        ['nothing', [], PayState.ToPay],
        ['a refund on its way', [['waiting', 'order', 500]], PayState.Paid],
        ['a part back', [['done', 'order', 200]], PayState.PartRefunded],
        ['all back', [['at_mollie', 'order', 500]], PayState.Refunded],
        ['a refund that failed', [['failed', 'order', 500]], PayState.Paid],
        ['a difference back', [['done', 'difference', 100]], PayState.Paid],
        [
            'a difference and the rest back',
            [
                ['done', 'difference', 100],
                ['done', 'order', 400],
            ],
            PayState.Refunded,
        ],
        ['the bank took it back', 'chargeback', PayState.ChargedBack],
    ] as const)('is the same in the list for %s', async (what, back, state) => {
        nextNumber += 1;
        const number = nextNumber;
        const orderId = await place({
            dish: 'Betaalproef',
            email: `betaal-${number}@example.test`,
            isPaid: what !== 'nothing',
            name: ['Bo', 'Betaalproef'],
            number,
            phone: '+31600000099',
            placedAt: '2027-01-07T10:00:00Z',
            startsAt: '2027-01-07T17:00:00Z',
            state: OrderState.Received,
        });
        const payments = shop.scope.resolve<PaymentsService>(PAYMENTS_MODULE);
        const [payment] = await payments.listMolliePayments({
            order_id: orderId,
        });
        if (back === 'chargeback') {
            await payments.createChargebacks({
                amount_cents: 500,
                charged_back_on: '2027-01-08',
                mollie_id: `chb_${number}`,
                mollie_payment_id: payment?.id ?? '',
            });
        } else {
            for (const [place, [refund, purpose, cents]] of back.entries()) {
                await payments.createRefundRecords({
                    amount_cents: cents,
                    key: `refund-${number}-${place}`,
                    mollie_payment_id: payment?.id ?? '',
                    mollie_refund_id: `re_${number}_${place}`,
                    order_id: orderId,
                    purpose,
                    requested_at: new Date('2027-01-08T10:00:00Z'),
                    source: RefundSource.Staff,
                    state: refund,
                    way: RefundWay.Online,
                });
            }
        }
        const { orders } = await findOrders(
            shop.scope,
            OrderQuestion.parse({ words: String(number) }),
        );
        expect(orders[0]?.payState).toBe(state);
        for (const payState of Object.values(PayState)) {
            expect(await find({ payState, words: String(number) })).toEqual(
                payState === state ? [number] : [],
            );
        }
    });
});

describe('a search that finds much', () => {
    it('gives a page and the whole number', async () => {
        const { orders, total } = await findOrders(
            shop.scope,
            OrderQuestion.parse({ dish: 'betaalproef', page: 2 }),
        );
        expect(orders).toEqual([]);
        expect(total).toBeGreaterThan(0);
    });

    it.each([
        ['IDX_order_line_amount_name_words', byDish('stoofpot')],
        [
            'IDX_order_address_last_name_words',
            byContact('voorbeeld', null, []),
            MANY_ORDERS,
        ],
        [
            'IDX_order_email_words',
            byContact('voorbeeld', null, []),
            MANY_ORDERS,
        ],
        ['IDX_pickup_booking_start_time', byPickup(null, '18:15')],
    ])('can use %s', async (index, { sql, values }, rows?: string[]) => {
        const use = await useOfIndex(shop.scope, {
            bindings: values,
            index,
            query: `select 1 from "order_record" as "record" where ${sql}`,
            rows,
        });
        expect(use).toContain(index);
        expect(use).toMatch(ANSWERS_THE_QUESTION);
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
