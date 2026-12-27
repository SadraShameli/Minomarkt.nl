import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    OrderChangeStatus,
} from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { cancelBeginOrderEditWorkflow } from '@medusajs/medusa/core-flows';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    type RefundOrderInput,
    type RefundPreview,
    RefundWhat,
    type SendRefundInput,
    type StockAnswer,
} from '@minomarkt/shared/shapes/refund';
import { CancelCause, RefundSource } from '@minomarkt/shared/values/order';
import { ActorKind, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { readProblem, throwProblem } from '../../lib/problem.ts';
import { writeRefused } from '../../modules/staff/access/log.ts';
import { logAction } from '../access/log-action.ts';
import { refuseAsChanged } from '../orders/refuse-as-changed.ts';
import { withWholeOrder } from '../orders/whole-order.ts';
import { giveBackChoiceStock } from '../stock/choice-stock.ts';
import { giveBackDishStock } from '../stock/dish-stock.ts';
import { startCancel } from './cancel-order.ts';
import { previewRefund } from './preview-refund.ts';
import { saveRefundRecords } from './save-refund-records.ts';
import { sendSavedRefunds, type SentRefund } from './send-refund.ts';

const DONE_BEFORE: readonly ProblemCode[] = [
    ProblemCode.AlreadyDone,
    ProblemCode.RefundTooMuch,
];

export interface RefundedOrder {
    readonly cancelsOrder: boolean;
    readonly refunds: readonly SentRefund[];
}

interface StockBack {
    readonly dishes: { lineId: string; pieces: number }[];
    readonly choices: { lineId: string; choiceId: string; pieces: number }[];
}

export function stockToGiveBack(
    questions: RefundPreview['stockQuestions'],
    answers: readonly StockAnswer[],
): StockBack {
    const back = questions.filter(({ choiceId, lineId }) =>
        answers.some(
            (answer) =>
                answer.backInStock &&
                answer.lineId === lineId &&
                answer.choiceId === choiceId,
        ),
    );
    return {
        dishes: back.flatMap(({ choiceId, lineId, pieces }) =>
            choiceId === null ? [{ lineId, pieces }] : [],
        ),
        choices: back.flatMap(({ choiceId, lineId, pieces }) =>
            choiceId === null ? [] : [{ lineId, choiceId, pieces }],
        ),
    };
}

export function refundToSave(
    { actor, orderId, reason, target }: RefundOrderInput,
    { amountCents }: Pick<RefundPreview, 'amountCents'>,
): SendRefundInput {
    return {
        orderId,
        ...(target.what === RefundWhat.Lines
            ? { lines: target.lines }
            : { amountCents }),
        source: RefundSource.Staff,
        person:
            actor.kind === ActorKind.Staff
                ? { id: actor.staffId, name: actor.name }
                : null,
        reason,
    };
}

async function readAgreedPreview(
    scope: MedusaContainer,
    { orderId, previewKey, target }: RefundOrderInput,
): Promise<RefundPreview> {
    const preview = await previewRefund(scope, { orderId, target });
    if (preview.key !== previewKey) {
        return refuseAsChanged(scope, orderId);
    }
    return preview;
}

const planRefund = createStep(
    'plan-refund',
    async (input: RefundOrderInput, { container }) => {
        const preview = await readAgreedPreview(container, input);
        const { data: changes } = await container
            .resolve(ContainerRegistrationKeys.QUERY)
            .graph({
                entity: 'order_change',
                fields: ['id'],
                filters: {
                    order_id: input.orderId,
                    change_type: 'edit',
                    status: [
                        OrderChangeStatus.PENDING,
                        OrderChangeStatus.REQUESTED,
                    ],
                },
            });
        return new StepResponse({
            hasOpenChange: changes.length > 0,
            preview,
            refund: refundToSave(input, preview),
            stock: stockToGiveBack(preview.stockQuestions, input.stock),
        });
    },
);

const saveRefundOfOrder = createWorkflow(
    'refund-order',
    (input: WorkflowData<RefundOrderInput>) => {
        const refundIds = withWholeOrder(input.orderId, () => {
            const plan = planRefund(input);
            when(
                'order-has-open-change',
                { plan },
                (given) => given.plan.hasOpenChange,
            ).then(() => {
                cancelBeginOrderEditWorkflow.runAsStep({
                    input: { order_id: input.orderId },
                });
            });
            const saved = saveRefundRecords(plan.refund);
            const key = transform({ saved }, (given) =>
                given.saved.join(':'),
            );
            giveBackDishStock({
                key,
                lines: plan.stock.dishes,
                orderId: input.orderId,
            });
            giveBackChoiceStock({ key, lines: plan.stock.choices });
            logAction(
                transform({ input, plan, saved }, (given) => ({
                    person: given.input.actor,
                    channel: given.input.channel,
                    action: StaffAction.OrderRefund,
                    subject: given.input.orderId,
                    result: ActionResult.Done,
                    details: {
                        amountCents: given.plan.preview.amountCents,
                        lines: given.plan.preview.lines.length,
                        refundId: given.saved[0],
                        way: given.plan.preview.payments[0]?.way,
                    },
                    key: given.input.key,
                })),
            );
            return saved;
        });
        return new WorkflowResponse(refundIds);
    },
);

async function refundOrCancel(
    scope: MedusaContainer,
    input: RefundOrderInput,
): Promise<RefundedOrder> {
    const { actor, channel, key, orderId, reason } = input;
    if (actor.kind !== ActorKind.Staff || actor.role !== Role.Owner) {
        throwProblem(ProblemCode.NotAllowed, {});
    }
    const { cancelsOrder } = await readAgreedPreview(scope, input);
    if (cancelsOrder) {
        const refunds = await startCancel(scope, {
            actor,
            channel,
            key,
            orderId,
            cause: CancelCause.Refunded,
            reason,
        });
        return { cancelsOrder, refunds };
    }
    const { result } = await saveRefundOfOrder(scope).run({ input });
    return { cancelsOrder, refunds: await sendSavedRefunds(scope, result) };
}

export async function refundOrder(
    scope: MedusaContainer,
    input: RefundOrderInput,
): Promise<RefundedOrder> {
    try {
        return await refundOrCancel(scope, input);
    } catch (error) {
        const problem = readProblem(error);
        if (problem) {
            const isDoneBefore = DONE_BEFORE.includes(problem.code);
            await writeRefused(scope, input.actor, {
                action: StaffAction.OrderRefund,
                channel: input.channel,
                details: {
                    problem: isDoneBefore
                        ? ProblemCode.ChangedMeanwhile
                        : problem.code,
                },
                subject: input.orderId,
            });
            if (isDoneBefore) {
                return refuseAsChanged(scope, input.orderId);
            }
        }
        throw error;
    }
}
