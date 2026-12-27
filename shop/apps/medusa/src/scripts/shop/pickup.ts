import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { dayText, pickupText } from '@minomarkt/emails/lib/dutch';
import { momentOf } from '@minomarkt/shared/dates';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { PickupTimeState } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readDay, readTime } from '../../telegram/forms/values.ts';
import { requireDayAhead } from '../../workflows/orders/change-pickup-day.ts';
import { moveOrder } from '../../workflows/orders/move-order.ts';
import {
    carryOutClosing,
    carryOutReopening,
    ClosingReason,
    closingLines,
    reopeningLines,
} from '../../workflows/staff-orders/confirm-day.ts';
import type { Asker } from '../../workflows/staff-orders/confirmation.ts';
import { movingLines } from '../../workflows/staff-orders/move-with-question.ts';
import { findRecord } from '../../workflows/staff-orders/read/find-record.ts';
import { readInShort } from '../../workflows/staff-orders/read/order-in-short.ts';
import { readPickupDay } from '../../workflows/staff-orders/read/pickup-days.ts';
import {
    actorFrom,
    type CommandContext,
    defineCommand,
    defineWork,
    personFrom,
} from '../shop-runner/define-command.ts';
import { OrderNumber } from '../shop-runner/order-number.ts';

const FULL = 'full';
const FROM_HERE = { channel: Channel.System };
const DAY_AND_TIME = /^(.+)\s+(\S+)$/;

const DayAhead = z.string().transform((typed, { addIssue }) => {
    const day = readDay(typed, new Date());
    if (day === null) {
        addIssue({ code: 'custom' });
        return z.NEVER;
    }
    return day;
});

const Moment = z.string().transform((typed, { addIssue }) => {
    const [, dayTyped = '', timeTyped = ''] =
        DAY_AND_TIME.exec(typed.trim()) ?? [];
    const day = readDay(dayTyped, new Date());
    const start = readTime(timeTyped);
    if (day === null || start === null) {
        addIssue({ code: 'custom' });
        return z.NEVER;
    }
    return { day, start };
});

const CloseInput = z.strictObject({
    day: DayAhead,
    reason: ClosingReason.default(''),
});
const ReopenInput = z.strictObject({ day: DayAhead });
const MoveInput = z.strictObject({
    order: OrderNumber,
    to: Moment,
    words: z.tuple([z.literal(FULL)]).optional(),
});

type MoveInput = z.output<typeof MoveInput>;

interface PlannedMove {
    readonly isFull: boolean;
    readonly now: ChosenTime;
    readonly order: OrderInShort;
    readonly pickup: ChosenTime;
}

function askerOf(context: CommandContext): Asker {
    return { ...FROM_HERE, person: personFrom(context) };
}

async function requireOther(
    scope: MedusaContainer,
    day: Day,
    wantsClosed: boolean,
): Promise<void> {
    requireDayAhead(day);
    const { closing } = await readPickupDay(scope, day);
    if ((closing !== null) === wantsClosed) {
        throw new Error(
            wantsClosed
                ? 'Deze dag is al gesloten. Er verandert niets.'
                : 'Deze dag is niet gesloten. Er verandert niets.',
        );
    }
}

async function planMove(
    scope: MedusaContainer,
    { order: number, to, words }: MoveInput,
): Promise<PlannedMove> {
    const [order] = await readInShort(scope, [
        await findRecord(scope, number),
    ]);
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
    if (isFull && words === undefined) {
        throw new Error(
            'Dit tijdstip is vol. Zet "full" erachter om de bestelling toch in te plannen.',
        );
    }
    return {
        isFull,
        now: order.pickup,
        order,
        pickup: { day: to.day, end: time.end, start: time.start },
    };
}

export default defineCommand({
    summary: 'Afhalen',
    works: {
        close: defineWork({
            action: StaffAction.PickupClose,
            changes: true,
            input: CloseInput,
            run: async (context, { day, reason }) => {
                const { scope } = context;
                const lines = await closingLines(
                    scope,
                    FROM_HERE,
                    day,
                    reason,
                );
                await carryOutClosing(scope, askerOf(context), {
                    day,
                    key: randomUUID(),
                    reason,
                });
                return { lines: [...lines, 'Gedaan.'] };
            },
            summary:
                'Sluit het afhalen op een dag en toont de bestellingen van die dag: day= [reason=]',
            test: async ({ scope }, { day, reason }) => {
                await requireOther(scope, day, true);
                return {
                    lines: await closingLines(scope, FROM_HERE, day, reason),
                };
            },
        }),
        move: defineWork({
            action: StaffAction.OrderMove,
            changes: true,
            input: MoveInput,
            run: async (context, input) => {
                const { scope } = context;
                const { isFull, now, order, pickup } = await planMove(
                    scope,
                    input,
                );
                await moveOrder(scope).run({
                    input: {
                        ...FROM_HERE,
                        actor: actorFrom(context),
                        key: randomUUID(),
                        orderId: order.id,
                        otherPreorderDay: false,
                        overTheLimit: isFull,
                        pickup,
                        seenStart: momentOf(now.day, now.start).toISOString(),
                        seenState: order.state,
                    },
                });
                return {
                    lines: [
                        `Bestelling #${order.number} is verzet naar ${pickupText(pickup)}. Geef de nieuwe tijd zelf door aan de klant.`,
                    ],
                };
            },
            summary:
                'Verzet het afhalen van een bestelling: order= to="morgen 17:30" [full, ook als het tijdstip vol is]',
            test: async ({ scope }, input) => {
                const { now, order, pickup } = await planMove(scope, input);
                return {
                    lines: await movingLines(scope, order.id, now, pickup),
                };
            },
        }),
        reopen: defineWork({
            action: StaffAction.PickupReopen,
            changes: true,
            input: ReopenInput,
            run: async (context, { day }) => {
                const { scope } = context;
                const lines = await reopeningLines(scope, day);
                await carryOutReopening(scope, askerOf(context), {
                    day,
                    key: randomUUID(),
                });
                return { lines: [...lines, 'Gedaan.'] };
            },
            summary: 'Heft een sluiting op: day=',
            test: async ({ scope }, { day }) => {
                await requireOther(scope, day, false);
                return { lines: await reopeningLines(scope, day) };
            },
        }),
    },
});
