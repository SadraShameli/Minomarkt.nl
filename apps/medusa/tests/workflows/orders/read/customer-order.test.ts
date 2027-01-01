import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { momentOf } from '@minomarkt/shared/dates';
import { Settings } from '@minomarkt/shared/settings/groups';
import { OrderView } from '@minomarkt/shared/shapes/order';
import { Locale } from '@minomarkt/shared/values/locale';
import {
    BookingState,
    OrderState,
    PaymentState,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DISH_MODULE } from '~/modules/dish/index';
import { DOCUMENTS_MODULE } from '~/modules/documents/index';
import { LEDGER_MODULE } from '~/modules/ledger/index';
import { ORDERS_MODULE } from '~/modules/orders/index';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import { POINTS_MODULE } from '~/modules/points/index';
import { STAFF_MODULE } from '~/modules/staff/index';
import {
    readCustomerOrder,
    readCustomerOrders,
} from '~/workflows/orders/read/customer-order';

const { money, readRefusalToTakeAgain, refusalOfWelcome } = vi.hoisted(() => {
    const money: { current: Record<string, unknown> } = { current: {} };
    return {
        money,
        readRefusalToTakeAgain: vi.fn(),
        refusalOfWelcome: vi.fn(),
    };
});

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async (group: SettingGroup) => Settings[group].parse({}),
}));
vi.mock('~/workflows/menu/line-allergens', () => ({
    lineAllergens: async (_scope: unknown, lines: unknown[]) =>
        lines.map(() => ({ allergens: [] })),
}));
vi.mock('~/workflows/staff-orders/read/order-money', async (original) => ({
    ...(await original<object>()),
    moneyForStaff: () => money.current,
}));
vi.mock('~/workflows/checkout/order-possibilities', async (original) => ({
    ...(await original<object>()),
    readRefusalToTakeAgain,
    refusalOfWelcome,
}));

const DAY = '2027-01-09';
const PLACED = momentOf(DAY, '17:00');
const STARTS = momentOf(DAY, '18:00');
const ENDS = momentOf(DAY, '18:15');

const RECORD = {
    access_key: 'secret-key',
    email_key: null,
    ended_at: null,
    hold_until: null,
    phone_key: null,
    picked_up_at: null,
    placed_at: PLACED,
    received_at: PLACED,
    state: OrderState.Received,
    visible_number: 1042,
    way_to_pay: WayToPay.Online,
};

const NOTHING_REFUNDED = {
    deposit_in_price_cents: 0,
    refunded_amount: 0,
    refunded_coupon_cents: 0,
    refunded_gross_cents: 0,
    refunded_net_cents: 0,
    refunded_package_cents: 0,
    refunded_points_cents: 0,
    refunded_vat_cents: 0,
};

const GOODS = {
    ...NOTHING_REFUNDED,
    amount: 2,
    choices: [],
    coupon_cents: 100,
    created_at: PLACED,
    gross_cents: 1100,
    line_item_id: 'line_1',
    name: 'Soep van toen',
    net_cents: 1000,
    package_cents: 0,
    part: 'goods',
    points_cents: 0,
    vat_cents: 83,
    vat_rate: 900,
};

const DEPOSIT = {
    ...GOODS,
    coupon_cents: 0,
    gross_cents: 30,
    net_cents: 30,
    part: 'deposit',
    vat_cents: 0,
    vat_rate: 0,
};

const ATTEMPT = {
    amount_cents: 1030,
    attempt: 1,
    created_at: PLACED,
    id: 'molpay_1',
    made_at: PLACED,
    method: 'ideal',
    outcome: 'booked',
    paid_at: momentOf(DAY, '17:01'),
    pay_address: 'https://pay.example.test/1',
    state: PaymentState.Paid,
};

const BOOKING = {
    ends_at: ENDS,
    over_limit: false,
    person: null,
    starts_at: STARTS,
    state: BookingState.Active,
};

const PRODUCT = {
    categories: [{ metadata: { kind: null } }],
    handle: 'soep',
    id: 'prod_1',
    images: [
        { id: 'img_2', metadata: null, rank: 1, url: '/later.jpg' },
        {
            id: 'img_1',
            metadata: { photo_id: 7 },
            rank: 0,
            url: '/soep.jpg',
        },
    ],
    metadata: { google_id: 55 },
    status: 'published',
    variants: [{ id: 'variant_1', sku: 'S1' }],
};

