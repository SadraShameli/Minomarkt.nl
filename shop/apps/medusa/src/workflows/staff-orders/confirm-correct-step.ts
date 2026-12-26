import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { amountText } from '@minomarkt/emails/lib/dutch';
import { ORDER_STATE_NAMES } from '@minomarkt/emails/lib/names';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ActionKey, Id } from '@minomarkt/shared/shapes/basics';
import {
    CorrectStepInput,
    type OrderForStaff,
} from '@minomarkt/shared/shapes/order';
import {
    MessageKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { HistoryKind, OrderState } from '@minomarkt/shared/values/order';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { askConfirmation } from '../../modules/staff/access/confirm.ts';
import { actorOf } from '../../modules/staff/access/log.ts';
import { correctStep, readStepBack } from '../orders/correct-step.ts';
import { orRefuse } from '../orders/staff-step.ts';
import {
    type Asker,
    Confirmed,
    readConfirmed,
} from './confirmation.ts';
import { readOrder } from './read/read-order.ts';

const { reason, seenState } = CorrectStepInput.shape;

const Correction = z.strictObject({ reason, seenState });

const StoredCorrection = Correction.extend({ key: ActionKey, orderId: Id });

export const CorrectStepBody = z.union([Confirmed, Correction]);
export type CorrectStepBody = z.infer<typeof CorrectStepBody>;

function toldThatReady({ history }: OrderForStaff): boolean {
    return history.some(
        (entry) =>
            entry.kind === HistoryKind.Message &&
            entry.state === MessageState.Sent &&
            (entry.message === MessageKind.OrderReady ||
                entry.message === MessageKind.OrderReadySms),
    );
}

export function effectsOf(order: OrderForStaff): string[] {
    const cashCents = order.cash
        .filter(({ takenBackAt }) => takenBackAt === null)
        .reduce((sum, { amountCents }) => sum + amountCents, 0);
    switch (order.state) {
        case OrderState.PickedUp:
            return [
                ...(cashCents > 0
                    ? [`Weer te ontvangen: ${amountText(cashCents)}.`]
                    : []),
                ...((order.points?.earned ?? 0) > 0
                    ? ['De verdiende punten gaan eraf tot het afhalen.']
                    : []),
            ];
        case OrderState.Ready:
            return ['De gebruikte voorraad wordt weer vastgehouden.'];
        default:
            return ['Alleen de status verandert.'];
    }
}

export async function startCorrecting(
    scope: MedusaContainer,
    asker: Asker,
    orderId: string,
    body: CorrectStepBody,
): Promise<OrderForStaff> {
    const act = { actor: actorOf(asker.person), channel: asker.channel };
    if ('confirmation' in body) {
        const correction = await readConfirmed(
            scope,
            asker,
            StaffAction.OrderCorrectStep,
            body,
            StoredCorrection,
        );
        if (correction.orderId !== orderId) {
            throwProblem(ProblemCode.NotFound, {});
        }
        await correctStep(scope).run({ input: { ...act, ...correction } });
        return readOrder(scope, orderId);
    }
    const to = await orRefuse(
        scope,
        { ...act, action: StaffAction.OrderCorrectStep, subject: orderId },
        () => readStepBack(scope, { orderId, seenState: body.seenState }),
    );
    const order = await readOrder(scope, orderId);
    return askConfirmation(
        scope,
        asker.person,
        StaffAction.OrderCorrectStep,
        { ...body, key: randomUUID(), orderId },
        [
            `Bestelling #${order.number} gaat van ‘${ORDER_STATE_NAMES[order.state]}’ terug naar ‘${ORDER_STATE_NAMES[to]}’.`,
            ...effectsOf(order),
            toldThatReady(order)
                ? 'De klant kreeg al bericht dat de bestelling klaar is. Bel zelf als dat niet klopt.'
                : 'De klant krijgt hierover geen bericht.',
        ],
        { subject: orderId },
    );
}
