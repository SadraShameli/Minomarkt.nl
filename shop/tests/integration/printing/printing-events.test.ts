import { randomUUID } from 'node:crypto';

import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    AmountPart,
    AmountRowKind,
    DocumentKind,
    JobState,
    OrderState,
    RefundPurpose,
    RefundSource,
    RefundState,
    RefundWay,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { dayOf } from '@minomarkt/shared/dates';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { DOCUMENTS_MODULE } from '../../../apps/medusa/src/modules/documents/index.ts';
import type { DocumentsService } from '../../../apps/medusa/src/modules/documents/service.ts';
import { LEDGER_MODULE } from '../../../apps/medusa/src/modules/ledger/index.ts';
import type { LedgerService } from '../../../apps/medusa/src/modules/ledger/service.ts';
import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../../apps/medusa/src/modules/payments/index.ts';
import type { PaymentsService } from '../../../apps/medusa/src/modules/payments/service.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { forgetSettings } from '../../../apps/medusa/src/modules/system/settings/read.ts';
import {
    makeRefundReceipt,
    mailReceipt,
} from '../../../apps/medusa/src/workflows/documents/receipt-mail.ts';
import {
    cancelJobsOfOrder,
    cancelUnprinted,
    handleJob,
    JobWork,
    stopChangedJobs,
} from '../../../apps/medusa/src/workflows/printing/handle-print-job.ts';
import { printFirst } from '../../../apps/medusa/src/workflows/printing/print-receipt.ts';
import {
    inventDish,
    type InventedDish,
    SOUP_CENTS,
} from '../money/invented-order.ts';
import { type StartedShop, startShop } from '../start.ts';
import {
    addStation,
    choosePrinting,
    inventPerson,
    jobsOf,
    newSoupOrder,
    printingOf,
} from './samples.ts';

let shop: StartedShop;
let dish: InventedDish;

function service<Service>(name: string): Service {
    return shop.scope.resolve<Service>(name);
}

beforeAll(async () => {
    shop = await startShop();
    dish = await inventDish(shop.scope);
    await service<SystemService>(SYSTEM_MODULE).createSettings({
        content: {
            kinds: {
                [MessageKind.Receipt]: true,
                [MessageKind.ReceiptPartRefunded]: true,
                [MessageKind.ReceiptRefunded]: true,
            },
        },
        group: SettingGroup.Messages,
    });
    forgetSettings(SettingGroup.Messages);
    const { id } = await addStation(printingOf(shop));
    await choosePrinting(shop, { stationId: id });
});

afterAll(() => shop.stop());

async function twice(work: () => Promise<unknown>): Promise<void> {
    await work();
    await work();
}

function receiptsOf(orderId: string) {
    return service<DocumentsService>(DOCUMENTS_MODULE).listReceipts(orderId);
}

async function mailsOf(orderId: string, kind: MessageKind) {
    return service<SystemService>(SYSTEM_MODULE).listMessages({
        key: { $like: `order:${orderId}:${kind}:%` },
    });
}

async function changeSoup(orderId: string): Promise<void> {
    const orders = service<OrdersService>(ORDERS_MODULE);
    const [line] = await orders.listOrderLineAmounts({ order_id: orderId });
    await orders.updateOrderLineAmounts({
        amount: 2,
        gross_cents: 2 * SOUP_CENTS,
        id: line?.id ?? '',
        net_cents: 2 * SOUP_CENTS,
        vat_cents: 91,
    });
}