interface Shop {
    readonly attempts?: readonly object[];
    readonly booking?: object;
    readonly cash?: readonly object[];
    readonly chargebacks?: readonly object[];
    readonly collector?: object | null;
    readonly customer?: object | null;
    readonly entries?: readonly object[];
    readonly moves?: readonly object[];
    readonly note?: string;
    readonly product?: object | null;
    readonly record?: object;
    readonly refunds?: readonly object[];
    readonly rows?: readonly object[];
}

function orderOfMedusa(
    { collector = null, customer = null }: Shop,
    id: string,
) {
    return {
        customer,
        email: 'sam@example.test',
        id,
        promotions: [{ code: 'TEST', id: 'promo_1' }],
        items: [
            {
                id: 'deposit',
                metadata: { kind: 'deposit' },
                product_id: 'prod_deposit',
            },
            {
                adjustments: [
                    { amount: 1, code: 'TEST' },
                    { amount: 0.5, code: null },
                ],
                id: 'line_1',
                metadata: { package: null, position: 0 },
                product_id: 'prod_1',
                variant_id: 'variant_1',
            },
        ],
        shipping_address: {
            first_name: 'Sam',
            last_name: null,
            metadata: collector === null ? null : { collector },
            phone: '0612345678',
        },
    };
}

function makeScope(...shops: readonly Shop[]): MedusaContainer {
    const placed = shops.map((shop, index) => ({
        ...shop,
        orderId: `order_${index + 1}`,
    }));
    const rowsOf = (rows: (shop: Shop) => readonly object[]) =>
        vi.fn(async () =>
            placed.flatMap((shop) =>
                rows(shop).map((row) => ({ order_id: shop.orderId, ...row })),
            ),
        );
    const { product = PRODUCT } = shops[0] ?? {};
    const parts: Record<string, unknown> = {
        [ContainerRegistrationKeys.QUERY]: {
            graph: vi.fn(async ({ entity }: { entity: string }) => ({
                data: {
                    order: placed.map((shop) =>
                        orderOfMedusa(shop, shop.orderId),
                    ),
                    product: product === null ? [] : [product],
                }[entity],
            })),
        },
        [DISH_MODULE]: {
            listDishDetails: vi.fn(async () => [
                { mail_note: 'Heet', packaged: null, product_id: 'prod_1' },
            ]),
        },
        [DOCUMENTS_MODULE]: {
            listDocuments: rowsOf(() => [
                {
                    id: 'doc_1',
                    kind: 'receipt',
                    made_on: PLACED,
                    number: '2027-1',
                },
            ]),
        },
        [LEDGER_MODULE]: { listAmountRows: rowsOf(() => []) },
        [ORDERS_MODULE]: {
            listOrderLineAmounts: rowsOf(({ rows = [GOODS, DEPOSIT] }) => rows),
            listOrderNotes: rowsOf(({ note = 'Zonder ui' }) => [
                { text: note },
            ]),
            listOrderRecords: rowsOf(({ record = {} }) => [
                { ...RECORD, ...record },
            ]),
        },
        [PAYMENTS_MODULE]: {
            listCashPayments: rowsOf(({ cash = [] }) => cash),
            listChargebacks: rowsOf(({ chargebacks = [] }) =>
                chargebacks.map((row) => ({
                    mollie_payment_id: ATTEMPT.id,
                    ...row,
                })),
            ),
            listMolliePayments: rowsOf(({ attempts = [ATTEMPT] }) => attempts),
            listRefundRecords: rowsOf(({ refunds = [] }) => refunds),
        },
        [PICKUP_MODULE]: {
            listPickupBookings: rowsOf(({ booking = {} }) => [
                { ...BOOKING, ...booking },
            ]),
        },
        [POINTS_MODULE]: {
            listPointsEntries: rowsOf(({ entries = [] }) =>
                entries.map((entry) => ({ customer_id: 'cus_1', ...entry })),
            ),
        },
        [STAFF_MODULE]: { listActionLogs: rowsOf(({ moves = [] }) => moves) },
    };
    return {
        resolve: (name: string) => parts[name],
    } as unknown as MedusaContainer;
}

function read(shop: Shop = {}) {
    return readCustomerOrder(makeScope(shop), 'order_1');
}

