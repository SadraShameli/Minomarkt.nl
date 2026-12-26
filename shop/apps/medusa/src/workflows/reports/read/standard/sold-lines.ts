import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import { AmountPart } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { choicesOf } from '../../../staff-orders/read/order-lines.ts';
import type { Period } from '../period.ts';
import {
    type DatedOrder,
    type DatedStep,
    readDatedOrders,
    soldIn,
    type StandardQuestion,
} from './question.ts';

const LINES_AT_ONCE = 1000;
export const NO_CATEGORY = 'Zonder categorie';

const LineItem = z.object({
    id: z.string(),
    product_id: z.string().nullish(),
    variant_sku: z.string().nullish(),
});
type LineItem = z.infer<typeof LineItem>;

const Product = z.object({
    id: z.string(),
    categories: z
        .array(z.object({ id: z.string(), name: z.string() }))
        .nullish(),
});

export interface SoldCategory {
    readonly id: string;
    readonly name: string;
}

export interface SoldChoice {
    readonly name: string;
    readonly valueCents: number;
}

export interface SoldLine extends DatedStep {
    readonly categories: readonly SoldCategory[];
    readonly choices: readonly SoldChoice[];
    readonly dishKey: string;
    readonly name: string;
    readonly netSalesCents: number;
    readonly orderId: string;
    readonly pieces: number;
    readonly productNumber: string | null;
}

type DishFacts = Pick<
    SoldLine,
    'categories' | 'dishKey' | 'productNumber'
>;

function goodsOf({ money }: DatedOrder) {
    return money.lines.filter(
        ({ amount, part }) => part === AmountPart.Goods && amount > 0,
    );
}

async function readItems(
    scope: MedusaContainer,
    lineIds: readonly string[],
): Promise<Map<string, LineItem>> {
    const query = scope.resolve(ContainerRegistrationKeys.QUERY);
    const items = new Map<string, LineItem>();
    for (let start = 0; start < lineIds.length; start += LINES_AT_ONCE) {
        const { data } = await query.graph({
            entity: 'order_line_item',
            fields: ['id', 'product_id', 'variant_sku'],
            filters: { id: lineIds.slice(start, start + LINES_AT_ONCE) },
        });
        for (const item of z.array(LineItem).parse(data)) {
            items.set(item.id, item);
        }
    }
    return items;
}

async function readCategoriesOf(
    scope: MedusaContainer,
    productIds: readonly string[],
): Promise<ReadonlyMap<string, readonly SoldCategory[]>> {
    if (productIds.length === 0) {
        return new Map();
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product',
            fields: ['id', 'categories.id', 'categories.name'],
            filters: { id: [...productIds] },
        });
    return new Map(
        z
            .array(Product)
            .parse(data)
            .map(({ categories, id }) => [id, categories ?? []]),
    );
}

async function readDishFacts(
    scope: MedusaContainer,
    orders: readonly DatedOrder[],
): Promise<(lineId: string, name: string) => DishFacts> {
    const items = await readItems(
        scope,
        orders.flatMap((order) =>
            goodsOf(order).map(({ line_item_id }) => line_item_id),
        ),
    );
    const productIds = [...items.values()].flatMap(
        ({ product_id }) => product_id ?? [],
    );
    const categories = await readCategoriesOf(scope, [
        ...new Set(productIds),
    ]);
    return (lineId, name) => {
        const item = items.get(lineId);
        const productId = item?.product_id ?? null;
        return {
            categories:
                productId === null ? [] : (categories.get(productId) ?? []),
            dishKey: productId ?? `name:${name}`,
            productNumber: item?.variant_sku ?? null,
        };
    };
}

export async function readSoldLines(
    scope: MedusaContainer,
    { date }: Pick<StandardQuestion, 'date'>,
    period: Period,
): Promise<SoldLine[]> {
    const orders = soldIn(await readDatedOrders(scope, date, period), period);
    const factsOf = await readDishFacts(scope, orders);
    return orders.flatMap((order) =>
        goodsOf(order).flatMap((line) => {
            const pieces = line.amount - line.refunded_amount;
            const netCents = line.net_cents - line.refunded_net_cents;
            const vatCents = line.vat_cents - line.refunded_vat_cents;
            return pieces <= 0 && netCents === 0
                ? []
                : [
                      {
                          ...factsOf(line.line_item_id, line.name),
                          at: order.at,
                          choices: choicesOf(line).map((choice) => ({
                              name: choiceText(choice),
                              valueCents: choice.priceCents * pieces,
                          })),
                          day: order.day ?? period.from,
                          name: line.name,
                          netSalesCents: netCents - vatCents,
                          orderId: order.record.order_id,
                          pieces,
                      },
                  ];
        }),
    );
}

export function piecesOf(lines: readonly SoldLine[]): number {
    return lines.reduce((total, { pieces }) => total + pieces, 0);
}

export function netSalesOf(lines: readonly SoldLine[]): number {
    return lines.reduce(
        (total, { netSalesCents }) => total + netSalesCents,
        0,
    );
}

export function ordersOf(lines: readonly SoldLine[]): number {
    return new Set(lines.map(({ orderId }) => orderId)).size;
}
