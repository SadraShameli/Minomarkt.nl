import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    ProductStatus,
} from '@medusajs/framework/utils';
import type { CustomerOrder as MailOrder } from '@minomarkt/emails/lib/values';
import { roundToCents } from '@minomarkt/money';
import { coolingOff } from '@minomarkt/shared/cooling-off';
import type {
    AmountColumns,
    Amounts,
    LineAmounts,
    RateAmounts,
} from '@minomarkt/shared/shapes/amounts';
import { OrderedPackage } from '@minomarkt/shared/shapes/catalogue';
import { OrderedChoices } from '@minomarkt/shared/shapes/choices';
import type { OrderLine, OrderView } from '@minomarkt/shared/shapes/order';
import { CategoryKind } from '@minomarkt/shared/values/catalogue';
import {
    AmountPart,
    BookingState,
    LatePayment,
    OrderState,
    PaymentOutcome,
    PaymentState,
    PointsKind,
    PointsState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { payState } from '@minomarkt/shared/values/order-steps';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { COUPONS_MODULE } from '../../../modules/coupons/index.ts';
import type { CouponsService } from '../../../modules/coupons/service.ts';
import { DISH_MODULE } from '../../../modules/dish/index.ts';
import type { DishService } from '../../../modules/dish/service.ts';
import { DOCUMENTS_MODULE } from '../../../modules/documents/index.ts';
import type { DocumentsService } from '../../../modules/documents/service.ts';
import { type OrderRow, readRecord } from '../../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrderLineAmount } from '../../../modules/orders/models/order-line-amount.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../../modules/payments/index.ts';
import type { Chargeback } from '../../../modules/payments/models/chargeback.ts';
import type { MolliePayment } from '../../../modules/payments/models/mollie-payment.ts';
import type { RefundRecord } from '../../../modules/payments/models/refund-record.ts';
import type { PaymentsService } from '../../../modules/payments/service.ts';
import { PICKUP_MODULE } from '../../../modules/pickup/index.ts';
import type { Booking, PickupService } from '../../../modules/pickup/service.ts';
import { chosenTimeOf } from '../../../modules/pickup/times.ts';
import { POINTS_MODULE } from '../../../modules/points/index.ts';
import type { PointsEntry } from '../../../modules/points/models/points-entry.ts';
import type { PointsService } from '../../../modules/points/service.ts';
import { STAFF_MODULE } from '../../../modules/staff/index.ts';
import type { StaffService } from '../../../modules/staff/service.ts';
import { readSettings } from '../../../modules/system/settings/read.ts';
import { LineKind } from '../../cart/read-cart.ts';
import {
    orderPossibilities,
    readRefusalToTakeAgain,
} from '../../checkout/order-possibilities.ts';
import { lineAllergens } from '../../menu/line-allergens.ts';
import { readOrderMoney } from '../../place/read-order-money.ts';
import { orderAddresses } from '../order-messages.ts';

export type CustomerOrder = OrderView &
    Pick<MailOrder, 'address' | 'againAddress' | 'collector' | 'paidAt'>;

type LineRow = InferTypeOf<typeof OrderLineAmount>;
type MollieRow = InferTypeOf<typeof MolliePayment>;
type RefundRow = InferTypeOf<typeof RefundRecord>;
type ChargebackRow = InferTypeOf<typeof Chargeback>;
type EntryRow = InferTypeOf<typeof PointsEntry>;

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
    customer: z
        .object({ id: z.string(), has_account: z.boolean() })
        .nullish(),
    shipping_address: z
        .object({
            first_name: text,
            last_name: text,
            phone: text,
            metadata: z
                .object({
                    collector: z
                        .object({ name: z.string(), phone: z.string() })
                        .optional(),
                })
                .nullish(),
        })
        .nullish(),
    items: z.array(Item).nullish(),
});
type StoredOrder = z.infer<typeof StoredOrder>;

const Product = z.object({
    id: z.string(),
    handle: z.string(),
    status: z.string(),
    metadata: z
        .object({ google_id: z.coerce.string().optional() })
        .nullish(),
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
    categories: z
        .array(
            z.object({
                metadata: z
                    .object({ kind: z.enum(CategoryKind).nullish() })
                    .nullish(),
            }),
        )
        .nullish(),
    variants: z
        .array(z.object({ id: z.string(), sku: text }))
        .nullish(),
});
type Product = z.infer<typeof Product>;