beforeEach(() => {
    readRefusalToTakeAgain.mockReset().mockResolvedValue(null);
    refusalOfWelcome.mockReset().mockResolvedValue(null);
    money.current = {
        chargedBackCents: 0,
        openCents: 0,
        owedCents: 0,
        owedDifferenceCents: 0,
        paidCents: 1030,
        payState: PayState.Paid,
        paymentsNewestFirst: [{ paidAt: ATTEMPT.paid_at }],
    };
});

describe('an order as its customer sees it', () => {
    it('fits the shape of the contract', async () => {
        const order = await read();
        const { address, againAddress, paidAt, ...view } = order;
        expect(OrderView.parse(view)).toEqual({ ...view, messagesBy: null });
        expect({ address, againAddress, paidAt }).toEqual({
            address: '/afrekenen/bestelling-ontvangen/1042/?code=secret-key',
            againAddress: '/account/opnieuw/?bestelling=1042&code=secret-key',
            paidAt: '2027-01-09T16:01:00.000Z',
        });
    });

    it('keeps name, price and amounts of the moment of ordering', async () => {
        const { amounts, lines } = await read();
        expect(lines).toHaveLength(1);
        expect(lines[0]).toMatchObject({
            address: 'soep',
            googleId: '55',
            mailNote: 'Heet',
            name: 'Soep van toen',
            photo: { address: '/soep.jpg', id: '7' },
            pieceCents: 550,
            pieces: 2,
            productNumber: 'S1',
        });
        expect(amounts).toMatchObject({
            coupons: [{ cents: 100, code: 'TEST', pieces: null }],
            depositCents: 30,
            goodsCents: 1100,
            total: { couponCents: 100, grossCents: 1130, netCents: 1030 },
        });
        expect(amounts.rates.map(({ part }) => part)).toEqual([
            'goods',
            'deposit',
        ]);
    });

    it('counts what was refunded on a dish that was removed (47)', async () => {
        const removed = {
            ...GOODS,
            amount: 0,
            coupon_cents: 0,
            gross_cents: 234,
            line_item_id: 'line_removed',
            net_cents: 234,
            refunded_gross_cents: 234,
            refunded_net_cents: 234,
            refunded_vat_cents: 19,
            vat_cents: 19,
        };
        const { amounts, lines, removedDishes } = await read({
            rows: [GOODS, DEPOSIT, removed],
        });
        expect(lines).toHaveLength(1);
        expect(removedDishes).toMatchObject([
            { id: 'line_removed', refunded: { netCents: 234 } },
        ]);
        expect(amounts.total.netCents).toBe(1030 + 234);
    });

    it.each([
        ['is gone', null],
        ['is a draft', { ...PRODUCT, status: 'draft' }],
    ])('gives no address when the dish %s', async (_name, product) => {
        const { lines } = await read({ product });
        expect(lines[0]).toMatchObject({
            address: null,
            name: 'Soep van toen',
        });
    });
});

