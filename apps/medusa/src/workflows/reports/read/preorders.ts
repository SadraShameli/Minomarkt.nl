import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { dayOf, timeOf } from '@minomarkt/shared/dates';
import { shortDayText } from '@minomarkt/shared/format';
import type { Preorder } from '@minomarkt/shared/shapes/catalogue';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { AmountPart, OrderState } from '@minomarkt/shared/values/order';
import { countsAsOrder } from '@minomarkt/shared/values/order-steps';
import { z } from 'zod';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { assembleSale, type SaleDish } from '~/workflows/menu/read-catalogue';
import { readStoredSale } from '~/workflows/menu/stored-catalogue';

import { readReportOrders, ReportDate } from './order-facts';
import {
    buildReport,
    count,
    DateName,
    tableBlock,
    text,
    textBlock,
} from './view';

const TO_PREPARE: ReadonlySet<OrderState> = new Set([
    OrderState.Received,
    OrderState.Preparing,
]);

const COLUMNS = [
    'Gerecht',
    'Besteld',
    'Nog te bereiden',
    'Bestellen kan tot',
    'Nog beschikbaar',
    'Stand',
];

const STATE_NAMES = {
    [DishAvailability.Available]: 'Te bestellen',
    [DishAvailability.SoldOut]: 'Uitverkocht',
    [DishAvailability.PreorderOpen]: 'Te bestellen',
    [DishAvailability.PreorderFull]: 'Uitverkocht',
    [DishAvailability.PreorderClosed]: 'Bestellen is gesloten',
    [DishAvailability.NoPrice]: 'Geen prijs',
} as const satisfies Readonly<Record<DishAvailability, string>>;

const Items = z.array(
    z.object({ id: z.string(), product_id: z.string().nullable() }),
);

interface Pieces {
    readonly ordered: number;
    readonly toPrepare: number;
}

interface PreorderDish {
    readonly dish: SaleDish;
    readonly preorder: Preorder;
}

function keyOf(day: string, dishId: string): string {
    return `${day}:${dishId}`;
}

async function readUpcoming(
    scope: MedusaContainer,
    today: string,
    now: Date,
): Promise<PreorderDish[]> {
    return assembleSale(await readStoredSale(scope, now), now)
        .flatMap((dish) =>
            dish.preorder !== null && dish.preorder.day >= today
                ? [{ dish, preorder: dish.preorder }]
                : [],
        )
        .toSorted(
            (one, other) =>
                one.preorder.day.localeCompare(other.preorder.day) ||
                one.dish.name.localeCompare(other.dish.name, 'nl'),
        );
}

async function readDishIds(
    scope: MedusaContainer,
    lineIds: readonly string[],
): Promise<ReadonlyMap<string, string | null>> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order_line_item',
            fields: ['id', 'product_id'],
            filters: { id: [...lineIds] },
        });
    return new Map(
        Items.parse(data).map(({ id, product_id }) => [id, product_id]),
    );
}

async function countPieces(
    scope: MedusaContainer,
    today: string,
    lastDay: string,
): Promise<ReadonlyMap<string, Pieces>> {
    const pieces = new Map<string, Pieces>();
    const turns = readReportOrders(scope, {
        date: ReportDate.PickupDay,
        period: { from: today, to: lastDay },
        placedBefore: null,
    });
    for await (const turn of turns) {
        const orders = new Map(
            turn
                .filter(({ record }) => countsAsOrder(record.state, false))
                .map((order) => [order.record.order_id, order]),
        );
        const lines =
            orders.size === 0
                ? []
                : await scope
                      .resolve<OrdersService>(ORDERS_MODULE)
                      .listOrderLineAmounts({
                          order_id: [...orders.keys()],
                          part: AmountPart.Goods,
                      });
        const dishIds = await readDishIds(
            scope,
            lines.map(({ line_item_id }) => line_item_id),
        );
        for (const line of lines) {
            const order = orders.get(line.order_id);
            const dishId = dishIds.get(line.line_item_id);
            if (!order?.pickup || !dishId) {
                continue;
            }
            const key = keyOf(order.pickup.day, dishId);
            const left = Math.max(0, line.amount - line.refunded_amount);
            const before = pieces.get(key);
            const isWaiting = TO_PREPARE.has(order.record.state);
            pieces.set(key, {
                ordered: (before?.ordered ?? 0) + left,
                toPrepare: (before?.toPrepare ?? 0) + (isWaiting ? left : 0),
            });
        }
    }
    return pieces;
}

function untilText({ orderUntil }: Preorder): string {
    const until = new Date(orderUntil);
    return `${shortDayText(dayOf(until))}, ${timeOf(until)}`;
}

function dayBlock(
    day: string,
    dishes: readonly PreorderDish[],
    pieces: ReadonlyMap<string, Pieces>,
): ReportBlock {
    return tableBlock(
        `Afhalen ${shortDayText(day)}`,
        COLUMNS,
        dishes.map(({ dish, preorder }) => {
            const own = pieces.get(keyOf(day, dish.id));
            return [
                text(dish.name),
                count(own?.ordered ?? 0),
                count(own?.toPrepare ?? 0),
                text(untilText(preorder)),
                dish.stock === null ? text('Onbeperkt') : count(dish.stock),
                text(STATE_NAMES[dish.availability]),
            ];
        }),
    );
}

export async function readPreorders(
    scope: MedusaContainer,
    now: Date = new Date(),
): Promise<ReportView> {
    const today = dayOf(now);
    const upcoming = await readUpcoming(scope, today, now);
    const lastDay = upcoming.at(-1)?.preorder.day;
    const pieces =
        lastDay === undefined
            ? new Map<string, Pieces>()
            : await countPieces(scope, today, lastDay);
    const perDay = Map.groupBy(upcoming, ({ preorder }) => preorder.day);
    return buildReport({
        blocks:
            upcoming.length === 0
                ? [
                      textBlock(
                          'Voorbestellingen',
                          'Er zijn geen gerechten om voor te bestellen.',
                      ),
                  ]
                : [...perDay].map(([day, dishes]) =>
                      dayBlock(day, dishes, pieces),
                  ),
        contents:
            'Stuks na terugbetaling. Zonder onbetaalde en geannuleerde bestellingen.',
        date: DateName.PickupDay,
        madeAt: now,
        period: lastDay === undefined ? null : { from: today, to: lastDay },
        title: 'Voorbestellingen',
    });
}
