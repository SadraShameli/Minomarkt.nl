import type { MedusaContainer } from '@medusajs/framework/types';
import {
    MessageChannel,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { subMinutes } from 'date-fns';

import { settleTogether } from '~/lib/do-each';
import { defineJob, type JobResult } from '~/lib/jobs/run-job';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { followSms } from '~/workflows/messages/follow-sms';
import { sendOneMessage } from '~/workflows/messages/send-message';

const MESSAGES_PER_GROUP = 200;
const MINUTES_FOR_THE_EVENT = 1;
const MINUTES_FOR_A_REPORT = 60;

async function readDue(
    scope: MedusaContainer,
    now: Date,
    channel: readonly MessageChannel[],
): Promise<string[]> {
    const rows = await scope.resolve<SystemService>(SYSTEM_MODULE).listMessages(
        {
            channel: [...channel],
            $or: [
                {
                    attempts: 0,
                    due_at: {
                        $lte: subMinutes(now, MINUTES_FOR_THE_EVENT),
                    },
                    state: MessageState.Open,
                },
                {
                    attempts: { $gt: 0 },
                    due_at: { $lte: now },
                    state: MessageState.Open,
                },
                {
                    lease_until: { $lte: now },
                    state: MessageState.Sending,
                },
            ],
        },
        {
            order: { due_at: 'ASC', id: 'ASC' },
            select: ['id'],
            take: MESSAGES_PER_GROUP,
        },
    );
    return rows.map(({ id }) => id);
}

export async function sendDueMessages(
    scope: MedusaContainer,
): Promise<JobResult> {
    const now = new Date();
    async function sendGroup(channels: MessageChannel[]) {
        const due = await readDue(scope, now, channels);
        const { faults } = await settleTogether(due, (messageId) =>
            sendOneMessage(scope, { messageId }),
        );
        return { faults, found: due.length };
    }
    const batches = await Promise.allSettled([
        sendGroup([MessageChannel.Telegram]),
        sendGroup([MessageChannel.Email, MessageChannel.Sms]),
    ]);
    const faults: unknown[] = [];
    let found = 0;
    const followed = await followSms(scope);
    await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .emptySentMessages(subMinutes(new Date(), MINUTES_FOR_A_REPORT));
    for (const batch of batches) {
        if (batch.status === 'rejected') {
            faults.push(batch.reason);
        } else {
            faults.push(...batch.value.faults);
            found += batch.value.found;
        }
    }
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Not every message was handled');
    }
    return { followed, found };
}

const messages = defineJob({
    name: 'messages',
    times: '* * * * *',
    work: sendDueMessages,
});

export default messages;

export const config = messages.config;
