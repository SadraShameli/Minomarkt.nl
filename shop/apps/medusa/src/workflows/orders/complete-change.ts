import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    cancelBeginOrderEditWorkflow,
    createOrUpdateOrderPaymentCollectionWorkflow,
    emitEventStep,
} from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { AmountRowKind } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { PointsCause } from '../../modules/points/service.ts';
import { logAction } from '../access/log-action.ts';
import {
    type NewAmountRows,
    writeAmountRows,
} from '../place/write-amount-rows.ts';
import { holdChoiceStock } from '../stock/choice-stock.ts';
import { moveDishStock } from '../stock/dish-stock.ts';
import { bookDifference } from './book-difference.ts';
import {
    findChange,
    type OpenChange,
    readStoppedChanges,
    removeUnfinishedCredit,
    saveChange,
} from './open-change.ts';
import { settleOrderPoints } from './order-points.ts';
import { readOrderPoints } from './read-order-points.ts';
import { saveChangedLines } from './save-changed-lines.ts';

interface ChangeToComplete {
    readonly changeId: string;
    readonly mayGoBelowStock: boolean;
    readonly orderId: string;
}

async function requireChange(
    scope: MedusaContainer,
    { changeId, orderId }: ChangeToComplete,
): Promise<OpenChange> {
    const change = await findChange(scope, orderId, changeId);
    if (change === null) {
        throw new Error(`Change ${changeId} has no saved plan.`);
    }
    return change;
}

const readSavedChange = createStep(
    'read-saved-change',
    async (input: ChangeToComplete, { container }) =>
        new StepResponse(await requireChange(container, input)),
);

const readChangedPoints = createStep(
    'read-points-of-changed-order',
    async ({ orderId }: { orderId: string }, { container }) =>
        new StepResponse(
            await readOrderPoints(container, orderId, PointsCause.OrderChanged),
        ),
);

const markBooked = createStep(
    'mark-change-as-booked',
    async (input: ChangeToComplete, { container }) => {
        const change = await requireChange(container, input);
        await saveChange(container, { ...change, isBooked: true });
        return new StepResponse(change.changeId, change);
    },
    async (change, { container }) => {
        if (change) {
            await saveChange(container, change);
        }
    },
);

export const completeChange = createWorkflow(
    'complete-change',
    (input: WorkflowData<ChangeToComplete>) => {
        const order = { orderId: input.orderId };
        const change = readSavedChange(input);
        moveDishStock({
            allowBackorder: input.mayGoBelowStock,
            before: change.dishesBefore,
            orderId: input.orderId,
        });
        holdChoiceStock({
            allowBackorder: input.mayGoBelowStock,
            lines: change.choices,
            orderId: input.orderId,
        });
        createOrUpdateOrderPaymentCollectionWorkflow.runAsStep({
            input: { order_id: input.orderId },
        });
        saveChangedLines(
            transform({ change }, ({ change: { lines, orderId } }) => ({
                ...lines,
                orderId,
            })),
        );
        writeAmountRows(
            transform({ change }, ({ change: saved }): NewAmountRows[] => [
                {
                    bookedOn: saved.rowsOn,
                    kind: AmountRowKind.Change,
                    orderId: saved.orderId,
                    paidAfterHold: false,
                    rows: saved.rows,
                    sourceId: saved.changeId,
                },
            ]),
        );
        settleOrderPoints(readChangedPoints(order));
        bookDifference.runAsStep({
            input: transform({ change }, ({ change: saved }) => ({
                changeId: saved.changeId,
                input: {
                    actor: saved.asked.actor,
                    channel: saved.asked.channel,
                    orderId: saved.orderId,
                },
                way: saved.way,
            })),
        });
        emitEventStep({ eventName: ShopEvent.OrderChanged, data: order });
        logAction(
            transform({ change }, ({ change: saved }) => ({
                action: StaffAction.OrderChange,
                channel: saved.asked.channel,
                details: {
                    changeId: saved.changeId,
                    newCents: saved.newCents,
                    oldCents: saved.oldCents,
                },
                key: saved.asked.key,
                person: saved.asked.actor,
                result: ActionResult.Done,
                subject: saved.orderId,
            })),
        );
        markBooked(input);
        return new WorkflowResponse(input.changeId);
    },
);

const throwEditAway = createWorkflow(
    'throw-order-edit-away',
    (input: WorkflowData<{ orderId: string }>) => {
        cancelBeginOrderEditWorkflow.runAsStep({
            input: { order_id: input.orderId },
        });
        return new WorkflowResponse(input.orderId);
    },
);

async function finishOpenChange(
    scope: MedusaContainer,
    orderId: string,
): Promise<number> {
    await removeUnfinishedCredit(scope, orderId);
    const stopped = await readStoppedChanges(scope, orderId);
    for (const { change, id, isConfirmed } of stopped) {
        if (!isConfirmed) {
            await throwEditAway(scope).run({ input: { orderId } });
        } else if (change !== null && !change.isBooked) {
            await completeChange(scope).run({
                input: { changeId: id, mayGoBelowStock: true, orderId },
            });
        }
    }
    return stopped.length;
}

export const finishOpenChangeStep = createStep(
    { name: 'finish-open-change', maxRetries: 0 },
    async ({ orderId }: { orderId: string }, { container }) =>
        new StepResponse(await finishOpenChange(container, orderId)),
);
