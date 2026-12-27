import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { pricesOfPieces, roundToCents, sumOf } from '@minomarkt/money';
import type { MeasuredItem } from '@minomarkt/shared/shapes/measuring';
import { AmountPart } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrderLineAmount } from '~/modules/orders/models/order-line-amount';
import type { OrdersService } from '~/modules/orders/service';

const PACKAGE_START = 'bundle_';
const CENTS_IN_EURO = 100;

const KeptPackage = z.object({
    key: z.string(),
    packageId: z.string().nullable(),
    name: z.string(),
    items: z
        .array(z.object({ dishId: z.string(), pieces: z.number() }))
        .nullish(),
});

type KeptPackage = z.infer<typeof KeptPackage>;

const OrderLines = z.array(
    z.object({
        id: z.string(),
        product_id: z.string().nullable(),
        metadata: z.object({ package: KeptPackage.nullish() }).nullable(),
    }),
);

const OrdersWithItems = z.array(z.object({ items: z.unknown() }));

const GoogleProduct = z.object({
    id: z.string(),
    metadata: z.object({ google_id: z.string().optional() }).nullable(),
});

type AmountRow = Pick<
    InferTypeOf<typeof OrderLineAmount>,
    'amount' | 'line_item_id' | 'name' | 'net_cents' | 'part' | 'vat_cents'
>;

export interface PaidLine {
    readonly depositCents: number;
    readonly dishId: string;
    readonly name: string;
    readonly netCents: number;
    readonly package: KeptPackage | null;
    readonly pieces: number;
    readonly vatCents: number;
}

export interface PaidOrder {
    readonly lines: readonly PaidLine[];
    readonly totalCents: number;
}

type GoogleIds = ReadonlyMap<string, string>;

export function centsPerPiece(cents: number, pieces: number): number {
    return roundToCents(cents / (pieces * CENTS_IN_EURO));
}

function paidOnLines(lines: readonly PaidLine[]): number {
    return sumOf(
        lines,
        ({ depositCents, netCents }) => netCents + depositCents,
    );
}

export function paidLines(
    rows: readonly AmountRow[],
    orderLines: unknown,
): PaidLine[] {
    const lines = new Map(
        OrderLines.parse(orderLines).map((line) => [line.id, line]),
    );
    return rows.flatMap((row) => {
        if (row.part !== AmountPart.Goods || row.amount <= 0) {
            return [];
        }
        const line = lines.get(row.line_item_id);
        const deposits = rows.filter(
            ({ line_item_id: id, part }) =>
                id === row.line_item_id && part === AmountPart.Deposit,
        );
        return [
            {
                depositCents: sumOf(deposits, ({ net_cents }) => net_cents),
                dishId: line?.product_id ?? row.line_item_id,
                name: row.name,
                netCents: row.net_cents,
                package: line?.metadata?.package ?? null,
                pieces: row.amount,
                vatCents: row.vat_cents,
            },
        ];
    });
}

export async function readPaidOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<PaidOrder> {
    const [rows, { data }] = await Promise.all([
        scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderLineAmounts(
                { order_id: orderId },
                { order: { created_at: 'ASC', id: 'ASC' } },
            ),
        scope.resolve(ContainerRegistrationKeys.QUERY).graph({
            entity: 'order',
            fields: ['id', 'items.id', 'items.metadata', 'items.product_id'],
            filters: { id: orderId },
        }),
    ]);
    const [order] = OrdersWithItems.parse(data);
    const lines = paidLines(rows, order?.items ?? []);
    return { lines, totalCents: paidOnLines(lines) };
}

export async function readGoogleIds(
    scope: MedusaContainer,
    lines: readonly PaidLine[],
): Promise<GoogleIds> {
    const ids = new Set(
        lines.flatMap((line) => [
            line.dishId,
            ...(line.package?.packageId ? [line.package.packageId] : []),
        ]),
    );
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product',
            fields: ['id', 'metadata'],
            filters: { id: [...ids] },
        });
    return new Map(
        z
            .array(GoogleProduct)
            .parse(data)
            .map(({ id, metadata }) => [id, metadata?.google_id ?? id]),
    );
}

function isComplete(
    { items }: KeptPackage,
    lines: readonly PaidLine[],
): boolean {
    const needed = new Map<string, number>();
    for (const { dishId, pieces } of items ?? []) {
        needed.set(dishId, (needed.get(dishId) ?? 0) + pieces);
    }
    return [...needed].every(
        ([dishId, pieces]) =>
            lines
                .filter((line) => line.dishId === dishId)
                .reduce((total, line) => total + line.pieces, 0) >= pieces,
    );
}

function dishItems(line: PaidLine, googleIds: GoogleIds): MeasuredItem[] {
    return pricesOfPieces(paidOnLines([line]), line.pieces).map(
        ({ cents, pieces }) => ({
            googleId: googleIds.get(line.dishId) ?? line.dishId,
            name: line.name,
            priceCents: cents,
            quantity: pieces,
        }),
    );
}

function packageItem(
    lines: readonly PaidLine[],
    googleIds: GoogleIds,
): MeasuredItem | null {
    const kept = lines[0]?.package;
    if (!kept?.packageId || !isComplete(kept, lines)) {
        return null;
    }
    const googleId = googleIds.get(kept.packageId) ?? kept.packageId;
    return {
        googleId: `${PACKAGE_START}${googleId}`,
        name: kept.name,
        priceCents: paidOnLines(lines),
        quantity: 1,
    };
}

export function orderItems(
    lines: readonly PaidLine[],
    googleIds: GoogleIds,
): MeasuredItem[] {
    const copies = Map.groupBy(lines, (line) => line.package?.key ?? line);
    const items: MeasuredItem[] = [];
    for (const copy of copies.values()) {
        const ordered = packageItem(copy, googleIds);
        if (ordered === null) {
            items.push(...copy.flatMap((line) => dishItems(line, googleIds)));
            continue;
        }
        const same = items.findIndex(
            ({ googleId, priceCents }) =>
                googleId === ordered.googleId &&
                priceCents === ordered.priceCents,
        );
        const earlier = items[same];
        if (earlier) {
            items[same] = { ...earlier, quantity: earlier.quantity + 1 };
        } else {
            items.push(ordered);
        }
    }
    return items;
}
