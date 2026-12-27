import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    StepResponse,
    transform,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { OrderStepInput } from '@minomarkt/shared/shapes/order';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import type { OrderState } from '@minomarkt/shared/values/order';
import { ActorKind, type Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { readProblem, throwProblem } from '../../lib/problem.ts';
import { StepKind } from '../../modules/orders/history.ts';
import { STAFF_ACTIONS } from '../../modules/staff/access/actions.ts';
import { writeRefused } from '../../modules/staff/access/log.ts';
import { hasRole } from '../../modules/staff/access/require-staff.ts';
import { logAction } from '../access/log-action.ts';
import { changeState, readAllowedStep } from '../place/change-state.ts';
import { withWholeOrder } from './whole-order.ts';

export interface AskedAction {
    readonly action: StaffAction;
    readonly actor: Actor;
    readonly channel: Channel;
    readonly subject: string | null;
}

export interface AskedStaffStep extends OrderStepInput {
    readonly to: OrderState;
}

type StepEvent =
    | typeof ShopEvent.OrderChanged
    | typeof ShopEvent.OrderPickedUp;

function mayDo(actor: Actor, action: StaffAction): boolean {
    return (
        actor.kind === ActorKind.System ||
        (actor.kind === ActorKind.Staff &&
            hasRole(actor, STAFF_ACTIONS[action].role))
    );
}

export async function orRefuse<Result>(
    scope: MedusaContainer,
    { action, actor, channel, subject }: AskedAction,
    work: () => Promise<Result>,
): Promise<Result> {
    try {
        if (!mayDo(actor, action)) {
            throwProblem(ProblemCode.NotAllowed, {});
        }
        return await work();
    } catch (error) {
        const problem = readProblem(error)?.code;
        if (problem !== undefined) {
            await writeRefused(scope, actor, {
                action,
                channel,
                details: { problem },
                subject,
            });
        }
        throw error;
    }
}

export function checkedOrderId(
    input: WorkflowData<{ orderId: string }>,
): WorkflowData<string> {
    return transform({ input }, (given) => Id.parse(given.input.orderId));
}

export async function requireStaffStep(
    scope: MedusaContainer,
    { actor, channel, orderId, seenState, to }: AskedStaffStep,
    alsoRequire: () => Promise<void> = async () => undefined,
): Promise<OrderState | null> {
    return orRefuse(
        scope,
        {
            action: StaffAction.OrderStep,
            actor,
            channel,
            subject: orderId,
        },
        async () => {
            const { from } = await readAllowedStep(scope, {
                kind: StepKind.Forward,
                orderId,
                seenState: seenState ?? null,
                to,
            });
            await alsoRequire();
            return from;
        },
    );
}

const checkStaffStep = createStep(
    'check-staff-step',
    async (asked: AskedStaffStep, { container }) =>
        new StepResponse({ from: await requireStaffStep(container, asked) }),
);

export function finishStaffStep(
    input: WorkflowData<OrderStepInput>,
    to: OrderState,
    event: StepEvent = ShopEvent.OrderChanged,
) {
    emitEventStep({
        eventName: event,
        data: { orderId: input.orderId },
    });
    const changed = changeState(
        transform({ input }, ({ input: asked }) => ({
            actor: asked.actor,
            cause: null,
            channel: asked.channel,
            holdUntil: null,
            kind: StepKind.Forward,
            orderId: asked.orderId,
            reason: null,
            seenState: asked.seenState ?? null,
            to,
        })),
    );
    logAction(
        transform({ changed, input }, (given) => ({
            action: StaffAction.OrderStep,
            channel: given.input.channel,
            details: {
                from: given.changed.from ?? undefined,
                to: given.changed.to,
            },
            key: given.input.key,
            person: given.input.actor,
            result: ActionResult.Done,
            subject: given.input.orderId,
        })),
    );
    return changed;
}

export function takeStaffStep(
    input: WorkflowData<OrderStepInput>,
    to: OrderState,
    work: (orderId: WorkflowData<string>) => void,
) {
    const orderId = checkedOrderId(input);
    return withWholeOrder(orderId, () => {
        checkStaffStep(
            transform({ input }, (given) => ({ ...given.input, to })),
        );
        work(orderId);
        return finishStaffStep(input, to);
    });
}