describe('an event of an order, twice', () => {
    it('makes one job and one receipt when it is received (scenario 3)', async () => {
        const orderId = await newSoupOrder(shop, dish);
        await twice(() => printFirst(shop.scope, orderId));
        expect(await jobsOf(shop, orderId)).toHaveLength(1);
        expect(await receiptsOf(orderId)).toHaveLength(1);
    });

    it('stops the job and replaces the receipt when it changed', async () => {
        const orderId = await newSoupOrder(shop, dish);
        const job = await printFirst(shop.scope, orderId);
        await handleJob(shop.scope, {
            jobId: job?.id ?? '',
            person: await inventPerson(shop, 'Sam'),
            work: JobWork.Release,
        });
        await changeSoup(orderId);
        await twice(() => stopChangedJobs(shop.scope, orderId));
        const [stopped] = await jobsOf(shop, orderId);
        expect(stopped?.state).toBe(JobState.Failed);
        expect(await receiptsOf(orderId)).toHaveLength(2);
    });

    it('takes an unprinted receipt off the board when it is picked up', async () => {
        const orderId = await newSoupOrder(shop, dish);
        await printFirst(shop.scope, orderId);
        await twice(() => cancelUnprinted(shop.scope, orderId));
        const [job] = await jobsOf(shop, orderId);
        expect(job?.state).toBe(JobState.Cancelled);
        expect(job?.events).toHaveLength(2);
    });

    it('may say changed before it says received', async () => {
        const orderId = await newSoupOrder(shop, dish);
        await stopChangedJobs(shop.scope, orderId);
        await printFirst(shop.scope, orderId);
        const jobs = await jobsOf(shop, orderId);
        expect(jobs.map(({ state }) => state)).toEqual([JobState.Held]);
        expect(await receiptsOf(orderId)).toHaveLength(1);
    });

    it('cancels what waits when the order ended', async () => {
        const orderId = await newSoupOrder(shop, dish);
        await printFirst(shop.scope, orderId);
        const orders = service<OrdersService>(ORDERS_MODULE);
        const [record] = await orders.listOrderRecords({ order_id: orderId });
        await orders.updateOrderRecords({
            id: record?.id ?? '',
            state: OrderState.Cancelled,
        });
        await twice(() => cancelJobsOfOrder(shop.scope, orderId));
        await printFirst(shop.scope, orderId);
        const jobs = await jobsOf(shop, orderId);
        expect(jobs.map(({ state }) => state)).toEqual([JobState.Cancelled]);
    });

    it('sends one mail when it is picked up (scenario 24)', async () => {
        const orderId = await newSoupOrder(shop, dish);
        await twice(() => mailReceipt(shop.scope, orderId));
        const mails = await mailsOf(orderId, MessageKind.Receipt);
        expect(mails).toHaveLength(1);
    });

    it('makes one receipt and mail of a refund that is done', async () => {
        const orderId = await newSoupOrder(shop, dish);
        const now = new Date();
        const payments = service<PaymentsService>(PAYMENTS_MODULE);
        const cash = await payments.createCashPayments({
            amount_cents: SOUP_CENTS,
            order_id: orderId,
            received_at: now,
        });
        const refund = await payments.createRefundRecords({
            amount_cents: 100,
            cash_payment_id: cash.id,
            key: randomUUID(),
            order_id: orderId,
            purpose: RefundPurpose.Order,
            requested_at: now,
            source: RefundSource.Staff,
            state: RefundState.Requested,
            way: RefundWay.ByHand,
        });
        await service<LedgerService>(LEDGER_MODULE).createAmountRows({
            base_cents: -92,
            booked_on: dayOf(now),
            coupon_cents: 0,
            gross_cents: -100,
            kind: AmountRowKind.Refund,
            net_cents: -100,
            order_id: orderId,
            package_cents: 0,
            part: AmountPart.Goods,
            points_cents: 0,
            source_id: refund.id,
            tax_day: dayOf(now),
            vat_cents: -8,
            vat_rate: 900,
        });
        const documents = service<DocumentsService>(DOCUMENTS_MODULE);
        const ofRefund = {
            kind: DocumentKind.RefundReceipt,
            order_id: orderId,
        };
        const make = () => makeRefundReceipt(shop.scope, orderId, refund.id);
        await make();
        expect(await documents.listDocuments(ofRefund)).toHaveLength(0);

        await payments.updateRefundRecords({
            done_at: now,
            id: refund.id,
            state: RefundState.Done,
        });
        await twice(make);
        expect(await documents.listDocuments(ofRefund)).toHaveLength(1);
        expect(
            await mailsOf(orderId, MessageKind.ReceiptPartRefunded),
        ).toHaveLength(1);
    });
});
