import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { captureError } from '@minomarkt/observability/logger';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { ActorKind } from '@minomarkt/shared/values/people';
import { ActionResult } from '@minomarkt/shared/values/staff-actions';

import { type LogEntry, writeLog } from '~/modules/staff/access/log';
import { LoggedAction } from '~/modules/staff/access/log-details';
import { TELEGRAM_MODULE } from '~/modules/telegram/index';
import type { TelegramService } from '~/modules/telegram/service';
import { SubjectType } from '~/workflows/messages/person-message';
import { queueMessage } from '~/workflows/messages/queue-message';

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
    typeof LoggedAction.AvailabilitySet | typeof LoggedAction.OrderMove;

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
    captureError(
        new Error('A line for the topic Log was not queued', { cause }),
        { fields: { action }, tag: 'staff-log' },
    );
}

async function readGroups(scope: MedusaContainer): Promise<readonly string[]> {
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
                subject:
                    input.action === LoggedAction.OrderMove && input.subject
                        ? { id: input.subject, type: SubjectType.Order }
                        : { id: input.key, type: 'action' },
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
        const { name } = input.person;
        const groups = await readGroups(scope);
        await Promise.all(
            groups.map((chat) => queueLine(scope, input, name, chat)),
        );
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
        return new StepResponse(isNew, isUndoable ? input : null);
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
