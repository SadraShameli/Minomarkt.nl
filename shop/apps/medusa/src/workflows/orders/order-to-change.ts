import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
    OrderChangeStatus,
} from '@medusajs/framework/utils';
import {
    type ChangedLine,
    DiscountKind,
    divideAmount,
    packageSaving,
    pointsSpent,
    type PointsRules,
    priceOfPiece,
    readPointsRules,
    roundToCents,
} from '@minomarkt/money';
import type { Amounts } from '@minomarkt/shared/shapes/amounts';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { CartNotes, POINTS_DISCOUNT } from '@minomarkt/shared/shapes/cart';
import {
    OrderedPackage,
    type PackageLine,
} from '@minomarkt/shared/shapes/catalogue';
import {
    type LineChoices,
    OrderedChoices,
} from '@minomarkt/shared/shapes/choices';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import {
    AmountPart,
    BookingState,
    DepositMode,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { COUPONS_MODULE } from '../../modules/coupons/index.ts';
import type { CouponsService } from '../../modules/coupons/service.ts';
import { type OrderRow, readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { PICKUP_MODULE } from '../../modules/pickup/index.ts';
import type { PickupService } from '../../modules/pickup/service.ts';
import { POINTS_MODULE } from '../../modules/points/index.ts';
import type { PointsService } from '../../modules/points/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import type { Coupon } from '../cart/check-coupon.ts';
import { LineKind } from '../cart/read-cart.ts';
import { readCouponRows } from '../customers/read/coupon-rows.ts';
import {
    type OrderMoney,
    readOrderMoney,
} from '../place/read-order-money.ts';
import type { LineRow } from '../place/save-line-amounts.ts';
import { readCodedLines } from '../refunds/coded-lines.ts';
import { readPosition } from './order-points.ts';

export interface LineOnOrder {
    readonly choices: LineChoices;
    readonly depositCents: number | null;
    readonly dishCents: number;
    readonly dishId: string;
    readonly id: string;
    readonly name: string;
    readonly orderedChoices: OrderedChoices;
    readonly package: PackageLine | null;
    readonly pieces: number;
    readonly position: number;
    readonly refundedPieces: number;
    readonly variantId: string;
    readonly vatRate: number;
}

export interface OrderToChange {
    readonly allLines: readonly ChangedLine[];
    readonly bookedDay: Day | null;
    readonly coupons: readonly Coupon[];
    readonly customerId: string | null;
    readonly deposit: { readonly cents: number; readonly id: string } | null;
    readonly depositMode: DepositMode;
    readonly differenceOnTheWayCents: number;
    readonly discountsAsAdded: readonly string[];
    readonly hasOpenEdit: boolean;
    readonly lines: readonly LineOnOrder[];
    readonly money: OrderMoney;
    readonly orderId: string;
    readonly packages: Amounts['packages'];
    readonly points: PointsRules;
    readonly pointsSpent: number;
    readonly record: OrderRow;
}

export type PackagesByKey = ReadonlyMap<string, PackageLine>;

const ON_THE_WAY: readonly RefundState[] = [
    RefundState.Requested,
    RefundState.Waiting,
];

const ItemNotes = z
    .object({
        kind: z.string().optional(),
        package: OrderedPackage.nullish(),
        position: z.number().optional(),
    })
    .nullable();

const StoredOrder = z.object({
    cart: z
        .object({
            metadata: z
                .object({
                    shop: CartNotes.pick({ discountOrder: true }).optional(),
                })
                .nullable(),
        })
        .nullish(),
    customer: z
        .object({ id: z.string(), has_account: z.boolean() })
        .nullish(),
    promotions: z
        .array(z.object({ id: z.string(), code: z.string() }).nullish())
        .nullish(),
    items: z.array(
        z.object({
            id: z.string(),
            metadata: ItemNotes,
            unit_price: z.coerce.string(),
            variant_id: z.string().nullable(),
        }),
    ),
});

const StoredItems = z.array(
    z.object({
        id: z.string(),
        metadata: ItemNotes,
        product_id: z.string().nullable(),
    }),
);

type StoredItem = z.infer<typeof StoredItems>[number];

export function choicesWithIds(choices: OrderedChoices): LineChoices {
    return choices.map((choice) => ({
        ...choice,
        choiceId: choice.choiceId ?? choice.label,
        groupId: choice.groupId ?? choice.groupTitle,
    }));
}

export function readPackages(
    lines: readonly ChangedLine[],
    items: readonly StoredItem[],
): Map<string, PackageLine> {
    const goods = lines.filter(({ part }) => part === AmountPart.Goods);
    return new Map(
        goods.flatMap(({ lineId, packageKey }) => {
            const ordered = items.find(({ id }) => id === lineId)?.metadata
                ?.package;
            if (!ordered || packageKey === null) {
                return [];
            }
            const ofCopy = goods.filter(
                (line) => line.packageKey === packageKey,
            );
            const copy: PackageLine = {
                itemId: ordered.itemId ?? lineId,
                items:
                    ordered.items ??
                    ofCopy.map(({ dishId, pieces }) => ({ dishId, pieces })),
                key: ordered.key,
                name: ordered.name,
                packageId: ordered.packageId ?? ordered.key,
                pieces: ordered.pieces,
                price: ordered.price ?? {
                    rule: PriceRule.FixedDiscount,
                    discountCents: ofCopy.reduce(
                        (sum, { packageCents }) => sum + packageCents,
                        0,
                    ),
                },
            };
            return [[lineId, copy] as const];
        }),
    );
}

export function savingPerPackage(
    lines: readonly ChangedLine[],
    packagePerLine: PackagesByKey,
    dishCents: ReadonlyMap<string, number>,
): Amounts['packages'] {
    const copies = new Map(
        [...packagePerLine.values()].map((copy) => [copy.key, copy]),
    );
    const goods = lines.filter(({ part }) => part === AmountPart.Goods);
    const savings = [...copies.values()].map(({ items, key, price }) => {
        const onOwnLines = goods
            .filter(({ packageKey }) => packageKey === key)
            .reduce((sum, { packageCents }) => sum + packageCents, 0);
        const planned = packageSaving(
            items.reduce(
                (sum, { dishId, pieces }) =>
                    sum + (dishCents.get(dishId) ?? 0) * pieces,
                0,
            ),
            price,
        );
        return {
            key,
            missingCents: Math.max(0, planned - onOwnLines),
            onOwnLines,
        };
    });
    if (savings.length === 0) {
        return [];
    }
    const elsewhere = divideAmount(
        goods
            .filter(
                ({ packageKey }) =>
                    packageKey === null || !copies.has(packageKey),
            )
            .reduce((sum, { packageCents }) => sum + packageCents, 0),
        savings.map(({ missingCents }) => missingCents),
    );
    return savings.map(({ key, onOwnLines }, index) => ({
        key,
        savingCents: onOwnLines + (elsewhere[index] ?? 0),
    }));
}

export function orderOfDiscounts(
    added: readonly string[],
    codes: readonly string[],
    hasPoints: boolean,
): string[] {
    const names = [...codes, ...(hasPoints ? [POINTS_DISCOUNT] : [])];
    return [
        ...new Set([
            ...added.filter((name) => names.includes(name)),
            ...names,
        ]),
    ];
}

function depositPerPiece(
    rows: readonly LineRow[],
    lineId: string,
): number | null {
    const row = rows.find(
        ({ line_item_id: id, part }) =>
            id === lineId && part === AmountPart.Deposit,
    );
    return row === undefined || row.amount === 0
        ? null
        : Math.round(row.gross_cents / row.amount);
}

async function readCoupons(
    scope: MedusaContainer,
    promotionIds: readonly string[],
): Promise<Coupon[]> {
    if (promotionIds.length === 0) {
        return [];
    }
    const [rows, rules] = await Promise.all([
        readCouponRows(scope, { id: [...promotionIds] }),
        scope
            .resolve<CouponsService>(COUPONS_MODULE)
            .listCouponRules({ promotion_id: [...promotionIds] }),
    ]);
    return rows.flatMap(({ code, conditions, discount, ...row }) => {
        const rule = rules.find(({ id }) => id === row.ruleId);
        return rule === undefined
            ? []
            : [
                  {
                      allowedEmails: conditions.allowedEmails,
                      code,
                      endsAt: row.endsAt,
                      kind: discount.kind,
                      promotionId: row.promotionId,
                      rule,
                      startsAt: row.startsAt,
                      value:
                          discount.kind === DiscountKind.Percent
                              ? discount.percentHundredths
                              : discount.amountCents,
                  },
              ];
    });
}

async function readItems(
    scope: MedusaContainer,
    rows: readonly LineRow[],
): Promise<StoredItem[]> {
    const ids = [...new Set(rows.map((row) => row.line_item_id))];
    return StoredItems.parse(
        await scope.resolve(Modules.ORDER).listOrderLineItems(
            { id: ids },
            { select: ['id', 'metadata', 'product_id'], take: ids.length },
        ),
    );
}

async function readStoredOrder(scope: MedusaContainer, orderId: string) {
    const query = scope.resolve(ContainerRegistrationKeys.QUERY);
    const [{ data: orders }, { data: edits }] = await Promise.all([
        query.graph(
            {
                entity: 'order',
                fields: [
                    'cart.metadata',
                    'customer.has_account',
                    'customer.id',
                    'items.id',
                    'items.metadata',
                    'items.unit_price',
                    'items.variant_id',
                    'promotions.code',
                    'promotions.id',
                ],
                filters: { id: orderId },
            },
            { throwIfKeyNotFound: true },
        ),
        query.graph({
            entity: 'order_change',
            fields: ['id'],
            filters: {
                order_id: orderId,
                change_type: 'edit',
                status: [
                    OrderChangeStatus.PENDING,
                    OrderChangeStatus.REQUESTED,
                ],
            },
        }),
    ]);
    return {
        hasOpenEdit: edits.length > 0,
        order: StoredOrder.parse(orders[0]),
    };
}

export async function readOrderToChange(
    scope: MedusaContainer,
    orderId: string,
): Promise<OrderToChange> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const [
        record,
        rows,
        codedLines,
        money,
        refunds,
        entries,
        bookings,
        ordering,
        pointsSettings,
        { hasOpenEdit, order },
    ] = await Promise.all([
        readRecord(orders, orderId),
        orders.listOrderLineAmounts(
            { order_id: orderId },
            { order: { created_at: 'ASC', id: 'ASC' } },
        ),
        readCodedLines(scope, orderId),
        readOrderMoney(scope, orderId),
        scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listRefundRecords({
                order_id: orderId,
                purpose: RefundPurpose.Difference,
                state: [...ON_THE_WAY],
            }),
        scope
            .resolve<PointsService>(POINTS_MODULE)
            .listPointsEntries(
                { order_id: orderId },
                { order: { created_at: 'ASC', id: 'ASC' } },
            ),
        scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupBookings(
                { order_id: orderId, state: BookingState.Active },
                { take: 1 },
            ),
        readSettings(SettingGroup.Ordering),
        readSettings(SettingGroup.Points),
        readStoredOrder(scope, orderId),
    ]);
    const items = await readItems(scope, rows);
    const allLines = codedLines.map((line): ChangedLine => {
        const item = items.find(({ id }) => id === line.lineId);
        return {
            ...line,
            dishId: item?.product_id ?? line.lineId,
            packageKey: item?.metadata?.package?.key ?? null,
        };
    });
    const packagePerLine = readPackages(allLines, items);
    const lines = rows
        .filter(({ amount, part }) => part === AmountPart.Goods && amount > 0)
        .flatMap((row, place): LineOnOrder[] => {
            const item = order.items.find(({ id }) => id === row.line_item_id);
            const line = allLines.find(
                ({ lineId }) => lineId === row.line_item_id,
            );
            if (!item || !line) {
                throw new Error(`Order ${orderId} misses a line at Medusa.`);
            }
            const orderedChoices = OrderedChoices.parse(row.choices ?? []);
            const choices = choicesWithIds(orderedChoices);
            return [
                {
                    choices,
                    depositCents: depositPerPiece(rows, item.id),
                    dishCents: Math.max(
                        0,
                        roundToCents(item.unit_price) -
                            priceOfPiece({ choices, dishCents: 0 }),
                    ),
                    dishId: line.dishId,
                    id: item.id,
                    name: row.name,
                    orderedChoices,
                    package: packagePerLine.get(item.id) ?? null,
                    pieces: row.amount,
                    position: item.metadata?.position ?? place,
                    refundedPieces: row.refunded_amount,
                    variantId: item.variant_id ?? '',
                    vatRate: row.vat_rate,
                },
            ];
        })
        .toSorted((one, other) => one.position - other.position);

    const depositItem = order.items.find(
        ({ metadata }) => metadata?.kind === LineKind.Deposit,
    );
    const promotions = (order.promotions ?? []).filter(
        (promotion) => promotion != null,
    );
    const pointsDiscountCents = allLines.reduce(
        (sum, { pointsCents }) => sum + pointsCents,
        0,
    );
    const valueHundredths =
        readPosition(entries).pointValueHundredths ??
        pointsSettings.pointValueHundredths;
    return {
        allLines,
        bookedDay: bookings[0]?.day ?? null,
        coupons: await readCoupons(
            scope,
            promotions.map(({ id }) => id),
        ),
        customerId: order.customer?.has_account ? order.customer.id : null,
        deposit:
            depositItem === undefined
                ? null
                : {
                      cents: roundToCents(depositItem.unit_price),
                      id: depositItem.id,
                  },
        depositMode: rows.some(({ part }) => part === AmountPart.Deposit)
            ? DepositMode.Separate
            : ordering.depositMode,
        differenceOnTheWayCents: refunds.reduce(
            (sum, { amount_cents: cents }) => sum + cents,
            0,
        ),
        discountsAsAdded: orderOfDiscounts(
            order.cart?.metadata?.shop?.discountOrder ?? [],
            [
                ...promotions.map(({ code }) => code),
                ...allLines.flatMap(({ coupons }) =>
                    coupons.map(({ code }) => code),
                ),
            ],
            pointsDiscountCents > 0,
        ),
        hasOpenEdit,
        lines,
        money,
        orderId,
        packages: savingPerPackage(
            allLines,
            packagePerLine,
            new Map(lines.map(({ dishCents, dishId }) => [dishId, dishCents])),
        ),
        points: { ...readPointsRules(pointsSettings), valueHundredths },
        pointsSpent: pointsSpent(pointsDiscountCents, valueHundredths),
        record,
    };
}
