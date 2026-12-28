import type { MedusaContainer } from '@medusajs/framework/types';
import { ActionCode } from '@minomarkt/emails/chat/buttons';
import { problemText } from '@minomarkt/emails/chat/problems';
import { ORDER_STATE_NAMES } from '@minomarkt/emails/lib/names';
import { timeOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { OrderStepInput } from '@minomarkt/shared/shapes/order';
import { OrderState } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { readProblem, throwProblem } from '~/lib/problem';
import { actorOf } from '~/modules/staff/access/log';
import type { ShopContext } from '~/telegram/context';
import { answerShort, isOnScreen } from '~/telegram/deliver';
import { reportFault } from '~/telegram/faults';
import { listButtonOn } from '~/telegram/list-place';
import type { TelegramPart } from '~/telegram/part';
import type { Screen } from '~/telegram/screen';
import { delayOrder } from '~/workflows/orders/delay-order';
import { handOver } from '~/workflows/orders/hand-over';
import { notPickedUp } from '~/workflows/orders/not-picked-up';
import { findRecord } from '~/workflows/staff-orders/read/find-record';
import { takeStep } from '~/workflows/staff-orders/staff-steps';
import { syncCard } from '~/workflows/telegram/sync-card';

import { showOrder } from './order';

const CALL_CUSTOMER =
    'De klant krijgt geen bericht. Bel de klant om de nieuwe tijd door te geven.';

const VisibleNumber = z.string().regex(/^\d{1,9}$/);

const StepSubject = z.tuple([
    VisibleNumber,
    z.enum(OrderState),
    z.enum([
        OrderState.Preparing,
        OrderState.Ready,
        OrderState.PickedUp,
        OrderState.NotPickedUp,
    ]),
]);

const DelaySubject = z.tuple([VisibleNumber, z.coerce.number().int()]);

type Step = z.infer<typeof StepSubject>[2];

export function keyOfUpdate({ shop: { bot }, update }: ShopContext): string {
    return `telegram:${bot}:${update.update_id}`;
}

function readSubject<Schema extends z.ZodType>(
    schema: Schema,
    subject: string,
): z.output<Schema> {
    const result = schema.safeParse(subject.split('.'));
    return result.success
        ? result.data
        : throwProblem(ProblemCode.NotFound, {});
}

async function takeAnyStep(
    scope: MedusaContainer,
    to: Step,
    input: OrderStepInput,
): Promise<void> {
    switch (to) {
        case OrderState.Preparing:
        case OrderState.Ready: {
            return takeStep(scope, to, input);
        }
        case OrderState.PickedUp: {
            return handOver(scope, input);
        }
        case OrderState.NotPickedUp: {
            return notPickedUp(scope, input);
        }
    }
}

async function refreshCard(
    { shop: { bot, scope } }: ShopContext,
    orderId: string,
): Promise<void> {
    try {
        await syncCard(scope, orderId);
    } catch (error) {
        reportFault(error, bot);
    }
}

async function changeOrder(
    context: ShopContext,
    number: string,
    work: (input: OrderStepInput) => Promise<string>,
): Promise<Screen | null> {
    const { person, scope } = context.shop;
    const { order_id: orderId } = await findRecord(scope, number);
    let text: string;
    try {
        text = await work({
            actor: actorOf(person),
            channel: Channel.Telegram,
            key: keyOfUpdate(context),
            orderId,
        });
    } catch (error) {
        const problem = readProblem(error);
        if (problem === null) {
            throw error;
        }
        text = problemText(problem);
        await refreshCard(context, orderId);
    }
    await answerShort(context, text);
    return (await isOnScreen(context))
        ? showOrder(context, number, listButtonOn(context))
        : null;
}

const part: TelegramPart = {
    actions: [
        {
            code: ActionCode.OrderStep,
            start: (context, { subject }) => {
                const [number, seenState, to] = readSubject(
                    StepSubject,
                    subject,
                );
                return changeOrder(context, number, async (input) => {
                    await takeAnyStep(context.shop.scope, to, {
                        ...input,
                        seenState,
                    });
                    return `Bestelling #${number} staat nu op ‘${ORDER_STATE_NAMES[to]}’.`;
                });
            },
        },
        {
            code: ActionCode.OrderDelay,
            start: (context, { subject }) => {
                const [number, seconds] = readSubject(DelaySubject, subject);
                return changeOrder(context, number, async (input) => {
                    const { result } = await delayOrder(context.shop.scope).run(
                        {
                            input: {
                                ...input,
                                seenStart: new Date(
                                    seconds * 1000,
                                ).toISOString(),
                            },
                        },
                    );
                    const moved = `De afhaaltijd van bestelling #${number} is verzet naar ${timeOf(new Date(result.newStart))}.`;
                    return result.isTold ? moved : `${moved} ${CALL_CUSTOMER}`;
                });
            },
        },
    ],
};

export default part;
