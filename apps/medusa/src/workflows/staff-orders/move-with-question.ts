import { dayText } from '@minomarkt/shared/format';
import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { pickupText } from '@minomarkt/emails/lib/dutch';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { Moment } from '@minomarkt/shared/shapes/basics';
import { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { OrderState } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readProblem, throwProblem } from '~/lib/problem';
import { chosenTimeOf } from '~/modules/pickup/times';
import { askConfirmation } from '~/modules/staff/access/confirm';
import { actorOf } from '~/modules/staff/access/log';
import { readSettings } from '~/modules/system/settings/read';

import { readMovableOrder } from '../orders/move-booking.ts';
import { moveOrder } from '../orders/move-order.ts';
import { type Asker, Confirmed, readConfirmed } from './confirmation.ts';
import { readPickupDay } from './read/pickup-days.ts';

const AskedMove = z.strictObject({
    pickup: ChosenTime,
    seenStart: Moment,
    seenState: z.enum(OrderState),
});

export type AskedMove = z.infer<typeof AskedMove>;

export const MoveBody = z.union([Confirmed, AskedMove]);
export type MoveBody = z.infer<typeof MoveBody>;

const AgreedMove = AskedMove.extend({
    key: z.string(),
    orderId: z.string(),
    otherPreorderDay: z.boolean(),
    overTheLimit: z.boolean(),
});
type AgreedMove = z.infer<typeof AgreedMove>;

function ask(
    scope: MedusaContainer,
    { person }: Asker,
    move: AgreedMove,
    lines: readonly string[],
): Promise<never> {
    return askConfirmation(
        scope,
        person,
        StaffAction.OrderMove,
        { ...move },
        lines,
        { subject: move.orderId },
    );
}

async function placesLines(
    scope: MedusaContainer,
    orderId: string,
    { day, start }: ChosenTime,
): Promise<string[]> {
    const { times } = await readPickupDay(scope, day, orderId);
    const places = times.find((time) => time.start === start)?.places;
    if (!places) {
        return [];
    }
    const { maximum, taken } = places;
    return [
        taken < maximum
            ? `Er zijn ${maximum - taken} van de ${maximum} plaatsen vrij op dit tijdstip.`
            : 'Op dit tijdstip is geen plaats meer vrij.',
    ];
}

export async function movingLines(
    scope: MedusaContainer,
    orderId: string,
    now: ChosenTime,
    wanted: ChosenTime,
): Promise<string[]> {
    return [
        `Van ${pickupText(now)} naar ${pickupText(wanted)}.`,
        ...(await placesLines(scope, orderId, wanted)),
        'De klant krijgt geen automatisch bericht.',
    ];
}

export async function askToMove(
    scope: MedusaContainer,
    asker: Asker,
    orderId: string,
    asked: AskedMove,
): Promise<never> {
    const { booking } = await readMovableOrder(
        scope,
        { orderId, ...asked },
        TO_BE_PICKED_UP,
    );
    const now = chosenTimeOf({
        endsAt: booking.ends_at,
        startsAt: booking.starts_at,
    });
    const move: AgreedMove = {
        ...asked,
        key: randomUUID(),
        orderId,
        otherPreorderDay: false,
        overTheLimit: false,
    };
    return ask(
        scope,
        asker,
        move,
        await movingLines(scope, orderId, now, asked.pickup),
    );
}

async function askAgain(
    scope: MedusaContainer,
    asker: Asker,
    move: AgreedMove,
    problem: ShopProblem | null,
): Promise<void> {
    if (problem?.code === ProblemCode.TimeFull && !move.overTheLimit) {
        const { ordersPerSlot } = await readSettings(SettingGroup.Pickup);
        const places =
            ordersPerSlot === 1
                ? 'De enige plaats is'
                : `Alle ${ordersPerSlot} plaatsen zijn`;
        await ask(scope, asker, { ...move, overTheLimit: true }, [
            `${places} bezet. Toch inplannen?`,
        ]);
    }
    if (
        problem?.code === ProblemCode.PreorderOtherDay &&
        !move.otherPreorderDay
    ) {
        const { day, dish } = problem.values;
        await ask(scope, asker, { ...move, otherPreorderDay: true }, [
            `${dish.name} is een voorbestelling voor ${dayText(day)}. Toch naar een andere dag verzetten?`,
        ]);
    }
}

export async function carryOutMove(
    scope: MedusaContainer,
    asker: Asker,
    content: unknown,
): Promise<AgreedMove> {
    const move = AgreedMove.parse(content);
    try {
        await moveOrder(scope).run({
            input: {
                ...move,
                actor: actorOf(asker.person),
                channel: asker.channel,
            },
        });
    } catch (error) {
        await askAgain(scope, asker, move, readProblem(error));
        throw error;
    }
    return move;
}

export async function moveWithQuestion(
    scope: MedusaContainer,
    asker: Asker,
    orderId: string,
    body: MoveBody,
): Promise<void> {
    if (!('confirmation' in body)) {
        return askToMove(scope, asker, orderId, body);
    }
    const move = await readConfirmed(
        scope,
        asker,
        StaffAction.OrderMove,
        body,
        AgreedMove,
    );
    if (move.orderId !== orderId) {
        throwProblem(ProblemCode.NotFound, {});
    }
    await carryOutMove(scope, asker, move);
}
