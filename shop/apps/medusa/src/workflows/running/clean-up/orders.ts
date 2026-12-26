import type {
    INotificationModuleService,
    MedusaContainer,
} from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    PaymentState,
    RefundState,
} from '@minomarkt/shared/values/order';
import { PrivacyState } from '@minomarkt/shared/values/people';
import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { SmallLock, underSmallLock, withOrderLock } from '../../../lib/locks.ts';
import { COUPONS_MODULE } from '../../../modules/coupons/index.ts';
import type { CouponsService } from '../../../modules/coupons/service.ts';
import { DOCUMENTS_MODULE } from '../../../modules/documents/index.ts';
import type { DocumentsService } from '../../../modules/documents/service.ts';
import { LEDGER_MODULE } from '../../../modules/ledger/index.ts';
import type { LedgerService } from '../../../modules/ledger/service.ts';
import type { OrderRow } from '../../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../../modules/payments/index.ts';
import type { PaymentsService } from '../../../modules/payments/service.ts';
import { PEOPLE_MODULE } from '../../../modules/people/index.ts';
import type { PeopleService } from '../../../modules/people/service.ts';
import { PICKUP_MODULE } from '../../../modules/pickup/index.ts';
import type { PickupService } from '../../../modules/pickup/service.ts';
import { POINTS_MODULE } from '../../../modules/points/index.ts';
import type { PointsService } from '../../../modules/points/service.ts';
import { PRINTING_MODULE } from '../../../modules/printing/index.ts';
import type { PrintingService } from '../../../modules/printing/service.ts';
import { REVIEWS_MODULE } from '../../../modules/reviews/index.ts';
import type { ReviewsService } from '../../../modules/reviews/service.ts';
import { SYSTEM_MODULE } from '../../../modules/system/index.ts';
import type { SystemService } from '../../../modules/system/service.ts';
import { TELEGRAM_MODULE } from '../../../modules/telegram/index.ts';
import type { TelegramService } from '../../../modules/telegram/service.ts';
import { SubjectType, subjectText } from '../../messages/person-message.ts';
import { forEachRow, ROWS_AT_ONCE } from './batches.ts';
import { firstDayOfBooks, startOfBooks } from './periods.ts';

const WAITING_REFUNDS: readonly RefundState[] = [
    RefundState.Requested,
    RefundState.Waiting,
    RefundState.AtMollie,
];
const WAITING_PAYMENTS: readonly PaymentState[] = [
    PaymentState.Creating,
    PaymentState.Open,
    PaymentState.Pending,
];
const WAITING_PRIVACY: readonly PrivacyState[] = [
    PrivacyState.Confirmed,
    PrivacyState.Waiting,
    PrivacyState.Working,
    PrivacyState.Failed,
];
const COPIES_OF_ORDERS: readonly OutsideCopyService[] = [
    OutsideCopyService.AlgoliaOrders,
    OutsideCopyService.GoogleAnalytics,
];

const Carts = z.array(z.object({ cart_id: z.string() }));
const Collections = z.array(z.object({ payment_collection_id: z.string() }));
const Fulfillments = z.array(z.object({ fulfillment_id: z.string() }));
const Addresses = z.array(
    z.object({ delivery_address_id: z.string().nullable() }),
);

type NotificationsWithDelete = INotificationModuleService & {
    deleteNotifications(selector: object): Promise<void>;
};

type LinkSide = readonly [module: string, key: string];

const SideOf = {
    Cart: [Modules.CART, 'cart_id'],
    Fulfillment: [Modules.FULFILLMENT, 'fulfillment_id'],
    Order: [Modules.ORDER, 'order_id'],
    PaymentCollection: [Modules.PAYMENT, 'payment_collection_id'],
    Promotion: [Modules.PROMOTION, 'promotion_id'],
} as const satisfies Readonly<Record<string, LinkSide>>;

function linksOf(
    scope: MedusaContainer,
    [first, firstKey]: LinkSide,
    [second, secondKey]: LinkSide,
) {
    const links = scope
        .resolve(ContainerRegistrationKeys.LINK)
        .getLinkModule(first, firstKey, second, secondKey);
    if (links === undefined) {
        throw new Error(`No links between ${first} and ${second}`);
    }
    return links;
}

function idsOf(rows: readonly { readonly id: string }[]): string[] {
    return rows.map(({ id }) => id);
}

async function hasOpenPrivacyRequest(
    scope: MedusaContainer,
    { email_key, phone_key }: OrderRow,
): Promise<boolean> {
    const persons = [
        ...(email_key === null ? [] : [{ email_key }]),
        ...(phone_key === null ? [] : [{ phone_key }]),
    ];
    if (persons.length === 0) {
        return false;
    }
    const open = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listPrivacyRequests(
            { $or: persons, state: WAITING_PRIVACY },
            { select: ['id'], take: 1 },
        );
    return open.length > 0;
}

