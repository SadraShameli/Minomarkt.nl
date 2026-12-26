import type { MedusaContainer } from '@medusajs/framework/types';
import { MessageState } from '@minomarkt/shared/values/message-kinds';
import { subMinutes } from 'date-fns';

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
    const rows = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages(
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

async function sendAll(
    scope: MedusaContainer,
    waiting: string[],
    faults: unknown[],
): Promise<void> {
    for (
        let messageId = waiting.shift();
        messageId !== undefined;
        messageId = waiting.shift()
    ) {
        try {
            await sendMessage(scope).run({ input: { messageId } });
        } catch (fault) {
            faults.push(fault);
        }
    }
}

export async function sendDueMessages(
    scope: MedusaContainer,
): Promise<JobResult> {
    const waiting = await readDue(scope);
    const found = waiting.length;
    const faults: unknown[] = [];
    await Promise.all(
        Array.from({ length: MESSAGES_AT_ONCE }, () =>
            sendAll(scope, waiting, faults),
        ),
    );
    const followed = await followSms(scope);
    await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .emptySentMessages(subMinutes(new Date(), MINUTES_FOR_A_REPORT));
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
