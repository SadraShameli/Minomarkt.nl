import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    OwnOrderKind,
    type OwnOrders,
    type OwnOrdersQuestion,
} from '@minomarkt/shared/shapes/account';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import type { Locale } from '@minomarkt/shared/values/locale';
import { OrderState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { LineWords } from '~/workflows/cart/read-cart';
import { viewsOfOrders } from '~/workflows/checkout/read-order-view';

const OrdersWithDishes = z.array(
    z.object({
        id: z.string(),
        items: z
            .array(
                z
                    .object({
                        product_title: z.string().nullish(),
                        title: z.string().nullish(),
                        metadata: z
                            .object({ words: LineWords.nullish() })
                            .nullish(),
                    })
                    .nullish(),
            )
            .nullish(),
    }),
);

const OrderIds = z.array(z.object({ id: z.string() }));

const PER_PAGE = 10;
const MOST_WORDS = 6;
const SHORTEST_WORD = 2;
const ACCENTS = /\p{M}/gu;
const BETWEEN_WORDS = /[\s#]+/u;
const DIGITS = /^\d+$/;

const KIND_OF: Readonly<Record<OrderState, OwnOrderKind>> = {
    [OrderState.WaitingForPayment]: OwnOrderKind.Open,
    [OrderState.PaymentExpired]: OwnOrderKind.Open,
    [OrderState.Received]: OwnOrderKind.Open,
    [OrderState.Preparing]: OwnOrderKind.Open,
    [OrderState.Ready]: OwnOrderKind.Open,
    [OrderState.PickedUp]: OwnOrderKind.PickedUp,
    [OrderState.NotPickedUp]: OwnOrderKind.NotPickedUp,
    [OrderState.CancelRequested]: OwnOrderKind.Cancelled,
    [OrderState.Cancelled]: OwnOrderKind.Cancelled,
};

export interface OwnOrder {
    readonly kind: OwnOrderKind;
    readonly number: string;
    readonly orderId: string;
    readonly state: OrderState;
}

function plain(text: string): string {
    return text
        .normalize('NFD')
        .replace(ACCENTS, '')
        .replaceAll('’', "'")
        .toLowerCase();
}

function wordsOf(search: string): string[] {
    const words = plain(search)
        .split(BETWEEN_WORDS)
        .filter((word) => DIGITS.test(word) || word.length >= SHORTEST_WORD);
    return [...new Set(words)].slice(0, MOST_WORDS);
}

async function readDishesOf(
    scope: MedusaContainer,
    customerId: string,
): Promise<ReadonlyMap<string, string>> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: [
                'id',
                'items.metadata',
                'items.product_title',
                'items.title',
            ],
            filters: { customer_id: customerId },
        });
    return new Map(
        OrdersWithDishes.parse(data).map(({ id, items }) => [
            id,
            plain(
                (items ?? [])
                    .flatMap((item) => [
                        item?.product_title,
                        item?.title,
                        item?.metadata?.words?.name,
                    ])
                    .filter(Boolean)
                    .join('\n'),
            ),
        ]),
    );
}

export async function readOwnOrders(
    scope: MedusaContainer,
    customerId: string,
): Promise<OwnOrder[]> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: ['id'],
            filters: { customer_id: customerId },
        });
    const orderIds = OrderIds.parse(data).map(({ id }) => id);
    if (orderIds.length === 0) {
        return [];
    }
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { order_id: orderIds },
            {
                order: { placed_at: 'DESC', id: 'DESC' },
                select: ['id', 'order_id', 'state', 'visible_number'],
            },
        );
    return records.map(({ order_id, state, visible_number }) => ({
        kind: KIND_OF[state],
        number: String(visible_number),
        orderId: order_id,
        state,
    }));
}

export function readViews(
    scope: MedusaContainer,
    orders: readonly OwnOrder[],
    language: Locale,
): Promise<OrderView[]> {
    return viewsOfOrders(
        scope,
        orders.map(({ orderId }) => orderId),
        language,
    );
}

async function findOwnOrders(
    scope: MedusaContainer,
    customerId: string,
    search: string,
): Promise<OwnOrder[]> {
    const words = wordsOf(search);
    const isNumber = words.every((word) => DIGITS.test(word));
    const [orders, dishes] = await Promise.all([
        readOwnOrders(scope, customerId),
        isNumber ? null : readDishesOf(scope, customerId),
    ]);
    return orders.filter(({ number, orderId }) =>
        words.every(
            (word) =>
                (DIGITS.test(word) && number.includes(word)) ||
                dishes?.get(orderId)?.includes(word),
        ),
    );
}

export async function readOrders(
    scope: MedusaContainer,
    customerId: string,
    { kind, page, search }: OwnOrdersQuestion,
    language: Locale,
): Promise<OwnOrders> {
    const found = await findOwnOrders(scope, customerId, search);
    const ofKind = (wanted: OwnOrderKind) =>
        found.filter((order) => order.kind === wanted);
    const open = ofKind(OwnOrderKind.Open);
    const chosen =
        kind === null
            ? [
                  ...open,
                  ...found.filter((order) => order.kind !== OwnOrderKind.Open),
              ]
            : ofKind(kind);
    return {
        orders: await readViews(
            scope,
            chosen.slice((page - 1) * PER_PAGE, page * PER_PAGE),
            language,
        ),
        perKind: {
            [OwnOrderKind.Open]: open.length,
            [OwnOrderKind.PickedUp]: ofKind(OwnOrderKind.PickedUp).length,
            [OwnOrderKind.NotPickedUp]: ofKind(OwnOrderKind.NotPickedUp).length,
            [OwnOrderKind.Cancelled]: ofKind(OwnOrderKind.Cancelled).length,
        },
        total: chosen.length,
    };
}
