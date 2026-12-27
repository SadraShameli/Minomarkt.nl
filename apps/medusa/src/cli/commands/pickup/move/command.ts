import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { pickupText } from '@minomarkt/emails/lib/dutch';
import { momentOf } from '@minomarkt/shared/dates';
import { dayText } from '@minomarkt/shared/format';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { PickupTimeState } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { FROM_HERE } from '~/cli/commands/pickup/day-ahead';
import { OrderNumber } from '~/cli/order-number';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS } from '~/cli/work';
import { actorOf } from '~/modules/staff/access/log';
import { readDay, readTime } from '~/telegram/forms/values';
import { moveOrder } from '~/workflows/orders/move-order';
import { movingLines } from '~/workflows/staff-orders/move-with-question';
import { findRecord } from '~/workflows/staff-orders/read/find-record';
import { readInShort } from '~/workflows/staff-orders/read/order-in-short';
import { readPickupDay } from '~/workflows/staff-orders/read/pickup-days';

const DAY_AND_TIME = /^(.+)\s+(\S+)$/;

const Moment = z.string().transform((typed, context) => {
    const [, dayTyped = '', timeTyped = ''] =
        DAY_AND_TIME.exec(typed.trim()) ?? [];
    const day = readDay(dayTyped, new Date());
    const start = readTime(timeTyped);
    if (day === null || start === null) {
        context.addIssue({ code: 'custom' });
        return z.NEVER;
    }
    return { day, start };
});

const MoveInput = z.object({
    full: z.boolean().default(false),
    order: OrderNumber,
    to: Moment,
});

type MoveInput = z.output<typeof MoveInput>;

interface PlannedMove {
    readonly isFull: boolean;
    readonly now: ChosenTime;
    readonly order: OrderInShort;
    readonly pickup: ChosenTime;
}

async function planMove(
    scope: MedusaContainer,
    { full, order: number, to }: MoveInput,
): Promise<PlannedMove> {
    const [order] = await readInShort(scope, [await findRecord(scope, number)]);
    if (!order?.pickup || !TO_BE_PICKED_UP.includes(order.state)) {
        throw new Error(`Bestelling #${number} kan niet worden verzet.`);
    }
    const { times } = await readPickupDay(scope, to.day, order.id);
    const time = times.find(({ start }) => start === to.start);
    if (time === undefined) {
        throw new Error(
            `Op ${dayText(to.day)} om ${to.start} kan de klant niet afhalen.`,
        );
    }
    const isFull = time.state === PickupTimeState.Full;
    if (isFull && !full) {
        throw new Error(
            'Dit tijdstip is vol. Zet --full erachter om de bestelling toch in te plannen.',
        );
    }
    return {
        isFull,
        now: order.pickup,
        order,
        pickup: { day: to.day, end: time.end, start: time.start },
    };
}

export const command = defineCommand({
    args: {
        ...CHANGE_ARGS,
        full: {
            description: 'Also when that time is full',
            type: 'boolean',
        },
        order: {
            description: 'Order number',
            required: true,
            type: 'string',
        },
        to: {
            description: 'Day and time, such as "morgen 17:30"',
            required: true,
            type: 'string',
        },
    },
    meta: { description: 'Move the pickup of an order', name: 'move' },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.OrderMove,
            input: MoveInput,
            preview: async (scope, input) => {
                const { now, order, pickup } = await planMove(scope, input);
                ui.lines(await movingLines(scope, order.id, now, pickup));
            },
            run: async ({ person, scope }, input) => {
                const { isFull, now, order, pickup } = await planMove(
                    scope,
                    input,
                );
                await moveOrder(scope).run({
                    input: {
                        ...FROM_HERE,
                        actor: actorOf(person),
                        key: randomUUID(),
                        orderId: order.id,
                        otherPreorderDay: false,
                        overTheLimit: isFull,
                        pickup,
                        seenStart: momentOf(now.day, now.start).toISOString(),
                        seenState: order.state,
                    },
                });
                ui.lines([
                    `Bestelling #${order.number} is verzet naar ${pickupText(pickup)}. Geef de nieuwe tijd zelf door aan de klant.`,
                ]);
            },
        }),
});
