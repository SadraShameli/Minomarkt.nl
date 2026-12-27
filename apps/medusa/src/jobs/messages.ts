import type { MedusaContainer } from '@medusajs/framework/types';
import { MessageState } from '@minomarkt/shared/values/message-kinds';
import { subMinutes } from 'date-fns';

import { takeTurns } from '../lib/do-each.ts';
import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { SYSTEM_MODULE } from '../modules/system/index.ts';
import type { SystemService } from '../modules/system/service.ts';
import { followSms } from '../workflows/messages/follow-sms.ts';
import { sendMessage } from '../workflows/messages/send-message.ts';

const MESSAGES_PER_TURN = 200;
const MESSAGES_AT_ONCE = 5;
const MINUTES_FOR_THE_EVENT = 1;
const MINUTES_FOR_A_REPORT = 60;

async function readDue(scope: MedusaContainer): Promise<string[]> {
    const now = new Date();
    const rows = await scope.resolve<SystemService>(SYSTEM_MODULE).listMessages(
        {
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
            order: { due_at: 'ASC' },
            select: ['id'],
            take: MESSAGES_PER_TURN,
        },
    );
    return rows.map(({ id }) => id);
}

export async function sendDueMessages(
    scope: MedusaContainer,
): Promise<JobResult> {
    const due = await readDue(scope);
    const turn = takeTurns(MESSAGES_AT_ONCE);
    const sent = await Promise.allSettled(
        due.map((messageId) =>
            turn(() => sendMessage(scope).run({ input: { messageId } })),
        ),
    );
    const followed = await followSms(scope);
    await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .emptySentMessages(subMinutes(new Date(), MINUTES_FOR_A_REPORT));
    const faults = sent.flatMap((one): unknown[] =>
        one.status === 'rejected' ? [one.reason] : [],
    );
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Not every message was handled');
    }
    return { followed, found: due.length };
}

const messages = defineJob({
    name: 'messages',
    times: '* * * * *',
    work: sendDueMessages,
});

export default messages;

export const config = messages.config;
