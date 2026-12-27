import { randomUUID } from 'node:crypto';

import { DOCUMENTS_MODULE } from '@minomarkt/medusa/src/modules/documents/index';
import type { DocumentsService } from '@minomarkt/medusa/src/modules/documents/service';
import { LEDGER_MODULE } from '@minomarkt/medusa/src/modules/ledger/index';
import type { LedgerService } from '@minomarkt/medusa/src/modules/ledger/service';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { PrintRefusal } from '@minomarkt/medusa/src/modules/printing/refusals';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { forgetSettings } from '@minomarkt/medusa/src/modules/system/settings/read';
import { documentFor } from '@minomarkt/medusa/src/workflows/documents/make-document';
import { dayOf } from '@minomarkt/shared/dates';
import type { Buyer } from '@minomarkt/shared/shapes/receipt';
import {
    AmountPart,
    AmountRowKind,
    DocumentKind,
    PaymentOutcome,
    PaymentState,
    RefundPurpose,
    RefundSource,
    RefundState,
    RefundWay,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
    inventDish,
    type InventedDish,
    inventOrder,
    problemOf,
    SOUP_CENTS,
} from '../money/invented-order.ts';
import { type StartedShop, startShop } from '../start.ts';

const BUYER: Buyer = {
    company: 'Voorbeeld Kantoor B.V.',
    street: 'Voorbeeldweg 2',
    postcode: '1234 AB',
    city: 'Voorbeeldstad',
    vat: null,
    reference: null,
};

let shop: StartedShop;
let dish: InventedDish;

function service<Service>(name: string): Service {
    return shop.scope.resolve<Service>(name);
}

beforeAll(async () => {
    shop = await startShop();
    dish = await inventDish(shop.scope);
});

afterAll(() => shop.stop());

function newOrder(): Promise<string> {
    return inventOrder(shop.scope, dish, {
        day: '2027-01-09',
        end: '17:15',
        start: '17:00',
    });
}

function receiptOf(orderId: string) {
    return documentFor(shop.scope, { kind: DocumentKind.Receipt, orderId });
}

function refundReceiptOf(orderId: string, refundId: string) {
    return documentFor(shop.scope, {
        kind: DocumentKind.RefundReceipt,
        orderId,
        refundId,
    });
}

async function changeLine(
    orderId: string,
    changes: Partial<
        Record<
            'amount' | 'gross_cents' | 'net_cents' | 'vat_cents' | 'vat_rate',
            number
        >
    >,
): Promise<void> {
    const orders = service<OrdersService>(ORDERS_MODULE);
    const [line] = await orders.listOrderLineAmounts({ order_id: orderId });
    await orders.updateOrderLineAmounts({ ...changes, id: line?.id ?? '' });
}

function sharesOfSoup(lineId: string, netCents: number, vatCents: number) {
    return [
        {
            lineId,
            part: AmountPart.Goods,
            vatRate: 900,
            pieces: 0,
            grossCents: netCents,
            packageCents: 0,
            couponCents: 0,
            pointsCents: 0,
            netCents,
            baseCents: netCents - vatCents,
            vatCents,
            coupons: [],
        },
    ];
}

async function giveBack(
    orderId: string,
    purpose: RefundPurpose,
    netCents: number,
    vatCents: number,
    changeId: string | null = null,
): Promise<string> {
    const payments = service<PaymentsService>(PAYMENTS_MODULE);
    const now = new Date();
    const [known] = await payments.listCashPayments({ order_id: orderId });
    const payment =
        known ??
        (await payments.createCashPayments({
            amount_cents: SOUP_CENTS,
            order_id: orderId,
            received_at: now,
        }));
    const [line] = await service<OrdersService>(
        ORDERS_MODULE,
    ).listOrderLineAmounts({ order_id: orderId });
    const shares = sharesOfSoup(line?.line_item_id ?? '', netCents, vatCents);
    const { id } = await payments.createRefundRecords({
        amount_cents: netCents,
        cash_payment_id: payment.id,
        change_id: changeId,
        done_at: now,
        key: randomUUID(),
        lines: purpose === RefundPurpose.Order ? shares : [],
        order_id: orderId,
        purpose,
        requested_at: now,
        source: RefundSource.Staff,
        state: RefundState.Done,
        way: RefundWay.ByHand,
    });
    const today = dayOf(now);
    await service<LedgerService>(LEDGER_MODULE).createAmountRows({
        base_cents: vatCents - netCents,
        booked_on: today,
        coupon_cents: 0,
        gross_cents: 0 - netCents,
        kind:
            purpose === RefundPurpose.Order
                ? AmountRowKind.Refund
                : AmountRowKind.Change,
        net_cents: 0 - netCents,
        order_id: orderId,
        package_cents: 0,
        part: AmountPart.Goods,
        points_cents: 0,
        source_id: changeId ?? id,
        tax_day: today,
        vat_cents: 0 - vatCents,
        vat_rate: 900,
    });
    return id;
}

