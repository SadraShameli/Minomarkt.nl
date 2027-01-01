import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    ProductStatus,
} from '@medusajs/framework/utils';
import type { CustomerOrder as MailOrder } from '@minomarkt/emails/lib/values';
import { paymentAddress } from '@minomarkt/shared/payment-address';
import { OrderedPackage } from '@minomarkt/shared/shapes/catalogue';
import { OrderedChoices } from '@minomarkt/shared/shapes/choices';
import { StoredLocale } from '@minomarkt/shared/shapes/locale';
import type { OrderLine, OrderView } from '@minomarkt/shared/shapes/order';
import { DishUnit } from '@minomarkt/shared/values/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    AmountPart,
    BookingState,
    LatePayment,
    OrderState,
    PaymentOutcome,
    PaymentState,
    PayMethod,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { REFUNDS_GONE_BACK } from '@minomarkt/shared/values/order-steps';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { textOrNull } from '~/lib/text-or-null';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { DOCUMENTS_MODULE } from '~/modules/documents/index';
import type { DocumentsService } from '~/modules/documents/service';
import type { OrderRow } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { Booking, PickupService } from '~/modules/pickup/service';
import { chosenTimeOf } from '~/modules/pickup/times';
import { POINTS_MODULE } from '~/modules/points/index';
import type { PointsService } from '~/modules/points/service';
import { STAFF_MODULE } from '~/modules/staff/index';
import type { StaffService } from '~/modules/staff/service';
import { readSettings } from '~/modules/system/settings/read';
import { LineKind } from '~/workflows/cart/read-cart';
import {
    orderPossibilities,
    type PossibilityFacts,
    readRefusalToTakeAgain,
    refusalOfWelcome,
} from '~/workflows/checkout/order-possibilities';
import { lineAllergens } from '~/workflows/menu/line-allergens';
import { orderAddresses } from '~/workflows/orders/order-addresses';
import { depositOf, type LineRow } from '~/workflows/place/save-line-amounts';
import { withoutOpenRefunds } from '~/workflows/refunds/refund-shares';
import {
    OtherWay,
    type WayPaid,
    wayPaid,
} from '~/workflows/reports/read/order-facts';
import {
    firstPhoto,
    lineAsOrdered,
    orderAmounts,
    pointsToShow,
    removedDishesOf,
} from '~/workflows/staff-orders/read/order-lines';
import {
    type ChargebackRow,
    moneyForStaff,
    type MoneyRows,
    type OnlinePayment,
    readMoneyRows,
    type RefundRow,
} from '~/workflows/staff-orders/read/order-money';

import { AddressNotes, collectorOf } from './collector';
import { pointsOfOrder } from './points-of-order';

export type CustomerOrder = Omit<OrderView, 'messagesBy'> &
    Pick<MailOrder, 'address' | 'againAddress' | 'paidAt'>;

const text = z.string().nullish();

const Item = z.object({
    id: z.string(),
    product_id: text,
    variant_id: text,
    metadata: z
        .object({
            kind: z.string().optional(),
            package: OrderedPackage.nullish(),
            position: z.number().optional(),
        })
        .nullish(),
    adjustments: z
        .array(z.object({ amount: z.coerce.number(), code: text }))
        .nullish(),
});
type Item = z.infer<typeof Item>;

const StoredOrder = z.object({
    id: z.string(),
    email: text,
    customer: z.object({ id: z.string(), has_account: z.boolean() }).nullish(),
    shipping_address: z
        .object({
            first_name: text,
            last_name: text,
            phone: text,
            metadata: AddressNotes,
        })
        .nullish(),
    promotions: z
        .array(z.object({ id: z.string(), code: z.string() }).nullish())
        .nullish(),
    items: z.array(Item).nullish(),
});
type StoredOrder = z.infer<typeof StoredOrder>;

