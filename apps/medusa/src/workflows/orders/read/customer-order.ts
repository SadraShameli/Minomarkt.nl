import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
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
import { type OrderRow, readRecord } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrderLineAmount } from '~/modules/orders/models/order-line-amount';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { Chargeback } from '~/modules/payments/models/chargeback';
import type { MolliePayment } from '~/modules/payments/models/mollie-payment';
import type { RefundRecord } from '~/modules/payments/models/refund-record';
import type { PaymentsService } from '~/modules/payments/service';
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
    readRefusalToTakeAgain,
    refusalOfWelcome,
} from '~/workflows/checkout/order-possibilities';
import { lineAllergens } from '~/workflows/menu/line-allergens';
import { orderAddresses } from '~/workflows/orders/order-addresses';
import { readOrderMoney } from '~/workflows/place/read-order-money';
import { depositOf } from '~/workflows/place/save-line-amounts';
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

import { AddressNotes, collectorOf } from './collector';
import { pointsOfOrder } from './points-of-order';

export type CustomerOrder = Omit<OrderView, 'messagesBy'> &
    Pick<MailOrder, 'address' | 'againAddress' | 'paidAt'>;

type LineRow = InferTypeOf<typeof OrderLineAmount>;
type MollieRow = InferTypeOf<typeof MolliePayment>;
type RefundRow = InferTypeOf<typeof RefundRecord>;
type ChargebackRow = InferTypeOf<typeof Chargeback>;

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

async function readStoredOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<StoredOrder> {
    const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph(
        {
            entity: 'order',
            fields: [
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
            filters: { id: orderId },
        },
        { throwIfKeyNotFound: true },
    );
    return StoredOrder.parse(data[0]);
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
    payments: readonly MollieRow[],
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
    payments: readonly MollieRow[],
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
    payments: readonly MollieRow[],
): boolean {
    return payments.some(
        ({ id, outcome }) =>
            id === paymentId && outcome === PaymentOutcome.PaidBack,
    );
}

function sentBackOf(
    refunds: readonly RefundRow[],
    payments: readonly MollieRow[],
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
    payments: readonly MollieRow[],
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

async function readBooking(
    scope: MedusaContainer,
    orderId: string,
): Promise<Booking | null> {
    const bookings = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings({ order_id: orderId }, OLDEST_FIRST);
    return (
        bookings.find(({ state }) => state === BookingState.Active) ??
        bookings.at(-1) ??
        null
    );
}

async function wasMoved(
    scope: MedusaContainer,
    { order_id, visible_number }: OrderRow,
): Promise<boolean> {
    const [move] = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listActionLogs(
            {
                action: [...MOVES],
                result: ActionResult.Done,
                subject: [order_id, String(visible_number)],
            },
            { select: ['id'], take: 1 },
        );
    return move !== undefined;
}

export async function readCustomerOrder(
    scope: MedusaContainer,
    orderId: string,
    page?: Locale,
): Promise<CustomerOrder> {
    const now = new Date();
    const ofOrder = { order_id: orderId };
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const [record, stored, rows, notes, attempts, cash, refunds, documents] =
        await Promise.all([
            readRecord(orders, orderId),
            readStoredOrder(scope, orderId),
            orders.listOrderLineAmounts(ofOrder, OLDEST_FIRST),
            orders.listOrderNotes(
                { ...ofOrder, from_customer: true },
                OLDEST_FIRST,
            ),
            payments.listMolliePayments(ofOrder),
            payments.listCashPayments(ofOrder),
            payments.listRefundRecords(ofOrder, {
                order: { requested_at: 'ASC' },
            }),
            scope
                .resolve<DocumentsService>(DOCUMENTS_MODULE)
                .listDocuments(ofOrder, {
                    order: { made_on: 'ASC' },
                    select: ['id', 'kind', 'number', 'made_on'],
                }),
        ]);
    const customerId = stored.customer?.has_account ? stored.customer.id : null;
    const shownRows = withoutOpenRefunds(rows, refunds);
    const items = joinItems(stored, shownRows);
    const [
        booking,
        chargebacks,
        dishes,
        allergens,
        entries,
        money,
        ordering,
        isMoved,
    ] = await Promise.all([
        readBooking(scope, orderId),
        payments.listChargebacks({
            mollie_payment_id: attempts.map(({ id }) => id),
        }),
        readDishes(
            scope,
            items.map(({ item }) => item),
        ),
        lineAllergens(
            scope,
            items.map(({ choices, item }) => ({
                choices,
                dishId: item.product_id ?? null,
            })),
        ),
        customerId === null
            ? []
            : scope
                  .resolve<PointsService>(POINTS_MODULE)
                  .listPointsEntries(
                      { ...ofOrder, customer_id: customerId },
                      OLDEST_FIRST,
                  ),
        readOrderMoney(scope, orderId),
        readSettings(SettingGroup.Ordering),
        wasMoved(scope, record),
    ]);

    const lines = items.map((ordered, place) =>
        lineOf(
            ordered,
            dishes.get(ordered.item.product_id ?? ''),
            allergens[place],
        ),
    );
    const points = customerId === null ? null : pointsOfOrder(entries);
    const removedDishes = removedDishesOf({
        chargebacks,
        lines: shownRows,
        refunds,
    });
    const amounts = orderAmounts(
        lines,
        removedDishes,
        depositOf(rows),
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
    const lastAttempt = lastAttemptOf(record, attempts, page);
    const paid = wayPaid(record, { cash, online: attempts });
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
        late: lateOf(record, booking, attempts),
        paidCents: money.paidCents,
        openCents: money.openCents,
        owedCents: money.owedCents,
        points,
        receipts: documents.map(({ id, kind, made_on, number: receipt }) => ({
            id,
            kind,
            number: receipt,
            madeOn: made_on.toISOString(),
        })),
        account: customerId !== null,
        note: notes.map((note) => note.text).join('\n'),
        pickupChanged: isMoved,
        lastAttempt,
        refunds: refundsOf(refunds, attempts),
        ...sentBackOf(refunds, attempts),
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