describe('payments', () => {
    it('offers only links returning in the current language', async () => {
        const open = { ...ATTEMPT, state: PaymentState.Open };
        const scope = makeScope({
            attempts: [{ ...open, language: Locale.Persian }],
            record: { language: Locale.Dutch },
        });
        const readIn = (page: Locale) =>
            readCustomerOrder(scope, 'order_1', page);
        expect((await readIn(Locale.Dutch)).lastAttempt?.payAddress).toBeNull();
        expect((await readIn(Locale.Persian)).lastAttempt?.payAddress).toBe(
            open.pay_address,
        );
    });

    it('gives the page of Mollie only while it is open', async () => {
        const open = { ...ATTEMPT, attempt: 2, state: PaymentState.Open };
        const failed = { ...open, state: PaymentState.Failed };
        expect(
            (await read({ attempts: [ATTEMPT, open] })).lastAttempt,
        ).toMatchObject({ payAddress: ATTEMPT.pay_address, state: 'open' });
        expect(
            (await read({ attempts: [ATTEMPT, failed] })).lastAttempt,
        ).toMatchObject({ payAddress: null, state: 'failed' });
    });

    it('forgets an attempt from before paying in the shop', async () => {
        const record = {
            received_at: momentOf(DAY, '17:10'),
            way_to_pay: WayToPay.Cash,
        };
        const before = { ...ATTEMPT, outcome: 'none', state: 'canceled' };
        const after = { ...before, created_at: momentOf(DAY, '17:20') };
        expect(
            (await read({ attempts: [before], record })).lastAttempt,
        ).toBeNull();
        expect(
            (await read({ attempts: [after], record })).lastAttempt?.state,
        ).toBe('canceled');
    });

    it('knows a payment after the pickup time', async () => {
        const paid_at = momentOf(DAY, '18:05');
        const attempts = [{ ...ATTEMPT, paid_at }];
        const late = { received_at: momentOf(DAY, '18:06') };
        expect((await read({ attempts, record: late })).late).toBe('over');
        expect((await read({ attempts })).late).toBeNull();
    });

    it('knows a late payment for a full time', async () => {
        expect((await read({ booking: { over_limit: true } })).late).toBe(
            'full',
        );
        expect(
            (await read({ booking: { over_limit: true, person: 'user_1' } }))
                .late,
        ).toBeNull();
    });

    it('keeps money that was sent back apart from refunds', async () => {
        const refund = {
            amount_cents: 500,
            cash_payment_id: null,
            done_at: STARTS,
            failed_at: null,
            id: 'refrec_1',
            mollie_payment_id: 'molpay_1',
            purpose: 'order',
            requested_at: PLACED,
            state: 'done',
            way: 'online',
        };
        const second = { ...ATTEMPT, id: 'molpay_2', outcome: 'paid_back' };
        const order = await read({
            attempts: [ATTEMPT, second],
            refunds: [
                refund,
                {
                    ...refund,
                    amount_cents: 1030,
                    id: 'refrec_2',
                    mollie_payment_id: 'molpay_2',
                },
            ],
        });
        expect(order.refunds.map(({ id }) => id)).toEqual(['refrec_1']);
        expect(order).toMatchObject({
            returnedCents: 1030,
            returningCents: 0,
        });
    });

    it.each([
        ['at_mollie', 1030, 0],
        ['done', 1030, 0],
        ['requested', 0, 1030],
        ['waiting', 0, 1030],
        ['failed', 0, 1030],
        [null, 0, 1030],
    ])(
        'says a double payment is back only once Mollie took it, %s (N2)',
        async (state, returnedCents, returningCents) => {
            const second = {
                ...ATTEMPT,
                id: 'molpay_2',
                outcome: 'paid_back',
            };
            const refund = {
                amount_cents: 1030,
                cash_payment_id: null,
                done_at: null,
                failed_at: null,
                id: 'refrec_2',
                mollie_payment_id: 'molpay_2',
                purpose: 'order',
                requested_at: PLACED,
                state,
                way: 'online',
            };
            const order = await read({
                attempts: [ATTEMPT, second],
                refunds: state === null ? [] : [refund],
            });
            expect(order).toMatchObject({
                refunds: [],
                returnedCents,
                returningCents,
            });
        },
    );

    it('names the way an order to pay in the shop was paid (N1)', async () => {
        const record = { way_to_pay: WayToPay.Cash };
        const cash = [{ received_at: STARTS, taken_back_at: null }];
        const inShop = { method: null, way: WayToPay.Cash };
        expect(await read({ record })).toMatchObject({
            method: 'ideal',
            way: WayToPay.Online,
        });
        expect(await read({ attempts: [], cash, record })).toMatchObject(
            inShop,
        );
        expect(await read({ attempts: [], record })).toMatchObject(inShop);
    });

    it('shows a chargeback until it is reversed', async () => {
        const row = {
            amount_cents: 1030,
            charged_back_on: '2027-01-20',
            reversed_on: null,
        };
        expect((await read({ chargebacks: [row] })).chargeback).toEqual({
            amountCents: 1030,
            on: '2027-01-20',
        });
        expect(
            (await read({ chargebacks: [{ ...row, reversed_on: DAY }] }))
                .chargeback,
        ).toBeNull();
    });
});