async function mustWait(
    scope: MedusaContainer,
    record: OrderRow,
    now: Date,
): Promise<boolean> {
    const ofOrder = { order_id: record.order_id };
    const inBooks = { $gte: firstDayOfBooks(now) };
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const [refunds, online, booked] = await Promise.all([
        payments.listRefundRecords(
            { ...ofOrder, state: WAITING_REFUNDS },
            { select: ['id'], take: 1 },
        ),
        payments.listMolliePayments(ofOrder, { select: ['id', 'state'] }),
        scope
            .resolve<LedgerService>(LEDGER_MODULE)
            .listAmountRows(
                { ...ofOrder, booked_on: inBooks },
                { select: ['id'], take: 1 },
            ),
    ]);
    const chargebacks = await payments.listChargebacks(
        {
            $or: [{ charged_back_on: inBooks }, { reversed_on: inBooks }],
            mollie_payment_id: idsOf(online),
        },
        { select: ['id'], take: 1 },
    );
    return (
        refunds.length > 0 ||
        booked.length > 0 ||
        chargebacks.length > 0 ||
        online.some(({ state }) => WAITING_PAYMENTS.includes(state)) ||
        hasOpenPrivacyRequest(scope, record)
    );
}

async function letPointsGo(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const points = scope.resolve<PointsService>(POINTS_MODULE);
    const ofOrder = { order_id: orderId };
    const entries = await points.listPointsEntries(ofOrder, {
        select: ['customer_id'],
    });
    const customers = new Set(entries.map((entry) => entry.customer_id));
    for (const customerId of [...customers].toSorted()) {
        await underSmallLock(scope, SmallLock.points(customerId), () =>
            points.updatePointsEntries({
                data: { order_id: null },
                selector: { ...ofOrder, customer_id: customerId },
            }),
        );
    }
}

async function removeReservations(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const lines = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderLineAmounts(
            { order_id: orderId },
            { select: ['line_item_id'] },
        );
    if (lines.length === 0) {
        return;
    }
    const inventory = scope.resolve(Modules.INVENTORY);
    const reservations = await inventory.listReservationItems(
        {
            $or: lines.flatMap(({ line_item_id }) => [
                { line_item_id },
                { external_id: { $like: `%${line_item_id}%` } },
            ]),
        } as Parameters<typeof inventory.listReservationItems>[0],
        { select: ['id'], withDeleted: true },
    );
    await inventory.deleteReservationItems(idsOf(reservations));
}

async function removeMoney(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const ofOrder = { order_id: orderId };
    const online = await payments.listMolliePayments(ofOrder, {
        select: ['id'],
    });
    if (online.length > 0) {
        await payments.deleteChargebacks({
            mollie_payment_id: idsOf(online),
        });
    }
    await payments.deleteRefundRecords(ofOrder);
    await payments.deleteMolliePayments(ofOrder);
    await payments.deleteCashPayments(ofOrder);
    await scope
        .resolve<LedgerService>(LEDGER_MODULE)
        .deleteAmountRows(ofOrder);
}

async function removeOwnRows(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const ofOrder = { order_id: orderId };
    await scope
        .resolve<DocumentsService>(DOCUMENTS_MODULE)
        .deleteDocuments(ofOrder);
    await scope
        .resolve<PrintingService>(PRINTING_MODULE)
        .deletePrintJobs(ofOrder);
    await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .deletePickupBookings(ofOrder);
    await scope
        .resolve<CouponsService>(COUPONS_MODULE)
        .deleteCouponUses(ofOrder);
    await scope
        .resolve<ReviewsService>(REVIEWS_MODULE)
        .deleteReviewRequests(ofOrder);
    await scope
        .resolve<TelegramService>(TELEGRAM_MODULE)
        .deleteTelegramCards(ofOrder);
}

async function removeMessages(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const system = scope.resolve<SystemService>(SYSTEM_MODULE);
    const subject = subjectText({ id: orderId, type: SubjectType.Order });
    const ofOrder = { subject: { $like: `${subject}%` } };
    const messages = await system.listMessages(ofOrder, { select: ['key'] });
    if (messages.length > 0) {
        await scope
            .resolve<NotificationsWithDelete>(Modules.NOTIFICATION)
            .deleteNotifications({
                idempotency_key: messages.map(({ key }) => key),
            });
    }
    await system.deleteMessages(ofOrder);
    await system.deleteOutsideCopies({
        service: COPIES_OF_ORDERS,
        subject: { $like: `${orderId}%` },
    });
}

