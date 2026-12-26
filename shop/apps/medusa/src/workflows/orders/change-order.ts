import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ChangeActionType,
    ContainerRegistrationKeys,
    Modules,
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
import {
    beginOrderEditOrderWorkflow,
    cancelBeginOrderEditWorkflow,
    createOrderChangeActionsWorkflow,
    createOrUpdateOrderPaymentCollectionWorkflow,
    emitEventStep,
    orderEditAddNewItemWorkflow,
    orderEditUpdateItemQuantityWorkflow,
} from '@medusajs/medusa/core-flows';
import { priceOfPiece, toEuros } from '@minomarkt/money';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import type { ChangeOrderInput } from '@minomarkt/shared/shapes/order';
import {
    AmountPart,
    AmountRowKind,
    OrderState,
} from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { HiddenProduct } from '../../lib/hidden-products.ts';
import { withOrderLock } from '../../lib/locks.ts';
import { readProblem } from '../../lib/problem.ts';
import { PointsCause } from '../../modules/points/service.ts';
import { logAction } from '../access/log-action.ts';
import { adjustmentsOf } from '../cart/apply-amounts.ts';
import { newCopyKey } from '../cart/package-lines.ts';
import { LineKind } from '../cart/read-cart.ts';
import { closeCashPayment } from '../payments/cash-payment.ts';
import { closeAttempt } from '../payments/close-attempt.ts';
import { cancelWaitingSessions } from '../payments/medusa-payments.ts';
import { askMollie } from '../payments/settle-payment.ts';
import { idOfActor } from '../place/change-state.ts';
import {
    type NewAmountRows,
    writeAmountRows,
} from '../place/write-amount-rows.ts';
import { holdChoiceStock, type StockLine } from '../stock/choice-stock.ts';
import { type DishPieces, moveDishStock } from '../stock/dish-stock.ts';
import { settleOrderPoints } from './order-points.ts';
import type { LineOnOrder, OrderToChange } from './order-to-change.ts';
import type { OrderPlan, PlannedLine } from './plan-change.ts';
import { readChange } from './preview-change.ts';
import { readOrderPoints } from './read-order-points.ts';
import { refuseAsChanged } from './refuse-as-changed.ts';
import { saveChangedLines } from './save-changed-lines.ts';
import {
    bookDifference,
    rememberCollections,
    settleDifference,
    type SettledDifference,
} from './settle-difference.ts';
import { orRefuse } from './staff-step.ts';

export interface ItemToAdd {
    readonly allow_backorder: true;
    readonly is_tax_inclusive: true;
    readonly metadata: Record<string, unknown>;
    readonly quantity: number;
    readonly unit_price: string;
    readonly variant_id: string;
}

export interface ItemToUpdate {
    readonly id: string;
    readonly quantity: number;
    readonly unit_price?: string;
}

export interface EditOfOrder {
    readonly added: readonly ItemToAdd[];
    readonly updated: readonly ItemToUpdate[];
}

interface PlannedOrder extends Pick<OrderPlan, 'preorderDay' | 'rows'> {
    readonly amounts: OrderPlan['amounts'];
    readonly coupons: readonly {
        readonly code: string;
        readonly promotionId: string;
    }[];
    readonly edit: EditOfOrder;
    readonly hasOpenEdit: boolean;
    readonly lines: readonly PlannedLine[];
    readonly keptCents: number;
    readonly newCents: number;
    readonly oldCents: number;
    readonly state: OrderState;
    readonly way: OrderPlan['preview']['way'];
}

interface EditedItem {
    readonly id: string;
    readonly metadata: unknown;
}

export interface ChangedOrder extends SettledDifference {
    readonly changeId: string;
}

const DepositProduct = z.object({
    variants: z.array(z.object({ id: z.string() })).min(1),
});

const PlaceOfItem = z.object({ position: z.number() });

export function depositOnOwnLine(lines: readonly LineAmounts[]): number {
    return lines
        .filter(({ part }) => part === AmountPart.Deposit)
        .reduce((sum, { netCents }) => sum + netCents, 0);
}

export function leftOnRemovedLines(
    amounts: readonly LineAmounts[],
    lines: readonly { readonly id: string }[],
): number {
    return amounts
        .filter(({ lineId }) => !lines.some(({ id }) => id === lineId))
        .reduce((sum, { netCents }) => sum + netCents, 0);
}

