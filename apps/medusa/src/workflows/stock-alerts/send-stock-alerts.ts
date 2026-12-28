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
import type { MailDish } from '@minomarkt/emails/lib/values';
import { shownAddress } from '@minomarkt/shared/placed';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { StoredLocale } from '@minomarkt/shared/shapes/locale';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    MessageKind,
    MessageResult,
} from '@minomarkt/shared/values/message-kinds';

import { isOrderable } from '~/workflows/menu/dish-state';
import { readCatalogue } from '~/workflows/menu/read-catalogue';
import {
    MESSAGE_OFF,
    NO_MAIL_ROOM,
    type QueueAnswer,
    queueMessage,
} from '~/workflows/messages/queue-message';

import {
    areStockAlertsOn,
    findAlert,
    mailDishOf,
    peopleOf,
    STOCK_ALERT,
    type StockAlertRow,
    stopAddressOf,
    underAddressLock,
} from './open-alert';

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
    async ({ alertId, dish, dishAddress }: AlertToSend, { container }) => {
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
            language: StoredLocale.parse(alert.language),
            receiver: alert.email,
            subject: { id: alertId, type: STOCK_ALERT },
            values: {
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
        { alertId, answer }: { alertId: string; answer: QueueAnswer | null },
        { container },
    ) => {
        if (
            answer === null ||
            answer === MESSAGE_OFF ||
            answer === NO_MAIL_ROOM
        ) {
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

async function readOrderable(
    scope: MedusaContainer,
    language: Locale,
): Promise<ReadonlyMap<string, Dish>> {
    const { dishes } = await readCatalogue(scope, null, language);
    return new Map(
        dishes.filter(isOrderable).map((dish) => [dish.id, dish] as const),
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
    const orderable = new Map<Locale, ReadonlyMap<string, Dish>>();
    for (const { language } of open) {
        const own = StoredLocale.parse(language);
        if (!orderable.has(own)) {
            orderable.set(own, await readOrderable(scope, own));
        }
    }
    const faults: unknown[] = [];
    let sent = 0;
    for (const { dish_id: dishId, email, id: alertId, language } of open) {
        const dish = orderable.get(StoredLocale.parse(language))?.get(dishId);
        if (!dish) {
            continue;
        }
        try {
            const { result } = await underAddressLock(scope, email, () =>
                sendStockAlert(scope).run({
                    input: {
                        alertId,
                        dish: mailDishOf(dish),
                        dishAddress: `/gerecht/${shownAddress(dish)}/`,
                    },
                }),
            );
            sent += result ? 1 : 0;
        } catch (error) {
            faults.push(error);
        }
    }
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Not every stock alert was sent');
    }
    return sent;
}
