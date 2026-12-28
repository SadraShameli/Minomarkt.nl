import type { MedusaContainer } from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import type { Actor, NamedPerson } from '@minomarkt/shared/shapes/staff';
import { type CancelCause, OrderState } from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';

import { throwProblem } from '~/lib/problem';
import {
    columnsAfterStep,
    judgeStep,
    type OrderRow,
    readLastChange,
    readRecord,
    type StateChangeRow,
    StateReason,
    type StepKind,
} from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService, StateColumns } from '~/modules/orders/service';
import { actorOf } from '~/modules/staff/access/log';
import { STAFF_MODULE } from '~/modules/staff/index';
import type { StaffService } from '~/modules/staff/service';

export interface AskedChange {
    readonly orderId: string;
    readonly to: OrderState;
    readonly kind: StepKind;
    readonly seenState: OrderState | null;
}

export interface ChangeStateInput extends AskedChange {
    readonly actor: Actor;
    readonly channel: Channel;
    readonly cause: CancelCause | null;
    readonly reason: StateReason | null;
    readonly holdUntil: Date | Moment | null;
    readonly note?: string;
}

interface ChangedState {
    readonly noteId: string | null;
    readonly orderId: string;
    readonly from: OrderState | null;
    readonly to: OrderState;
    readonly before: StateColumns;
}

export function idOfActor(actor: Actor): string | null {
    switch (actor.kind) {
        case ActorKind.Staff: {
            return actor.staffId;
        }
        case ActorKind.Customer: {
            return actor.customerId;
        }
        case ActorKind.Guest:
        case ActorKind.System: {
            return null;
        }
    }
}

export function personOfActor(actor: Actor): NamedPerson | null {
    return actor.kind === ActorKind.Staff
        ? { id: actor.staffId, name: actor.name }
        : null;
}

async function readStateOfNow(
    scope: MedusaContainer,
    state: OrderState | null,
    change: StateChangeRow | null,
) {
    const [member] = change?.person
        ? await scope
              .resolve<StaffService>(STAFF_MODULE)
              .listStaffMembers({ id: change.person }, { take: 1 })
        : [];
    return {
        state,
        person: member?.name ?? null,
        at: change?.changed_at.toISOString() ?? null,
        start: null,
    };
}

export function readOrderRecord(
    scope: MedusaContainer,
    orderId: string,
): Promise<OrderRow> {
    return readRecord(scope.resolve<OrdersService>(ORDERS_MODULE), orderId);
}

export async function refuseOrder(
    scope: MedusaContainer,
    orderId: string,
    code:
        | typeof ProblemCode.AlreadyDone
        | typeof ProblemCode.ChangedMeanwhile
        | typeof ProblemCode.NotPossibleNow = ProblemCode.NotPossibleNow,
): Promise<never> {
    const last = await readLastChange(
        scope.resolve<OrdersService>(ORDERS_MODULE),
        orderId,
    );
    return throwProblem(
        code,
        await readStateOfNow(scope, last?.to_state ?? null, last),
    );
}

export async function readActorOfChange(
    scope: MedusaContainer,
    { person }: Pick<StateChangeRow, 'person'>,
): Promise<Actor> {
    const [member] =
        person === null
            ? []
            : await scope
                  .resolve<StaffService>(STAFF_MODULE)
                  .listStaffMembers({ id: person }, { take: 1 });
    return member ? actorOf(member) : { kind: ActorKind.System };
}

function momentOf(moment: Date | Moment | null): Date | null {
    return moment === null ? null : new Date(moment);
}

async function undoChange(
    scope: MedusaContainer,
    { orderId, from, to, before, noteId }: ChangedState,
): Promise<void> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    if (noteId !== null) {
        await orders.deleteOrderNotes(noteId);
    }
    await orders.saveState(
        {
            id: before.id,
            state: before.state,
            ended_at: momentOf(before.ended_at),
            hold_until: momentOf(before.hold_until),
            picked_up_at: momentOf(before.picked_up_at),
            received_at: momentOf(before.received_at),
        },
        {
            order_id: orderId,
            from_state: to,
            to_state: from ?? OrderState.WaitingForPayment,
            person: null,
            channel: Channel.System,
            changed_at: new Date(),
            cause: null,
            reason: StateReason.Undone,
        },
    );
}

export async function readAllowedStep(
    scope: MedusaContainer,
    { kind, orderId, seenState, to }: AskedChange,
) {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const [record, last] = await Promise.all([
        readRecord(orders, orderId),
        readLastChange(orders, orderId),
    ]);
    const from = last === null ? null : record.state;
    const refusal = judgeStep({ from, to, kind, seenState });
    if (refusal !== null) {
        throwProblem(refusal, await readStateOfNow(scope, from, last));
    }
    return { orders, record, from };
}

export const checkState = createStep(
    'check-state',
    async (input: AskedChange, { container }) => {
        const { from } = await readAllowedStep(container, input);
        return new StepResponse({ from });
    },
);

export const changeState = createStep(
    'change-state',
    async (input: ChangeStateInput, { container }) => {
        const { orderId, to } = input;
        const { orders, record, from } = await readAllowedStep(
            container,
            input,
        );
        const at = new Date();
        const { actor } = input;
        const text = input.note?.trim() ?? '';
        const noteId = await orders.saveState(
            columnsAfterStep(record, to, at, momentOf(input.holdUntil)),
            {
                order_id: orderId,
                from_state: from,
                to_state: to,
                person: idOfActor(actor),
                channel: input.channel,
                changed_at: at,
                cause: input.cause,
                reason: input.reason,
            },
            text === ''
                ? null
                : {
                      order_id: orderId,
                      text,
                      person: idOfActor(actor),
                      from_customer:
                          actor.kind === ActorKind.Customer ||
                          actor.kind === ActorKind.Guest,
                  },
        );
        const changed: ChangedState = {
            orderId,
            from,
            to,
            before: record,
            noteId,
        };
        return new StepResponse({ from, to }, changed);
    },
    async (changed, { container }) => {
        if (changed) {
            await undoChange(container, changed);
        }
    },
);
