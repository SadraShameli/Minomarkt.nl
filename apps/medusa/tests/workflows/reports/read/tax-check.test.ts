import type { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import {
    AmountPart,
    AmountRowKind,
    OrderState,
    PaymentOutcome,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    CheckedAmount,
    checkSources,
    isDifferent,
} from '~/workflows/reports/read/tax-check';
import { readMoneyRows } from '~/workflows/staff-orders/read/order-money';

import {
    idOf,
    type PretendOrder,
    type PretendRow,
    pretendShop,
    tablesOf,
} from './pretend-shop';

const { Change, Chargeback, ChargebackReversed, Refund, Reversed, Sale } =
    AmountRowKind;
const { Cost, CostVat, ChargedBack, Kept } = CheckedAmount;
const BANK = 'chargeb_1_0';
const RETURNED = '2027-01-20';

const PIZZA = {
    name: 'Pizza',
    pieces: 1,
    cents: 1090,
    vatCents: 90,
    vatRate: 900,
};
const WINE = {
    name: 'Wijn',
    pieces: 1,
    cents: 1210,
    vatCents: 210,
    vatRate: 2100,
};

function rowsOf(kind: AmountRowKind, sign: number): PretendRow[] {
    return [PIZZA, WINE].map((dish) => ({
        kind,
        cents: sign * dish.cents,
        source: BANK,
        vatCents: sign * dish.vatCents,
        vatRate: dish.vatRate,
    }));
}

function shareOf(
    place: number,
    vatRate: number,
    netCents: number,
    vatCents: number,
): LineAmounts {
    return {
        lineId: `line_1_${place}`,
        part: AmountPart.Goods,
        vatRate,
        pieces: 0,
        grossCents: netCents,
        packageCents: 0,
        couponCents: 0,
        pointsCents: 0,
        netCents,
        baseCents: netCents - vatCents,
        vatCents,
        coupons: [],
    };
}

const PIZZA_SHARE = shareOf(0, 900, 1090, 90);
const WINE_SHARE = shareOf(1, 2100, 1210, 210);
const SHARES = [PIZZA_SHARE, WINE_SHARE];
const SOLD = rowsOf(Sale, 1);
const TAKEN = [...SOLD, ...rowsOf(Chargeback, -1)];
const WITHOUT_WINE: PretendRow = {
    kind: Change,
    cents: -1210,
    source: BANK,
    vatCents: -210,
    vatRate: 2100,
};

const AT_BANK: PretendOrder = {
    number: 1,
    chargebacks: [{ cents: 2300, lines: SHARES }],
    dishes: [PIZZA, WINE],
    online: [{ cents: 2300 }],
    rows: TAKEN,
};
const CHEAPER: PretendOrder = { ...AT_BANK, dishes: [PIZZA] };
const GIVEN_BACK: PretendOrder = {
    ...CHEAPER,
    chargebacks: [{ cents: 2300, lines: SHARES, reversedOn: RETURNED }],
    rows: [...TAKEN, ...rowsOf(ChargebackReversed, 1), WITHOUT_WINE],
};

function payingBack(state: RefundState): PretendOrder {
    return {
        ...GIVEN_BACK,
        refunds: [{ cents: 1210, purpose: RefundPurpose.Difference, state }],
    };
}

async function faultsOf(order: PretendOrder): Promise<CheckedAmount[]> {
    const id = idOf(order.number);
    const moneyOf = await readMoneyRows(pretendShop(tablesOf([order])), [id]);
    return checkSources(
        { order_id: id, state: order.state ?? OrderState.Received },
        moneyOf(id),
    )
        .filter(isDifferent)
        .map(({ what }) => what);
}

describe('checkSources with money at the bank', () => {
    it.each<[string, PretendOrder]>([
        ['has the money', AT_BANK],
        ['has the money of an order that became cheaper', CHEAPER],
        ['gave it back', GIVEN_BACK],
        [
            'gave it back and a refund is asked for',
            payingBack(RefundState.Requested),
        ],
        [
            'gave it back and the rest was refunded',
            payingBack(RefundState.Done),
        ],
    ])('is right in every state when the bank %s', async (_when, order) => {
        for (const state of [
            OrderState.Received,
            OrderState.PickedUp,
            OrderState.NotPickedUp,
            OrderState.Cancelled,
        ]) {
            await expect(faultsOf({ ...order, state })).resolves.toEqual([]);
        }
    });

    it('is right after the VAT changed while a part was at the bank', async () => {
        await expect(
            faultsOf({
                number: 1,
                chargebacks: [
                    { cents: 545, lines: [shareOf(0, 900, 545, 45)] },
                ],
                dishes: [{ ...PIZZA, vatCents: 99, vatRate: 1000 }],
                online: [{ cents: 1090 }],
                rows: [
                    { kind: Sale, cents: 1090, vatCents: 90 },
                    { kind: Chargeback, cents: -545, vatCents: -45 },
                    { kind: Reversed, cents: -545, vatCents: -45 },
                    { kind: Sale, cents: 545, vatCents: 49, vatRate: 1000 },
                ],
            }),
        ).resolves.toEqual([]);
    });

    it('is right with a refund that waits beside the chargeback', async () => {
        await expect(
            faultsOf({
                ...AT_BANK,
                chargebacks: [{ cents: 2300, lines: [WINE_SHARE] }],
                dishes: [
                    {
                        ...PIZZA,
                        refunded: 1,
                        refundedCents: 1090,
                        refundedVatCents: 90,
                    },
                    WINE,
                ],
                refunds: [
                    {
                        cents: 1090,
                        lines: [{ ...PIZZA_SHARE, pieces: 1 }],
                        state: RefundState.Waiting,
                    },
                ],
                rows: [
                    ...SOLD,
                    {
                        kind: Chargeback,
                        cents: -1210,
                        vatCents: -210,
                        vatRate: 2100,
                    },
                ],
            }),
        ).resolves.toEqual([]);
    });

    it('is right when the bank takes what was refunded before', async () => {
        const order: PretendOrder = {
            ...AT_BANK,
            chargebacks: [{ cents: 2300 }],
            dishes: [PIZZA, WINE].map((dish) => ({
                ...dish,
                refunded: 1,
                refundedCents: dish.cents,
                refundedVatCents: dish.vatCents,
            })),
            refunds: [{ cents: 2300 }],
            rows: [...SOLD, ...rowsOf(Refund, -1)],
        };
        await expect(faultsOf(order)).resolves.toEqual([]);
        await expect(
            faultsOf({ ...order, state: OrderState.Cancelled }),
        ).resolves.toEqual([]);
    });

    it('leaves out a payment that went back by itself', async () => {
        await expect(
            faultsOf({
                ...AT_BANK,
                chargebacks: [{ cents: 2300 }],
                online: [
                    { cents: 2300, outcome: PaymentOutcome.PaidBack },
                    { cents: 2300 },
                ],
                rows: SOLD,
            }),
        ).resolves.toEqual([]);
    });

    it.each<[string, PretendOrder, CheckedAmount[]]>([
        [
            'the rows of the bank are missing',
            { ...AT_BANK, rows: SOLD },
            [Cost, CostVat, ChargedBack],
        ],
        [
            'a chargeback was never booked',
            { ...AT_BANK, chargebacks: [{ cents: 2300 }], rows: SOLD },
            [ChargedBack],
        ],
        [
            'it was never booked for an order that nobody picked up',
            {
                ...AT_BANK,
                chargebacks: [{ cents: 2300 }],
                rows: SOLD,
                state: OrderState.NotPickedUp,
            },
            [Kept],
        ],
        [
            'a change was booked while the bank had the money',
            { ...CHEAPER, rows: [...TAKEN, WITHOUT_WINE] },
            [Cost, CostVat],
        ],
        [
            'the change is missing after the money came back',
            {
                ...GIVEN_BACK,
                rows: [...TAKEN, ...rowsOf(ChargebackReversed, 1)],
            },
            [Cost, CostVat],
        ],
    ])('finds the fault when %s', async (_fault, order, faults) => {
        await expect(faultsOf(order)).resolves.toEqual(faults);
    });
});
