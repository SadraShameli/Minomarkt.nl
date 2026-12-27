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
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { timeOf } from '@minomarkt/shared/dates';
import { ShopEvent } from '@minomarkt/shared/events';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { subDays } from 'date-fns';

import { doEach } from '~/lib/do-each';
import { readRecord } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { MoveKind, StoredMove } from '~/modules/pickup/stored-move';
import { findUnlogged } from '~/modules/staff/access/log';

import { logAction, type LogActionInput } from '../access/log-action.ts';
import { SubjectType } from '../messages/person-message.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { readActorOfChange } from '../place/change-state.ts';
import { followTaxDay } from './move-tax-day.ts';
import { readMessageOrderStep, smsValuesOf } from './order-messages.ts';
import { withWholeOrder } from './whole-order.ts';

export const DELAY_MINUTES = 15;

export const DAYS_TO_LOOK_BACK = 3;

interface MoveOfOrder {
    readonly move: StoredMove;
    readonly orderId: string;
}

const ACTIONS = {
    [MoveKind.Delay]: StaffAction.OrderDelay,
    [MoveKind.Move]: StaffAction.OrderMove,
} as const satisfies Readonly<Record<MoveKind, StaffAction>>;

function lineOfMove({ move: { id, kind }, orderId }: MoveOfOrder) {
    return {
        action: ACTIONS[kind],
        key: `order-${kind}:${id}`,
        subject: orderId,
    };
}

async function readLastMoves(
    scope: MedusaContainer,
    bookings: object,
): Promise<MoveOfOrder[]> {
    const moved = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings(
            { order_id: { $ne: null }, ...bookings, last_move: { $ne: null } },
            { select: ['id', 'last_move', 'order_id'], take: null },
        );
    const moves = moved
        .flatMap(({ last_move: move, order_id: orderId }): MoveOfOrder[] =>
            move === null || orderId === null
                ? []
                : [{ move: StoredMove.parse(move), orderId }],
        )
        .toSorted(
            (one, other) =>
                new Date(one.move.at).getTime() -
                new Date(other.move.at).getTime(),
        );
    return [...new Map(moves.map((move) => [move.orderId, move])).values()];
}

async function findUnfollowedMoves(
    scope: MedusaContainer,
    settled: Date,
): Promise<string[]> {
    const since = subDays(new Date(), DAYS_TO_LOOK_BACK);
    const moves = await readLastMoves(scope, {
        updated_at: { $gte: since, $lte: settled },
    });
    const unlogged = await findUnlogged(
        scope,
        moves.filter(({ move }) => new Date(move.at) >= since).map(lineOfMove),
    );
    return unlogged.map(({ subject }) => subject);
}

const readMoveToFollow = createStep(
    'read-move-to-follow',
    async ({ orderId }: { orderId: string }, { container }) => {
        const [found] = await readLastMoves(container, { order_id: orderId });
        if (found === undefined) {
            throw new Error(`Order ${orderId} was never moved.`);
        }
        const { move } = found;
        const { state, visible_number: number } = await readRecord(
            container.resolve<OrdersService>(ORDERS_MODULE),
            orderId,
        );
        const { key, subject } = lineOfMove(found);
        const times = { newStart: move.newStart, oldStart: move.oldStart };
        const line = {
            channel: move.channel,
            key,
            person: await readActorOfChange(container, move),
            result: ActionResult.Done,
            subject,
        };
        const entry: LogActionInput =
            move.kind === MoveKind.Delay
                ? {
                      ...line,
                      action: StaffAction.OrderDelay,
                      details: { ...times, minutes: DELAY_MINUTES },
                  }
                : {
                      ...line,
                      action: StaffAction.OrderMove,
                      details: { ...times, full: move.full },
                      title: `#${number}`,
                  };
        return new StepResponse({ entry, move, state });
    },
);

export const followMove = createWorkflow(
    'follow-move',
    (input: WorkflowData<{ orderId: string }>) => {
        const { orderId } = input;
        const found = readMoveToFollow({ orderId });
        const told = when(
            'order-is-delayed',
            { found },
            (given) => given.found.move.kind === MoveKind.Delay,
        ).then(() => {
            const order = readMessageOrderStep({
                orderId,
                state: found.state,
            });
            return queueMessage(
                transform({ found, order }, (given) => ({
                    key: `order:${given.order.orderId}:${MessageKind.OrderDelayedSms}:${given.found.move.id}`,
                    kind: MessageKind.OrderDelayedSms,
                    subject: {
                        type: SubjectType.Order,
                        id: given.order.orderId,
                    },
                    values: {
                        ...smsValuesOf(given.order.customer),
                        start: timeOf(new Date(given.found.move.newStart)),
                    },
                })),
            );
        });
        followTaxDay(
            transform(
                { found, input },
                ({ found: { move }, input: given }) => ({
                    moveId: move.id,
                    orderId: given.orderId,
                    taxDayBefore:
                        move.kind === MoveKind.Move ? move.taxDayBefore : null,
                }),
            ),
        );
        emitEventStep({
            eventName: ShopEvent.OrderChanged,
            data: { orderId },
        });
        logAction(found.entry);
        return new WorkflowResponse(
            transform({ told }, (given) => ({
                isTold: typeof given.told === 'object',
            })),
        );
    },
);

const followMoveAgain = createWorkflow(
    'follow-move-again',
    (input: WorkflowData<{ orderId: string }>) =>
        new WorkflowResponse(
            withWholeOrder(input.orderId, () => {
                followMove.runAsStep({ input: { orderId: input.orderId } });
                return input.orderId;
            }),
        ),
);

export async function repairMoves(
    scope: MedusaContainer,
    settled: Date,
): Promise<number> {
    return doEach(await findUnfollowedMoves(scope, settled), (orderId) =>
        followMoveAgain(scope).run({ input: { orderId } }),
    );
}
