import { Modules } from '@medusajs/framework/utils';
import { personKeys } from '@minomarkt/medusa/src/lib/person-key';
import { LEDGER_MODULE } from '@minomarkt/medusa/src/modules/ledger/index';
import type { LedgerService } from '@minomarkt/medusa/src/modules/ledger/service';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { PEOPLE_MODULE } from '@minomarkt/medusa/src/modules/people/index';
import type { PeopleService } from '@minomarkt/medusa/src/modules/people/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { POINTS_MODULE } from '@minomarkt/medusa/src/modules/points/index';
import {
    PointsCause,
    type PointsService,
} from '@minomarkt/medusa/src/modules/points/service';
import { TELEGRAM_MODULE } from '@minomarkt/medusa/src/modules/telegram/index';
import type { TelegramService } from '@minomarkt/medusa/src/modules/telegram/service';
import { FORGOTTEN_MARK } from '@minomarkt/medusa/src/telegram/card';
import { removeOldOrders } from '@minomarkt/medusa/src/workflows/running/clean-up/orders';
import { firstDayOfBooks } from '@minomarkt/medusa/src/workflows/running/clean-up/periods';
import { addMinutes, dayOf, momentOf } from '@minomarkt/shared/dates';
import {
    AmountPart,
    AmountRowKind,
    OrderState,
    PaymentOutcome,
    PaymentState,
    PointsKind,
    PointsState,
    RefundPurpose,
    RefundSource,
    RefundState,
    RefundWay,
    WayToPay,
} from '@minomarkt/shared/values/order';
import {
    Channel,
    PrivacyKind,
    PrivacyState,
} from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';

const CUSTOMER = 'cus_invented';
const booksStart = momentOf(firstDayOfBooks(new Date()), '00:00');
const lastMomentOfOldYear = new Date(booksStart.getTime() - 1);
const yearsBefore = new Date(booksStart.getTime() - 400 * 86_400_000);

let shop: StartedShop;
let lastNumber = 900_000;

async function makeOrder(
    endedAt: Date | null,
    placedAt: Date = yearsBefore,
): Promise<{ orderId: string; paymentId: string }> {
    const order = await shop.scope.resolve(Modules.ORDER).createOrders({
        currency_code: 'eur',
        email: 'klant@example.test',
        items: [{ quantity: 1, title: 'Soep', unit_price: 5.5 }],
        shipping_address: { first_name: 'Verzonnen', phone: '0612345678' },
    });
    const orderId = order.id;
    lastNumber += 1;
    const orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
    await orders.createOrderRecords({
        access_key: `key-${orderId}`,
        channel: Channel.Site,
        ended_at: endedAt,
        order_id: orderId,
        placed_at: placedAt,
        state:
            endedAt === null ? OrderState.PaymentExpired : OrderState.PickedUp,
        visible_number: lastNumber,
        way_to_pay: WayToPay.Online,
    });
    await orders.createOrderStateChanges({
        changed_at: placedAt,
        channel: Channel.Site,
        order_id: orderId,
        to_state: OrderState.Received,
    });
    const payment = await shop.scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .createMolliePayments({
            amount_cents: 550,
            order_id: orderId,
            outcome: PaymentOutcome.Booked,
            state: PaymentState.Paid,
        });
    await shop.scope.resolve<LedgerService>(LEDGER_MODULE).createAmountRows({
        base_cents: 505,
        booked_on: '2015-01-05',
        coupon_cents: 0,
        gross_cents: 550,
        kind: AmountRowKind.Sale,
        net_cents: 550,
        order_id: orderId,
        package_cents: 0,
        part: AmountPart.Goods,
        points_cents: 0,
        source_id: orderId,
        tax_day: '2015-01-05',
        vat_cents: 45,
        vat_rate: 900,
    });
    await shop.scope.resolve<PointsService>(POINTS_MODULE).createPointsEntries({
        cause: PointsCause.PickedUp,
        customer_id: CUSTOMER,
        key: `picked-up:${orderId}`,
        kind: PointsKind.Earned,
        order_id: orderId,
        points: 5,
        state: PointsState.Final,
    });
    return { orderId, paymentId: payment.id };
}

async function isThere(orderId: string): Promise<boolean> {
    const [records, rows, orders] = await Promise.all([
        shop.scope.resolve<OrdersService>(ORDERS_MODULE).listOrderRecords({
            order_id: orderId,
        }),
        shop.scope.resolve<LedgerService>(LEDGER_MODULE).listAmountRows({
            order_id: orderId,
        }),
        shop.scope.resolve(Modules.ORDER).listOrders({ id: orderId }),
    ]);
    const counts = new Set([records.length, rows.length, orders.length]);
    expect(counts.size).toBe(1);
    return records.length > 0;
}

function addRefund(
    { orderId, paymentId }: { orderId: string; paymentId: string },
    state: RefundState,
) {
    return shop.scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .createRefundRecords({
            amount_cents: 100,
            key: `refund-${orderId}`,
            mollie_payment_id: paymentId,
            order_id: orderId,
            purpose: RefundPurpose.Order,
            requested_at: yearsBefore,
            source: RefundSource.Staff,
            state,
            way: RefundWay.Online,
        });
}

beforeAll(async () => {
    shop = await startShop();
});

afterAll(() => shop.stop());

