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
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Id, Moment } from '@minomarkt/shared/shapes/basics';
import type { ActorInput } from '@minomarkt/shared/shapes/staff';
import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { withOrderLock } from '../../lib/locks.ts';
import { throwProblem } from '../../lib/problem.ts';
import { readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { raiseAlert } from '../messages/raise-alert.ts';
import { readCustomerOrder } from '../orders/read/customer-order.ts';

export const WITHDRAWAL_NOTE =
    'De klant heeft gevraagd om deze bestelling te herroepen. De bestelling zelf is niet veranderd.';

const PERIOD_DAYS = 14;
const DAY_IN_MS = 86_400_000;

export interface AskWithdrawalInput extends ActorInput {
    readonly orderId: Id;
}

export interface AskedWithdrawal {
    readonly askedAt: Moment;
    readonly email: string | null;
    readonly firstName: string;
    readonly isNew: boolean;
    readonly name: string;
    readonly number: string;
    readonly periodOver: boolean;
    readonly placedAt: Moment;
}

interface SavedWithdrawal {
    readonly noteId: string;
    readonly recordId: string;
}

function isPeriodOver(pickedUpAt: Moment | null, now: Date): boolean {
    return (
        pickedUpAt !== null &&
        now.getTime() - new Date(pickedUpAt).getTime() >
            PERIOD_DAYS * DAY_IN_MS
    );
}

async function forgetWithdrawal(
    orders: OrdersService,
    { noteId, recordId }: SavedWithdrawal,
): Promise<void> {
    await orders.updateOrderRecords({
        id: recordId,
        withdrawal_asked_at: null,
    });
    await orders.deleteOrderNotes(noteId);
}

async function readAsked(
    scope: MedusaContainer,
    orderId: Id,
    now: Date,
): Promise<AskedWithdrawal> {
    const { withdrawalEnabled } = await readSettings(SettingGroup.Ordering, {
        fresh: true,
    });
    if (!withdrawalEnabled) {
        throwProblem(ProblemCode.NotFound, {});
    }
    const {
        contact,
        number,
        pickedUpAt,
        placedAt,
        possible: { withdraw },
        withdrawalAskedAt,
    } = await readCustomerOrder(scope, orderId);
    if (withdrawalAskedAt === null && !withdraw.possible) {
        throwProblem(withdraw.reason.code, withdraw.reason.values);
    }
    return {
        askedAt: withdrawalAskedAt ?? now.toISOString(),
        email: contact.email,
        firstName: contact.firstName,
        isNew: withdrawalAskedAt === null,
        name: `${contact.firstName} ${contact.lastName}`.trim(),
        number,
        periodOver: isPeriodOver(pickedUpAt, now),
        placedAt,
    };
}

const saveWithdrawal = createStep(
    'save-withdrawal',
    async ({ orderId }: AskWithdrawalInput, { container }) => {
        const asked = await readAsked(container, orderId, new Date());
        if (!asked.isNew) {
            return new StepResponse(asked, null);
        }
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const { id: recordId } = await readRecord(orders, orderId);
        const { id: noteId } = await orders.createOrderNotes({
            order_id: orderId,
            text: WITHDRAWAL_NOTE,
        });
        const saved: SavedWithdrawal = { noteId, recordId };
        try {
            await orders.updateOrderRecords({
                id: recordId,
                withdrawal_asked_at: new Date(asked.askedAt),
            });
        } catch (error) {
            await orders.deleteOrderNotes(noteId);
            throw error;
        }
        return new StepResponse(asked, saved);
    },
    async (saved, { container }) => {
        if (saved) {
            await forgetWithdrawal(
                container.resolve<OrdersService>(ORDERS_MODULE),
                saved,
            );
        }
    },
);

export const askWithdrawal = createWorkflow(
    'ask-withdrawal',
    (input: WorkflowData<AskWithdrawalInput>) => {
        const asked = withOrderLock(input.orderId, () =>
            saveWithdrawal(input),
        );
        when('withdrawal-is-new', { asked }, (given) => given.asked.isNew).then(
            () => {
                queueMessage(
                    transform({ asked, input }, (given) => ({
                        key: `order:${given.input.orderId}:${MessageKind.WithdrawalReceived}`,
                        kind: MessageKind.WithdrawalReceived,
                        subject: { id: given.input.orderId, type: 'order' },
                        values: {
                            askedAt: given.asked.askedAt,
                            firstName: given.asked.firstName,
                            number: given.asked.number,
                            placedAt: given.asked.placedAt,
                        },
                    })),
                );
                const alert = transform({ asked, input }, (given) => ({
                    subject: { id: given.input.orderId, type: 'order' },
                    values: {
                        askedAt: given.asked.askedAt,
                        email: given.asked.email,
                        name: given.asked.name,
                        number: given.asked.number,
                        orderId: given.input.orderId,
                        periodOver: given.asked.periodOver,
                        placedAt: given.asked.placedAt,
                    },
                }));
                raiseAlert(AlertKind.Withdrawal, alert.subject, alert.values);
                emitEventStep({
                    eventName: ShopEvent.OrderChanged,
                    data: { orderId: input.orderId },
                });
            },
        );
        return new WorkflowResponse(asked);
    },
);