describe('around the order', () => {
    it('gives points only with an account', async () => {
        const entries = [
            { kind: 'redeemed', points: -50, state: 'final' },
            { kind: 'restored', points: 50, state: 'final' },
            { kind: 'redeemed', points: -50, state: 'final' },
            { kind: 'earned', points: 12, state: 'pending' },
            { kind: 'earned', points: 9, state: 'void' },
        ];
        const customer = { has_account: true, id: 'cus_1' };
        expect(await read({ customer, entries })).toMatchObject({
            account: true,
            points: {
                earned: 0,
                expected: 12,
                givenBack: 0,
                spent: 50,
                takenOff: 0,
            },
        });
        expect(
            await read({ customer: { has_account: false, id: 'cus_2' } }),
        ).toMatchObject({ account: false, points: null });
    });

    it('names another collector of an old order', async () => {
        expect((await read()).collector).toBeNull();
        const collector = { name: 'Alex Voorbeeld', phone: '0600000021' };
        expect((await read({ collector })).collector).toEqual(collector);
    });

    it('says that the time was changed', async () => {
        expect((await read()).pickupChanged).toBe(false);
        expect(
            (await read({ moves: [{ subject: '1042' }] })).pickupChanged,
        ).toBe(true);
    });

    it('does not offer to pay with a welcome offer that was used', async () => {
        money.current = { ...money.current, openCents: 1030, paidCents: 0 };
        const reason = { code: 'coupon_used', values: { code: 'TEST' } };
        refusalOfWelcome.mockResolvedValue(reason);
        const { possible } = await read({
            record: {
                received_at: null,
                state: OrderState.WaitingForPayment,
            },
        });
        expect(possible.pay).toEqual({ possible: false, reason });
        expect(possible.cancel).toEqual({ possible: true });
    });

    it('asks only for an expired order whether it can be had', async () => {
        await read();
        expect(readRefusalToTakeAgain).not.toHaveBeenCalled();
        const reason = { code: 'time_invalid', values: {} };
        readRefusalToTakeAgain.mockResolvedValue(reason);
        money.current = { ...money.current, openCents: 1030, paidCents: 0 };
        const { possible } = await read({
            record: { received_at: null, state: OrderState.PaymentExpired },
        });
        expect(readRefusalToTakeAgain).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                coupons: [{ code: 'TEST', promotionId: 'promo_1' }],
                time: { endsAt: ENDS, startsAt: STARTS },
            }),
            expect.any(Date),
        );
        expect(possible.pay).toEqual({ possible: false, reason });
        expect(possible.change).toEqual({ possible: true });
    });
});

describe('many orders at once', () => {
    it('keeps the rows of every order apart', async () => {
        const mine = { has_account: true, id: 'cus_1' };
        const earned = { kind: 'earned', points: 12, state: 'final' };
        const scope = makeScope(
            { customer: mine, entries: [earned], note: 'Eerste' },
            {
                attempts: [{ ...ATTEMPT, id: 'molpay_2' }],
                chargebacks: [
                    {
                        amount_cents: 300,
                        charged_back_on: '2027-01-20',
                        mollie_payment_id: 'molpay_2',
                        reversed_on: null,
                    },
                ],
                customer: mine,
                entries: [{ ...earned, customer_id: 'cus_2', points: 500 }],
                moves: [{ subject: 'order_2' }],
                note: 'Tweede',
                record: { visible_number: 1043 },
            },
        );
        const orders = await readCustomerOrders(scope, ['order_2', 'order_1']);
        expect(orders).toMatchObject([
            {
                chargeback: { amountCents: 300 },
                note: 'Tweede',
                number: '1043',
                pickupChanged: true,
                points: { earned: 0 },
            },
            {
                chargeback: null,
                note: 'Eerste',
                number: '1042',
                pickupChanged: false,
                points: { earned: 12 },
            },
        ]);
    });

    it('asks as much for twenty as for one', async () => {
        const asked = async (many: number) => {
            const shops = Array.from({ length: many }, (_, index) => ({
                record: { visible_number: 1042 + index },
            }));
            const scope = makeScope(...shops);
            const ids = shops.map((_, index) => `order_${index + 1}`);
            expect(await readCustomerOrders(scope, ids)).toHaveLength(many);
            return [
                ContainerRegistrationKeys.QUERY,
                DISH_MODULE,
                DOCUMENTS_MODULE,
                LEDGER_MODULE,
                ORDERS_MODULE,
                PAYMENTS_MODULE,
                PICKUP_MODULE,
                STAFF_MODULE,
            ]
                .flatMap((name) => Object.values<object>(scope.resolve(name)))
                .map((list) => vi.mocked(list as () => void).mock.calls.length);
        };
        expect(await asked(20)).toEqual(await asked(1));
    });

    it('refuses to show an order that is not there', async () => {
        await expect(
            readCustomerOrders(makeScope({}), ['order_1', 'order_9']),
        ).rejects.toThrow('order_9');
        expect(await readCustomerOrders(makeScope(), [])).toEqual([]);
    });
});
