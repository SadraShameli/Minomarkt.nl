import type { MedusaContainer } from '@medusajs/framework/types';
import { MessageGroup } from '@minomarkt/emails/define';
import { SmsFault } from '@minomarkt/emails/lib/alerts';
import { captureError } from '@minomarkt/observability/logger';
import { DAYS_OF_MAIL_MONTH } from '@minomarkt/shared/mail-month';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    MessageChannel,
    MessageKind,
    MessageResult,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { addDays, addMinutes } from 'date-fns';
import { z } from 'zod';

import { readProblem, throwProblem } from '~/lib/problem';
import { readSendFault, type SendFault, SendFaultName } from '~/lib/sending';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { isSmsOn } from '~/modules/system/settings/services-on';
import { readOrderToTell } from '~/workflows/staff-orders/read/read-order';

import { LAST_ATTEMPT, mayComeTwice, nextAttemptAt } from './backoff';
import { makeChatMessage, makeMail, makeSms } from './make-sending';
import {
    raiseKeyProblem,
    raiseMessageFailed,
    raiseNoSender,
    raiseSmsFailed,
} from './message-alerts';
import { isAlert, isSms, messageOf, type MessageRow } from './message-row';
import {
    type EarlierSending,
    readSending,
    type Sending,
    sendNow,
} from './notification';
import { readOpenChats } from './open-chats';
import { readUsable, subjectOf, SubjectType } from './person-message';
import { isRefused } from './refused';
import { openContent, type SavedContent, sealContent } from './saved-content';
import { switchToSms } from './switch-to-sms';
import { hasMonthRoom, tellNearlyUsed } from './tell-mail-limit';
import { readPresent, waitedTooLong, withPresentPickup } from './useful';

const UNKNOWN_FAULT = 'unknown';
const NO_SENDER = 'no_sender';
const MINUTES_FOR_A_SENDER = 30;
const MINUTES_FOR_ROOM = 60;

const NotNeeded = {
    Late: 'late',
    MailLimit: 'mail_limit',
    PlaceIsOff: 'place_is_off',
    Refused: 'refused',
    SmsIsOff: 'sms_is_off',
} as const;

type NotNeeded = (typeof NotNeeded)[keyof typeof NotNeeded];

export interface SendMessageInput {
    readonly messageId: string;
}

interface Attempt {
    readonly content: SavedContent | null;
    readonly earlier: EarlierSending | null;
    readonly row: MessageRow;
}

function systemOf(scope: MedusaContainer): SystemService {
    return scope.resolve<SystemService>(SYSTEM_MODULE);
}

async function readRow(
    scope: MedusaContainer,
    id: string,
): Promise<MessageRow | null> {
    const [row] = await systemOf(scope).listMessages({ id }, { take: 1 });
    return row ?? null;
}

async function closeSent(
    scope: MedusaContainer,
    { content, row }: Attempt,
    serviceNumber: string | null,
): Promise<void> {
    const keptForSms = content?.sms
        ? sealContent({ ...content, values: null })
        : null;
    await systemOf(scope).updateMessages({
        id: row.id,
        last_error: null,
        lease_until: null,
        sent_at: new Date(),
        service_number: serviceNumber,
        state: MessageState.Sent,
        values: keptForSms,
        ...(keptForSms === null && { about: [] }),
    });
}

async function closeNotNeeded(
    scope: MedusaContainer,
    { row }: Attempt,
    reason: string,
    result: MessageResult | null = null,
): Promise<void> {
    await systemOf(scope).updateMessages({
        id: row.id,
        last_error: reason,
        lease_until: null,
        result,
        state: MessageState.NotNeeded,
        about: [],
        values: null,
    });
}

function isAboutReceiver(fault: SendFault | null): boolean {
    return (
        fault?.name === SendFaultName.ReceiverBlocked ||
        fault?.name === SendFaultName.ReceiverWrong
    );
}

async function giveUp(
    scope: MedusaContainer,
    { row }: Attempt,
    fault: SendFault | null,
    error: string,
): Promise<void> {
    if (isAlert(row)) {
        captureError(new Error('An alert was not sent'), {
            fields: { channel: row.channel, error, kind: row.kind },
            tag: 'messages',
        });
    } else if (isSms(row)) {
        await raiseSmsFailed(scope, row, SmsFault.Refused);
    } else if (!isAboutReceiver(fault)) {
        await raiseMessageFailed(scope, row);
    }
    await systemOf(scope).updateMessages({
        id: row.id,
        last_error: error,
        lease_until: null,
        state: MessageState.Failed,
    });
}