const Product = z.object({
    id: z.string(),
    handle: z.string(),
    status: z.string(),
    metadata: z.object({ google_id: z.coerce.string().optional() }).nullish(),
    images: z
        .array(
            z.object({
                id: z.string(),
                rank: z.number(),
                url: z.string(),
                metadata: z
                    .object({ photo_id: z.coerce.string().optional() })
                    .nullish(),
            }),
        )
        .nullish(),
    variants: z.array(z.object({ id: z.string(), sku: text })).nullish(),
});
type Product = z.infer<typeof Product>;

interface DishFacts {
    readonly details:
        | {
              readonly mail_note: string | null;
              readonly unit: DishUnit;
          }
        | undefined;
    readonly product: Product | undefined;
}

interface OrderedItem {
    readonly choices: OrderedChoices;
    readonly goods: LineRow;
    readonly item: Item;
    readonly rows: readonly LineRow[];
}

interface OrderAsRead {
    readonly customerId: string | null;
    readonly items: readonly OrderedItem[];
    readonly money: MoneyRows;
    readonly record: OrderRow;
    readonly shownRows: readonly LineRow[];
    readonly stored: StoredOrder;
}

interface OrderToShow extends OrderAsRead {
    readonly booking: Booking | null;
    readonly isMoved: boolean;
    readonly lines: OrderLine[];
    readonly note: string;
    readonly ordering: PossibilityFacts['ordering'];
    readonly points: OrderView['points'];
    readonly receipts: OrderView['receipts'];
}

const MOVES: readonly StaffAction[] = [
    StaffAction.OrderDelay,
    StaffAction.OrderMove,
];

const OLDEST_FIRST = { order: { created_at: 'ASC', id: 'ASC' } } as const;

function momentOf(date: Date | null): string | null {
    return date === null ? null : new Date(date).toISOString();
}

function sum(values: readonly number[]): number {
    return values.reduce((total, value) => total + value, 0);
}

function ofOrder<Row>(
    rows: ReadonlyMap<string, Row>,
    orderId: string,
    name: string,
): Row {
    const row = rows.get(orderId);
    if (row === undefined) {
        throw new Error(`Order ${orderId} has no ${name}.`);
    }
    return row;
}

async function readRecords(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<ReadonlyMap<string, OrderRow>> {
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ order_id: [...orderIds] });
    return new Map(records.map((record) => [record.order_id, record]));
}

