import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { receiptPage } from '@minomarkt/print/layout/render';
import { STYLESHEETS } from '@minomarkt/print/styles/stylesheets';
import type { ReceiptData } from '@minomarkt/shared/shapes/receipt';
import { JobState, type PaperLayout } from '@minomarkt/shared/values/order';
import { captureException } from '@sentry/bun';
import { subMinutes } from 'date-fns';

import { readEnvironment } from '../../../environment.ts';
import type { ClaimRequest } from '../../../modules/printing/claim.ts';
import {
    cancel,
    JOB_MESSAGES,
    LEASE_SECONDS,
    postpone,
    reject,
} from '../../../modules/printing/job-machine.ts';
import type { JobRow } from '../../../modules/printing/service.ts';
import {
    hashSecret,
    makeSecret,
} from '../../../modules/printing/stations.ts';
import type { KnownStation } from '../../../modules/staff/access/print-station.ts';
import { readPrintContent } from '../print-content.ts';
import { catchUpPrinting } from '../print-receipt.ts';
import { printingOf } from '../print-settings.ts';

const LOOKS_AT_MOST = 5;
const MINUTES_TO_KEEP_TRYING = 10;
const MILLISECONDS = 1000;

export interface ClaimedJob {
    readonly attempt: number;
    readonly cssUrl: string;
    readonly data: ReceiptData;
    readonly html: string;
    readonly id: string;
    readonly layout: PaperLayout;
    readonly leaseToken: string;
    readonly leaseUntil: number;
    readonly receiptHash: string;
}

const claimStep = createStep(
    'claim-job-for-station',
    async (input: Omit<ClaimRequest, 'now'>, { container }) => {
        const now = new Date();
        const job = await printingOf(container).claimJob({ ...input, now });
        return new StepResponse(
            job?.state === JobState.Claimed
                ? {
                      attempt: job.attempt,
                      leaseUntil:
                          Math.floor(now.getTime() / MILLISECONDS) +
                          LEASE_SECONDS,
                  }
                : null,
        );
    },
);

export const claimPrintJob = createWorkflow(
    'claim-print-job',
    (input: WorkflowData<Omit<ClaimRequest, 'now'>>) =>
        new WorkflowResponse(claimStep(input)),
);

async function claimOne(
    scope: MedusaContainer,
    station: KnownStation,
    { id, order_id: orderId }: JobRow,
): Promise<ClaimedJob | null> {
    const content = await readPrintContent(scope, orderId);
    if (content === null) {
        await printingOf(scope).changeJob(id, {
            person: null,
            step: (job) => cancel(job, new Date()),
        });
        return null;
    }
    const { fingerprint, receipt } = content;
    const leaseToken = makeSecret();
    const { result: claimed } = await claimPrintJob(scope).run({
        input: {
            fingerprint,
            jobId: id,
            leaseHash: hashSecret(leaseToken),
            stationId: station.id,
        },
    });
    return claimed
        ? {
              attempt: claimed.attempt,
              cssUrl: new URL(
                  `/print/${STYLESHEETS[station.paper]}`,
                  readEnvironment().SITE_ADDRESS,
              ).href,
              data: receipt.data,
              html: receiptPage(receipt, station.paper),
              id,
              layout: station.paper,
              leaseToken,
              leaseUntil: claimed.leaseUntil,
              receiptHash: fingerprint,
          }
        : null;
}

async function noteUnreadable(
    scope: MedusaContainer,
    { id, message, updated_at: notedAt }: JobRow,
): Promise<void> {
    const now = new Date();
    const isNoted = message === JOB_MESSAGES.tryingAgain;
    if (isNoted && notedAt > subMinutes(now, MINUTES_TO_KEEP_TRYING)) {
        return;
    }
    await printingOf(scope).changeJob(id, {
        person: null,
        step: (job) =>
            isNoted
                ? reject(job, now, JOB_MESSAGES.unreadable)
                : postpone(job),
    });
}

export async function claimNextJob(
    scope: MedusaContainer,
    station: KnownStation,
): Promise<{ readonly job: ClaimedJob | null }> {
    const printing = printingOf(scope);
    await printing.noteStationSeen(station.id, new Date(), '');
    await catchUpPrinting(scope);
    const queued = await printing.listQueuedJobs(station.id, LOOKS_AT_MOST);
    const faults: unknown[] = [];
    for (const job of queued) {
        try {
            const claimed = await claimOne(scope, station, job);
            if (claimed !== null) {
                return { job: claimed };
            }
        } catch (error) {
            captureException(error);
            faults.push(error);
            await noteUnreadable(scope, job);
        }
    }
    if (faults.length > 0 && faults.length === queued.length) {
        throw new AggregateError(faults, 'No waiting receipt can be read.');
    }
    return { job: null };
}
