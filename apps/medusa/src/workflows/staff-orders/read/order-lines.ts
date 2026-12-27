import { ProductStatus } from '@medusajs/framework/utils';
import { roundToCents, sumPerRate } from '@minomarkt/money';
import type {
    AmountColumns,
    Amounts,
    LineAmounts,
} from '@minomarkt/shared/shapes/amounts';
import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import { OrderedChoices } from '@minomarkt/shared/shapes/choices';
import type { OrderLine } from '@minomarkt/shared/shapes/order';
import { AmountPart } from '@minomarkt/shared/values/order';

import {
    type LineRow,
    orderedLineOf,
} from '~/workflows/place/save-line-amounts';
import { withCodes } from '~/workflows/refunds/coded-lines';

import type { MedusaOrder, OrderFacts, ProductOfLine } from './order-facts.ts';

type LineFacts = Pick<OrderFacts, 'allergens' | 'money' | 'order' | 'products'>;

type Item = MedusaOrder['items'][number];

export function choicesOf({
    choices,
}: Pick<LineRow, 'choices'>): OrderedChoices {
    return OrderedChoices.parse(choices ?? []);
}

export function addColumns(rows: readonly AmountColumns[]): AmountColumns {
    const total = (centsOf: (row: AmountColumns) => number): number =>
        rows.reduce((sum, row) => sum + centsOf(row), 0);
    return {
        grossCents: total(({ grossCents }) => grossCents),
        packageCents: total(({ packageCents }) => packageCents),
        couponCents: total(({ couponCents }) => couponCents),
        pointsCents: total(({ pointsCents }) => pointsCents),
        netCents: total(({ netCents }) => netCents),
        baseCents: total(({ baseCents }) => baseCents),
        vatCents: total(({ vatCents }) => vatCents),
    };
}

function couponsOf(item: Item | undefined): LineAmounts['coupons'] {
    return (item?.adjustments ?? []).flatMap(({ amount, code }) =>
        code ? [{ code, cents: roundToCents(amount) }] : [],
    );
}

function amountsOfRow(row: LineRow, item: Item | undefined): LineAmounts {
    const {
        refunded: _refunded,
        refundedPieces: _pieces,
        ...amounts
    } = orderedLineOf(row);
    return {
        ...amounts,
        coupons: row.part === AmountPart.Goods ? couponsOf(item) : [],
    };
}

function photoOf(product: ProductOfLine | undefined): Photo | null {
    const [first] = (product?.images ?? []).toSorted(
        (one, other) => one.rank - other.rank,
    );
    return first
        ? {
              id: first.metadata?.photo_id ?? first.id,
              address: first.url,
              alternativeText: '',
          }
        : null;
}

function itemsOf({ order }: LineFacts): ReadonlyMap<string, Item> {
    return new Map(order.items.map((item) => [item.id, item]));
}

export function orderLines(facts: LineFacts): OrderLine[] {
    const items = itemsOf(facts);
    const rows = facts.money.lines;
    return rows
        .filter(({ amount, part }) => part === AmountPart.Goods && amount > 0)
        .map((goods, place) => {
            const lineId = goods.line_item_id;
            const item = items.get(lineId);
            const product = facts.products.get(item?.product_id ?? '');
            const own = rows.filter((row) => row.line_item_id === lineId);
            const checked = facts.allergens.get(lineId);
            const line: OrderLine = {
                id: lineId,
                dishId: product?.id ?? null,
                googleId: product
                    ? (product.metadata?.google_id ?? product.id)
                    : null,
                address:
                    product?.status === ProductStatus.PUBLISHED
                        ? product.handle
                        : null,
                productNumber: item?.variant_sku ?? null,
                name: goods.name,
                photo: photoOf(product),
                pieces: goods.amount,
                choices: choicesOf(goods),
                package: item?.metadata?.package ?? null,
                allergens: checked?.allergens ?? [],
                allergensChecked: checked?.allergensChecked ?? false,
                mailNote: product?.dish_details?.mail_note ?? '',
                pieceCents: Math.round(goods.gross_cents / goods.amount),
                amounts: own.map((row) => amountsOfRow(row, item)),
                refundedPieces: goods.refunded_amount,
                refunded: addColumns(
                    own.map((row) => orderedLineOf(row).refunded),
                ),
            };
            return { line, position: item?.metadata?.position ?? place };
        })
        .toSorted((one, other) => one.position - other.position)
        .map(({ line }) => line);
}

export function amountsOfRemovedLines({
    money,
}: {
    readonly money: Pick<OrderFacts['money'], 'lines' | 'refunds'>;
}): LineAmounts[] {
    const removed = money.lines.filter(
        (row) =>
            row.gross_cents !== 0 &&
            !money.lines.some(
                ({ amount, line_item_id: lineId, part }) =>
                    lineId === row.line_item_id &&
                    part === AmountPart.Goods &&
                    amount > 0,
            ),
    );
    return withCodes(removed.map(orderedLineOf), new Map(), money.refunds).map(
        ({
            refunded: _refunded,
            refundedCoupons: _refundedCoupons,
            refundedPieces: _refundedPieces,
            ...line
        }) => line,
    );
}

function packagesOf(lines: readonly OrderLine[]): Amounts['packages'] {
    const savings = new Map<string, number>();
    for (const { amounts, package: copy } of lines) {
        if (copy) {
            savings.set(
                copy.key,
                (savings.get(copy.key) ?? 0) + addColumns(amounts).packageCents,
            );
        }
    }
    return [...savings].map(([key, savingCents]) => ({ key, savingCents }));
}

function couponTotals(amounts: readonly LineAmounts[]): Amounts['coupons'] {
    const totals = new Map<string, number>();
    for (const { cents, code } of amounts.flatMap(({ coupons }) => coupons)) {
        totals.set(code, (totals.get(code) ?? 0) + cents);
    }
    return [...totals].map(([code, cents]) => ({ code, cents, pieces: null }));
}

interface PointsToShow {
    readonly earned: number;
    readonly spent: number;
}

export function pointsToShow(
    points: (PointsToShow & { readonly expected: number }) | null,
): PointsToShow {
    if (points === null) {
        return { earned: 0, spent: 0 };
    }
    const { earned, expected, spent } = points;
    return { earned: earned === 0 ? expected : earned, spent };
}

export function orderAmounts(
    lines: readonly OrderLine[],
    removed: readonly LineAmounts[],
    depositCents: number,
    points: PointsToShow,
): Amounts {
    const amounts = [...lines.flatMap((line) => line.amounts), ...removed];
    return {
        lines: amounts,
        rates: sumPerRate(amounts),
        total: addColumns(amounts),
        coupons: couponTotals(amounts),
        packages: packagesOf(lines),
        goodsCents: addColumns(
            amounts.filter(({ part }) => part === AmountPart.Goods),
        ).grossCents,
        depositCents,
        pointsSpent: points.spent,
        pointsEarned: points.earned,
    };
}