async function readStoredOrders(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<ReadonlyMap<string, StoredOrder>> {
    const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph(
        {
            entity: 'order',
            fields: [
                'id',
                'email',
                'customer.id',
                'customer.has_account',
                'shipping_address.first_name',
                'shipping_address.last_name',
                'shipping_address.phone',
                'shipping_address.metadata',
                'promotions.id',
                'promotions.code',
                'items.id',
                'items.detail.metadata',
                'items.metadata',
                'items.product_id',
                'items.variant_id',
                'items.adjustments.*',
            ],
            filters: { id: [...orderIds] },
        },
        { throwIfKeyNotFound: true },
    );
    return new Map(
        z
            .array(StoredOrder)
            .parse(data)
            .map((order) => [order.id, order]),
    );
}

async function readDishes(
    scope: MedusaContainer,
    items: readonly Item[],
): Promise<Map<string, DishFacts>> {
    const ids = [
        ...new Set(items.flatMap(({ product_id }) => product_id ?? [])),
    ];
    if (ids.length === 0) {
        return new Map();
    }
    const [{ data }, details] = await Promise.all([
        scope.resolve(ContainerRegistrationKeys.QUERY).graph({
            entity: 'product',
            fields: [
                'id',
                'handle',
                'status',
                'metadata',
                'images.id',
                'images.rank',
                'images.url',
                'images.metadata',
                'variants.id',
                'variants.sku',
            ],
            filters: { id: ids },
        }),
        scope
            .resolve<DishService>(DISH_MODULE)
            .listDishDetails({ product_id: ids }),
    ]);
    const products = z.array(Product).parse(data);
    return new Map(
        ids.map((id) => [
            id,
            {
                details: details.find(({ product_id }) => product_id === id),
                product: products.find((product) => product.id === id),
            },
        ]),
    );
}

function joinItems(
    { items }: StoredOrder,
    rows: readonly LineRow[],
): OrderedItem[] {
    return (items ?? [])
        .filter(({ metadata }) => metadata?.kind !== LineKind.Deposit)
        .flatMap((item) => {
            const ofItem = rows.filter(
                ({ line_item_id }) => line_item_id === item.id,
            );
            const goods = ofItem.find(({ part }) => part === AmountPart.Goods);
            return goods === undefined || goods.amount === 0
                ? []
                : [
                      {
                          choices: OrderedChoices.parse(goods.choices ?? []),
                          goods,
                          item,
                          rows: ofItem,
                      },
                  ];
        })
        .toSorted(
            (one, other) =>
                (one.item.metadata?.position ?? 0) -
                    (other.item.metadata?.position ?? 0) ||
                one.goods.created_at.getTime() -
                    other.goods.created_at.getTime() ||
                one.item.id.localeCompare(other.item.id),
        );
}

function lineOf(
    { goods, item, rows }: OrderedItem,
    dish: DishFacts | undefined,
    allergens: Pick<OrderLine, 'allergens'> | undefined,
): OrderLine {
    const product = dish?.product;
    const variant = product?.variants?.find(({ id }) => id === item.variant_id);
    return {
        ...lineAsOrdered(goods, rows, item.adjustments),
        id: item.id,
        dishId: item.product_id ?? null,
        googleId: product ? (product.metadata?.google_id ?? product.id) : null,
        address:
            product?.status === ProductStatus.PUBLISHED ? product.handle : null,
        productNumber: variant?.sku ?? null,
        photo: firstPhoto(product?.images),
        package: item.metadata?.package ?? null,
        allergens: allergens?.allergens ?? [],
        mailNote: dish?.details?.mail_note ?? '',
        unit: dish?.details?.unit ?? DishUnit.Piece,
    };
}

function lastAttemptOf(
    { language, received_at, way_to_pay }: OrderRow,
    payments: readonly OnlinePayment[],
    page: Locale | undefined,
): OrderView['lastAttempt'] {
    const attempts = payments.filter(
        ({ created_at }) =>
            way_to_pay === WayToPay.Online ||
            (received_at !== null && created_at >= received_at),
    );
    const last = attempts.toSorted(
        (one, other) =>
            other.attempt - one.attempt ||
            other.created_at.getTime() - one.created_at.getTime(),
    )[0];
    return last === undefined
        ? null
        : {
              method: last.method,
              state: last.state,
              startedAt: (last.made_at ?? last.created_at).toISOString(),
              payAddress:
                  last.state === PaymentState.Open &&
                  (page === undefined ||
                      StoredLocale.parse(last.language ?? language) === page)
                      ? paymentAddress(last.pay_address)
                      : null,
          };
}

function lateOf(
    { received_at }: OrderRow,
    booking: Booking | null,
    payments: readonly OnlinePayment[],
): LatePayment | null {
    const [first] = payments
        .filter(({ outcome }) => outcome === PaymentOutcome.Booked)
        .map(
            ({ created_at, made_at, paid_at }) =>
                paid_at ?? made_at ?? created_at,
        )
        .toSorted((one, other) => one.getTime() - other.getTime());
    if (booking === null || first === undefined) {
        return null;
    }
    const wasWaiting = received_at === null || received_at >= first;
    if (wasWaiting && first >= booking.starts_at) {
        return LatePayment.Over;
    }
    return booking.over_limit && booking.person === null
        ? LatePayment.Full
        : null;
}

function isPayMethod(paid: WayPaid): paid is PayMethod {
    return Object.values<string>(PayMethod).includes(paid);
}

function isSentBack(
    { mollie_payment_id: paymentId }: RefundRow,
    payments: readonly OnlinePayment[],
): boolean {
    return payments.some(
        ({ id, outcome }) =>
            id === paymentId && outcome === PaymentOutcome.PaidBack,
    );
}

function sentBackOf(
    refunds: readonly RefundRow[],
    payments: readonly OnlinePayment[],
): Pick<OrderView, 'returnedCents' | 'returningCents'> {
    const returnedCents = sum(
        refunds
            .filter(
                (refund) =>
                    REFUNDS_GONE_BACK.includes(refund.state) &&
                    isSentBack(refund, payments),
            )
            .map(({ amount_cents }) => amount_cents),
    );
    const paidTooMuch = sum(
        payments
            .filter(({ outcome }) => outcome === PaymentOutcome.PaidBack)
            .map(({ amount_cents }) => amount_cents),
    );
    return {
        returnedCents,
        returningCents: Math.max(0, paidTooMuch - returnedCents),
    };
}

function refundsOf(
    refunds: readonly RefundRow[],
    payments: readonly OnlinePayment[],
): OrderView['refunds'] {
    return refunds
        .filter((refund) => !isSentBack(refund, payments))
        .map((refund) => ({
            id: refund.id,
            amountCents: refund.amount_cents,
            purpose: refund.purpose,
            state: refund.state,
            way: refund.way,
            at: (
                refund.done_at ??
                refund.failed_at ??
                refund.requested_at
            ).toISOString(),
        }));
}

function chargebackOf(
    chargebacks: readonly ChargebackRow[],
): OrderView['chargeback'] {
    const open = chargebacks
        .filter(({ reversed_on }) => reversed_on === null)
        .toSorted((one, other) =>
            other.charged_back_on.localeCompare(one.charged_back_on),
        );
    return open[0] === undefined
        ? null
        : {
              amountCents: sum(open.map(({ amount_cents }) => amount_cents)),
              on: open[0].charged_back_on,
          };
}

async function readBookings(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<(orderId: string) => Booking | null> {
    const bookings = Map.groupBy(
        await scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupBookings({ order_id: [...orderIds] }, OLDEST_FIRST),
        ({ order_id }) => order_id,
    );
    return (orderId) => {
        const own = bookings.get(orderId) ?? [];
        return (
            own.find(({ state }) => state === BookingState.Active) ??
            own.at(-1) ??
            null
        );
    };
}

async function readMoved(
    scope: MedusaContainer,
    records: readonly OrderRow[],
): Promise<(record: OrderRow) => boolean> {
    const subjectsOf = ({ order_id, visible_number }: OrderRow) => [
        order_id,
        String(visible_number),
    ];
    const moves = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listActionLogs(
            {
                action: [...MOVES],
                result: ActionResult.Done,
                subject: records.flatMap(subjectsOf),
            },
            { select: ['id', 'subject'] },
        );
    const moved = new Set(moves.map(({ subject }) => subject));
    return (record) => subjectsOf(record).some((subject) => moved.has(subject));
}

async function readPointsOf(
    scope: MedusaContainer,
    orders: readonly OrderAsRead[],
): Promise<(order: OrderAsRead) => OrderView['points']> {
    const customerIds = new Set(
        orders.flatMap(({ customerId }) => customerId ?? []),
    );
    const entries =
        customerIds.size === 0
            ? []
            : await scope
                  .resolve<PointsService>(POINTS_MODULE)
                  .listPointsEntries(
                      {
                          customer_id: [...customerIds],
                          order_id: orders.map(({ record }) => record.order_id),
                      },
                      OLDEST_FIRST,
                  );
    const perOrder = Map.groupBy(entries, ({ order_id }) => order_id);
    return ({ customerId, record }) =>
        customerId === null
            ? null
            : pointsOfOrder(
                  (perOrder.get(record.order_id) ?? []).filter(
                      ({ customer_id }) => customer_id === customerId,
                  ),
              );
}

async function readAllergens(
    scope: MedusaContainer,
    items: readonly OrderedItem[],
): Promise<ReadonlyMap<string, Pick<OrderLine, 'allergens'> | undefined>> {
    const allergens = await lineAllergens(
        scope,
        items.map(({ choices, item }) => ({
            choices,
            dishId: item.product_id ?? null,
        })),
    );
    return new Map(items.map(({ item }, place) => [item.id, allergens[place]]));
}

async function customerOrderOf(
    scope: MedusaContainer,
    {
        booking,
        customerId,
        isMoved,
        items,
        lines,
        money: rows,
        note,
        ordering,
        points,
        receipts,
        record,
        shownRows,
        stored,
    }: OrderToShow,
    now: Date,
    page: Locale | undefined,
): Promise<CustomerOrder> {
    const { cash, chargebacks, online, refunds } = rows;
    const orderId = record.order_id;
    const money = moneyForStaff(record.state, rows);
    const removedDishes = removedDishesOf({
        chargebacks,
        lines: shownRows,
        refunds,
    });
    const amounts = orderAmounts(
        lines,
        removedDishes,
        depositOf(rows.lines),
        pointsToShow(points),
    );
    const time =
        booking === null
            ? null
            : { startsAt: booking.starts_at, endsAt: booking.ends_at };
    const coupons = (stored.promotions ?? []).flatMap((promotion) =>
        promotion ? [{ code: promotion.code, promotionId: promotion.id }] : [],
    );
    const isWaiting = record.state === OrderState.WaitingForPayment;
    const refusal =
        record.state === OrderState.PaymentExpired
            ? await readRefusalToTakeAgain(
                  scope,
                  {
                      coupons,
                      customerId,
                      emailKey: record.email_key,
                      lines: items.map(({ choices, goods, item }) => ({
                          choices,
                          dishId: item.product_id ?? null,
                          pieces: goods.amount,
                          variantId: item.variant_id ?? null,
                      })),
                      orderId,
                      phoneKey: record.phone_key,
                      pointsDiscountCents: amounts.total.pointsCents,
                      time,
                  },
                  now,
              )
            : isWaiting
              ? await refusalOfWelcome(scope, { coupons, orderId })
              : null;
    const number = String(record.visible_number);
    const { address, againAddress } = orderAddresses(number, record.access_key);
    const lastAttempt = lastAttemptOf(record, online, page);
    const paid = wayPaid(record, { cash, online });
    const contact = stored.shipping_address;
    return {
        number,
        state: record.state,
        payState: money.payState,
        ...(paid === OtherWay.Cash
            ? { way: WayToPay.Cash, method: null }
            : {
                  way: WayToPay.Online,
                  method: isPayMethod(paid)
                      ? paid
                      : (lastAttempt?.method ?? null),
              }),
        lines,
        removedDishes,
        amounts,
        pickup: time === null ? null : chosenTimeOf(time),
        contact: {
            firstName: contact?.first_name ?? '',
            lastName: contact?.last_name ?? '',
            phone: contact?.phone ?? '',
            email: textOrNull(stored.email),
        },
        placedAt: record.placed_at.toISOString(),
        receivedAt: momentOf(record.received_at),
        pickedUpAt: momentOf(record.picked_up_at),
        endedAt: momentOf(record.ended_at),
        heldUntil: momentOf(record.hold_until),
        late: lateOf(record, booking, online),
        paidCents: money.paidCents,
        openCents: money.openCents,
        owedCents: money.owedCents,
        points,
        receipts,
        account: customerId !== null,
        note,
        pickupChanged: isMoved,
        lastAttempt,
        refunds: refundsOf(refunds, online),
        ...sentBackOf(refunds, online),
        chargeback: chargebackOf(chargebacks),
        possible: orderPossibilities({
            openCents: money.openCents,
            ordering,
            refusal,
            state: record.state,
        }),
        collector: collectorOf(contact),
        paidAt: momentOf(money.paymentsNewestFirst[0]?.paidAt ?? null),
        address,
        againAddress,
    };
}

export async function readCustomerOrders(
    scope: MedusaContainer,
    orderIds: readonly string[],
    page?: Locale,
): Promise<CustomerOrder[]> {
    if (orderIds.length === 0) {
        return [];
    }
    const now = new Date();
    const ofOrders = { order_id: [...orderIds] };
    const [records, storedOrders, moneyOf, bookingOf, allNotes, allDocuments] =
        await Promise.all([
            readRecords(scope, orderIds),
            readStoredOrders(scope, orderIds),
            readMoneyRows(scope, orderIds),
            readBookings(scope, orderIds),
            scope
                .resolve<OrdersService>(ORDERS_MODULE)
                .listOrderNotes(
                    { ...ofOrders, from_customer: true },
                    OLDEST_FIRST,
                ),
            scope
                .resolve<DocumentsService>(DOCUMENTS_MODULE)
                .listDocuments(ofOrders, {
                    order: { made_on: 'ASC' },
                    select: ['id', 'order_id', 'kind', 'number', 'made_on'],
                }),
        ]);
    const orders = orderIds.map((orderId): OrderAsRead => {
        const stored = ofOrder(storedOrders, orderId, 'order of Medusa');
        const rows = moneyOf(orderId);
        const refunds = rows.refunds.toSorted(
            (one, other) =>
                one.requested_at.getTime() - other.requested_at.getTime(),
        );
        const shownRows = withoutOpenRefunds(rows.lines, refunds);
        return {
            customerId: stored.customer?.has_account
                ? stored.customer.id
                : null,
            items: joinItems(stored, shownRows),
            money: { ...rows, refunds },
            record: ofOrder(records, orderId, 'record'),
            shownRows,
            stored,
        };
    });
    const items = orders.flatMap((order) => order.items);
    const [dishes, allergens, pointsOf, ordering, isMoved] = await Promise.all([
        readDishes(
            scope,
            items.map(({ item }) => item),
        ),
        readAllergens(scope, items),
        readPointsOf(scope, orders),
        readSettings(SettingGroup.Ordering),
        readMoved(
            scope,
            orders.map(({ record }) => record),
        ),
    ]);
    const notes = Map.groupBy(allNotes, ({ order_id }) => order_id);
    const documents = Map.groupBy(allDocuments, ({ order_id }) => order_id);

    return Promise.all(
        orders.map((order) => {
            const { record } = order;
            const orderId = record.order_id;
            return customerOrderOf(
                scope,
                {
                    ...order,
                    booking: bookingOf(orderId),
                    isMoved: isMoved(record),
                    lines: order.items.map((ordered) =>
                        lineOf(
                            ordered,
                            dishes.get(ordered.item.product_id ?? ''),
                            allergens.get(ordered.item.id),
                        ),
                    ),
                    note: (notes.get(orderId) ?? [])
                        .map(({ text: written }) => written)
                        .join('\n'),
                    ordering,
                    points: pointsOf(order),
                    receipts: (documents.get(orderId) ?? []).map(
                        ({ id, kind, made_on, number }) => ({
                            id,
                            kind,
                            number,
                            madeOn: made_on.toISOString(),
                        }),
                    ),
                },
                now,
                page,
            );
        }),
    );
}

export async function readCustomerOrder(
    scope: MedusaContainer,
    orderId: string,
    page?: Locale,
): Promise<CustomerOrder> {
    const [order] = await readCustomerOrders(scope, [orderId], page);
    if (order === undefined) {
        throw new Error(`Order ${orderId} was not read.`);
    }
    return order;
}
