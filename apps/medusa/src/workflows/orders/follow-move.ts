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
import { DELAY_MINUTES } from '@minomarkt/shared/pickup-steps';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { MoveKind, StoredMove } from '~/modules/pickup/stored-move';
import { findUnlogged } from '~/modules/staff/access/log';
import { logAction, type LogActionInput } from '~/workflows/access/log-action';
import { SubjectType } from '~/workflows/messages/person-message';
import { queueMessage } from '~/workflows/messages/queue-message';
import {
    readActorOfChange,
    readOrderRecord,
} from '~/workflows/place/change-state';

import { followTaxDay } from './move-tax-day';
import { readMessageOrderStep, smsValuesOf } from './order-messages';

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

export async function findUnfollowedMoves(
    scope: MedusaContainer,
    since: Date,
    settled: Date,
): Promise<string[]> {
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
        const { state, visible_number: number } = await readOrderRecord(
            container,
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
                    language: given.order.shop.language,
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
        followTaxDay(orderId);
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

export async function findOrdersWithUnfollowedMove(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<string[]> {
    const moves = await readLastMoves(scope, { order_id: [...orderIds] });
    const unlogged = await findUnlogged(scope, moves.map(lineOfMove));
    return unlogged.map(({ subject }) => subject);
}

export async function finishLastMove(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    if ((await findOrdersWithUnfollowedMove(scope, [orderId])).length > 0) {
        await followMove(scope).run({ input: { orderId } });
    }
}
