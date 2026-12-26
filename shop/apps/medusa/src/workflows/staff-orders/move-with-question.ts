import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { dayText, pickupText } from '@minomarkt/emails/lib/dutch';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { Moment } from '@minomarkt/shared/shapes/basics';
import { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { OrderState } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readProblem, throwProblem } from '../../lib/problem.ts';
import { chosenTimeOf } from '../../modules/pickup/times.ts';
import {
    askConfirmation,
    useConfirmation,
} from '../../modules/staff/access/confirm.ts';
import { actorOf } from '../../modules/staff/access/log.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { readMovableOrder } from '../orders/move-booking.ts';
import { moveOrder, NOT_PICKED_UP_YET } from '../orders/move-order.ts';

const AskedMove = z.strictObject({
    pickup: ChosenTime,
    seenStart: Moment,
    seenState: z.enum(OrderState),
});

export const MoveBody = z.union([
    z.strictObject({ confirmation: z.string().min(1).max(200) }),
    AskedMove,
]);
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
    person: StaffPerson,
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

async function askToMove(
    scope: MedusaContainer,
    person: StaffPerson,
    orderId: string,
    asked: z.infer<typeof AskedMove>,
): Promise<never> {
    const { booking } = await readMovableOrder(
        scope,
        { orderId, ...asked },
        NOT_PICKED_UP_YET,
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
    return ask(scope, person, move, [
        `Van ${pickupText(now)} naar ${pickupText(asked.pickup)}.`,
        'De klant krijgt geen automatisch bericht.',
    ]);
}

async function askAgain(
    scope: MedusaContainer,
    person: StaffPerson,
    move: AgreedMove,
    problem: ShopProblem | null,
): Promise<void> {
    if (problem?.code === ProblemCode.TimeFull && !move.overTheLimit) {
        const { ordersPerSlot } = await readSettings(SettingGroup.Pickup);
        const places =
            ordersPerSlot === 1
                ? 'De enige plaats is'
                : `Alle ${ordersPerSlot} plaatsen zijn`;
        await ask(scope, person, { ...move, overTheLimit: true }, [
            `${places} bezet. Toch inplannen?`,
        ]);
    }
    if (
        problem?.code === ProblemCode.PreorderOtherDay &&
        !move.otherPreorderDay
    ) {
        const { day, dish } = problem.values;
        await ask(scope, person, { ...move, otherPreorderDay: true }, [
            `${dish.name} is een voorbestelling voor ${dayText(day)}. Toch naar een andere dag verzetten?`,
        ]);
    }
}

export async function moveWithQuestion(
    scope: MedusaContainer,
    person: StaffPerson,
    orderId: string,
    body: MoveBody,
): Promise<void> {
    if (!('confirmation' in body)) {
        return askToMove(scope, person, orderId, body);
    }
    const move = AgreedMove.parse(
        await useConfirmation(scope, person, body.confirmation, {
            action: StaffAction.OrderMove,
            channel: Channel.Dashboard,
        }),
    );
    if (move.orderId !== orderId) {
        throwProblem(ProblemCode.NotFound, {});
    }
    try {
        await moveOrder(scope).run({
            input: {
                ...move,
                actor: actorOf(person),
                channel: Channel.Dashboard,
            },
        });
    } catch (error) {
        await askAgain(scope, person, move, readProblem(error));
        throw error;
    }
}
