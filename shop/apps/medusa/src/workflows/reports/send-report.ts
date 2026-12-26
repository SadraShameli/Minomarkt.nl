import { CHAT_MESSAGES } from '@minomarkt/emails';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { ReportView } from '@minomarkt/shared/shapes/report';
import type { ReportKind } from '@minomarkt/shared/values/message-kinds';

import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import { readOpenChats } from '../messages/open-chats.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { chatsForAudience } from '../messages/raise-alert.ts';

export interface ReportToSend {
    readonly day: Day;
    readonly kind: ReportKind;
    readonly read: () => Promise<ReportView>;
}

type QueuedReport = Parameters<typeof queueMessage>[0];

export const queueReport = createWorkflow(
    'send-report',
    (input: WorkflowData<QueuedReport>) =>
        new WorkflowResponse(queueMessage(input)),
);

async function readWaitingChats(
    scope: MedusaContainer,
    { day, kind }: ReportToSend,
): Promise<ReadonlyMap<string, string>> {
    const chats = await chatsForAudience(
        scope,
        await readOpenChats(scope),
        CHAT_MESSAGES.find(kind).audience,
    );
    const keys = new Map(
        chats.map(({ id }) => [`report:${kind}:${day}:${id}`, id]),
    );
    if (keys.size === 0) {
        return keys;
    }
    const queued = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages({ key: [...keys.keys()] }, { select: ['id', 'key'] });
    for (const { key } of queued) {
        keys.delete(key);
    }
    return keys;
}

export async function sendReport(
    scope: MedusaContainer,
    report: ReportToSend,
): Promise<number> {
    const waiting = await readWaitingChats(scope, report);
    if (waiting.size === 0) {
        return 0;
    }
    const values = await report.read();
    const faults: unknown[] = [];
    for (const [key, chat] of waiting) {
        try {
            await queueReport(scope).run({
                input: {
                    key,
                    kind: report.kind,
                    place: chat,
                    subject: { id: report.day, type: 'report' },
                    values,
                },
            });
        } catch (fault) {
            faults.push(fault);
        }
    }
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Not every chat got the report');
    }
    return waiting.size;
}
