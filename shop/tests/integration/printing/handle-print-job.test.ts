import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { JobState } from '@minomarkt/shared/values/order';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import {
    begin,
    claim,
    expire,
    type Job,
    JOB_MESSAGES,
} from '../../../apps/medusa/src/modules/printing/job-machine.ts';
import {
    cancelJobsOfOrder,
    handleJob,
    JobWork,
    stopChangedJobs,
} from '../../../apps/medusa/src/workflows/printing/handle-print-job.ts';
import { printFirst } from '../../../apps/medusa/src/workflows/printing/print-receipt.ts';
import {
    inventDish,
    type InventedDish,
    problemOf,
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

const PAST_THE_LEASE = 121_000;

let shop: StartedShop;
let dish: InventedDish;
let sam: StaffPerson;
let robin: StaffPerson;

beforeAll(async () => {
    shop = await startShop();
    dish = await inventDish(shop.scope);
    [sam, robin] = [
        await inventPerson(shop, 'Sam'),
        await inventPerson(shop, 'Robin'),
    ];
    const { id } = await addStation(printingOf(shop));
    await choosePrinting(shop, { stationId: id });
});

afterAll(() => shop.stop());

async function heldJob(): Promise<{ jobId: string; orderId: string }> {
    const orderId = await newSoupOrder(shop, dish);
    const job = await printFirst(shop.scope, orderId);
    return { jobId: job?.id ?? '', orderId };
}

function handle(
    person: StaffPerson,
    jobId: string,
    work: Exclude<JobWork, 'stop'>,
    confirmation?: string,
) {
    return handleJob(shop.scope, { confirmation, jobId, person, work });
}

async function makeUncertain(jobId: string): Promise<void> {
    const long = new Date(Date.now() - PAST_THE_LEASE);
    for (const step of [
        (job: Job) =>
            claim(job, {
                fingerprint: job.fingerprint ?? '',
                leaseHash: 'lease',
                now: long,
            }),
        (job: Job) => begin(job, long),
        (job: Job) => expire(job, new Date()),
    ]) {
        await printingOf(shop).changeJob(jobId, { person: null, step });
    }
}

async function questionOf(work: Promise<unknown>): Promise<string> {
    const problem = await problemOf(work);
    if (problem?.code !== ProblemCode.NeedsConfirmation) {
        throw new Error('No question was asked.');
    }
    return problem.values.code;
}

describe('a print job', () => {
    it('is released once, and the second hears by whom (scenario 2)', async () => {
        const { jobId, orderId } = await heldJob();
        await handle(sam, jobId, JobWork.Release);
        expect(
            await problemOf(handle(robin, jobId, JobWork.Release)),
        ).toMatchObject({
            code: ProblemCode.AlreadyDone,
            values: { person: 'Sam', state: JobState.Queued },
        });
        const [job] = await jobsOf(shop, orderId);
        expect(job?.events).toHaveLength(2);
    });

    it('can still be cancelled while it waits in the queue', async () => {
        const { jobId, orderId } = await heldJob();
        await handle(sam, jobId, JobWork.Release);
        await handle(robin, jobId, JobWork.Cancel);
        const [job] = await jobsOf(shop, orderId);
        expect(job?.state).toBe(JobState.Cancelled);
    });

    it('asks to look at the printer before an uncertain one', async () => {
        const { jobId, orderId } = await heldJob();
        await handle(sam, jobId, JobWork.Release);
        await makeUncertain(jobId);
        const code = await questionOf(handle(sam, jobId, JobWork.Retry));
        const old = await questionOf(handle(robin, jobId, JobWork.Retry));
        await handle(sam, jobId, JobWork.Retry, code);
        const [again] = await jobsOf(shop, orderId);
        expect(again?.state).toBe(JobState.Queued);

        await makeUncertain(jobId);
        expect(
            await problemOf(handle(robin, jobId, JobWork.Retry, old)),
        ).toMatchObject({ code: ProblemCode.NotPossibleNow });
        const [last] = await jobsOf(shop, orderId);
        expect(last?.state).toBe(JobState.Uncertain);
    });

    it('is never stuck when it is uncertain and its order changed', async () => {
        const { jobId, orderId } = await heldJob();
        await handle(sam, jobId, JobWork.Release);
        await makeUncertain(jobId);
        await shop.scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .createOrderNotes({
                from_customer: true,
                order_id: orderId,
                text: 'Zonder ui',
            });
        const code = await questionOf(handle(sam, jobId, JobWork.Retry));
        await handle(sam, jobId, JobWork.Retry, code);
        await stopChangedJobs(shop.scope, orderId);
        const [again] = await jobsOf(shop, orderId);
        expect(again?.state).toBe(JobState.Queued);
    });

    it('says so when the station of an uncertain one is gone', async () => {
        const { jobId, orderId } = await heldJob();
        await handle(sam, jobId, JobWork.Release);
        await makeUncertain(jobId);
        const { id: stationId } = await addStation(printingOf(shop));
        await printingOf(shop).updatePrintJobs({
            id: jobId,
            station_id: stationId,
        });
        await printingOf(shop).withdrawStation(stationId);
        const code = await questionOf(handle(sam, jobId, JobWork.Retry));
        await handle(sam, jobId, JobWork.Retry, code);
        const [stopped] = await jobsOf(shop, orderId);
        expect(stopped).toMatchObject({
            message: JOB_MESSAGES.stationGone,
            state: JobState.Failed,
        });
    });

    it('ends with its order', async () => {
        const { orderId } = await heldJob();
        await cancelJobsOfOrder(shop.scope, orderId);
        await cancelJobsOfOrder(shop.scope, orderId);
        const [job] = await jobsOf(shop, orderId);
        expect(job?.state).toBe(JobState.Cancelled);
        expect(job?.events).toHaveLength(2);
    });
});
