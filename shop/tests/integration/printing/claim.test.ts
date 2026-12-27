import { randomUUID } from 'node:crypto';

import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    begin,
    cancel,
} from '@minomarkt/medusa/src/modules/printing/job-machine';
import { PrintRefusal } from '@minomarkt/medusa/src/modules/printing/refusals';
import type { PrintingService } from '@minomarkt/medusa/src/modules/printing/service';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import { addStation, inventJob, printingOf } from './samples.ts';

const AT_ONCE = 20;
const PAST_THE_LEASE = 121_000;

let shop: StartedShop;
let printing: PrintingService;

beforeAll(async () => {
    shop = await startShop();
    printing = printingOf(shop);
});

afterAll(() => shop.stop());

async function claimNext(stationId: string, now = new Date()) {
    const [next] = await printing.listQueuedJobs(stationId, 1);
    return next === undefined
        ? null
        : printing.claimJob({
              fingerprint: 'content',
              jobId: next.id,
              leaseHash: randomUUID(),
              now,
              stationId,
          });
}

describe('the queue', () => {
    it('gives one job to one of twenty callers', async () => {
        const { id } = await addStation(printing);
        await printing.makeJob(inventJob(id));
        await printing.makeJob(inventJob(id));
        const answers = await Promise.all(
            Array.from({ length: AT_ONCE }, () => claimNext(id)),
        );
        expect(answers.filter((job) => job !== null)).toHaveLength(1);
        expect(await claimNext(id)).toBeNull();
    });

    it('gives a station only its own jobs', async () => {
        const kitchen = await addStation(printing);
        const bar = await addStation(printing);
        await printing.makeJob(inventJob(kitchen.id));
        expect(await claimNext(bar.id)).toBeNull();
        expect(await claimNext(kitchen.id)).toMatchObject({ attempt: 1 });
    });

    it('gives the oldest first, and by number in the same second', async () => {
        const { id } = await addStation(printing);
        const made = [
            await printing.makeJob(inventJob(id)),
            await printing.makeJob(inventJob(id)),
        ].map((job) => job.id);
        const sameMoment = new Date();
        await printing.updatePrintJobs(
            made.map((job) => ({ created_at: sameMoment, id: job })),
        );
        const queued = await printing.listQueuedJobs(id, 2);
        expect(queued.map((job) => job.id)).toEqual(made.toSorted());
    });

    it('makes one job for two people and for one request twice', async () => {
        const { id } = await addStation(printing);
        const job = inventJob(id);
        const first = await printing.makeJob(job);
        expect(await printing.makeJob(job)).toEqual({
            id: first.id,
            isNew: false,
            refusal: null,
        });
        expect(
            await printing.makeJob({ ...job, requestId: randomUUID() }),
        ).toEqual({ id: first.id, refusal: PrintRefusal.JobActive });
        expect(
            await printing.makeJob({ ...job, orderId: 'order_other' }),
        ).toEqual({ id: first.id, refusal: PrintRefusal.OtherRequest });
    });

    it('ends a job of which the time is over', async () => {
        const { id } = await addStation(printing);
        const { id: jobId } = await printing.makeJob(inventJob(id));
        const long = new Date(Date.now() - PAST_THE_LEASE);
        await claimNext(id, long);
        await printing.changeJob(jobId, {
            person: null,
            step: (job) => begin(job, long),
        });
        await printing.expireJobs(new Date());
        const [job] = await printing.listPrintJobs(
            { id: jobId },
            { relations: ['events'] },
        );
        expect(job?.state).toBe('uncertain');
        expect(job?.events.map(({ state }) => state).toSorted()).toEqual([
            'claimed',
            'queued',
            'submitting',
            'uncertain',
        ]);
    });

    it('empties old content and keeps the steps', async () => {
        const { id } = await addStation(printing);
        const { id: jobId } = await printing.makeJob(inventJob(id));
        await printing.changeJob(jobId, {
            person: null,
            step: (job) => cancel(job, new Date()),
        });
        await printing.updatePrintJobs({
            id: jobId,
            receipt: { invented: true },
        });
        await shop.scope
            .resolve(ContainerRegistrationKeys.PG_CONNECTION)('print_job')
            .where({ id: jobId })
            .update({ created_at: new Date('2026-01-01T12:00:00.000Z') });
        const before = new Date('2026-06-01T12:00:00.000Z');
        expect(await printing.clearOldContent(before, 500)).toBe(1);
        const [job] = await printing.listPrintJobs(
            { id: jobId },
            { relations: ['events'] },
        );
        expect(job?.receipt).toBeNull();
        expect(job?.events).toHaveLength(2);
    });
});