export function editDeposit(
    before: OrderToChange['deposit'],
    cents: number,
    variantId: string | null,
): EditOfOrder {
    if (before !== null) {
        return {
            added: [],
            updated:
                before.cents === cents
                    ? []
                    : [
                          {
                              id: before.id,
                              quantity: cents === 0 ? 0 : 1,
                              unit_price: toEuros(cents),
                          },
                      ],
        };
    }
    if (cents === 0 || variantId === null) {
        return { added: [], updated: [] };
    }
    return {
        added: [
            {
                allow_backorder: true,
                is_tax_inclusive: true,
                metadata: { kind: LineKind.Deposit },
                quantity: 1,
                unit_price: toEuros(cents),
                variant_id: variantId,
            },
        ],
        updated: [],
    };
}

export function editLines(
    before: readonly LineOnOrder[],
    lines: readonly PlannedLine[],
    makeKey: () => string,
): EditOfOrder {
    const known = new Set(
        before.flatMap(({ package: copy }) =>
            copy === null ? [] : [copy.key],
        ),
    );
    const newKeys = new Map<string, string>();
    const keyOf = (key: string): string => {
        if (known.has(key)) {
            return key;
        }
        const made = newKeys.get(key) ?? makeKey();
        newKeys.set(key, made);
        return made;
    };
    return {
        added: lines
            .filter(({ isNew }) => isNew)
            .map((line) => ({
                allow_backorder: true,
                is_tax_inclusive: true,
                metadata: {
                    choices: line.choices,
                    package:
                        line.package === null
                            ? null
                            : {
                                  ...line.package,
                                  key: keyOf(line.package.key),
                              },
                    position: line.position,
                },
                quantity: line.pieces,
                unit_price: toEuros(priceOfPiece(line)),
                variant_id: line.variantId,
            })),
        updated: before.flatMap(({ id, pieces }) => {
            const now = lines.find((line) => line.id === id)?.pieces ?? 0;
            return now === pieces ? [] : [{ id, quantity: now }];
        }),
    };
}

export function realIds(
    before: readonly string[],
    lines: readonly PlannedLine[],
    items: readonly EditedItem[],
): Record<string, string> {
    const added = items.filter(({ id }) => !before.includes(id));
    const ids = Object.fromEntries(
        lines.map(({ id, isNew, position }) => {
            const item = isNew
                ? added.find(
                      ({ metadata }) =>
                          PlaceOfItem.safeParse(metadata).data?.position ===
                          position,
                  )
                : { id };
            if (item === undefined) {
                throw new Error('Medusa did not add every new line.');
            }
            return [id, item.id];
        }),
    );
    if (new Set(Object.values(ids)).size !== lines.length) {
        throw new Error('Two new lines have the same place.');
    }
    return ids;
}

export function withRealIds(
    lines: readonly LineAmounts[],
    ids: Readonly<Record<string, string>>,
): LineAmounts[] {
    return lines.map((line) => ({
        ...line,
        lineId: ids[line.lineId] ?? line.lineId,
    }));
}

async function readDepositVariant(
    scope: MedusaContainer,
): Promise<string | null> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product',
            fields: ['variants.id'],
            filters: { handle: HiddenProduct.Deposit },
        });
    return DepositProduct.parse(data[0]).variants[0]?.id ?? null;
}

const planEdit = createStep(
    'plan-order-change',
    async (input: ChangeOrderInput, { container }) => {
        const { order, plan } = await readChange(
            container,
            input,
            input.previewKey,
        );
        if (plan.preview.key !== input.previewKey) {
            return refuseAsChanged(
                container,
                input.orderId,
                ProblemCode.ChangedMeanwhile,
            );
        }
        if (!plan.isChanged) {
            return refuseAsChanged(
                container,
                input.orderId,
                ProblemCode.AlreadyDone,
            );
        }
        const ofLines = editLines(order.lines, plan.lines, newCopyKey);
        const depositCents = depositOnOwnLine(plan.amounts.lines);
        const ofDeposit = editDeposit(
            order.deposit,
            depositCents,
            order.deposit === null && depositCents > 0
                ? await readDepositVariant(container)
                : null,
        );
        const planned: PlannedOrder = {
            amounts: plan.amounts,
            coupons: order.coupons.map(({ code, promotionId }) => ({
                code,
                promotionId,
            })),
            edit: {
                added: [...ofLines.added, ...ofDeposit.added],
                updated: [...ofLines.updated, ...ofDeposit.updated],
            },
            hasOpenEdit: order.hasOpenEdit,
            lines: plan.lines,
            keptCents:
                leftOnRemovedLines(plan.amounts.lines, plan.lines) -
                leftOnRemovedLines(order.allLines, order.lines),
            newCents: plan.amounts.total.netCents,
            oldCents: plan.preview.old.total.netCents,
            preorderDay: plan.preorderDay,
            rows: plan.rows,
            state: order.record.state,
            way: plan.preview.way,
        };
        return new StepResponse({
            before: [
                ...order.lines.map(({ id }) => id),
                ...(order.deposit === null ? [] : [order.deposit.id]),
            ],
            piecesBefore: order.lines.map(
                ({ id, pieces, variantId }): DishPieces => ({
                    lineId: id,
                    pieces,
                    variantId,
                }),
            ),
            planned,
        });
    },
);

