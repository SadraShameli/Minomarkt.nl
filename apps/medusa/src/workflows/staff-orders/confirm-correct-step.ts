import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ORDER_STATE_NAMES } from '@minomarkt/emails/lib/names';
import { amountText } from '@minomarkt/shared/amounts';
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

import { askConfirmation } from '~/modules/staff/access/confirm';
import { actorOf } from '~/modules/staff/access/log';
import { correctStep, readStepBack } from '~/workflows/orders/correct-step';
import { orRefuse } from '~/workflows/orders/staff-step';

import { type Asker, askThenDo, Confirmed } from './confirmation';
import { readOrder } from './read/read-order';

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

function effectsOf(order: OrderForStaff): string[] {
    const cashCents = order.cash
        .filter(({ takenBackAt }) => takenBackAt === null)
        .reduce((sum, { amountCents }) => sum + amountCents, 0);
    if (order.state === OrderState.PickedUp) {
        return [
            ...(cashCents > 0
                ? [`Weer te ontvangen: ${amountText(cashCents)}.`]
                : []),
            ...((order.points?.earned ?? 0) > 0
                ? ['De verdiende punten gaan eraf tot het afhalen.']
                : []),
        ];
    }
    return [
        order.state === OrderState.Ready
            ? 'De gebruikte voorraad wordt weer vastgehouden.'
            : 'Alleen de status verandert.',
    ];
}

export async function startCorrecting(
    scope: MedusaContainer,
    asker: Asker,
    orderId: string,
    body: CorrectStepBody,
): Promise<OrderForStaff> {
    const act = { actor: actorOf(asker.person), channel: asker.channel };
    await askThenDo(scope, asker, body, {
        action: StaffAction.OrderCorrectStep,
        ask: async (wanted) => {
            const to = await orRefuse(
                scope,
                {
                    ...act,
                    action: StaffAction.OrderCorrectStep,
                    subject: orderId,
                },
                () =>
                    readStepBack(scope, {
                        orderId,
                        seenState: wanted.seenState,
                    }),
            );
            const order = await readOrder(scope, orderId);
            return askConfirmation(
                scope,
                asker.person,
                StaffAction.OrderCorrectStep,
                { ...wanted, key: randomUUID(), orderId },
                [
                    `Bestelling #${order.number} gaat van ‘${ORDER_STATE_NAMES[order.state]}’ terug naar ‘${ORDER_STATE_NAMES[to]}’.`,
                    ...effectsOf(order),
                    toldThatReady(order)
                        ? 'De klant kreeg al bericht dat de bestelling klaar is. Bel zelf als dat niet klopt.'
                        : 'De klant krijgt hierover geen bericht.',
                ],
                { subject: orderId },
            );
        },
        carryOut: (stored) =>
            correctStep(scope).run({ input: { ...act, ...stored } }),
        isSame: (stored) => stored.orderId === orderId,
        stored: StoredCorrection,
    });
    return readOrder(scope, orderId);
}
