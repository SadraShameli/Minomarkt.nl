import { join } from 'node:path';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { add, subDays } from 'date-fns';

import { describeError } from '../lib/describe-error.ts';
import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { loadFolder } from '../lib/load-folder.ts';
import {
    type OutsideSender,
    SendResult,
    sendOutsideCopy,
} from '../lib/outside-copy.ts';
import { SYSTEM_MODULE } from '../modules/system/index.ts';
import type { SystemService } from '../modules/system/service.ts';

const SENDERS_FOLDER = join(__dirname, '../outside-copies');
const DAYS_BACK = 3;
const COPIES_PER_TURN = 200;

function isSender(value: unknown): value is OutsideSender {
    return (
        typeof value === 'object' &&
        value !== null &&
        'service' in value &&
        'send' in value
    );
}

async function loadSenders(): Promise<OutsideSender[]> {
    const loaded = await loadFolder(SENDERS_FOLDER);
    if (!loaded.every(isSender)) {
        throw new Error('A file in outside-copies has no sender');
    }
    return loaded;
}

function systemOf(scope: MedusaContainer): SystemService {
    return scope.resolve<SystemService>(SYSTEM_MODULE);
}

async function addMissing(
    scope: MedusaContainer,
    { findMissing, service, waits }: OutsideSender,
): Promise<number> {
    if (!findMissing) {
        return 0;
    }
    const now = new Date();
    const subjects = await findMissing(subDays(now, DAYS_BACK), scope);
    return systemOf(scope).addOutsideCopies({
        nextAttemptAt: add(now, waits[0]),
        service,
        subjects: [...new Set(subjects)],
    });
}

async function sendDue(
    scope: MedusaContainer,
    sender: OutsideSender,
    faults: unknown[],
): Promise<Record<SendResult, number>> {
    const counts = {
        [SendResult.Closed]: 0,
        [SendResult.Done]: 0,
        [SendResult.Waiting]: 0,
    };
    const now = new Date();
    const due = await systemOf(scope).listOutsideCopies(
        {
            $or: [
                { next_attempt_at: { $lte: now } },
                { lease_until: { $lte: now } },
            ],
            service: sender.service,
        },
        {
            order: { next_attempt_at: 'ASC' },
            select: ['subject'],
            take: COPIES_PER_TURN,
        },
    );
    for (const { subject } of due) {
        try {
            counts[await sendOutsideCopy(scope, sender, subject)] += 1;
        } catch (fault) {
            faults.push(fault);
        }
    }
    return counts;
}

async function serve(
    scope: MedusaContainer,
    sender: OutsideSender,
): Promise<JobResult> {
    const faults: unknown[] = [];
    const missing = await addMissing(scope, sender).catch(
        (fault: unknown) => {
            faults.push(fault);
            return 0;
        },
    );
    const counts = await sendDue(scope, sender, faults);
    if (faults.length > 0) {
        throw new AggregateError(faults, `${sender.service} has faults`);
    }
    return { ...counts, missing };
}

function reportFault(
    scope: MedusaContainer,
    service: string,
    fault: unknown,
): void {
    const causes = fault instanceof AggregateError ? fault.errors : [fault];
    scope
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(
            `The copies for ${service} have faults: ` +
                causes.map(describeError).join(', '),
        );
}

export async function sendOutsideCopies(
    scope: MedusaContainer,
): Promise<JobResult> {
    const senders = await loadSenders();
    const results: Record<string, JobResult> = {};
    const faults: unknown[] = [];
    await Promise.all(
        senders.map(async (sender) => {
            try {
                results[sender.service] = await serve(scope, sender);
            } catch (fault) {
                reportFault(scope, sender.service, fault);
                faults.push(fault);
            }
        }),
    );
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Not every service was served');
    }
    return results;
}

const outsideCopies = defineJob({
    name: 'outside-copies',
    times: '*/5 * * * *',
    work: sendOutsideCopies,
});

export default outsideCopies;

export const config = outsideCopies.config;