interface DishFacts {
    readonly details:
        | {
              readonly mail_note: string | null;
              readonly packaged: boolean | null;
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

const CENTS = [
    'grossCents',
    'packageCents',
    'couponCents',
    'pointsCents',
    'netCents',
    'baseCents',
    'vatCents',
] as const;

const NO_CENTS: AmountColumns = {
    grossCents: 0,
    packageCents: 0,
    couponCents: 0,
    pointsCents: 0,
    netCents: 0,
    baseCents: 0,
    vatCents: 0,
};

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

function addColumns(rows: readonly AmountColumns[]): AmountColumns {
    return rows.reduce(
        (total, row) =>
            CENTS.reduce(
                (next, name) => ({ ...next, [name]: total[name] + row[name] }),
                NO_CENTS,
            ),
        NO_CENTS,
    );
}

async function readStoredOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<StoredOrder> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph(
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
                    'items.id',
                    'items.product_id',
                    'items.variant_id',
                    'items.metadata',
                    'items.adjustments.amount',
                    'items.adjustments.code',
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
                'categories.metadata',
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
            return goods === undefined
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

function couponsOf({ adjustments }: Item): LineAmounts['coupons'] {
    const perCode = new Map<string, number>();
    for (const { amount, code } of adjustments ?? []) {
        if (code) {
            perCode.set(
                code,
                (perCode.get(code) ?? 0) + roundToCents(amount),
            );
        }
    }
    return [...perCode].map(([code, cents]) => ({ code, cents }));
}

function amountsOfRow(row: LineRow, item: Item): LineAmounts {
    return {
        lineId: row.line_item_id,
        part: row.part,
        vatRate: row.vat_rate,
        pieces: row.amount,
        grossCents: row.gross_cents,
        packageCents: row.package_cents,
        couponCents: row.coupon_cents,
        pointsCents: row.points_cents,
        netCents: row.net_cents,
        baseCents: row.net_cents - row.vat_cents,
        vatCents: row.vat_cents,
        coupons: row.part === AmountPart.Goods ? couponsOf(item) : [],
    };
}

function refundedOf(rows: readonly LineRow[]): AmountColumns {
    return addColumns(
        rows.map((row) => ({
            grossCents: row.refunded_gross_cents,
            packageCents: row.refunded_package_cents,
            couponCents: row.refunded_coupon_cents,
            pointsCents: row.refunded_points_cents,
            netCents: row.refunded_net_cents,
            baseCents: row.refunded_net_cents - row.refunded_vat_cents,
            vatCents: row.refunded_vat_cents,
        })),
    );
}

function photoOf(product: Product | undefined): OrderLine['photo'] {
    const [first] = (product?.images ?? []).toSorted(
        (one, other) => one.rank - other.rank,
    );
    return first === undefined
        ? null
        : {
              id: first.metadata?.photo_id ?? first.id,
              address: first.url,
              alternativeText: '',
          };
}

function lineOf(
    { choices, goods, item, rows }: OrderedItem,
    dish: DishFacts | undefined,
    allergens: Pick<OrderLine, 'allergens' | 'allergensChecked'> | undefined,
): OrderLine {
    const product = dish?.product;
    const variant = product?.variants?.find(
        ({ id }) => id === item.variant_id,
    );
    return {
        id: item.id,
        dishId: item.product_id ?? null,
        googleId: product
            ? (product.metadata?.google_id ?? product.id)
            : null,
        address:
            product?.status === ProductStatus.PUBLISHED
                ? product.handle
                : null,
        productNumber: variant?.sku ?? null,
        name: goods.name,
        photo: photoOf(product),
        pieces: goods.amount,
        choices,
        package: item.metadata?.package ?? null,
        allergens: allergens?.allergens ?? [],
        allergensChecked: allergens?.allergensChecked ?? false,
        mailNote: dish?.details?.mail_note ?? '',
        pieceCents:
            goods.amount === 0
                ? 0
                : Math.round(goods.gross_cents / goods.amount),
        amounts: rows.map((row) => amountsOfRow(row, item)),
        refundedPieces: goods.refunded_amount,
        refunded: refundedOf(rows),
    };
}

function sumPerRate(lines: readonly LineAmounts[]): RateAmounts[] {
    const groups = Map.groupBy(
        lines,
        ({ part, vatRate }) => `${part}:${vatRate}`,
    );
    return [...groups.values()]
        .flatMap(([first, ...others]) =>
            first === undefined
                ? []
                : [
                      {
                          part: first.part,
                          vatRate: first.vatRate,
                          ...addColumns([first, ...others]),
                      },
                  ],
        )
        .toSorted(
            (one, other) =>
                Number(one.part === AmountPart.Deposit) -
                    Number(other.part === AmountPart.Deposit) ||
                one.vatRate - other.vatRate,
        );
}

function amountsOfOrder(
    lines: readonly OrderLine[],
    points: Pick<Amounts, 'pointsEarned' | 'pointsSpent'>,
): Amounts {
    const all = lines.flatMap(({ amounts }) => amounts);
    const goods = all.filter(({ part }) => part === AmountPart.Goods);
    const coupons = new Map<string, number>();
    for (const { cents, code } of goods.flatMap((line) => line.coupons)) {
        coupons.set(code, (coupons.get(code) ?? 0) + cents);
    }
    const savings = new Map<string, number>();
    for (const { amounts, package: ordered } of lines) {
        if (ordered !== null) {
            savings.set(
                ordered.key,
                (savings.get(ordered.key) ?? 0) +
                    sum(amounts.map(({ packageCents }) => packageCents)),
            );
        }
    }
    return {
        lines: all,
        rates: sumPerRate(all),
        total: addColumns(all),
        coupons: [...coupons].map(([code, cents]) => ({
            code,
            cents,
            pieces: null,
        })),
        packages: [...savings].map(([key, savingCents]) => ({
            key,
            savingCents,
        })),
        goodsCents: sum(goods.map(({ grossCents }) => grossCents)),
        depositCents: sum(
            all
                .filter(({ part }) => part === AmountPart.Deposit)
                .map(({ grossCents }) => grossCents),
        ),
        ...points,
    };
}

function pointsOfOrder(
    entries: readonly EntryRow[],
): NonNullable<OrderView['points']> {
    const total = (
        kind: PointsKind,
        ...states: readonly PointsState[]
    ): number =>
        Math.abs(
            sum(
                entries
                    .filter(
                        (entry) =>
                            entry.kind === kind &&
                            states.includes(entry.state),
                    )
                    .map(({ points }) => points),
            ),
        );
    return {
        spent: total(PointsKind.Redeemed, PointsState.Final, PointsState.Held),
        expected: total(PointsKind.Earned, PointsState.Pending),
        earned: total(PointsKind.Earned, PointsState.Final),
        givenBack: total(PointsKind.Restored, PointsState.Final),
        takenOff: total(PointsKind.Reversed, PointsState.Final),
    };
}

function lastAttemptOf(
    { received_at, way_to_pay }: OrderRow,
    payments: readonly MollieRow[],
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
                  last.state === PaymentState.Open ? last.pay_address : null,
          };
}

function lateOf(
    { received_at }: OrderRow,
    booking: Booking | null,
    payments: readonly MollieRow[],
): LatePayment | null {
    const [first] = payments
        .filter(({ outcome }) => outcome === PaymentOutcome.Booked)
        .map(({ created_at, made_at, paid_at }) =>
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

function refundsOf(
    refunds: readonly RefundRow[],
    payments: readonly MollieRow[],
): OrderView['refunds'] {
    const sentBack = new Set(
        payments
            .filter(({ outcome }) => outcome === PaymentOutcome.PaidBack)
            .map(({ id }) => id),
    );
    return refunds
        .filter(
            ({ mollie_payment_id: id }) => id === null || !sentBack.has(id),
        )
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

async function readCouponsOfOrder(
    scope: MedusaContainer,
    orderId: string,
    amounts: Amounts,
): Promise<{ code: string; promotionId: string }[]> {
    if (amounts.coupons.length === 0) {
        return [];
    }
    const uses = await scope
        .resolve<CouponsService>(COUPONS_MODULE)
        .listCouponUses({ order_id: orderId });
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'promotion',
            fields: ['id', 'code'],
            filters: { id: uses.map(({ promotion_id }) => promotion_id) },
        });
    return z
        .array(z.object({ id: z.string(), code: z.string() }))
        .parse(data)
        .filter(({ code }) =>
            amounts.coupons.some((coupon) => coupon.code === code),
        )
        .map(({ code, id }) => ({ code, promotionId: id }));
}

export async function readCustomerOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<CustomerOrder> {
    const now = new Date();
    const ofOrder = { order_id: orderId };
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const [record, stored, rows, notes, attempts, refunds, documents] =
        await Promise.all([
            readRecord(orders, orderId),
            readStoredOrder(scope, orderId),
            orders.listOrderLineAmounts(ofOrder, OLDEST_FIRST),
            orders.listOrderNotes(
                { ...ofOrder, from_customer: true },
                OLDEST_FIRST,
            ),
            payments.listMolliePayments(ofOrder),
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
    const customerId = stored.customer?.has_account
        ? stored.customer.id
        : null;
    const items = joinItems(stored, rows);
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
                choiceIds: choices.flatMap(({ choiceId }) => choiceId ?? []),
                dishId: item.product_id ?? null,
                lineId: item.id,
            })),
        ),
        customerId === null
            ? []
            : scope
                  .resolve<PointsService>(POINTS_MODULE)
                  .listPointsEntries({ ...ofOrder, customer_id: customerId }),
        readOrderMoney(scope, orderId),
        readSettings(SettingGroup.Ordering),
        wasMoved(scope, record),
    ]);

    const lines = items.map((ordered) =>
        lineOf(
            ordered,
            dishes.get(ordered.item.product_id ?? ''),
            allergens.get(ordered.item.id),
        ),
    );
    const points = customerId === null ? null : pointsOfOrder(entries);
    const amounts = amountsOfOrder(lines, {
        pointsEarned: points === null ? 0 : points.earned || points.expected,
        pointsSpent: points?.spent ?? 0,
    });
    const answer = coolingOff(
        lines.map(({ dishId, name }) => {
            const dish = dishes.get(dishId ?? '');
            return {
                name,
                packaged: dish?.details?.packaged ?? null,
                categoryKinds: (dish?.product?.categories ?? []).map(
                    ({ metadata }) => metadata?.kind ?? null,
                ),
            };
        }),
    );
    const time =
        booking === null
            ? null
            : { startsAt: booking.starts_at, endsAt: booking.ends_at };
    const refusal =
        record.state === OrderState.PaymentExpired
            ? await readRefusalToTakeAgain(
                  scope,
                  {
                      coupons: await readCouponsOfOrder(
                          scope,
                          orderId,
                          amounts,
                      ),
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
            : null;
    const number = String(record.visible_number);
    const { address, againAddress } = orderAddresses(
        number,
        record.access_key,
    );
    const lastAttempt = lastAttemptOf(record, attempts);
    const contact = stored.shipping_address;
    return {
        number,
        state: record.state,
        payState: payState(
            money.paidCents,
            money.refundedCents,
            money.chargedBackCents,
        ),
        way: record.way_to_pay,
        method:
            record.way_to_pay === WayToPay.Online
                ? (lastAttempt?.method ?? null)
                : null,
        lines,
        amounts,
        pickup: time === null ? null : chosenTimeOf(time),
        contact: {
            firstName: contact?.first_name ?? '',
            lastName: contact?.last_name ?? '',
            phone: contact?.phone ?? '',
            email: stored.email || null,
        },
        placedAt: record.placed_at.toISOString(),
        receivedAt: momentOf(record.received_at),
        pickedUpAt: momentOf(record.picked_up_at),
        endedAt: momentOf(record.ended_at),
        heldUntil: momentOf(record.hold_until),
        late: lateOf(record, booking, attempts),
        paidCents: money.paidCents,
        openCents: money.openCents,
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
        returnedCents: sum(
            attempts
                .filter(({ outcome }) => outcome === PaymentOutcome.PaidBack)
                .map(({ amount_cents }) => amount_cents),
        ),
        chargeback: chargebackOf(chargebacks),
        coolingOff: answer,
        withdrawalAskedAt: momentOf(record.withdrawal_asked_at),
        possible: orderPossibilities({
            coolingOff: answer.answer,
            now,
            openCents: money.openCents,
            ordering,
            pickedUpAt: record.picked_up_at,
            refusal,
            state: record.state,
            withdrawalAskedAt: record.withdrawal_asked_at,
        }),
        collector: contact?.metadata?.collector ?? null,
        paidAt: momentOf(money.paymentsNewestFirst[0]?.paidAt ?? null),
        address,
        againAddress,
    };
}
