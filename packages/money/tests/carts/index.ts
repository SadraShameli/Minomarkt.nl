import {
    type AmountsInput,
    calculateAmounts,
    changeAmounts,
    type ChangedLine,
    type Discount,
    DiscountKind as MoneyDiscount,
    pointsAfterRefund,
    type PointsRules,
    readPointsRules,
    type RefundAmounts,
    refundAmounts,
    type SpentPoints,
} from '@minomarkt/money';
import type {
    AmountColumns,
    Amounts,
    LineAmounts,
    RateAmounts,
} from '@minomarkt/shared/shapes/amounts';
import { POINTS_DISCOUNT } from '@minomarkt/shared/shapes/cart';
import type { PackagePrice } from '@minomarkt/shared/shapes/catalogue';
import { RefundWhat } from '@minomarkt/shared/shapes/refund';
import type { RefundTarget } from '@minomarkt/shared/shapes/refund';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import {
    AmountPart,
    AmountRowKind,
    DepositMode,
    PointsExpiry,
} from '@minomarkt/shared/values/order';

import { couponCarts } from './coupons.ts';
import { depositCarts } from './deposit.ts';
import { CHOICES, DISHES, LOW_RATE, PACKAGES } from './dishes.ts';
import { limitCarts } from './limits.ts';
import { lineCarts } from './lines.ts';
import { packageCarts } from './packages.ts';
import { pointsCarts } from './points.ts';
import { orderExamples } from './refunds.ts';
import { DiscountKind, ExampleKind, Outcome } from './schema.ts';
import type {
    Basket,
    ChoiceKey,
    ExampleCart,
    ExampleChange,
    ExampleDiscount,
    ExampleItem,
    ExampleLine,
    ExamplePackage,
    ExampleRefund,
    ExpectedAmounts,
    ExpectedColumns,
    ExpectedRow,
} from './schema.ts';
import { welcomeCarts } from './welcome.ts';

export const EXAMPLE_CARTS: ExampleCart[] = [
    ...lineCarts,
    ...couponCarts,
    ...welcomeCarts,
    ...pointsCarts,
    ...packageCarts,
    ...depositCarts,
    ...limitCarts,
];

export const EXAMPLE_ORDERS = orderExamples;

export function choicesOf(line: ExampleLine): ChoiceKey[] {
    return line.choices ?? DISHES[line.dish].usualChoices;
}

type Copy =
    | { item: null; key: null; lines: ExampleLine[] }
    | { item: ExamplePackage; key: string; lines: ExampleLine[] };

function copiesOf(items: ExampleItem[]): Copy[] {
    let count = 0;
    return items.flatMap((item): Copy[] => {
        if ('dish' in item) {
            return [{ item: null, key: null, lines: [item] }];
        }
        return item.copies.map((lines) => {
            count += 1;
            return { item, key: `package-${count}`, lines };
        });
    });
}

function lineId(index: number): string {
    return `line-${index + 1}`;
}

function priceOf({ rule, value }: ExamplePackage): PackagePrice {
    switch (rule) {
        case PriceRule.Sum: {
            return { rule };
        }
        case PriceRule.Percent: {
            return { rule, percentHundredths: value };
        }
        case PriceRule.FixedDiscount: {
            return { rule, discountCents: value };
        }
        case PriceRule.FixedPrice: {
            return { rule, priceCents: value };
        }
    }
}

function toMoneyDiscount(
    discount: ExampleDiscount,
    lineIds: string[],
): Discount | SpentPoints {
    switch (discount.kind) {
        case DiscountKind.Points: {
            return {
                kind: POINTS_DISCOUNT,
                points: discount.points,
                isOnOrder: false,
            };
        }
        case DiscountKind.PerProduct: {
            return {
                kind: MoneyDiscount.PerProduct,
                code: discount.code,
                amountCents: discount.value,
                lineIds,
                maximumPieces: null,
            };
        }
        case DiscountKind.Percent: {
            return {
                kind: MoneyDiscount.Percent,
                code: discount.code,
                percentHundredths: discount.value,
                lineIds,
                maximumPieces: null,
            };
        }
        case DiscountKind.Amount: {
            return {
                kind: MoneyDiscount.Fixed,
                code: discount.code,
                amountCents: discount.value,
            };
        }
    }
}

