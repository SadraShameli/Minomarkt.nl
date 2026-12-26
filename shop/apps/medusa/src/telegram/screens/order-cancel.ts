import { ActionCode, ScreenCode } from '@minomarkt/emails/chat/buttons';
import { problemText } from '@minomarkt/emails/chat/problems';
import { Sign } from '@minomarkt/emails/chat/texts';
import { amountText } from '@minomarkt/emails/lib/dutch';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { OrderState } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readProblem, throwProblem } from '../../lib/problem.ts';
import {
    startCancelling,
    tryCancellingAgain,
} from '../../workflows/staff-orders/confirm-cancel.ts';
import type { Asker } from '../../workflows/staff-orders/confirmation.ts';
import { findRecord } from '../../workflows/staff-orders/read/find-record.ts';
import { TRY_CANCEL_AGAIN } from '../card.ts';
import { questionScreen, resultScreen } from '../confirm.ts';
import type { ShopContext } from '../context.ts';
import { answerFirst, answerShort, isOnScreen } from '../deliver.ts';
import { listButtonOn } from '../list-place.ts';
import { toScreen } from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import type { Screen } from '../screen.ts';
import { keyOfUpdate } from './order-actions.ts';
import { showOrder } from './order.ts';

const RUNNING = 'Annuleren loopt…';

const VisibleNumber = z.string().regex(/^\d{1,9}$/);

const CancelSubject = z.tuple([
    VisibleNumber,
    z.literal(TRY_CANCEL_AGAIN).optional(),
]);

function askerOf({ shop: { person } }: ShopContext): Asker {
    return { channel: Channel.Telegram, person };
}

async function askToCancel(
    context: ShopContext,
    number: string,
): Promise<Screen> {
    const { scope } = context.shop;
    const { order_id: orderId } = await findRecord(scope, number);
    try {
        await startCancelling(scope, askerOf(context), orderId, {
            reason: '',
        });
    } catch (error) {
        const problem = readProblem(error);
        if (problem?.code !== ProblemCode.NeedsConfirmation) {
            throw error;
        }
        const refundCents = problem.values.orders?.refundCents ?? 0;
        return questionScreen(problem.values, {
            action: StaffAction.OrderCancel,
            code: ActionCode.OrderCancel,
            look: {
                no: '‹ Nee, terug',
                title: `Bestelling #${number} annuleren?`,
                yes:
                    refundCents > 0
                        ? `Annuleer en betaal ${amountText(refundCents)} terug`
                        : 'Ja, annuleer de bestelling',
            },
        });
    }
    throw new Error('Cancelling an order asked nothing');
}

export function cancelText({
    number,
    state,
}: Pick<OrderForStaff, 'number' | 'state'>): string {
    return state === OrderState.Cancelled
        ? `${Sign.Success} Bestelling #${number} is geannuleerd.`
        : `${Sign.Open} Bestelling #${number} wordt geannuleerd zodra de terugbetaling is gelukt. De stand staat bij de bestelling.`;
}

async function carryOut(
    context: ShopContext,
    confirmation: string,
    orderId: string | null,
): Promise<Screen> {
    if (orderId === null) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    await answerFirst(context, RUNNING);
    const order = await startCancelling(
        context.shop.scope,
        askerOf(context),
        orderId,
        { confirmation },
    );
    return resultScreen(
        cancelText(order),
        toScreen(
            ScreenCode.Order,
            `Bestelling #${order.number}`,
            order.number,
        ),
    );
}

async function tryAgain(
    context: ShopContext,
    number: string,
): Promise<Screen | null> {
    const { scope } = context.shop;
    const { order_id: orderId } = await findRecord(scope, number);
    await answerFirst(context, RUNNING);
    try {
        await tryCancellingAgain(
            scope,
            askerOf(context),
            orderId,
            keyOfUpdate(context),
        );
    } catch (error) {
        const problem = readProblem(error);
        if (problem === null) {
            throw error;
        }
        await answerShort(context, problemText(problem));
        return null;
    }
    return (await isOnScreen(context)) 
        ? showOrder(context, number, listButtonOn(context))
        : null;
}

async function start(
    context: ShopContext,
    { subject }: Pressed,
): Promise<Screen | null> {
    const asked = CancelSubject.safeParse(subject.split('.'));
    if (!asked.success) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const [number, again] = asked.data;
    return again === undefined
        ? askToCancel(context, number)
        : tryAgain(context, number);
}

const part: TelegramPart = {
    actions: [
        {
            action: StaffAction.OrderCancel,
            afterConfirming: { confirm: carryOut },
            code: ActionCode.OrderCancel,
            start,
        },
    ],
};

export default part;
