import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { addDays, dayOf, momentOf, timeOf } from '@minomarkt/shared/dates';
import { OrderedPackage } from '@minomarkt/shared/shapes/catalogue';
import { AmountPart, OrderState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';

const COUNTED_DAYS = 90;
const ORDERS_AT_ONCE = 200;
const SOLD_STATES = [
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.PickedUp,
];

const LineNotes = z.object({
    package: OrderedPackage.pick({ key: true, packageId: true }).nullish(),
});

const StoredLines = z.array(
    z.object({
        id: z.string(),
        metadata: LineNotes.nullish(),
        product_id: z.string().nullish(),
    }),
);

type Sold = Map<string, number>;

function add(sold: Sold, productId: string, pieces: number): void {
    sold.set(productId, (sold.get(productId) ?? 0) + pieces);
}

async function countOrders(
    scope: MedusaContainer,
    orderIds: string[],
    sold: Sold,
): Promise<void> {
    const amounts = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderLineAmounts(
            {
                order_id: orderIds,
                part: AmountPart.Goods,
                amount: { $gt: 0 },
            },
            { select: ['order_id', 'line_item_id', 'amount'], take: null },
        );
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order_line_item',
            fields: ['id', 'product_id', 'metadata'],
            filters: { id: amounts.map((row) => row.line_item_id) },
        });
    const lines = new Map(
        StoredLines.parse(data).map((line) => [line.id, line]),
    );
    const copies = new Map<string, string>();
    for (const { amount, line_item_id, order_id } of amounts) {
        const line = lines.get(line_item_id);
        if (line?.product_id) {
            add(sold, line.product_id, amount);
        }
        const copy = line?.metadata?.package;
        if (copy?.packageId) {
            copies.set(`${order_id}:${copy.key}`, copy.packageId);
        }
    }
    for (const packageId of copies.values()) {
        add(sold, packageId, 1);
    }
}

async function countSold(scope: MedusaContainer, now: Date): Promise<Sold> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const since = momentOf(addDays(dayOf(now), -COUNTED_DAYS), timeOf(now));
    const sold: Sold = new Map();
    const readAfter = (last: string) =>
        orders.listOrderRecords(
            {
                id: { $gt: last },
                placed_at: { $gte: since },
                state: SOLD_STATES,
            },
            {
                order: { id: 'ASC' },
                select: ['id', 'order_id'],
                take: ORDERS_AT_ONCE,
            },
        );
    let records = await readAfter('');
    let newest = records.at(-1);
    while (newest !== undefined) {
        await countOrders(
            scope,
            records.map((record) => record.order_id),
            sold,
        );
        records = await readAfter(newest.id);
        newest = records.at(-1);
    }
    return sold;
}

export async function readSalesRanks(
    scope: MedusaContainer,
    now: Date,
): Promise<ReadonlyMap<string, number>> {
    const sold = await countSold(scope, now);
    const amounts = [...sold.values()];
    return new Map(
        [...sold].map(([productId, pieces]) => [
            productId,
            1 + amounts.filter((other) => other > pieces).length,
        ]),
    );
}
