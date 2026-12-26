import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { ActorKind } from '@minomarkt/shared/values/people';
import { ActionResult } from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';

import { type LogEntry, writeLog } from '../../modules/staff/access/log.ts';
import { LoggedAction } from '../../modules/staff/access/log-details.ts';
import { TELEGRAM_MODULE } from '../../modules/telegram/index.ts';
import type { TelegramService } from '../../modules/telegram/service.ts';
import { queueMessage } from '../messages/queue-message.ts';

const GROUP_CHAT_PREFIX = '-';

const TOLD_IN_CHAT: ReadonlySet<LoggedAction> = new Set([
    LoggedAction.AvailabilitySet,
    LoggedAction.CouponMake,
    LoggedAction.OrderMove,
    LoggedAction.PickupClose,
    LoggedAction.PickupReopen,
    LoggedAction.PointsCorrect,
    LoggedAction.SystemRefresh,
]);

type NamedInChat =
    | typeof LoggedAction.AvailabilitySet
    | typeof LoggedAction.OrderMove;

export type LogActionInput = LogEntry &
    (
        | { readonly action: NamedInChat; readonly title: string }
        | {
              readonly action: Exclude<LoggedAction, NamedInChat>;
              readonly title?: never;
          }
    );

type QueueMessageInput = Parameters<typeof queueMessage>[0];

const queueLogLine = createWorkflow(
    'queue-log-line',
    (input: WorkflowData<QueueMessageInput>) =>
        new WorkflowResponse(queueMessage(input)),
);

function isTold({ action, details, result }: LogActionInput): boolean {
    return (
        TOLD_IN_CHAT.has(action) &&
        result === ActionResult.Done &&
        !('changed' in details && details.changed === false)
    );
}

function reportLostLine(action: LoggedAction, cause: unknown): void {
    captureException(
        new Error('A line for the topic Log was not queued', { cause }),
        { tags: { action } },
    );
}

async function readGroups(
    scope: MedusaContainer,
): Promise<readonly string[]> {
    const chats = await scope
        .resolve<TelegramService>(TELEGRAM_MODULE)
        .listTelegramChats({ on: true }, { select: ['id', 'chat_id'] });
    return chats
        .filter(({ chat_id }) => chat_id.startsWith(GROUP_CHAT_PREFIX))
        .map(({ id }) => id);
}

async function queueLine(
    scope: MedusaContainer,
    input: LogActionInput,
    person: string,
    chat: string,
): Promise<void> {
    try {
        await queueLogLine(scope).run({
            input: {
                key: `log:${input.key}:${chat}`,
                kind: MessageKind.StaffLog,
                place: chat,
                subject: { id: input.key, type: 'action' },
                values: {
                    action: input.action,
                    at: new Date().toISOString(),
                    details: input.details,
                    person,
                    subject: input.subject,
                    title: input.title ?? null,
                },
            },
        });
    } catch (error) {
        reportLostLine(input.action, error);
    }
}

async function tellGroups(
    scope: MedusaContainer,
    input: LogActionInput,
): Promise<void> {
    if (input.person.kind !== ActorKind.Staff || !isTold(input)) {
        return;
    }
    try {
        for (const chat of await readGroups(scope)) {
            await queueLine(scope, input, input.person.name, chat);
        }
    } catch (error) {
        reportLostLine(input.action, error);
    }
}

export const logAction = createStep(
    { maxRetries: 2, name: 'log-action' },
    async (input: LogActionInput, { container }) => {
        const isNew = await writeLog(container, input);
        await tellGroups(container, input);
        const isUndoable = isNew && input.result === ActionResult.Done;
        return new StepResponse(undefined, isUndoable ? input : null);
    },
    async (input, { container }) => {
        if (input) {
            await writeLog(container, {
                ...input,
                result: ActionResult.Failed,
            });
        }
    },
);