function pointsRulesOf({ points }: Basket): PointsRules {
    return readPointsRules({
        ...points,
        enabled: true,
        expiry: PointsExpiry.Never,
        expiryDays: 365,
        reverseOnCancel: true,
    });
}

function toMoneyInput(basket: Basket, lowRate: number): AmountsInput {
    const copies = copiesOf(basket.items);
    const changes = new Map(
        basket.dishChanges.map((change) => [change.dish, change]),
    );
    const lines = copies
        .flatMap(({ key, lines }) => lines.map((line) => ({ key, line })))
        .map(({ key, line }, index) => {
            const dish = DISHES[line.dish];
            const change = changes.get(line.dish);
            return {
                lineId: lineId(index),
                dishId: line.dish,
                pieces: line.pieces,
                dishCents: change?.offerCents ?? dish.priceCents,
                choices: choicesOf(line).map((choice) => ({
                    priceCents:
                        change?.choicePrices.find(
                            (price) => price.choice === choice,
                        )?.priceCents ?? CHOICES[choice].priceCents,
                })),
                depositCents: dish.depositCents,
                vatRate: dish.vatRate === LOW_RATE ? lowRate : dish.vatRate,
                packageKey: key,
            };
        });
    return {
        lines,
        packages: copies.flatMap(({ item, key }) =>
            item === null
                ? []
                : [
                      {
                          key,
                          price: priceOf(item),
                          items: PACKAGES[item.package].map((content) => ({
                              dishId: content.dish,
                              pieces: content.pieces,
                          })),
                      },
                  ],
        ),
        discountsAsAdded: basket.discounts
            .filter(
                ({ kind, outcome }) =>
                    kind === DiscountKind.Points || outcome === Outcome.Counts,
            )
            .map((discount) =>
                toMoneyDiscount(
                    discount,
                    lines.map((line) => line.lineId),
                ),
            ),
        points: pointsRulesOf(basket),
        depositMode: basket.depositMode,
    };
}

function amountsOf(basket: Basket, lowRate: number = LOW_RATE): Amounts {
    return calculateAmounts(toMoneyInput(basket, lowRate));
}

function columnsOf(amounts: AmountColumns, sign: 1 | -1 = 1): ExpectedColumns {
    const signed = (cents: number) => (sign === 1 ? cents : 0 - cents);
    return {
        grossCents: signed(amounts.grossCents),
        packageCents: signed(amounts.packageCents),
        couponCents: signed(amounts.couponCents),
        pointsCents: signed(amounts.pointsCents),
        netCents: signed(amounts.netCents),
        vatCents: signed(amounts.vatCents),
    };
}

function byCode(first: { code: string }, second: { code: string }): number {
    return first.code.localeCompare(second.code);
}

export function inOneOrder(amounts: ExpectedAmounts): ExpectedAmounts {
    return {
        ...amounts,
        coupons: amounts.coupons.toSorted(byCode),
        vat: amounts.vat.toSorted((a, b) => a.vatRate - b.vatRate),
    };
}

function readAmounts(basket: Basket, amounts: Amounts): ExpectedAmounts {
    const lines = copiesOf(basket.items).flatMap((copy) => copy.lines);
    return inOneOrder({
        lines: lines.map((_, index) => {
            const line = amounts.lines.find(({ lineId: id, part }) => {
                return id === lineId(index) && part === AmountPart.Goods;
            });
            if (line === undefined) {
                throw new Error(`No amounts for ${lineId(index)}`);
            }
            return columnsOf(line);
        }),
        coupons: amounts.coupons.map(({ code, cents }) => ({ code, cents })),
        packageSavingsCents: copiesOf(basket.items).flatMap(({ key }) =>
            key === null
                ? []
                : [
                      amounts.packages.find((saving) => saving.key === key)
                          ?.savingCents ?? 0,
                  ],
        ),
        vat: amounts.rates
            .filter(({ part }) => part === AmountPart.Goods)
            .map(({ vatRate, vatCents }) => ({ vatRate, vatCents })),
        goodsCents: amounts.goodsCents,
        pointsCents: amounts.total.pointsCents,
        pointsSpent: amounts.pointsSpent,
        depositCents: amounts.depositCents,
        totalCents: amounts.total.netCents,
        pointsEarned: amounts.pointsEarned,
    });
}