function textOf(fault: SendFault | null): string {
    if (fault === null) {
        return UNKNOWN_FAULT;
    }
    return fault.status === null ? fault.name : `${fault.name} ${fault.status}`;
}

function nextMoment(
    { earlier, row }: Attempt,
    fault: SendFault | null,
    mayBeSent: boolean,
): Date | null {
    if (fault?.isFinal) {
        return null;
    }
    const now = new Date();
    const next = nextAttemptAt(row.attempts, now, fault?.waitSeconds);
    const isRisky =
        next !== null &&
        isSms(row) &&
        mayBeSent &&
        mayComeTwice(earlier?.firstTriedAt ?? now, next);
    return isRisky ? null : next;
}

async function waitLonger(
    scope: MedusaContainer,
    { row }: Attempt,
    minutes: number,
    error: string,
): Promise<void> {
    await systemOf(scope).updateMessages({
        attempts: row.attempts - 1,
        due_at: addMinutes(new Date(), minutes),
        id: row.id,
        last_error: error,
        lease_until: null,
        state: MessageState.Open,
    });
}

function mayWaitForRoom({ row }: Attempt, fault: SendFault | null): boolean {
    return (
        fault?.name === SendFaultName.MailsRefused &&
        addDays(row.created_at, DAYS_OF_MAIL_MONTH) > new Date()
    );
}

async function handleFault(
    scope: MedusaContainer,
    attempt: Attempt,
    cause: unknown,
): Promise<void> {
    const { content, row } = attempt;
    const fault = readSendFault(cause);
    const error = textOf(fault);
    if (fault === null || fault.name === SendFaultName.Rejected) {
        captureError(new Error('A message could not be sent', { cause }), {
            fields: { channel: row.channel, error, kind: row.kind },
            tag: 'messages',
        });
    }
    if (fault?.name === SendFaultName.HeldBack) {
        await closeNotNeeded(scope, attempt, error);
        return;
    }
    if (fault !== null) {
        await raiseKeyProblem(scope, row.channel, fault.name);
    }
    if (mayWaitForRoom(attempt, fault)) {
        await waitLonger(scope, attempt, MINUTES_FOR_ROOM, error);
        return;
    }
    const mayBeSent =
        (content?.mayBeSent ?? false) || (fault?.mayBeSent ?? true);
    const next = nextMoment(attempt, fault, mayBeSent);
    if (next === null) {
        await giveUp(scope, attempt, fault, error);
        return;
    }
    await systemOf(scope).updateMessages({
        due_at: next,
        id: row.id,
        last_error: error,
        lease_until: null,
        state: MessageState.Open,
        ...(content && { values: sealContent({ ...content, mayBeSent }) }),
    });
}

async function waitForSender(
    scope: MedusaContainer,
    attempt: Attempt,
): Promise<void> {
    await raiseNoSender(scope, attempt.row);
    await waitLonger(scope, attempt, MINUTES_FOR_A_SENDER, NO_SENDER);
}

const AlertOrder = z.object({
    orderId: z.string().optional(),
    orderNumber: z.string().nullable().optional(),
});

async function staffOrderOf(
    scope: MedusaContainer,
    row: MessageRow,
    content: SavedContent,
) {
    const { type, id } = subjectOf(row.subject);
    if (!isAlert(row) && type !== SubjectType.Order) {
        return undefined;
    }
    const { orderId, orderNumber } = AlertOrder.parse(content.values);
    const reference =
        type === SubjectType.Order ? id : (orderId ?? orderNumber);
    if (!reference) {
        return undefined;
    }
    try {
        return await readOrderToTell(scope, reference);
    } catch (error) {
        if (readProblem(error)?.code === ProblemCode.NotFound) {
            return undefined;
        }
        throw error;
    }
}

async function makeForPerson(
    scope: MedusaContainer,
    attempt: Attempt & { readonly content: SavedContent },
): Promise<Sending | null> {
    const { content, row } = attempt;
    const message = messageOf(row);
    if (message.channel === MessageChannel.Sms) {
        if (row.receiver === null || !(await isSmsOn())) {
            await closeNotNeeded(scope, attempt, NotNeeded.SmsIsOff);
            return null;
        }
        return makeSms(row, message, content, row.receiver);
    }
    if (message.channel !== MessageChannel.Email) {
        throw new Error(`A ${message.channel} message has no person`);
    }
    const { email } = await readUsable(scope, { email: row.receiver });
    if (email !== null) {
        if (
            content.checkMailLimit &&
            !(await hasMonthRoom(scope, message.kind, row.id))
        ) {
            await closeNotNeeded(scope, attempt, NotNeeded.MailLimit);
            return null;
        }
        const order =
            message.group === MessageGroup.Shop &&
            message.kind !== MessageKind.ShopOrderNew &&
            message.kind !== MessageKind.ShopOrderFailed &&
            message.kind !== MessageKind.ShopOrderCancelled
                ? await staffOrderOf(scope, row, content)
                : undefined;
        const mail = await makeMail(row, message, content, email, order);
        if (mail === null) {
            await waitForSender(scope, attempt);
        }
        return mail;
    }
    if (!(await switchToSms(scope, row, content))) {
        await closeNotNeeded(
            scope,
            attempt,
            SendFaultName.ReceiverBlocked,
            MessageResult.NoAddress,
        );
    }
    return null;
}