export async function removeCarts(
    scope: MedusaContainer,
    cartIds: readonly string[],
): Promise<void> {
    if (cartIds.length === 0) {
        return;
    }
    const ofCarts = { cart_id: [...cartIds] };
    const carts = scope.resolve(Modules.CART);
    const collections = linksOf(scope, SideOf.Cart, SideOf.PaymentCollection);
    const [rows, collectionLinks] = await Promise.all([
        carts.listCarts(
            { id: [...cartIds] },
            {
                select: ['id', 'billing_address_id', 'shipping_address_id'],
                withDeleted: true,
            },
        ),
        collections.list(ofCarts, { withDeleted: true }),
    ]);
    const addressIds = rows.flatMap((cart) =>
        [cart.billing_address_id, cart.shipping_address_id].filter(
            (id) => typeof id === 'string',
        ),
    );
    await scope
        .resolve(Modules.PAYMENT)
        .deletePaymentCollections(
            Collections.parse(collectionLinks).map(
                (link) => link.payment_collection_id,
            ),
        );
    await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .deletePickupBookings({ ...ofCarts, order_id: null });
    await scope
        .resolve<CouponsService>(COUPONS_MODULE)
        .deleteCouponUses({ ...ofCarts, order_id: null });
    await carts.deleteAddresses(addressIds);
    await carts.deleteCarts([...cartIds]);
    await collections.delete(ofCarts);
    await linksOf(scope, SideOf.Cart, SideOf.Promotion).delete(ofCarts);
}

async function removeFulfillments(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const ofOrder = { order_id: orderId };
    const links = linksOf(scope, SideOf.Order, SideOf.Fulfillment);
    const fulfillmentIds = Fulfillments.parse(
        await links.list(ofOrder, { withDeleted: true }),
    ).map((link) => link.fulfillment_id);
    await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .transaction(async (database) => {
            const removed = Addresses.parse(
                await database('fulfillment')
                    .whereIn('id', fulfillmentIds)
                    .delete('delivery_address_id'),
            );
            await database('fulfillment_address')
                .whereIn(
                    'id',
                    removed.flatMap(({ delivery_address_id }) =>
                        delivery_address_id === null
                            ? []
                            : [delivery_address_id],
                    ),
                )
                .delete();
        });
    await links.delete(ofOrder);
}

async function removeMedusaOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const ofOrder = { order_id: orderId };
    const carts = linksOf(scope, SideOf.Order, SideOf.Cart);
    const collections = linksOf(scope, SideOf.Order, SideOf.PaymentCollection);
    await removeCarts(
        scope,
        Carts.parse(await carts.list(ofOrder, { withDeleted: true })).map(
            (link) => link.cart_id,
        ),
    );
    await carts.delete(ofOrder);
    await scope
        .resolve(Modules.PAYMENT)
        .deletePaymentCollections(
            Collections.parse(
                await collections.list(ofOrder, { withDeleted: true }),
            ).map((link) => link.payment_collection_id),
        );
    await collections.delete(ofOrder);
    await removeFulfillments(scope, orderId);
    await linksOf(scope, SideOf.Order, SideOf.Promotion).delete(ofOrder);
    await scope.resolve(Modules.ORDER).deleteOrders([orderId]);
}

async function removeRecord(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const ofOrder = { order_id: orderId };
    await orders.deleteOrderLineAmounts(ofOrder);
    await orders.deleteOrderNotes(ofOrder);
    await orders.deleteOrderStateChanges(ofOrder);
    await orders.deleteOrderRecords(ofOrder);
}

export async function removeOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<boolean> {
    const now = new Date();
    const [record] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { ended_at: { $lt: startOfBooks(now) }, order_id: orderId },
            { take: 1 },
        );
    if (!record || (await mustWait(scope, record, now))) {
        return false;
    }
    await letPointsGo(scope, orderId);
    await removeReservations(scope, orderId);
    await removeMoney(scope, orderId);
    await removeOwnRows(scope, orderId);
    await removeMessages(scope, orderId);
    await removeMedusaOrder(scope, orderId);
    await removeRecord(scope, orderId);
    return true;
}

const removeOrderStep = createStep(
    'remove-order',
    async ({ orderId }: { orderId: string }, { container }) =>
        new StepResponse(await removeOrder(container, orderId)),
);

export const removeOldOrder = createWorkflow(
    'remove-old-order',
    (input: WorkflowData<{ orderId: string }>) =>
        new WorkflowResponse(
            withOrderLock(input.orderId, () => removeOrderStep(input)),
        ),
);

export async function removeOldOrders(
    scope: MedusaContainer,
): Promise<number> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const ended = { ended_at: { $lt: startOfBooks(new Date()) } };
    return forEachRow(
        (after) =>
            orders.listOrderRecords(
                { ...after, ...ended },
                {
                    order: { id: 'ASC' },
                    select: ['id', 'order_id'],
                    take: ROWS_AT_ONCE,
                },
            ),
        async ({ order_id: orderId }) => {
            const { result } = await removeOldOrder(scope).run({
                input: { orderId },
            });
            return result;
        },
    );
}
