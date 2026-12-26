import type { AmountColumns } from '@minomarkt/shared/shapes/amounts';
import { RefundWhat } from '@minomarkt/shared/shapes/refund';
import {
    AmountPart,
    AmountRowKind,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { handOver } from '../../apps/medusa/src/workflows/orders/hand-over.ts';
import { makeReady } from '../../apps/medusa/src/workflows/orders/make-ready.ts';
import { startPreparing } from '../../apps/medusa/src/workflows/orders/start-preparing.ts';
import {
    ledgerRowOf,
    readRows,
    standingRows,
} from '../../apps/medusa/src/workflows/place/write-amount-rows.ts';
import { previewRefund } from '../../apps/medusa/src/workflows/refunds/preview-refund.ts';
import { refundOrder } from '../../apps/medusa/src/workflows/refunds/refund-order.ts';
import { readOrder } from '../../apps/medusa/src/workflows/staff-orders/read/read-order.ts';
import {
    cartOf,
    EXAMPLE_CARTS,
    EXAMPLE_ORDERS,
    expectedRates,
} from '../carts/index.ts';
import {
    ExampleKind,
    type ExampleRefund,
    type ExpectedRow,
} from '../carts/schema.ts';
import { askedBy } from '../integration/money/invented-order.ts';
import { endsInAnOrder, ExampleShop } from './example-shop.ts';
import type { PretendMollie } from './mollie.ts';
import { startPretendMoneyShop } from './setup.ts';
import type { MoneyShop } from './shop.ts';
import { waitFor } from './together.ts';

const LONG_TEST = 120_000;

const carts = EXAMPLE_CARTS.filter(endsInAnOrder);
const refunds = EXAMPLE_ORDERS.filter(
    (order) => order.kind === ExampleKind.Refund,
);

let shop: MoneyShop<PretendMollie>;
let examples: ExampleShop;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;

function columnsOf(row: AmountColumns) {
    return {
        grossCents: row.grossCents,
        packageCents: row.packageCents,
        couponCents: row.couponCents,
        pointsCents: row.pointsCents,
        netCents: row.netCents,
        vatCents: row.vatCents,
    };
}

async function readRowsOf(orderId: string, kind: AmountRowKind) {
    const rows = standingRows(await readRows(shop.scope, orderId));
    return rows.map(ledgerRowOf).filter((row) => row.kind === kind);
}

async function refundSources(orderId: string): Promise<string[]> {
    const rows = await readRowsOf(orderId, AmountRowKind.Refund);
    return rows.map(({ sourceId }) => sourceId);
}

async function rowsOf(
    orderId: string,
    kind: AmountRowKind,
    leftOut: ReadonlySet<string> = new Set(),
): Promise<ExpectedRow[]> {
    const rows = await readRowsOf(orderId, kind);
    return rows
        .flatMap((row) =>
            !leftOut.has(row.sourceId)
                ? [
                      {
                          kind,
                          part: row.part,
                          vatRate: row.vatRate,
                          ...columnsOf(row),
                      },
                  ]
                : [],
        )
        .toSorted(
            (a, b) => b.part.localeCompare(a.part) || a.vatRate - b.vatRate,
        );
}

async function pickUp(orderId: string): Promise<void> {
    const step = () => ({ ...askedBy(owner), orderId });
    await startPreparing(shop.scope).run({ input: step() });
    await makeReady(shop.scope).run({ input: step() });
    await handOver(shop.scope, step());
}

async function placeForRefund({
    order,
    pickedUp,
}: ExampleRefund): Promise<string> {
    const { orderId } = await examples.place(
        cartOf(order),
        pickedUp ? WayToPay.Cash : WayToPay.Online,
    );
    if (pickedUp) {
        await pickUp(orderId);
        return orderId;
    }
    await shop.pay(orderId);
    await waitFor(
        'The received order',
        () => shop.readState(orderId),
        (state) => state === OrderState.Received,
    );
    return orderId;
}

async function refundExample(
    orderId: string,
    { target }: ExampleRefund,
): Promise<Awaited<ReturnType<typeof previewRefund>>> {
    const { lines } = await readOrder(shop.scope, orderId);
    const asked =
        target.what === RefundWhat.Lines
            ? {
                  lines: target.lines.map(({ line, pieces }) => ({
                      lineId: lines[line]?.id ?? '',
                      pieces,
                  })),
                  what: target.what,
              }
            : target;
    const preview = await previewRefund(shop.scope, {
        orderId,
        target: asked,
    });
    await refundOrder(shop.scope, {
        ...askedBy(owner),
        orderId,
        previewKey: preview.key,
        reason: 'Verzonnen',
        stock: [],
        target: asked,
    });
    return preview;
}

beforeAll(async () => {
    shop = await startPretendMoneyShop();
    examples = new ExampleShop(shop);
    owner = await shop.newStaff(Role.Owner);
});

afterAll(() => shop.stop());

describe('money check 4: rounding and VAT of a real order', () => {
    it.each(carts)(
        'cart $number: $proves',
        async (cart) => {
            const { codes, orderId } = await examples.place(cart);
            const { amounts, lines } = await readOrder(shop.scope, orderId);
            expect(
                lines.map((line) => {
                    const goods = line.amounts.find(
                        ({ part }) => part === AmountPart.Goods,
                    );
                    return goods && columnsOf(goods);
                }),
            ).toEqual(cart.expected.lines);
            expect(amounts.total.netCents).toBe(cart.expected.totalCents);
            expect(amounts.depositCents).toBe(cart.expected.depositCents);
            expect(amounts.pointsSpent).toBe(cart.expected.pointsSpent);
            expect(amounts.pointsEarned).toBe(cart.expected.pointsEarned);
            expect(
                cart.expected.coupons.map(
                    ({ code }) =>
                        amounts.coupons.find(
                            (coupon) => coupon.code === codes.get(code),
                        )?.cents ?? 0,
                ),
            ).toEqual(cart.expected.coupons.map(({ cents }) => cents));
            expect(await rowsOf(orderId, AmountRowKind.Sale)).toEqual(
                expectedRates(cart, cart.expected),
            );
            expect((await shop.checkMoney(orderId)).openCents).toBe(
                cart.expected.totalCents,
            );
        },
        LONG_TEST,
    );

    it.each(refunds)(
        'refund $number: $proves',
        async (refund) => {
            const orderId = await placeForRefund(refund);
            for (const number of refund.after) {
                const earlier = refunds.find((one) => one.number === number);
                if (!earlier) {
                    throw new Error(`No example refund ${number}.`);
                }
                await refundExample(orderId, earlier);
            }
            const known = new Set(await refundSources(orderId));
            const preview = await refundExample(orderId, refund);
            expect(preview.pointsTakenOff).toBe(refund.expected.pointsTakenOff);
            expect(preview.pointsGivenBack).toBe(
                refund.expected.pointsGivenBack,
            );
            expect(
                await rowsOf(orderId, AmountRowKind.Refund, known),
            ).toEqual(refund.expected.rows);
            await shop.checkMoney(orderId);
        },
        LONG_TEST,
    );
});