export function newAmounts(basket: Basket, lowRate?: number): ExpectedAmounts {
    return readAmounts(basket, amountsOf(basket, lowRate));
}

function inRowOrder(rows: ExpectedRow[]): ExpectedRow[] {
    return rows.toSorted(
        (a, b) => b.part.localeCompare(a.part) || a.vatRate - b.vatRate,
    );
}

function rowsOf(
    kind: AmountRowKind,
    rates: RateAmounts[],
    sign: 1 | -1 = 1,
): ExpectedRow[] {
    return inRowOrder(
        rates.map((rate) => ({
            kind,
            part: rate.part,
            vatRate: rate.vatRate,
            ...columnsOf(rate, sign),
        })),
    );
}

export function newRows(
    kind: AmountRowKind,
    basket: Basket,
    lowRate?: number,
): ExpectedRow[] {
    return rowsOf(kind, amountsOf(basket, lowRate).rates);
}

export function expectedRates(
    basket: Basket,
    expected: ExpectedAmounts,
): ExpectedRow[] {
    const rows = new Map<number, ExpectedRow>();
    copiesOf(basket.items)
        .flatMap((copy) => copy.lines)
        .forEach(({ dish }, index) => {
            const { vatRate } = DISHES[dish];
            const line = expected.lines[index];
            if (line === undefined) {
                throw new Error(`No expected amounts for ${lineId(index)}`);
            }
            const row = rows.get(vatRate);
            rows.set(vatRate, {
                kind: AmountRowKind.Sale,
                part: AmountPart.Goods,
                vatRate,
                grossCents: (row?.grossCents ?? 0) + line.grossCents,
                packageCents: (row?.packageCents ?? 0) + line.packageCents,
                couponCents: (row?.couponCents ?? 0) + line.couponCents,
                pointsCents: (row?.pointsCents ?? 0) + line.pointsCents,
                netCents: (row?.netCents ?? 0) + line.netCents,
                vatCents: (row?.vatCents ?? 0) + line.vatCents,
            });
        });
    const isSeparate = basket.depositMode === DepositMode.Separate;
    const deposit: ExpectedRow = {
        kind: AmountRowKind.Sale,
        part: AmountPart.Deposit,
        vatRate: 0,
        grossCents: expected.depositCents,
        packageCents: 0,
        couponCents: 0,
        pointsCents: 0,
        netCents: expected.depositCents,
        vatCents: 0,
    };
    return inRowOrder([...rows.values(), ...(isSeparate ? [deposit] : [])]);
}

export function cartOf(number: number): ExampleCart {
    const cart = EXAMPLE_CARTS.find((example) => example.number === number);
    if (cart === undefined) {
        throw new Error(`No example cart ${number}`);
    }
    return cart;
}

const NOTHING_REFUNDED: AmountColumns = {
    grossCents: 0,
    packageCents: 0,
    couponCents: 0,
    pointsCents: 0,
    netCents: 0,
    baseCents: 0,
    vatCents: 0,
};

function plus(first: AmountColumns, second: AmountColumns): AmountColumns {
    return {
        grossCents: first.grossCents + second.grossCents,
        packageCents: first.packageCents + second.packageCents,
        couponCents: first.couponCents + second.couponCents,
        pointsCents: first.pointsCents + second.pointsCents,
        netCents: first.netCents + second.netCents,
        baseCents: first.baseCents + second.baseCents,
        vatCents: first.vatCents + second.vatCents,
    };
}

function orderedLines(
    basket: Basket,
    amounts: Amounts,
    refunded: LineAmounts[],
): ChangedLine[] {
    const { lines } = toMoneyInput(basket, LOW_RATE);
    return amounts.lines.map((line) => {
        const before = refunded.filter((part) => part.lineId === line.lineId);
        return {
            ...line,
            refundedPieces: before.reduce((sum, part) => sum + part.pieces, 0),
            refunded: before.reduce(plus, NOTHING_REFUNDED),
            refundedCoupons: line.coupons
                .map(({ code }) => ({
                    code,
                    cents: before
                        .flatMap(({ coupons }) => coupons)
                        .filter((coupon) => coupon.code === code)
                        .reduce((sum, { cents }) => sum + cents, 0),
                }))
                .filter(({ cents }) => cents > 0),
            dishId:
                lines.find(({ lineId: id }) => id === line.lineId)?.dishId ??
                line.lineId,
            packageKey:
                lines.find(({ lineId: id }) => id === line.lineId)
                    ?.packageKey ?? null,
        };
    });
}

