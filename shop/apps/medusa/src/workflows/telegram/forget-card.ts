import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { subDays } from 'date-fns';

import { SmallLock, underSmallLock } from '~/lib/locks';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { TELEGRAM_MODULE } from '~/modules/telegram/index';
import type { TelegramService } from '~/modules/telegram/service';
import {
    forgottenCard,
    FORGOTTEN_MARK,
    type ForgottenOrder,
} from '~/telegram/card';
import {
    DAYS_WITH_PERSONAL_DATA,
    emptyText,
    forgetEach,
    type Forgotten,
} from '~/telegram/forget';
import { toMessage } from '~/telegram/screen';

const CARDS_PER_TURN = 500;

export interface ForgetCardInput {
    readonly orderIds?: readonly string[];
}

async function readEnded(scope: MedusaContainer): Promise<string[]> {
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            {
                ended_at: {
                    $lte: subDays(new Date(), DAYS_WITH_PERSONAL_DATA),
                },
                order_id: await readOrdersWithCard(scope),
            },
            { select: ['order_id'], take: null },
        );
    return records.map(({ order_id }) => order_id);
}

async function readOrdersWithCard(
    scope: MedusaContainer,
): Promise<string[]> {
    const cards = await scope
        .resolve<TelegramService>(TELEGRAM_MODULE)
        .listTelegramCards(
            {
                $or: [
                    { fingerprint: null },
                    { fingerprint: { $ne: FORGOTTEN_MARK } },
                ],
            },
            { select: ['order_id'], take: null },
        );
    return [...new Set(cards.map(({ order_id }) => order_id))];
}

async function readForgotten(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<ReadonlyMap<string, ForgottenOrder>> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const ofOrders = { order_id: [...new Set(orderIds)] };
    const [records, lines] = await Promise.all([
        orders.listOrderRecords(ofOrders, {
            select: ['order_id', 'state', 'visible_number'],
            take: null,
        }),
        orders.listOrderLineAmounts(ofOrders, {
            select: ['order_id', 'net_cents'],
            take: null,
        }),
    ]);
    const linesOf = Map.groupBy(lines, ({ order_id }) => order_id);
    return new Map(
        records.map(({ order_id, state, visible_number }) => [
            order_id,
            {
                number: String(visible_number),
                state,
                totalCents: (linesOf.get(order_id) ?? []).reduce(
                    (total, { net_cents }) => total + net_cents,
                    0,
                ),
            },
        ]),
    );
}

async function forgetCards(
    scope: MedusaContainer,
    { orderIds }: ForgetCardInput,
): Promise<Forgotten> {
    const telegram = scope.resolve<TelegramService>(TELEGRAM_MODULE);
    const cards = await telegram.listTelegramCards(
        { order_id: [...(orderIds ?? (await readEnded(scope)))] },
        {
            order: { created_at: 'ASC' },
            relations: ['chat'],
            take: CARDS_PER_TURN,
        },
    );
    const left = cards.filter(
        ({ fingerprint }) => fingerprint !== FORGOTTEN_MARK,
    );
    const orders = await readForgotten(
        scope,
        left.map(({ order_id }) => order_id),
    );
    return forgetEach(
        left,
        ({ chat }) => chat.bot,
        ({ chat, id, message_id, order_id }, api) =>
            underSmallLock(
                scope,
                SmallLock.card(order_id, chat.id),
                async () => {
                    const order = orders.get(order_id);
                    if (order === undefined) {
                        throw new Error(`Order ${order_id} has no record`);
                    }
                    await emptyText(
                        api,
                        {
                            bot: chat.bot,
                            chat: chat.chat_id,
                            messageId: message_id,
                        },
                        toMessage(forgottenCard(order)),
                    );
                    await telegram.updateTelegramCards({
                        fingerprint: FORGOTTEN_MARK,
                        id,
                    });
                },
            ),
    );
}

const forgetCardStep = createStep(
    'forget-card',
    async (input: ForgetCardInput, { container }) =>
        new StepResponse(await forgetCards(container, input)),
);

export const forgetCard = createWorkflow(
    'forget-card',
    (input: WorkflowData<ForgetCardInput>) =>
        new WorkflowResponse(forgetCardStep(input)),
);
