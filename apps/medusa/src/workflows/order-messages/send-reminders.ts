import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import { RefusalKind } from '@minomarkt/shared/values/people';
import { addHours } from 'date-fns';

import { doEachTogether } from '~/lib/do-each';
import { withOrderLock } from '~/lib/locks';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { orderMessageLanguage } from '~/workflows/messages/language-of';
import { SubjectType } from '~/workflows/messages/person-message';
import { queueMessage } from '~/workflows/messages/queue-message';
import { asCustomerRead } from '~/workflows/orders/read/as-customer-read';
import {
    type BookedOrder,
    readBookedOrders,
    readMovesAhead,
} from '~/workflows/orders/read/booked-orders';
import { readCustomerOrder } from '~/workflows/orders/read/customer-order';

const MINUTES_PER_HOUR = 60;
const HOURS_BEFORE_PICKUP = 4;
const HOURS_AHEAD = 6;
const FIRST = 'first';

export interface ReminderToSend {
    readonly key: string;
    readonly number: string;
    readonly orderId: string;
}

export interface OnlyOrder {
    readonly again: string | null;
    readonly orderId: string;
}

interface ReminderInput extends OnlyOrder {
    readonly now: string;
}

function isOrderedAhead({ booking, record }: BookedOrder): boolean {
    return addHours(record.placed_at, HOURS_AHEAD) <= booking.starts_at;
}

async function withoutRefusal(
    scope: MedusaContainer,
    orders: readonly BookedOrder[],
): Promise<BookedOrder[]> {
    const keysOf = (name: 'email_key' | 'phone_key'): string[] =>
        orders.flatMap(({ record }) => record[name] ?? []);
    const refusals = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listMessageRefusals({
            $or: [
                { email_key: keysOf('email_key') },
                { phone_key: keysOf('phone_key') },
            ],
            kind: RefusalKind.Reminder,
        });
    const refused = new Set(
        refusals
            .flatMap((refusal) => [refusal.email_key, refusal.phone_key])
            .filter((key) => key !== null),
    );
    const isRefused = (key: string | null): boolean =>
        key !== null && refused.has(key);
    return orders.filter(
        ({ record }) =>
            !isRefused(record.email_key) && !isRefused(record.phone_key),
    );
}

async function withoutQueued(
    scope: MedusaContainer,
    reminders: readonly ReminderToSend[],
): Promise<ReminderToSend[]> {
    const queued = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages(
            { key: reminders.map(({ key }) => key) },
            { select: ['key'] },
        );
    const known = new Set(queued.map(({ key }) => key));
    return reminders.filter(({ key }) => !known.has(key));
}

export async function findReminders(
    scope: MedusaContainer,
    now: Date,
    only: OnlyOrder | null = null,
): Promise<ReminderToSend[]> {
    const again = only?.again ?? null;
    const booked = await readBookedOrders(
        scope,
        {
            starts_at: {
                $gt: now,
                ...(again === null && {
                    $lte: addHours(now, HOURS_BEFORE_PICKUP),
                }),
            },
            ...(only !== null && { order_id: only.orderId }),
        },
        TO_BE_PICKED_UP,
    );
    const ahead = booked.filter(
        (order) => order.record.email_key !== null && isOrderedAhead(order),
    );
    if (ahead.length === 0) {
        return [];
    }
    const [orders, moves] = await Promise.all([
        withoutRefusal(scope, ahead),
        readMovesAhead(scope, ahead, HOURS_BEFORE_PICKUP * MINUTES_PER_HOUR),
    ]);
    const reminders = orders.map(
        ({ record: { order_id: id, visible_number: number } }) => ({
            key: `order:${id}:${MessageKind.OrderReminder}:${
                again === null ? (moves.get(id) ?? FIRST) : `again:${again}`
            }`,
            number: String(number),
            orderId: id,
        }),
    );
    return again === null ? withoutQueued(scope, reminders) : reminders;
}

const prepareReminder = createStep(
    'prepare-reminder',
    async ({ again, now, orderId }: ReminderInput, { container }) => {
        const [reminder] = await findReminders(container, new Date(now), {
            again,
            orderId,
        });
        if (reminder === undefined) {
            return new StepResponse(null);
        }
        const [language, dutch] = await Promise.all([
            orderMessageLanguage(container, orderId),
            readCustomerOrder(container, orderId),
        ]);
        const order = await asCustomerRead(container, orderId, dutch, language);
        return new StepResponse({
            key: reminder.key,
            kind: MessageKind.OrderReminder,
            language,
            subject: { id: orderId, type: SubjectType.Order },
            values: { order },
        });
    },
);

const sendReminder = createWorkflow(
    'send-reminders',
    (input: WorkflowData<ReminderInput>) => {
        withOrderLock(input.orderId, () => {
            const message = prepareReminder(input);
            when(
                'reminder-is-due',
                { message },
                (given) => given.message !== null,
            ).then(() => {
                queueMessage(
                    transform({ message }, (given) => {
                        if (given.message === null) {
                            throw new Error('This order needs no reminder.');
                        }
                        return given.message;
                    }),
                );
            });
        });
        return new WorkflowResponse(input.orderId);
    },
);

export async function sendReminders(
    scope: MedusaContainer,
    only: OnlyOrder | null = null,
): Promise<number> {
    const now = new Date();
    return doEachTogether(
        await findReminders(scope, now, only),
        ({ orderId }) =>
            sendReminder(scope).run({
                input: {
                    again: only?.again ?? null,
                    now: now.toISOString(),
                    orderId,
                },
            }),
    );
}
