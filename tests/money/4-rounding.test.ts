import { handOver } from '@minomarkt/medusa/src/workflows/orders/hand-over';
import { makeReady } from '@minomarkt/medusa/src/workflows/orders/make-ready';
import { startPreparing } from '@minomarkt/medusa/src/workflows/orders/start-preparing';
import {
    ledgerRowOf,
    readRows,
    standingRows,
} from '@minomarkt/medusa/src/workflows/place/write-amount-rows';
import { previewRefund } from '@minomarkt/medusa/src/workflows/refunds/preview-refund';
import { refundOrder } from '@minomarkt/medusa/src/workflows/refunds/refund-order';
import { readOrder } from '@minomarkt/medusa/src/workflows/staff-orders/read/read-order';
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

import {
    cartOf,
    EXAMPLE_CARTS,
    EXAMPLE_ORDERS,
    expectedRates,
} from '@minomarkt/money/tests/carts/index.ts';
import {
    type ExampleChange,
    type ExampleItem,
    ExampleKind,
    type ExampleLine,
    type ExampleRefund,
    type ExpectedRow,
} from '@minomarkt/money/tests/carts/schema.ts';
import { askedBy } from '../integration/money/invented-order.ts';
import { changeDishes } from './change.ts';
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
const changes = EXAMPLE_ORDERS.filter(
    (order) => order.kind === ExampleKind.Change,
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
            leftOut.has(row.sourceId)
                ? []
                : [
                      {
                          kind,
                          part: row.part,
                          vatRate: row.vatRate,
                          ...columnsOf(row),
                      },
                  ],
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
    if (!pickedUp) {
        return placePaid(order);
    }
    const { orderId } = await examples.place(cartOf(order), WayToPay.Cash);
    await pickUp(orderId);
    return orderId;
}

async function placePaid(order: number): Promise<string> {
    const { orderId } = await examples.place(cartOf(order), WayToPay.Online);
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

async function refundEarlier(
    orderId: string,
    { after }: Pick<ExampleRefund, 'after'>,
): Promise<void> {
    for (const number of after) {
        const earlier = refunds.find((one) => one.number === number);
        if (!earlier) {
            throw new Error(`No example refund ${number}.`);
        }
        await refundExample(orderId, earlier);
    }
}

function linesOf(items: readonly ExampleItem[]): ExampleLine[] {
    return items.flatMap((item) =>
        'package' in item ? item.copies.flat() : [item],
    );
}

async function changeExample(orderId: string, { items, order }: ExampleChange) {
    const cart = cartOf(order);
    const before = linesOf(cart.items);
    const now = linesOf(items);
    const { lines } = await readOrder(shop.scope, orderId);
    return changeDishes(shop, owner, orderId, {
        lines: before.map(({ dish }, place) => ({
            lineId: lines[place]?.id ?? '',
            pieces: now.find((line) => line.dish === dish)?.pieces ?? 0,
        })),
        newDishes: await Promise.all(
            now
                .filter(
                    ({ dish }) => !before.some((line) => line.dish === dish),
                )
                .map((line) => examples.dishOrder(cart, line)),
        ),
    });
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
            await refundEarlier(orderId, refund);
            const known = new Set(await refundSources(orderId));
            const preview = await refundExample(orderId, refund);
            expect(preview.pointsTakenOff).toBe(refund.expected.pointsTakenOff);
            expect(preview.pointsGivenBack).toBe(
                refund.expected.pointsGivenBack,
            );
            expect(await rowsOf(orderId, AmountRowKind.Refund, known)).toEqual(
                refund.expected.rows,
            );
            await shop.checkMoney(orderId);
        },
        LONG_TEST,
    );

    it.each(changes)(
        'change $number: $proves',
        async (change) => {
            const { amounts, differenceCents, rows } = change.expected;
            const orderId = await placePaid(change.order);
            await refundEarlier(orderId, change);
            const before = await shop.checkMoney(orderId);
            const preview = await changeExample(orderId, change);
            expect(preview.differenceCents).toBe(differenceCents);
            expect(
                preview.new.lines
                    .filter(({ part }) => part === AmountPart.Goods)
                    .map(columnsOf),
            ).toEqual(amounts.lines);
            const { amounts: saved } = await readOrder(shop.scope, orderId);
            expect(saved.total.netCents).toBe(amounts.totalCents);
            expect(preview.new.pointsEarned).toBe(amounts.pointsEarned);
            expect(await rowsOf(orderId, AmountRowKind.Change)).toEqual(rows);
            expect(await shop.checkMoney(orderId)).toMatchObject({
                backCents: before.backCents + Math.max(0, -differenceCents),
                openCents: Math.max(0, differenceCents),
            });
        },
        LONG_TEST,
    );
});
