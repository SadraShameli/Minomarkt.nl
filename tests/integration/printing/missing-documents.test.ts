import { findMissingDocuments } from '@minomarkt/medusa/src/jobs/missing-documents';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import {
    SettingOutcome,
    type SystemService,
} from '@minomarkt/medusa/src/modules/system/service';
import { forgetSettings } from '@minomarkt/medusa/src/modules/system/settings/read';
import { readOrdersWithReceiptMail } from '@minomarkt/medusa/src/workflows/documents/receipt-mail';
import {
    handleJob,
    JobWork,
} from '@minomarkt/medusa/src/workflows/printing/handle-print-job';
import { printFirst } from '@minomarkt/medusa/src/workflows/printing/print-receipt';
import { addMinutes } from '@minomarkt/shared/dates';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { JobState, OrderState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { inventDish, type InventedDish } from '../money/invented-order.ts';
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

beforeAll(async () => {
    shop = await startShop();
    dish = await inventDish(shop.scope);
    const { id } = await addStation(printingOf(shop));
    await choosePrinting(shop, { stationId: id });
});

afterAll(() => shop.stop());

const minutesAgo = (minutes: number): Date =>
    addMinutes(new Date(), 0 - minutes);

function orders(): OrdersService {
    return shop.scope.resolve<OrdersService>(ORDERS_MODULE);
}

async function changeRecord(
    orderId: string,
    changes: Partial<
        Record<'created_at' | 'picked_up_at' | 'received_at', Date>
    >,
): Promise<void> {
    const [record] = await orders().listOrderRecords({ order_id: orderId });
    await orders().updateOrderRecords({ ...changes, id: record?.id ?? '' });
}

async function lostOrder(madeAt: Date): Promise<string> {
    const orderId = await newSoupOrder(shop, dish);
    await vi.waitFor(
        async () => expect(await jobsOf(shop, orderId)).toHaveLength(1),
        { timeout: 20_000 },
    );
    await printingOf(shop).deletePrintJobs(
        (await jobsOf(shop, orderId)).map(({ id }) => id),
    );
    await changeRecord(orderId, {
        created_at: madeAt,
        received_at: minutesAgo(10),
    });
    return orderId;
}

async function runTwice(): Promise<void> {
    await findMissingDocuments(shop.scope);
    await findMissingDocuments(shop.scope);
}

async function receiptMails(orderId: string) {
    return shop.scope.resolve<SystemService>(SYSTEM_MODULE).listMessages({
        key: { $like: `order:${orderId}:${MessageKind.Receipt}:%` },
    });
}

describe('the job for missing documents', () => {
    it('prints an order once of which the event was lost', async () => {
        const orderId = await lostOrder(minutesAgo(11));
        await runTwice();
        expect(await jobsOf(shop, orderId)).toHaveLength(1);
    });

    it('prints also when the search for refunds fails', async () => {
        const orderId = await lostOrder(minutesAgo(11));
        const payments = shop.scope.resolve<PaymentsService>(PAYMENTS_MODULE);
        const list = payments.listRefundRecords.bind(payments);
        const search = vi
            .spyOn(payments, 'listRefundRecords')
            .mockImplementation(async (filters?: object, ...rest) => {
                if (Object.hasOwn(filters ?? {}, 'done_at')) {
                    throw new Error('invented fault');
                }
                return list(filters, ...rest);
            });
        await expect(findMissingDocuments(shop.scope)).rejects.toThrow(
            AggregateError,
        );
        search.mockRestore();
        expect(await jobsOf(shop, orderId)).toHaveLength(1);
    });

    it('leaves a moved order alone', async () => {
        const orderId = await lostOrder(new Date());
        await runTwice();
        expect(await jobsOf(shop, orderId)).toHaveLength(0);
    });

    it('stops a waiting job of which the change was not heard', async () => {
        const orderId = await newSoupOrder(shop, dish);
        const job = await printFirst(shop.scope, orderId);
        await handleJob(shop.scope, {
            jobId: job?.id ?? '',
            person: await inventPerson(shop, 'Sam'),
            work: JobWork.Release,
        });
        await orders().createOrderNotes({
            from_customer: true,
            order_id: orderId,
            text: 'Zonder ui',
        });
        await runTwice();
        const [stopped] = await jobsOf(shop, orderId);
        expect(stopped?.state).toBe(JobState.Failed);
    });

    it.each([
        [OrderState.Cancelled, JobState.Cancelled],
        [OrderState.PickedUp, JobState.Cancelled],
        [OrderState.NotPickedUp, JobState.Cancelled],
        [OrderState.Ready, JobState.Held],
    ])(
        'leaves a held receipt of an order that is %s as %s',
        async (state, expected) => {
            const orderId = await newSoupOrder(shop, dish);
            await printFirst(shop.scope, orderId);
            const [record] = await orders().listOrderRecords({
                order_id: orderId,
            });
            await orders().updateOrderRecords({ id: record?.id ?? '', state });
            await runTwice();
            const [job] = await jobsOf(shop, orderId);
            expect(job?.state).toBe(expected);
        },
    );

    it('stops what waits for a station that is gone', async () => {
        const { id: stationId } = await addStation(printingOf(shop));
        const orderId = await newSoupOrder(shop, dish);
        const job = await printFirst(shop.scope, orderId);
        await handleJob(shop.scope, {
            jobId: job?.id ?? '',
            person: await inventPerson(shop, 'Robin'),
            work: JobWork.Release,
        });
        await printingOf(shop).updatePrintJobs({
            id: job?.id ?? '',
            station_id: stationId,
        });
        await printingOf(shop).withdrawStation(stationId);
        await runTwice();
        const [stopped] = await jobsOf(shop, orderId);
        expect(stopped?.state).toBe(JobState.Failed);
    });

    it('mails the receipt of a pickup only while that mail is on', async () => {
        const orderId = await newSoupOrder(shop, dish);
        await printFirst(shop.scope, orderId);
        await changeRecord(orderId, {
            created_at: minutesAgo(30),
            picked_up_at: minutesAgo(5),
            received_at: minutesAgo(29),
        });
        await runTwice();
        expect(await receiptMails(orderId)).toHaveLength(0);

        const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
        const saved = await system.changeSetting({
            change: () => ({ kinds: { [MessageKind.Receipt]: true } }),
            group: SettingGroup.Messages,
            person: null,
        });
        if (saved.outcome !== SettingOutcome.Saved) {
            throw new Error('The mail was not switched on.');
        }
        forgetSettings(SettingGroup.Messages);
        await runTwice();
        expect(await receiptMails(orderId)).toHaveLength(0);

        await system.updateSettingVersions({
            id: saved.version,
            time: minutesAgo(20),
        });
        await runTwice();
        expect(await receiptMails(orderId)).toHaveLength(1);
        expect([
            ...(await readOrdersWithReceiptMail(shop.scope, [
                orderId,
                'order_invented',
            ])),
        ]).toEqual([orderId]);
    });
});