const requireNotPaid = createStep(
    'require-attempt-not-paid',
    async (
        { orderId, paidId }: { orderId: string; paidId: string | null },
        { container },
    ) =>
        paidId === null
            ? new StepResponse(orderId)
            : refuseAsChanged(
                  container,
                  orderId,
                  ProblemCode.ChangedMeanwhile,
              ),
);

const confirmEdit = createStep(
    'confirm-order-edit',
    async (
        {
            changeId,
            orderId,
            person,
        }: { changeId: string; orderId: string; person: string | null },
        { container },
    ) => {
        await container.resolve(Modules.ORDER).confirmOrderChange({
            confirmed_by: person ?? undefined,
            id: changeId,
        });
        return new StepResponse(changeId, { changeId, orderId });
    },
    async (confirmed, { container }) => {
        if (confirmed) {
            const { changeId, orderId } = confirmed;
            await container.resolve(Modules.ORDER).undoLastChange(orderId, {
                id: changeId,
                order_id: orderId,
                status: OrderChangeStatus.PENDING,
            });
        }
    },
);

const closeCash = createWorkflow(
    'close-cash-for-change',
    (input: WorkflowData<{ orderId: string }>) => {
        closeCashPayment(input);
        return new WorkflowResponse(input.orderId);
    },
);

const readChangedPoints = createStep(
    'read-points-of-changed-order',
    async ({ orderId }: { orderId: string }, { container }) =>
        new StepResponse(
            await readOrderPoints(container, orderId, PointsCause.OrderChanged),
        ),
);

function stockLines(
    lines: readonly PlannedLine[],
    ids: Readonly<Record<string, string>>,
): StockLine[] {
    return lines.map((line) => ({
        choiceIds: line.choices.map(({ choiceId }) => choiceId),
        dishId: line.dishId,
        lineId: ids[line.id] ?? line.id,
        pieces: line.pieces,
    }));
}

function creditActions(
    { keptCents }: Pick<PlannedOrder, 'keptCents'>,
    change: { readonly id: string; readonly version: number },
    orderId: string,
) {
    return keptCents === 0
        ? []
        : [
              {
                  action: ChangeActionType.CREDIT_LINE_ADD,
                  amount: toEuros(-keptCents),
                  order_change_id: change.id,
                  order_id: orderId,
                  reference: 'order_change',
                  reference_id: change.id,
                  version: change.version,
              },
          ];
}

function adjustmentActions(
    { amounts, coupons, lines }: PlannedOrder,
    ids: Readonly<Record<string, string>>,
    change: { readonly id: string; readonly version: number },
    orderId: string,
) {
    const adjustments = adjustmentsOf(
        { ...amounts, lines: withRealIds(amounts.lines, ids) },
        coupons.map((coupon) => ({
            ...coupon,
            discount: null,
            problem: null,
        })),
    );
    return lines.map(({ id }) => {
        const itemId = ids[id] ?? id;
        return {
            action: ChangeActionType.ITEM_ADJUSTMENTS_REPLACE,
            details: {
                adjustments: adjustments.filter(
                    ({ item_id: ownerId }) => ownerId === itemId,
                ),
                reference_id: itemId,
            },
            order_change_id: change.id,
            order_id: orderId,
            version: change.version,
        };
    });
}