function targetOf({ target }: ExampleRefund): RefundTarget {
    if (target.what !== RefundWhat.Lines) {
        return target;
    }
    return {
        what: target.what,
        lines: target.lines.map(({ line, pieces }) => ({
            lineId: lineId(line),
            pieces,
        })),
    };
}

function refundedBefore({
    after,
}: Pick<ExampleRefund, 'after'>): LineAmounts[] {
    return after.flatMap((number) => {
        const before = EXAMPLE_ORDERS.find((order) => order.number === number);
        if (before?.kind !== ExampleKind.Refund) {
            throw new Error(`No example refund ${number}`);
        }
        return answerOf(before).lines;
    });
}

function answerOf(refund: ExampleRefund): RefundAmounts {
    const cart = cartOf(refund.order);
    const amounts = amountsOf(cart);
    const refunded = refundedBefore(refund);
    return refundAmounts({
        lines: orderedLines(cart, amounts, refunded),
        target: targetOf(refund),
        owedCents: 0,
        paymentsNewestFirst: [
            {
                paymentId: 'payment-1',
                leftCents:
                    amounts.total.netCents -
                    refunded.reduce((sum, { netCents }) => sum + netCents, 0),
            },
        ],
    });
}

export function newRefund(refund: ExampleRefund): ExampleRefund['expected'] {
    const answer = answerOf(refund);
    const {
        pointsEarned: earned,
        pointsSpent,
        total,
    } = amountsOf(cartOf(refund.order));
    const beforeCents = refundedBefore(refund).reduce(
        (sum, { netCents }) => sum + netCents,
        0,
    );
    const pointsAt = (refundedCents: number) =>
        pointsAfterRefund(
            { earned, spent: pointsSpent },
            total.netCents,
            refundedCents,
        );
    const before = pointsAt(beforeCents);
    const after = pointsAt(beforeCents + answer.amountCents);
    return {
        lines: answer.lines
            .filter(({ part }) => part === AmountPart.Goods)
            .map((line) => ({
                line: Number(line.lineId.replace('line-', '')) - 1,
                ...columnsOf(line, -1),
            }))
            .toSorted((a, b) => a.line - b.line),
        rows: rowsOf(AmountRowKind.Refund, answer.rates, -1),
        pointsTakenOff: before.earned - after.earned,
        pointsGivenBack: before.spent - after.spent,
    };
}

function linesOf(basket: Basket): ExampleLine[] {
    return copiesOf(basket.items).flatMap(({ lines }) => lines);
}

function idsAfterChange(before: Basket, after: Basket): Map<string, string> {
    const free = linesOf(after).map((line, index) => ({
        id: lineId(index),
        line,
    }));
    return new Map(
        linesOf(before).map((line, index) => {
            const place = free.findIndex(
                (one) =>
                    one.line.dish === line.dish &&
                    choicesOf(one.line).join(',') === choicesOf(line).join(','),
            );
            const [same] = place === -1 ? [] : free.splice(place, 1);
            return [lineId(index), same?.id ?? `removed-${index + 1}`];
        }),
    );
}

export function newChange(change: ExampleChange): ExampleChange['expected'] {
    const cart = cartOf(change.order);
    const changed = { ...cart, items: change.items };
    const before = amountsOf(cart);
    const newIds = idsAfterChange(cart, changed);
    const { amounts, rows, differenceCents } = changeAmounts({
        lines: orderedLines(cart, before, refundedBefore(change)).map(
            (line) => ({
                ...line,
                lineId: newIds.get(line.lineId) ?? line.lineId,
            }),
        ),
        packages: before.packages,
        newOrder: toMoneyInput(changed, LOW_RATE),
    });
    return {
        amounts: readAmounts(changed, amounts),
        rows: rowsOf(AmountRowKind.Change, rows),
        differenceCents,
    };
}
