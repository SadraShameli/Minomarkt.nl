import type { MailDish } from '@minomarkt/emails/lib/values';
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
import {
    MessageKind,
    MessageResult,
} from '@minomarkt/shared/values/message-kinds';

import { isOrderable } from '../menu/dish-state.ts';
import { readMenu } from '../menu/read-menu.ts';
import {
    MESSAGE_OFF,
    type QueueAnswer,
    queueMessage,
} from '../messages/queue-message.ts';
import { mailDishOf } from './alert-dish.ts';
import {
    areStockAlertsOn,
    findAlert,
    peopleOf,
    STOCK_ALERT,
    type StockAlertRow,
    underAddressLock,
} from './open-alert.ts';
import { stopAddressOf } from './stop-code.ts';

interface AlertToSend {
    readonly alertId: string;
    readonly dish: MailDish;
    readonly dishAddress: string;
}

const OPEN = {
    confirmed_at: { $ne: null },
    sent_at: null,
    stopped_at: null,
} as const;

const prepareStep = createStep(
    'prepare-stock-alert',
    async (
        { alertId, dish, dishAddress }: AlertToSend,
        { container },
    ) => {
        const alert = await findAlert(container, alertId);
        if (
            !alert?.confirmed_at ||
            alert.sent_at !== null ||
            alert.stopped_at !== null
        ) {
            return new StepResponse(null);
        }
        const round = alert.confirmed_at.getTime();
        return new StepResponse({
            key: `account:${MessageKind.StockAlertBack}:${alertId}:${round}`,
            kind: MessageKind.StockAlertBack,
            receiver: alert.email,
            subject: { id: alertId, type: STOCK_ALERT },
            values: {
                accountAddress: null,
                dish,
                dishAddress,
                stopAddress: stopAddressOf(alertId),
            },
        });
    },
);

const saveResultStep = createStep(
    'save-stock-alert-result',
    async (
        {
            alertId,
            answer,
        }: { alertId: string; answer: QueueAnswer | null },
        { container },
    ) => {
        if (answer === null || answer === MESSAGE_OFF) {
            return new StepResponse(false, null);
        }
        const now = new Date();
        const isSent = answer !== MessageResult.NoAddress;
        await peopleOf(container).updateStockAlerts({
            id: alertId,
            ...(isSent ? { sent_at: now } : { stopped_at: now }),
        });
        return new StepResponse(isSent, alertId);
    },
    async (id, { container }) => {
        if (id) {
            await peopleOf(container).updateStockAlerts({
                id,
                sent_at: null,
                stopped_at: null,
            });
        }
    },
);

const sendStockAlert = createWorkflow(
    'send-stock-alerts',
    (input: WorkflowData<AlertToSend>) => {
        const message = prepareStep(input);
        const answer = when(
            'stock-alert-is-open',
            { message },
            (given) => given.message !== null,
        ).then(() =>
            queueMessage(
                transform({ message }, (given) => {
                    if (given.message === null) {
                        throw new Error('This alert has ended.');
                    }
                    return given.message;
                }),
            ),
        );
        const isSent = saveResultStep(
            transform({ answer, input }, (given) => ({
                alertId: given.input.alertId,
                answer: given.answer ?? null,
            })),
        );
        return new WorkflowResponse(isSent);
    },
);

function findOpen(
    scope: MedusaContainer,
    dishIds: readonly string[] | null,
): Promise<StockAlertRow[]> {
    return peopleOf(scope).listStockAlerts(
        { ...OPEN, ...(dishIds && { dish_id: [...dishIds] }) },
        { order: { confirmed_at: 'ASC' } },
    );
}

export async function sendStockAlerts(
    scope: MedusaContainer,
    dishIds: readonly string[] | null = null,
): Promise<number> {
    if (dishIds?.length === 0 || !(await areStockAlertsOn())) {
        return 0;
    }
    const open = await findOpen(scope, dishIds);
    if (open.length === 0) {
        return 0;
    }
    const { dishes } = await readMenu(scope);
    const orderable = new Map(
        dishes.filter(isOrderable).map((dish) => [dish.id, dish] as const),
    );
    const faults: unknown[] = [];
    let sent = 0;
    for (const { dish_id: dishId, email, id: alertId } of open) {
        const dish = orderable.get(dishId);
        if (!dish) {
            continue;
        }
        try {
            const { result } = await underAddressLock(scope, email, () =>
                sendStockAlert(scope).run({
                    input: {
                        alertId,
                        dish: mailDishOf(dish),
                        dishAddress: `/product/${dish.address}/`,
                    },
                }),
            );
            sent += result ? 1 : 0;
        } catch (fault) {
            faults.push(fault);
        }
    }
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Not every stock alert was sent');
    }
    return sent;
}