const saveChange = createWorkflow(
    'change-order',
    (input: WorkflowData<ChangeOrderInput>) => {
        const changed = withOrderLock(input.orderId, () => {
            const order = { orderId: input.orderId };
            const { before, piecesBefore, planned } = planEdit(input);
            const attempts = closeAttempt(order);
            requireNotPaid({
                orderId: input.orderId,
                paidId: attempts.paidId,
            });
            cancelWaitingSessions(order);
            closeCash.runAsStep({ input: order });
            rememberCollections(order);
            when(
                'order-has-open-edit',
                { planned },
                (given) => given.planned.hasOpenEdit,
            ).then(() => {
                cancelBeginOrderEditWorkflow.runAsStep({
                    input: { order_id: input.orderId },
                });
            });

            const change = beginOrderEditOrderWorkflow.runAsStep({
                input: transform({ input }, ({ input: given }) => ({
                    created_by: idOfActor(given.actor) ?? undefined,
                    order_id: given.orderId,
                })),
            });
            const edited = when(
                'lines-are-new',
                { planned },
                (given) => given.planned.edit.added.length > 0,
            ).then(() =>
                orderEditAddNewItemWorkflow.runAsStep({
                    input: transform({ input, planned }, (given) => ({
                        items: [...given.planned.edit.added],
                        order_id: given.input.orderId,
                    })),
                }),
            );
            when(
                'pieces-are-different',
                { planned },
                (given) => given.planned.edit.updated.length > 0,
            ).then(() => {
                orderEditUpdateItemQuantityWorkflow.runAsStep({
                    input: transform({ input, planned }, (given) => ({
                        items: [...given.planned.edit.updated],
                        order_id: given.input.orderId,
                    })),
                });
            });

            const ids = transform({ before, edited, planned }, (given) =>
                realIds(
                    given.before,
                    given.planned.lines,
                    (given.edited?.items ?? []).map(({ id, metadata }) => ({
                        id,
                        metadata,
                    })),
                ),
            );
            holdChoiceStock(
                transform({ ids, input, planned }, (given) => ({
                    allowBackorder: false,
                    lines: stockLines(given.planned.lines, given.ids),
                    orderId: given.input.orderId,
                })),
            );
            createOrderChangeActionsWorkflow.runAsStep({
                input: transform(
                    { change, ids, input, planned },
                    (given) => [
                        ...adjustmentActions(
                            given.planned,
                            given.ids,
                            given.change,
                            given.input.orderId,
                        ),
                        ...creditActions(
                            given.planned,
                            given.change,
                            given.input.orderId,
                        ),
                    ],
                ),
            });
            confirmEdit(
                transform({ change, input }, (given) => ({
                    changeId: given.change.id,
                    orderId: given.input.orderId,
                    person: idOfActor(given.input.actor),
                })),
            );
            moveDishStock({ before: piecesBefore, orderId: input.orderId });
            createOrUpdateOrderPaymentCollectionWorkflow.runAsStep({
                input: { order_id: input.orderId },
            });

            saveChangedLines(
                transform({ ids, input, planned }, (given) => ({
                    amounts: withRealIds(
                        given.planned.amounts.lines,
                        given.ids,
                    ),
                    lines: given.planned.lines.map(({ choices, id, name }) => ({
                        choices,
                        id: given.ids[id] ?? id,
                        name,
                    })),
                    orderId: given.input.orderId,
                    preorderDay: given.planned.preorderDay,
                })),
            );
            writeAmountRows(
                transform(
                    { change, input, planned },
                    (given): NewAmountRows[] =>
                        given.planned.state === OrderState.WaitingForPayment
                            ? []
                            : [
                                  {
                                      bookedOn: null,
                                      kind: AmountRowKind.Change,
                                      orderId: given.input.orderId,
                                      paidAfterHold: false,
                                      rows: given.planned.rows,
                                      sourceId: given.change.id,
                                  },
                              ],
                ),
            );
            settleOrderPoints(readChangedPoints(order));
            const difference = bookDifference.runAsStep({
                input: transform({ change, input, planned }, (given) => ({
                    changeId: given.change.id,
                    input: given.input,
                    way: given.planned.way,
                })),
            });

            emitEventStep({
                eventName: ShopEvent.OrderChanged,
                data: order,
            });
            logAction(
                transform({ change, input, planned }, (given) => ({
                    action: StaffAction.OrderChange,
                    channel: given.input.channel,
                    details: {
                        changeId: given.change.id,
                        newCents: given.planned.newCents,
                        oldCents: given.planned.oldCents,
                    },
                    key: given.input.key,
                    person: given.input.actor,
                    result: ActionResult.Done,
                    subject: given.input.orderId,
                })),
            );
            return difference;
        });
        return new WorkflowResponse(changed);
    },
);

export async function changeOrder(
    scope: MedusaContainer,
    input: ChangeOrderInput,
): Promise<ChangedOrder> {
    const { actor, channel, orderId } = input;
    const difference = await orRefuse(
        scope,
        { action: StaffAction.OrderChange, actor, channel, subject: orderId },
        async () => {
            await askMollie(scope, orderId);
            try {
                const { result } = await saveChange(scope).run({ input });
                return result;
            } catch (error) {
                if (
                    readProblem(error)?.code === ProblemCode.ChangedMeanwhile
                ) {
                    await askMollie(scope, orderId);
                }
                throw error;
            }
        },
    );
    const settled = await settleDifference(scope, input, difference);
    return { changeId: difference.changeId, ...settled };
}
