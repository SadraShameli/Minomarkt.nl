import path from 'node:path';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { add, subDays } from 'date-fns';

import { describeError } from '~/lib/describe-error';
import { doEach, doEachTogether, doTogether } from '~/lib/do-each';
import { defineJob, type JobResult } from '~/lib/jobs/run-job';
import { loadFolder } from '~/lib/load-folder';
import {
    type OutsideSender,
    sendOutsideCopy,
    SendResult,
} from '~/lib/outside-copy';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';

const SENDERS_FOLDER = path.join(__dirname, '../integrations');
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
        throw new Error('A file in integrations has no sender');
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
    counts: Record<SendResult, number>,
): Promise<void> {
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
    const sendEach = sender.oneByOne ? doEach : doEachTogether;
    await sendEach(due, async ({ subject }) => {
        counts[await sendOutsideCopy(scope, sender, subject)] += 1;
    });
}

async function serve(
    scope: MedusaContainer,
    sender: OutsideSender,
): Promise<JobResult> {
    const counts = {
        [SendResult.Closed]: 0,
        [SendResult.Done]: 0,
        [SendResult.Waiting]: 0,
    };
    let missing = 0;
    await doEach(
        [
            async () => {
                missing = await addMissing(scope, sender);
            },
            () => sendDue(scope, sender, counts),
        ],
        (work) => work(),
    );
    return { ...counts, missing };
}

function reportFault(
    scope: MedusaContainer,
    service: string,
    fault: unknown,
): void {
    scope
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(
            `The copies for ${service} have faults: ${describeError(fault)}`,
        );
}

export async function sendOutsideCopies(
    scope: MedusaContainer,
): Promise<JobResult> {
    const senders = await loadSenders();
    return doTogether(
        Object.fromEntries(
            senders.map((sender) => [
                sender.service,
                async () => {
                    try {
                        return await serve(scope, sender);
                    } catch (error) {
                        reportFault(scope, sender.service, error);
                        throw error;
                    }
                },
            ]),
        ),
    );
}

const outsideCopies = defineJob({
    name: 'outside-copies',
    times: '*/5 * * * *',
    work: sendOutsideCopies,
});

export default outsideCopies;

export const config = outsideCopies.config;