async function makeForPlace(
    scope: MedusaContainer,
    attempt: Attempt & { readonly content: SavedContent },
): Promise<Sending | null> {
    const { content, row } = attempt;
    const message = messageOf(row);
    if (message.channel !== MessageChannel.Telegram) {
        throw new Error(`A ${message.channel} message has no chat`);
    }
    const chat = (await readOpenChats(scope)).find(
        ({ id }) => id === row.place,
    );
    if (!chat) {
        await closeNotNeeded(scope, attempt, NotNeeded.PlaceIsOff);
        return null;
    }
    const order = await staffOrderOf(scope, row, content);
    return makeChatMessage(row, message, content, chat, order);
}

async function trySending(
    scope: MedusaContainer,
    row: MessageRow,
): Promise<void> {
    const earlier = await readSending(scope, row.key);
    let content: SavedContent | null = null;
    try {
        content = openContent(row.values ?? '');
        if (earlier?.isSent) {
            await closeSent(
                scope,
                { content, earlier, row },
                earlier.serviceNumber,
            );
            return;
        }
        if (earlier?.wasCutOff) {
            content = { ...content, mayBeSent: true };
        }
        const attempt = { content, earlier, row };
        const isTooRisky =
            isSms(row) &&
            content.mayBeSent &&
            earlier !== null &&
            mayComeTwice(earlier.firstTriedAt, new Date());
        if (isTooRisky || row.attempts > LAST_ATTEMPT) {
            await giveUp(scope, attempt, null, row.last_error ?? UNKNOWN_FAULT);
            return;
        }
        const present = await readPresent(scope, subjectOf(row.subject));
        if (
            !messageOf(row).isStillUseful(content.values, present) ||
            waitedTooLong(row, present)
        ) {
            await closeNotNeeded(scope, attempt, NotNeeded.Late);
            return;
        }
        if (await isRefused(scope, row)) {
            await closeNotNeeded(scope, attempt, NotNeeded.Refused);
            return;
        }
        const sending = await (row.channel === MessageChannel.Telegram
            ? makeForPlace(scope, attempt)
            : makeForPerson(scope, {
                  ...attempt,
                  content: {
                      ...content,
                      values: withPresentPickup(content.values, present),
                  },
              }));
        if (sending !== null) {
            await closeSent(scope, attempt, await sendNow(scope, sending));
            if (row.channel === MessageChannel.Email) {
                await tellNearlyUsed(scope);
            }
        }
    } catch (error) {
        await handleFault(scope, { content, earlier, row }, error);
    }
}

async function refuseAgain(scope: MedusaContainer, id: string): Promise<never> {
    const row = await readRow(scope, id);
    if (row === null) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    return row.state === MessageState.Sent
        ? throwProblem(ProblemCode.AlreadyDone, {
              at: row.sent_at?.toISOString() ?? null,
              person: null,
              state: null,
          })
        : throwProblem(ProblemCode.NotPossibleNow, {
              at: null,
              person: null,
              state: null,
          });
}

async function reopen(scope: MedusaContainer, id: string): Promise<void> {
    const row = await readRow(scope, id);
    const values = row?.values
        ? sealContent({ ...openContent(row.values), mayBeSent: false })
        : null;
    if (values === null || !(await systemOf(scope).reopenMessage(id, values))) {
        await refuseAgain(scope, id);
    }
}

export async function sendOneMessage(
    scope: MedusaContainer,
    { messageId }: SendMessageInput,
): Promise<MessageRow | null> {
    while (await systemOf(scope).takeMessage(messageId)) {
        const row = await readRow(scope, messageId);
        if (row) {
            await trySending(scope, row);
        }
    }
    return readRow(scope, messageId);
}

export async function sendMessageAgain(
    scope: MedusaContainer,
    messageId: string,
): Promise<MessageRow> {
    await reopen(scope, messageId);
    const row = await sendOneMessage(scope, { messageId });
    return row ?? throwProblem(ProblemCode.NotFound, {});
}