describe('a receipt', () => {
    it('has the same number each time', async () => {
        const orderId = await newOrder();
        const first = await receiptOf(orderId);
        expect(first?.number).toMatch(/^BON-\d{4}-\d{5}$/);
        expect(first?.content.total.netCents).toBe(SOUP_CENTS);
        expect(await receiptOf(orderId)).toEqual(first);
    });

    it('is replaced by a new one after a change, and stays', async () => {
        const orderId = await newOrder();
        const first = await receiptOf(orderId);
        await changeLine(orderId, {
            amount: 2,
            gross_cents: 2 * SOUP_CENTS,
            net_cents: 2 * SOUP_CENTS,
            vat_cents: 91,
        });
        const second = await receiptOf(orderId);
        expect(second?.number).not.toBe(first?.number);
        expect(second?.content.replaces?.number).toBe(first?.number);
        const kept = await service<DocumentsService>(
            DOCUMENTS_MODULE,
        ).findOfOrder(orderId, first?.id ?? '');
        expect(kept).toEqual(first);
    });

    it('is replaced when the order moved over a new VAT rate (scenario 22)', async () => {
        const orderId = await newOrder();
        const first = await receiptOf(orderId);
        await changeLine(orderId, { vat_cents: 95, vat_rate: 2100 });
        const second = await receiptOf(orderId);
        expect(second?.content.replaces?.number).toBe(first?.number);
        expect(second?.content.rates).toMatchObject([
            { vatCents: 95, vatRate: 2100 },
        ]);
    });

    it('stays the same when only the order was given back', async () => {
        const orderId = await newOrder();
        const first = await receiptOf(orderId);
        await giveBack(orderId, RefundPurpose.Order, 200, 17);
        expect((await receiptOf(orderId))?.number).toBe(first?.number);
    });

    it('keeps its amounts when the person was erased', async () => {
        const orderId = await newOrder();
        const first = await receiptOf(orderId);
        const documents = service<DocumentsService>(DOCUMENTS_MODULE);
        await documents.forgetPerson([orderId]);
        const erased = await documents.findOfOrder(orderId, first?.id ?? '');
        expect(erased?.content.customer).toEqual({
            name: 'Verwijderd',
            phone: 'Verwijderd',
        });
        expect(erased?.content.rates).toEqual(first?.content.rates);
        expect((await receiptOf(orderId))?.number).toBe(first?.number);
    });
});

describe('a refund receipt', () => {
    it('is one per refund and names the original (scenario 18)', async () => {
        const orderId = await newOrder();
        const original = await receiptOf(orderId);
        const first = await refundReceiptOf(
            orderId,
            await giveBack(orderId, RefundPurpose.Order, 200, 17),
        );
        const refundId = await giveBack(orderId, RefundPurpose.Order, 100, 8);
        const second = await refundReceiptOf(orderId, refundId);
        expect(first?.number).toMatch(/^TERUG-\d{4}-\d{5}$/);
        expect(second?.number).not.toBe(first?.number);
        expect(first?.content.total).toMatchObject({
            netCents: 200,
            vatCents: 17,
        });
        expect(first?.content.belongsTo).toEqual([
            {
                madeOn: original?.content.madeOn,
                number: original?.number,
            },
        ]);
        expect(await refundReceiptOf(orderId, refundId)).toEqual(second);
    });

    it('of a difference shows the amounts of the change', async () => {
        const orderId = await newOrder();
        const refundId = await giveBack(
            orderId,
            RefundPurpose.Difference,
            150,
            12,
            'change_invented',
        );
        const receipt = await refundReceiptOf(orderId, refundId);
        expect(receipt?.content.rates).toMatchObject([
            { netCents: 150, vatCents: 12, vatRate: 900 },
        ]);
    });

    it('is not made for a payment that was sent back by itself', async () => {
        const orderId = await newOrder();
        const payments = service<PaymentsService>(PAYMENTS_MODULE);
        const payment = await payments.createMolliePayments({
            amount_cents: SOUP_CENTS,
            key: randomUUID(),
            order_id: orderId,
            outcome: PaymentOutcome.PaidBack,
            state: PaymentState.Paid,
        });
        const now = new Date();
        const refund = await payments.createRefundRecords({
            amount_cents: SOUP_CENTS,
            done_at: now,
            key: randomUUID(),
            mollie_payment_id: payment.id,
            order_id: orderId,
            purpose: RefundPurpose.Order,
            requested_at: now,
            source: RefundSource.System,
            state: RefundState.Done,
            way: RefundWay.Online,
        });
        expect(await refundReceiptOf(orderId, refund.id)).toBeNull();
    });
});

describe('an invoice', () => {
    it('needs the VAT number, and is named by a refund (scenario 21)', async () => {
        const orderId = await newOrder();
        const question = {
            buyer: BUYER,
            kind: DocumentKind.Invoice,
            orderId,
        } as const;
        expect(
            await problemOf(documentFor(shop.scope, question)),
        ).toMatchObject({ values: { state: PrintRefusal.NoVatNumber } });

        await service<SystemService>(SYSTEM_MODULE).createSettings({
            content: { vat: 'NL000000000B00' },
            group: SettingGroup.Company,
        });
        forgetSettings(SettingGroup.Company);
        const invoice = await documentFor(shop.scope, question);
        expect(invoice?.number).toMatch(/^FACTUUR-\d{4}-\d{5}$/);
        expect(await documentFor(shop.scope, question)).toEqual(invoice);

        const refund = await refundReceiptOf(
            orderId,
            await giveBack(orderId, RefundPurpose.Order, 200, 17),
        );
        expect(refund?.content.belongsTo.map(({ number }) => number)).toContain(
            invoice?.number,
        );
    });
});