describe('the clean-up of orders', () => {
    it('removes an order from the last moment of the year', async () => {
        const old = await makeOrder(lastMomentOfOldYear);
        const kept = await makeOrder(booksStart);
        await removeOldOrders(shop.scope);
        expect(await isThere(old.orderId)).toBe(false);
        expect(await isThere(kept.orderId)).toBe(true);
    });

    it('counts from the year in which the order was finished', async () => {
        const { orderId } = await makeOrder(booksStart, lastMomentOfOldYear);
        await removeOldOrders(shop.scope);
        expect(await isThere(orderId)).toBe(true);
    });

    describe('without an end', () => {
        function bookPickup(orderId: string, startsAt: Date) {
            return shop.scope
                .resolve<PickupService>(PICKUP_MODULE)
                .createPickupBookings({
                    day: dayOf(startsAt),
                    ends_at: addMinutes(startsAt, 15),
                    order_id: orderId,
                    starts_at: startsAt,
                });
        }

        it('removes it from the year in which it was placed', async () => {
            const old = await makeOrder(null, lastMomentOfOldYear);
            const kept = await makeOrder(null, booksStart);
            await removeOldOrders(shop.scope);
            expect(await isThere(old.orderId)).toBe(false);
            expect(await isThere(kept.orderId)).toBe(true);
        });

        it('counts from the pickup day when it has one', async () => {
            const old = await makeOrder(null);
            const kept = await makeOrder(null);
            await bookPickup(old.orderId, lastMomentOfOldYear);
            await bookPickup(kept.orderId, booksStart);
            await removeOldOrders(shop.scope);
            expect(await isThere(old.orderId)).toBe(false);
            expect(await isThere(kept.orderId)).toBe(true);
        });

        it('leaves no points on their way', async () => {
            const points = shop.scope.resolve<PointsService>(POINTS_MODULE);
            const { orderId } = await makeOrder(null);
            await points.createPointsEntries({
                cause: PointsCause.Received,
                customer_id: CUSTOMER,
                key: `placed:${orderId}`,
                kind: PointsKind.Earned,
                order_id: orderId,
                points: 7,
                state: PointsState.Pending,
            });
            const before = await points.readBalance(CUSTOMER);
            await removeOldOrders(shop.scope);
            expect(await points.readBalance(CUSTOMER)).toEqual({
                ...before,
                pending: before.pending - 7,
            });
        });

        it('stays while a chat still shows its person', async () => {
            const telegram =
                shop.scope.resolve<TelegramService>(TELEGRAM_MODULE);
            const { orderId } = await makeOrder(null);
            const chat = await telegram.createTelegramChats({
                bot: 'without-a-key',
                chat_id: '-1000000000001',
                events: [],
                forms: [],
                label: 'Verzonnen groep',
            });
            const card = await telegram.createTelegramCards({
                chat_id: chat.id,
                message_id: 1,
                order_id: orderId,
            });
            await expect(removeOldOrders(shop.scope)).rejects.toThrow(
                '1 rows were not removed',
            );
            expect(await isThere(orderId)).toBe(true);
            await telegram.updateTelegramCards({
                fingerprint: FORGOTTEN_MARK,
                id: card.id,
            });
            await removeOldOrders(shop.scope);
            expect(await isThere(orderId)).toBe(false);
        });

        it('goes although somebody waits for it to erase their data', async () => {
            const { orderId } = await makeOrder(null);
            const { emailKey = '' } = personKeys({
                email: `klant-${orderId}@example.test`,
            });
            const orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
            const [record] = await orders.listOrderRecords({
                order_id: orderId,
            });
            await orders.updateOrderRecords({
                email_key: emailKey,
                id: record?.id ?? '',
            });
            await shop.scope
                .resolve<PeopleService>(PEOPLE_MODULE)
                .createPrivacyRequests({
                    contact: `klant-${orderId}@example.test`,
                    email_key: emailKey,
                    kind: PrivacyKind.Erase,
                    state: PrivacyState.Waiting,
                    waits_for_orders: true,
                });
            await removeOldOrders(shop.scope);
            expect(await isThere(orderId)).toBe(false);
        });
    });

    it('waits for an open refund', async () => {
        const order = await makeOrder(yearsBefore);
        const refund = await addRefund(order, RefundState.AtMollie);
        await removeOldOrders(shop.scope);
        expect(await isThere(order.orderId)).toBe(true);
        await shop.scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .updateRefundRecords({
                id: refund.id,
                state: RefundState.Done,
            });
        await removeOldOrders(shop.scope);
        expect(await isThere(order.orderId)).toBe(false);
    });

    it('waits for a chargeback that is still in the books', async () => {
        const order = await makeOrder(yearsBefore);
        await shop.scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .createChargebacks({
                amount_cents: 550,
                charged_back_on: firstDayOfBooks(new Date()),
                mollie_id: `chb-${order.orderId}`,
                mollie_payment_id: order.paymentId,
            });
        await removeOldOrders(shop.scope);
        expect(await isThere(order.orderId)).toBe(true);
    });

    it('keeps the balance of the customer equal', async () => {
        const points = shop.scope.resolve<PointsService>(POINTS_MODULE);
        const { orderId } = await makeOrder(yearsBefore);
        const before = await points.readBalance(CUSTOMER);
        await removeOldOrders(shop.scope);
        expect(await points.readBalance(CUSTOMER)).toEqual(before);
        const [entry] = await points.listPointsEntries({
            key: `picked-up:${orderId}`,
        });
        expect(entry).toMatchObject({ order_id: null, points: 5 });
    });

    it('finishes in the next turn what stopped halfway', async () => {
        const { orderId } = await makeOrder(yearsBefore);
        const stop = vi
            .spyOn(shop.scope.resolve(Modules.ORDER), 'deleteOrders')
            .mockRejectedValueOnce(new Error('invented fault'));
        await expect(removeOldOrders(shop.scope)).rejects.toThrow(
            '1 rows were not removed',
        );
        stop.mockRestore();
        expect(await removeOldOrders(shop.scope)).toBe(1);
        expect(await isThere(orderId)).toBe(false);
    });
});
