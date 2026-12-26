import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { JobState, OrderState } from '@minomarkt/shared/values/order';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import {
    handleJob,
    JobWork,
} from '../../../apps/medusa/src/workflows/printing/handle-print-job.ts';
import { printFirst } from '../../../apps/medusa/src/workflows/printing/print-receipt.ts';
import {
    type ClaimedJob,
    claimSchema,
    okSchema,
} from '../../../packages/print/src/printing/contracts.ts';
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

interface Station {
    readonly id: string;
    readonly key: string;
}

let shop: StartedShop;
let dish: InventedDish;
let person: StaffPerson;
let kitchen: Station;
let bar: Station;

beforeAll(async () => {
    shop = await startShop();
    dish = await inventDish(shop.scope);
    person = await inventPerson(shop, 'Sam');
    kitchen = await addStation(printingOf(shop));
    bar = await addStation(printingOf(shop));
    await choosePrinting(shop, { stationId: kitchen.id });
});

afterAll(() => shop.stop());

function call(action: string, body: object = {}, station: Station = kitchen) {
    return shop.ask(`/wp-json/mino/v1/print/connector/${action}`, {
        body: JSON.stringify(body),
        headers: {
            'content-type': 'application/json',
            'x-mino-print-key': station.key,
            'x-mino-print-station': station.id,
        },
        method: 'POST',
    });
}

async function claim(station?: Station): Promise<ClaimedJob | null> {
    const answer = await call('claim', {}, station);
    expect(answer.status).toBe(200);
    expect(answer.headers.get('cache-control')).toBe('no-store, private');
    return claimSchema.parse(await answer.json()).job;
}

function leaseOf({ attempt, id, leaseToken }: ClaimedJob) {
    return { attempt, jobId: id, leaseToken };
}

function report(job: ClaimedJob, status: JobState, changes: object = {}) {
    return call('result', {
        ...leaseOf(job),
        message: '',
        printerJobId: '7',
        status,
        ...changes,
    });
}

async function queuedOrder(): Promise<{ jobId: string; orderId: string }> {
    const orderId = await newSoupOrder(shop, dish);
    const job = await printFirst(shop.scope, orderId);
    const jobId = job?.id ?? '';
    await handleJob(shop.scope, { jobId, person, work: JobWork.Release });
    return { jobId, orderId };
}

async function claimed(): Promise<{ job: ClaimedJob; orderId: string }> {
    const { jobId, orderId } = await queuedOrder();
    const job = await claim();
    if (job?.id !== jobId) {
        throw new Error('The connector did not get this job.');
    }
    return { job, orderId };
}

async function changeOrder(
    orderId: string,
    state: OrderState | null = null,
): Promise<void> {
    const orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
    if (state !== null) {
        const [record] = await orders.listOrderRecords({ order_id: orderId });
        await orders.updateOrderRecords({ id: record?.id ?? '', state });
        return;
    }
    await orders.createOrderNotes({
        from_customer: true,
        order_id: orderId,
        text: 'Zonder ui',
    });
}

async function stateOf(orderId: string): Promise<JobState | undefined> {
    const [job] = await jobsOf(shop, orderId);
    return job?.state;
}

describe('the connector', () => {
    it('gets a job once, prints it and says so', async () => {
        const { job, orderId } = await claimed();
        expect(job.html).toContain('Soep');
        expect(job.html).not.toContain('<style');
        expect(new URL(job.cssUrl).pathname).toBe('/print/receipt-thermal.css');
        expect(await claim()).toBeNull();

        for (const body of [{ message: '' }, { message: '', ...leaseOf(job) }]) {
            okSchema.parse(await (await call('heartbeat', body)).json());
        }
        okSchema.parse(await (await call('begin', leaseOf(job))).json());
        okSchema.parse(
            await (await report(job, JobState.Submitted)).json(),
        );
        expect((await report(job, JobState.Submitted)).status).toBe(200);
        expect(await stateOf(orderId)).toBe(JobState.Submitted);
        const [saved] = await jobsOf(shop, orderId);
        expect(saved?.printer_number).toBe('7');
    });

    it('does not get a job of which the order changed', async () => {
        const { orderId } = await queuedOrder();
        await changeOrder(orderId);
        expect(await claim()).toBeNull();
        expect(await stateOf(orderId)).toBe(JobState.Failed);
    });

    it('is stopped at the last check when the order changed', async () => {
        const { job, orderId } = await claimed();
        await changeOrder(orderId);
        const answer = await call('begin', leaseOf(job));
        expect(answer.status).toBe(409);
        expect(await answer.json()).toMatchObject({
            data: { status: 409 },
            message:
                'Bestelling gewijzigd. Annuleer deze taak en maak een nieuwe afdrukopdracht.',
        });
        expect(await stateOf(orderId)).toBe(JobState.Failed);
    });

    it('is not stopped by a step of the kitchen', async () => {
        const { job, orderId } = await claimed();
        await changeOrder(orderId, OrderState.Preparing);
        expect((await call('begin', leaseOf(job))).status).toBe(200);
        await report(job, JobState.Submitted);
    });

    it('does not print an order that is being cancelled', async () => {
        const waiting = await queuedOrder();
        await changeOrder(waiting.orderId, OrderState.CancelRequested);
        expect(await claim()).toBeNull();
        expect(await stateOf(waiting.orderId)).toBe(JobState.Cancelled);

        const { job, orderId } = await claimed();
        await changeOrder(orderId, OrderState.CancelRequested);
        expect((await call('begin', leaseOf(job))).status).toBe(409);
        expect(await stateOf(orderId)).toBe(JobState.Failed);
    });

    it('is too late after its time, but may still tell the end', async () => {
        const { job, orderId } = await claimed();
        await call('begin', leaseOf(job));
        await printingOf(shop).updatePrintJobs({
            id: job.id,
            lease_until: new Date(Date.now() - 1000),
        });
        expect(await claim()).toBeNull();
        expect(await stateOf(orderId)).toBe(JobState.Uncertain);
        expect((await call('begin', leaseOf(job))).status).toBe(409);
        expect((await report(job, JobState.Submitted)).status).toBe(200);
        expect(await stateOf(orderId)).toBe(JobState.Submitted);
    });

    it('cannot say that a job is sent that it never began', async () => {
        const { job } = await claimed();
        expect((await report(job, JobState.Submitted)).status).toBe(409);
        expect((await report(job, JobState.Failed)).status).toBe(200);
    });

    it('is refused with another code, attempt or a long text', async () => {
        const { job } = await claimed();
        const wrong = [
            { leaseToken: 'b'.repeat(64) },
            { attempt: job.attempt + 1 },
            { message: 'x'.repeat(192) },
        ];
        for (const changes of wrong) {
            const answer = await report(job, JobState.Failed, changes);
            expect(answer.status).toBe(409);
        }
        await report(job, JobState.Failed);
    });

    it('sees nothing of another station or without its key', async () => {
        const { job } = await claimed();
        expect(await claim(bar)).toBeNull();
        expect((await call('begin', leaseOf(job), bar)).status).toBe(409);
        const stranger = { ...kitchen, key: 'c'.repeat(64) };
        const answer = await call('claim', {}, stranger);
        expect(answer.status).toBe(401);
        expect(await answer.text()).not.toContain(job.id);
        await report(job, JobState.Failed);
    });
});
