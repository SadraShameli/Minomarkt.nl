import { ProductStatus } from '@medusajs/framework/utils';
import { lineAmountsOf, sumColumns, sumPerRate } from '@minomarkt/money';
import type { Amounts, LineAmounts } from '@minomarkt/shared/shapes/amounts';
import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import { OrderedChoices } from '@minomarkt/shared/shapes/choices';
import type { OrderLine, RemovedDish } from '@minomarkt/shared/shapes/order';
import { DishUnit } from '@minomarkt/shared/values/catalogue';
import { AmountPart } from '@minomarkt/shared/values/order';

import {
    type LineRow,
    orderedLineOf,
} from '~/workflows/place/save-line-amounts';
import {
    couponsOfAdjustments,
    fitCoupons,
    totalPerCode,
    withCodes,
} from '~/workflows/refunds/coded-lines';
import { sharesAtBank } from '~/workflows/refunds/refund-shares';

import type { MedusaOrder, OrderFacts, ProductOfLine } from './order-facts';

type LineFacts = Pick<OrderFacts, 'allergens' | 'money' | 'order' | 'products'>;

type Item = MedusaOrder['items'][number];

export function choicesOf({
    choices,
}: Pick<LineRow, 'choices'>): OrderedChoices {
    return OrderedChoices.parse(choices ?? []);
}

type Images = ProductOfLine['images'];

export function firstPhoto(images: Images | null | undefined): Photo | null {
    const [first] = (images ?? []).toSorted(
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

export function lineAsOrdered(
    goods: LineRow,
    own: readonly LineRow[],
    adjustments: Parameters<typeof couponsOfAdjustments>[0],
) {
    const coupons = fitCoupons(
        couponsOfAdjustments(adjustments),
        goods.coupon_cents,
    );
    const ordered = own.map(orderedLineOf);
    return {
        name: goods.name,
        pieces: goods.amount,
        choices: choicesOf(goods),
        pieceCents: Math.round(goods.gross_cents / goods.amount),
        amounts: ordered.map((line) => ({
            ...lineAmountsOf(line),
            coupons: line.part === AmountPart.Goods ? coupons : [],
        })),
        refundedPieces: goods.refunded_amount,
        refunded: sumColumns(ordered.map(({ refunded }) => refunded)),
    } satisfies Partial<OrderLine>;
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
                ...lineAsOrdered(goods, own, item?.adjustments),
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
                photo: firstPhoto(product?.images),
                package: item?.metadata?.package ?? null,
                allergens: checked?.allergens ?? [],
                mailNote: product?.dish_details?.mail_note ?? '',
                unit: product?.dish_details?.unit ?? DishUnit.Piece,
            };
            return { line, position: item?.metadata?.position ?? place };
        })
        .toSorted((one, other) => one.position - other.position)
        .map(({ line }) => line);
}

type MoneyOfLines = Pick<
    OrderFacts['money'],
    'chargebacks' | 'lines' | 'refunds'
>;

export function removedDishesOf({
    chargebacks,
    lines,
    refunds,
}: MoneyOfLines): RemovedDish[] {
    const onOrder = new Set(
        lines
            .filter(
                ({ amount, part }) => part === AmountPart.Goods && amount > 0,
            )
            .map((row) => row.line_item_id),
    );
    const removed = lines.filter(
        (row) => row.gross_cents !== 0 && !onOrder.has(row.line_item_id),
    );
    const amounts = withCodes(
        removed.map(orderedLineOf),
        new Map(),
        refunds,
        sharesAtBank(chargebacks),
    );
    return [...Map.groupBy(removed, (row) => row.line_item_id)].flatMap(
        ([id, [first]]) => {
            const own = amounts.filter(({ lineId }) => lineId === id);
            return first === undefined
                ? []
                : [
                      {
                          id,
                          name: first.name,
                          amounts: own.map(lineAmountsOf),
                          refunded: sumColumns(
                              own.map(({ refunded }) => refunded),
                          ),
                      },
                  ];
        },
    );
}

function packagesOf(lines: readonly OrderLine[]): Amounts['packages'] {
    const savings = new Map<string, number>();
    for (const { amounts, package: copy } of lines) {
        if (copy) {
            savings.set(
                copy.key,
                (savings.get(copy.key) ?? 0) + sumColumns(amounts).packageCents,
            );
        }
    }
    return [...savings].map(([key, savingCents]) => ({ key, savingCents }));
}

function couponTotals(amounts: readonly LineAmounts[]): Amounts['coupons'] {
    return totalPerCode(amounts.flatMap(({ coupons }) => coupons)).map(
        (coupon) => ({ ...coupon, pieces: null }),
    );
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
    removed: readonly RemovedDish[],
    depositCents: number,
    points: PointsToShow,
): Amounts {
    const amounts = [...lines, ...removed].flatMap((dish) => dish.amounts);
    return {
        lines: amounts,
        rates: sumPerRate(amounts),
        total: sumColumns(amounts),
        coupons: couponTotals(amounts),
        packages: packagesOf(lines),
        goodsCents: sumColumns(
            amounts.filter(({ part }) => part === AmountPart.Goods),
        ).grossCents,
        depositCents,
        pointsSpent: points.spent,
        pointsEarned: points.earned,
    };
}
