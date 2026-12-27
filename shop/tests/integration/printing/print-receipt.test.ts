import { randomUUID } from 'node:crypto';

import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { JobState, PaperLayout } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import {
    begin,
    claim,
    expire,
    finish,
} from '../../../apps/medusa/src/modules/printing/job-machine.ts';
import { PrintRefusal } from '../../../apps/medusa/src/modules/printing/refusals.ts';
import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../../apps/medusa/src/modules/payments/index.ts';
import type { PaymentsService } from '../../../apps/medusa/src/modules/payments/service.ts';
import { actorOf } from '../../../apps/medusa/src/modules/staff/access/log.ts';
import {
    type ClaimedJob,
    claimNextJob,
} from '../../../apps/medusa/src/workflows/printing/connector/claim.ts';
import { stopChangedJobs } from '../../../apps/medusa/src/workflows/printing/handle-print-job.ts';
import {
    printAgain,
    printFirst,
} from '../../../apps/medusa/src/workflows/printing/print-receipt.ts';
import {
    inventDish,
    type InventedDish,
    problemOf,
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
let person: StaffPerson;
let stationId: string;

beforeAll(async () => {
    shop = await startShop();
    dish = await inventDish(shop.scope);
    person = await inventPerson(shop, 'Sam');
    stationId = (await addStation(printingOf(shop))).id;
});

afterAll(() => shop.stop());

function askAgain(orderId: string, requestId: string = randomUUID()) {
    return printAgain(shop.scope, {
        actor: actorOf(person),
        channel: Channel.Dashboard,
        key: randomUUID(),
        orderId,
        requestId,
    });
}

async function claimAll(): Promise<ClaimedJob[]> {
    const printing = printingOf(shop);
    const station = {
        id: stationId,
        name: 'Invented kitchen',
        paper: PaperLayout.Thermal,
    };
    const { job } = await claimNextJob(shop.scope, station);
    if (job === null) {
        return [];
    }
    await printing.changeJob(job.id, {
        person: null,
        step: (present) =>
            finish(present, {
                message: '',
                now: new Date(),
                printerNumber: '7',
                state: JobState.Failed,
            }),
    });
    return [job, ...(await claimAll())];
}

describe('without a station', () => {
    it('one job waits, also when the event comes twice', async () => {
        const orderId = await newSoupOrder(shop, dish);
        const both = await Promise.all([
            printFirst(shop.scope, orderId),
            printFirst(shop.scope, orderId),
        ]);
        expect(new Set(both.map((job) => job?.id)).size).toBe(1);
        const jobs = await jobsOf(shop, orderId);
        expect(jobs.map(({ state }) => state)).toEqual([JobState.Held]);
    });

    it('a new print is refused with the reason', async () => {
        const orderId = await newSoupOrder(shop, dish);
        expect(await problemOf(askAgain(orderId))).toMatchObject({
            values: { state: PrintRefusal.NoStation },
        });
    });
});

describe('with a station that releases by itself', () => {
    beforeAll(async () => {
        await choosePrinting(shop, { automaticRelease: true, stationId });
    });

    it('a cash order waits, and a new print releases it', async () => {
        const orderId = await newSoupOrder(shop, dish);
        const first = await printFirst(shop.scope, orderId);
        const [held] = await jobsOf(shop, orderId);
        expect(held?.state).toBe(JobState.Held);
        expect(await askAgain(orderId)).toEqual({ id: first?.id });
        const [job] = await jobsOf(shop, orderId);
        expect(job?.state).toBe(JobState.Queued);
        const released = job?.events.find(
            ({ state }) => state === JobState.Queued,
        );
        expect(released?.person).toBe(person.id);
        expect(await problemOf(askAgain(orderId))).toMatchObject({
            values: { state: PrintRefusal.JobActive },
        });
    });

    it('a paid order goes to the queue at once (scenario 1)', async () => {
        const orderId = await newSoupOrder(shop, dish);
        await vi.waitFor(
            async () => expect(await jobsOf(shop, orderId)).toHaveLength(1),
            { timeout: 20_000 },
        );
        await printingOf(shop).deletePrintJobs(
            (await jobsOf(shop, orderId)).map(({ id }) => id),
        );
        await shop.scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .createCashPayments({
                amount_cents: SOUP_CENTS,
                order_id: orderId,
                received_at: new Date(),
            });
        await printFirst(shop.scope, orderId);
        const [job] = await jobsOf(shop, orderId);
        expect(job?.state).toBe(JobState.Queued);
        expect(job?.fingerprint).toHaveLength(64);
    });

    it('a changed order prints once after a new print', async () => {
        const orderId = await newSoupOrder(shop, dish);
        await printFirst(shop.scope, orderId);
        const { id } = await askAgain(orderId);
        await shop.scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .createOrderNotes({
                from_customer: true,
                order_id: orderId,
                text: 'Zonder ui',
            });
        await stopChangedJobs(shop.scope, orderId);
        const [stopped] = await jobsOf(shop, orderId);
        expect(stopped?.state).toBe(JobState.Failed);
        expect(await askAgain(orderId)).toEqual({ id });
        expect((await claimAll()).filter((job) => job.id === id)).toMatchObject(
            [{ data: { note: 'Zonder ui' } }],
        );
    });

    it('a waiting job follows the station that is chosen now', async () => {
        const orderId = await newSoupOrder(shop, dish);
        await printFirst(shop.scope, orderId);
        const { id } = await askAgain(orderId);
        const bar = await addStation(printingOf(shop));
        await choosePrinting(shop, {
            automaticRelease: true,
            stationId: bar.id,
        });
        expect(await askAgain(orderId)).toEqual({ id });
        const [job] = await jobsOf(shop, orderId);
        expect(job).toMatchObject({
            state: JobState.Queued,
            station_id: bar.id,
        });
        await choosePrinting(shop, { automaticRelease: true, stationId });
    });

    it('an uncertain job stops a new print (scenario 9)', async () => {
        const orderId = await newSoupOrder(shop, dish);
        await printFirst(shop.scope, orderId);
        const { id } = await askAgain(orderId);
        const long = new Date(Date.now() - 121_000);
        const printing = printingOf(shop);
        for (const step of [
            (job: Parameters<typeof begin>[0]) =>
                claim(job, {
                    fingerprint: job.fingerprint ?? '',
                    leaseHash: 'lease',
                    now: long,
                }),
            (job: Parameters<typeof begin>[0]) => begin(job, long),
            (job: Parameters<typeof begin>[0]) => expire(job, new Date()),
        ]) {
            await printing.changeJob(id, { person: null, step });
        }
        expect(await problemOf(askAgain(orderId))).toMatchObject({
            values: { state: PrintRefusal.JobUncertain },
        });
    });
});
