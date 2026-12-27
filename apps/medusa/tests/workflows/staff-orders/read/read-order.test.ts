import {
    at,
    inventBooking,
    inventCash,
    inventChargeback,
    inventFacts,
    inventLine,
    inventPayment,
    inventPoints,
    inventRecord,
    inventRefund,
    inventTerm,
    ORDER,
    SAM,
} from '@minomarkt/medusa/tests/workflows/staff-orders/invent-facts';
import { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    AmountPart,
    AmountRowKind,
    AttentionKind,
    LatePayment,
    OrderState,
    PaymentOutcome,
    PayState,
    PointsKind,
    PointsState,
    RefundPurpose,
    RefundState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { PointsCause } from '~/modules/points/service';
import { orderedLineOf } from '~/workflows/place/save-line-amounts';
import {
    ledgerRowOf,
    rowsToSellAgain,
} from '~/workflows/place/write-amount-rows';
import type { OrderFacts } from '~/workflows/staff-orders/read/order-facts';
import { assembleOrder } from '~/workflows/staff-orders/read/read-order';

type Ledger = OrderFacts['money']['ledger'][number];

function read(...given: Parameters<typeof inventFacts>): OrderForStaff {
    return OrderForStaff.parse(assembleOrder(inventFacts(...given)));
}

function kindsOf({ attention }: OrderForStaff): AttentionKind[] {
    return attention.map(({ kind }) => kind);
}

function ledgerRow(kind: AmountRowKind, netCents: number): Ledger {
    return {
        id: `amrow_${kind}`,
        order_id: ORDER,
        kind,
        source_id: kind,
        vat_rate: 900,
        part: AmountPart.Goods,
        gross_cents: netCents,
        package_cents: 0,
        coupon_cents: 0,
        points_cents: 0,
        net_cents: netCents,
        base_cents: netCents,
        vat_cents: 0,
        booked_on: '2027-01-09',
        tax_day: '2027-01-09',
        created_at: at('10:00'),
        updated_at: at('10:00'),
        deleted_at: null,
    };
}

const NOT_PAID = {
    ledger: [ledgerRow(AmountRowKind.Sale, 1090)],
    online: [],
};
const CASH = inventRecord({ way_to_pay: WayToPay.Cash });

describe('the dishes of an order', () => {
    it('shows an old order with a dish that is gone', () => {
        const order = read({
            allergens: new Map(),
            money: {
                lines: [
                    inventLine({
                        choices: [
                            {
                                choiceId: null,
                                groupId: null,
                                groupTitle: 'Brood',
                                label: 'Ja',
                                priceCents: 50,
                            },
                        ],
                    }),
                ],
            },
            products: new Map(),
        });
        expect(order.lines).toMatchObject([
            {
                address: null,
                choices: [{ label: 'Ja', priceCents: 50 }],
                dishId: null,
                name: 'Soep',
                pieceCents: 545,
                pieces: 2,
            },
        ]);
        expect(order.amounts.total.netCents).toBe(1090);
    });

    it('shows the deposit that is inside the price', () => {
        const { amounts } = read({
            money: { lines: [inventLine({ deposit_in_price_cents: 15 })] },
        });
        expect(amounts).toMatchObject({
            depositCents: 30,
            goodsCents: 1090,
            total: { netCents: 1090 },
        });
    });

    it('adds up two rates and keeps the deposit with its dish', () => {
        const { amounts, lines } = read({
            money: {
                lines: [
                    inventLine(),
                    inventLine({
                        id: 'ordline_beer',
                        line_item_id: 'line_beer',
                        name: 'Bier',
                        net_cents: 605,
                        vat_cents: 105,
                        vat_rate: 2100,
                    }),
                    inventLine({
                        id: 'ordline_deposit',
                        line_item_id: 'line_beer',
                        net_cents: 30,
                        part: AmountPart.Deposit,
                        vat_cents: 0,
                        vat_rate: 0,
                    }),
                ],
            },
        });
        expect(lines.map(({ name }) => name)).toEqual(['Soep', 'Bier']);
        expect(lines[1]?.amounts).toHaveLength(2);
        expect(amounts.rates).toMatchObject([
            { netCents: 1090, vatCents: 90, vatRate: 900 },
            { netCents: 605, vatCents: 105, vatRate: 2100 },
            { netCents: 30, part: AmountPart.Deposit, vatRate: 0 },
        ]);
        expect(amounts).toMatchObject({
            depositCents: 30,
            goodsCents: 1695,
            total: { netCents: 1725, vatCents: 195 },
        });
    });

    it('keeps package, coupon and the place in the cart', () => {
        const soup = inventFacts().order.items[0];
        if (!soup) {
            throw new Error('The invented order has a line.');
        }
        const { amounts, lines } = read({
            money: {
                lines: [
                    inventLine({
                        coupon_cents: 100,
                        gross_cents: 1390,
                        net_cents: 1090,
                        package_cents: 200,
                    }),
                    inventLine({
                        id: 'ordline_salad',
                        line_item_id: 'line_salad',
                        name: 'Salade',
                    }),
                ],
            },
            order: {
                ...inventFacts().order,
                items: [
                    {
                        ...soup,
                        adjustments: [
                            { amount: 1, code: 'WELKOM' },
                            { amount: 2, code: null },
                        ],
                        metadata: {
                            package: {
                                itemId: null,
                                items: null,
                                key: 'copy_one',
                                name: 'Lunchpakket',
                                packageId: null,
                                pieces: 1,
                                price: null,
                            },
                            position: 2,
                        },
                    },
                    { ...soup, id: 'line_salad', metadata: { position: 1 } },
                ],
            },
        });
        expect(lines.map(({ name }) => name)).toEqual(['Salade', 'Soep']);
        expect(lines[1]?.package?.name).toBe('Lunchpakket');
        expect(amounts.coupons).toEqual([
            { cents: 100, code: 'WELKOM', pieces: null },
        ]);
        expect(amounts.packages).toEqual([
            { key: 'copy_one', savingCents: 200 },
        ]);
    });

    it('counts what was refunded on a dish that was removed (47)', () => {
        const order = read({
            money: {
                lines: [
                    inventLine({ net_cents: 550, vat_cents: 45 }),
                    inventLine({
                        amount: 0,
                        id: 'ordline_dish',
                        line_item_id: 'line_dish',
                        net_cents: 234,
                        refunded_gross_cents: 234,
                        refunded_net_cents: 234,
                        refunded_vat_cents: 19,
                        vat_cents: 19,
                    }),
                ],
            },
        });
        expect(order.lines.map(({ id }) => id)).toEqual(['line_soup']);
        expect(order.amounts.total).toMatchObject({
            netCents: 784,
            vatCents: 64,
        });
    });

    it('marks the dish that holds an avoided allergen', () => {
        const gluten = inventTerm('gluten');
        const allergens = new Map([['line_soup', { allergens: [gluten] }]]);
        expect(
            read({ allergens, allergensToAvoid: [gluten] }).linesToAvoid,
        ).toEqual(['line_soup']);
        expect(
            read({ allergens, allergensToAvoid: [inventTerm('melk')] })
                .linesToAvoid,
        ).toEqual([]);
    });
});

describe('the person of an order', () => {
    it('shows a guest without points or allergens', () => {
        expect(read()).toMatchObject({
            allergensToAvoid: [],
            customerId: null,
            points: null,
        });
    });

    it('stays readable after a person was erased', () => {
        const order = read({
            order: {
                ...inventFacts().order,
                email: null,
                shipping_address: null,
            },
        });
        expect(order.contact).toEqual({
            email: null,
            firstName: '',
            lastName: '',
            phone: '',
        });
        expect(order.amounts.total.netCents).toBe(1090);
    });

    it('names who collects an old order', () => {
        const { order } = inventFacts();
        const collector = { name: 'Bo Verzonnen', phone: '+31600000079' };
        expect(read().collector).toBeNull();
        expect(
            read({
                order: {
                    ...order,
                    shipping_address: {
                        ...order.shipping_address,
                        metadata: { collector },
                    },
                },
            }).collector,
        ).toEqual(collector);
    });

    it('counts points that were spent, earned and given back', () => {
        expect(
            read({
                customerId: 'cus_invented',
                points: [
                    inventPoints(PointsKind.Redeemed, -100),
                    inventPoints(PointsKind.Restored, 40),
                    inventPoints(PointsKind.Earned, 20),
                    inventPoints(PointsKind.Earned, 20, PointsState.Void),
                    inventPoints(PointsKind.Reversed, -8),
                ],
            }).points,
        ).toEqual({
            earned: 20,
            expected: 0,
            givenBack: 40,
            spent: 100,
            takenOff: 8,
        });
        expect(
            read({
                customerId: 'cus_invented',
                points: [
                    inventPoints(PointsKind.Earned, 20, PointsState.Pending),
                ],
            }),
        ).toMatchObject({
            amounts: { pointsEarned: 20 },
            points: { earned: 0, expected: 20 },
        });
    });
});

describe('points that go back and forth', () => {
    const { Earned, Redeemed, Restored, Reversed } = PointsKind;

    it('counts once after a step was put back', () => {
        const points = [
            inventPoints(Earned, 20),
            inventPoints(
                Reversed,
                -20,
                PointsState.Final,
                PointsCause.StepBack,
            ),
            inventPoints(Earned, 20),
        ];
        expect(read({ points }).points).toMatchObject({
            earned: 20,
            takenOff: 0,
        });
        expect(read({ points: points.slice(0, 2) }).points).toMatchObject({
            earned: 0,
            takenOff: 0,
        });
    });

    it('counts once when a customer comes after all', () => {
        const points = [
            inventPoints(Redeemed, -100),
            inventPoints(Restored, 100),
            inventPoints(Redeemed, -100),
        ];
        expect(read({ points })).toMatchObject({
            amounts: { pointsSpent: 100 },
            points: { givenBack: 0, spent: 100 },
        });
        expect(read({ points: points.slice(0, 2) }).points).toMatchObject({
            givenBack: 100,
            spent: 100,
        });
    });
});

describe('the money of an order', () => {
    it.each([
        [OrderState.Received, 1090],
        [OrderState.Ready, 1090],
        [OrderState.WaitingForPayment, 0],
        [OrderState.Cancelled, 0],
    ])('%s: %i to collect', (state, cents) => {
        const record = inventRecord({ state, way_to_pay: WayToPay.Cash });
        expect(read({ money: NOT_PAID, record })).toMatchObject({
            openCents: 1090,
            payState: PayState.ToPay,
            toCollectCents: cents,
        });
    });

    it('says what to collect when a customer comes after all', () => {
        const record = inventRecord({
            state: OrderState.NotPickedUp,
            way_to_pay: WayToPay.Cash,
        });
        const ledger = [
            ledgerRow(AmountRowKind.Sale, 1090),
            ledgerRow(AmountRowKind.Reversed, -1090),
        ];
        expect(read({ money: { ledger, online: [] }, record })).toMatchObject({
            openCents: 0,
            toCollectCents: 1090,
        });
    });

    it.each([
        ['while the bank has the money', null, [], 500],
        [
            'after the bank gave more back than the order costs',
            '2027-01-20',
            [
                ledgerRow(AmountRowKind.ChargebackReversed, 2300),
                ledgerRow(AmountRowKind.Change, -1210),
            ],
            0,
        ],
    ])('collects what is sold again %s', (_when, reversedOn, rows, cents) => {
        const money = {
            chargebacks: [
                inventChargeback({
                    amount_cents: 2300,
                    reversed_on: reversedOn,
                }),
            ],
            ledger: [
                ledgerRow(AmountRowKind.Sale, 2300),
                ledgerRow(AmountRowKind.Chargeback, -2300),
                ledgerRow(AmountRowKind.Change, 500),
                ledgerRow(AmountRowKind.Reversed, -500),
                ...rows,
            ],
            lines: [inventLine({ net_cents: 1590 })],
            online: [inventPayment({ amount_cents: 2300 })],
        };
        const record = inventRecord({ state: OrderState.NotPickedUp });
        expect(read({ money, record }).toCollectCents).toBe(cents);
    });

    it('asks what is sold again after a later VAT correction', () => {
        const corrected = { source_id: 'refrec_one' };
        const ledger = [
            ledgerRow(AmountRowKind.Sale, 1090),
            ledgerRow(AmountRowKind.Refund, -300),
            ledgerRow(AmountRowKind.Reversed, -500),
            ledgerRow(AmountRowKind.RefundFailed, 300),
            { ...ledgerRow(AmountRowKind.Reversed, -300), ...corrected },
            { ...ledgerRow(AmountRowKind.Sale, 300), ...corrected },
        ];
        const online = [inventPayment({ amount_cents: 590 })];
        const record = inventRecord({ state: OrderState.NotPickedUp });
        expect(read({ money: { ledger, online }, record }).toCollectCents).toBe(
            500,
        );
        expect(rowsToSellAgain(ledger.map(ledgerRowOf))).toMatchObject([
            { netCents: 500 },
        ]);
    });

    it('counts cash that was taken back as still to receive', () => {
        const cash = [
            inventCash({
                taken_back_at: at('17:05'),
                taken_back_by: SAM.id,
            }),
        ];
        expect(
            read({ money: { ...NOT_PAID, cash }, record: CASH }),
        ).toMatchObject({
            cash: [{ takenBackAt: at('17:05').toISOString() }],
            toCollectCents: 1090,
        });
    });

    it('never counts the difference of a change as refunded', () => {
        const refunds = [inventRefund({ purpose: RefundPurpose.Difference })];
        expect(read({ money: { refunds } })).toMatchObject({
            leftToRefundCents: 545,
            payState: PayState.Paid,
            refunds: [{ ofReturnedPayment: false, purpose: 'difference' }],
        });
        expect(read({ money: { refunds: [inventRefund()] } }).payState).toBe(
            PayState.PartRefunded,
        );
    });

    it('keeps a payment that was sent back by itself apart', () => {
        const order = read({
            money: {
                online: [
                    inventPayment(),
                    inventPayment({
                        id: 'molpay_two',
                        outcome: PaymentOutcome.PaidBack,
                    }),
                ],
                refunds: [
                    inventRefund({
                        amount_cents: 1090,
                        mollie_payment_id: 'molpay_two',
                    }),
                ],
            },
        });
        expect(order).toMatchObject({
            leftToRefundCents: 1090,
            paidCents: 1090,
            payState: PayState.Paid,
            refunds: [{ ofReturnedPayment: true }],
        });
    });

    it.each([
        [RefundState.Requested, '12:00'],
        [RefundState.Waiting, '12:01'],
        [RefundState.AtMollie, '12:02'],
        [RefundState.Done, '12:03'],
    ])('gives the moment of a refund that is %s', (state, time) => {
        const { refunds } = read({
            money: { refunds: [inventRefund({ state })] },
        });
        expect(refunds[0]?.at).toBe(at(time).toISOString());
        expect(refunds[0]?.triedAgainAt).toBe(
            state === RefundState.Waiting ? at('13:01').toISOString() : null,
        );
    });
});

describe('what needs attention', () => {
    it('is nothing for a normal order', () => {
        expect(kindsOf(read())).toEqual([]);
    });

    it('is a payment after the pickup time', () => {
        const online = [inventPayment({ paid_at: at('17:30') })];
        const record = inventRecord({ received_at: at('17:31') });
        const order = read({ money: { online }, record });
        expect(order.late).toBe(LatePayment.Over);
        expect(kindsOf(order)).toEqual([AttentionKind.LatePayment]);
    });

    it('is not late when a cash order is paid online at the counter', () => {
        const order = read({
            alerts: [
                {
                    created_at: at('17:05'),
                    key: `alert:${AlertKind.PaidOnlineAfterAll}:${ORDER}:dashboard`,
                    kind: AlertKind.PaidOnlineAfterAll,
                    subject: `order:${ORDER}`,
                },
            ],
            money: { online: [inventPayment({ paid_at: at('17:05') })] },
            record: CASH,
        });
        expect(order.late).toBeNull();
        expect(kindsOf(order)).toEqual([AttentionKind.PaidOnlineAfterAll]);
    });

    it.each([
        [null, LatePayment.Full, AttentionKind.LatePayment],
        [SAM.id, null, AttentionKind.OverTheLimit],
    ])('is a full time, taken by %s', (person, late, kind) => {
        const booking = inventBooking({ over_limit: true, person });
        const order = read({ booking });
        expect(order.late).toBe(late);
        expect(kindsOf(order)).toEqual([kind]);
    });

    it('is a failed refund until it is tried again', () => {
        const failed = inventRefund({
            failed_at: at('12:05'),
            state: RefundState.Failed,
        });
        expect(read({ money: { refunds: [failed] } }).attention).toEqual([
            {
                amountCents: 545,
                kind: AttentionKind.RefundFailed,
                points: null,
            },
        ]);
        const again = inventRefund({ id: 'refrec_two', retry_of: failed.id });
        expect(kindsOf(read({ money: { refunds: [failed, again] } }))).toEqual(
            [],
        );
    });

    it.each([
        [0, [AttentionKind.RefundFailed]],
        [1090, []],
    ])(
        'is a failed refund as long as money is left, refunded %i',
        (refundedCents, kinds) => {
            const line = inventLine({ refunded_net_cents: refundedCents });
            const failed = inventRefund({
                failed_at: at('12:05'),
                lines: [orderedLineOf(line)],
                state: RefundState.Failed,
            });
            const order = read({ money: { lines: [line], refunds: [failed] } });
            expect(kindsOf(order)).toEqual(kinds);
        },
    );

    it('is no failed refund of a difference that nobody owes any more', () => {
        const failed = inventRefund({
            failed_at: at('12:05'),
            purpose: RefundPurpose.Difference,
            state: RefundState.Failed,
        });
        expect(kindsOf(read({ money: { refunds: [failed] } }))).toEqual([]);
    });

    it('is a waiting refund, a chargeback and money that is not booked', () => {
        const order = read({
            money: {
                chargebacks: [inventChargeback()],
                online: [
                    inventPayment(),
                    inventPayment({
                        id: 'molpay_two',
                        outcome: PaymentOutcome.Shown,
                    }),
                ],
                refunds: [inventRefund({ state: RefundState.Waiting })],
            },
        });
        expect(kindsOf(order)).toEqual([
            AttentionKind.PaymentNotBooked,
            AttentionKind.Chargeback,
            AttentionKind.RefundWaiting,
        ]);
        expect(order.payState).toBe(PayState.ChargedBack);
    });

    it('is a shortage and a second welcome offer', () => {
        const alert = (kind: AlertKind, subject: string, event = '') => ({
            created_at: at('10:05'),
            key: `alert:${kind}:${subject.split(':').at(-1)}${event && `:${event}`}:dashboard`,
            kind,
            subject,
        });
        expect(
            read({
                alerts: [
                    alert(AlertKind.PointsShort, `order:${ORDER}`, '30'),
                    alert(AlertKind.StockBelow, 'variant:variant_a', ORDER),
                    alert(AlertKind.WelcomeTwice, `order:${ORDER}`),
                ],
            }).attention,
        ).toEqual([
            {
                amountCents: null,
                kind: AttentionKind.PointsShort,
                points: 30,
            },
            {
                amountCents: null,
                kind: AttentionKind.StockShort,
                points: null,
            },
            {
                amountCents: null,
                kind: AttentionKind.WelcomeTwice,
                points: null,
            },
        ]);
    });

    it('is a customer to call, until staff wrote a note', () => {
        const alerts = [
            {
                created_at: at('16:00'),
                key: `alert:${AlertKind.SmsFailed}:${ORDER}:dashboard`,
                kind: AlertKind.SmsFailed,
                subject: `order:${ORDER}`,
            },
        ];
        const noteAt = (time: string) => ({
            created_at: at(time),
            deleted_at: null,
            from_customer: false,
            id: `ordnote_${time}`,
            order_id: ORDER,
            person: SAM.id,
            text: 'Gebeld',
            updated_at: at(time),
            visible_to_customer: false,
        });
        expect(kindsOf(read({ alerts, notes: [noteAt('15:00')] }))).toEqual([
            AttentionKind.CallCustomer,
        ]);
        expect(kindsOf(read({ alerts, notes: [noteAt('16:05')] }))).toEqual([]);
    });
});
