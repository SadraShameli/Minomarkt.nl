import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { captureError } from '@minomarkt/observability/logger';

import { mapTogether } from '~/lib/do-each';
import type { OpenChat } from '~/workflows/messages/open-chats';

import {
    type CardTurn,
    nameOfChat,
    readCardsToRepair,
} from './read/cards-to-repair';
import { syncCards } from './sync-card';

const LONGEST_TURN_MS = 90_000;

export interface RepairedCards extends CardTurn {
    readonly orders: number;
}

async function repairOrder(
    scope: MedusaContainer,
    orderId: string,
    chats: readonly OpenChat[],
): Promise<boolean> {
    try {
        return (await syncCards(scope, orderId, chats)) === 0;
    } catch (error) {
        captureError(error, { fields: { order: orderId }, tag: 'telegram' });
        return false;
    }
}

const repairCardsStep = createStep(
    'repair-cards',
    async (_input: undefined, { container }) => {
        const now = new Date();
        const { chats, left, orderIds, sms } = await readCardsToRepair(
            container,
            now,
        );
        const stillLeft: Record<string, string> = {};
        await mapTogether(orderIds, async (orderId) => {
            const hasTime = Date.now() - now.getTime() < LONGEST_TURN_MS;
            if (!hasTime || !(await repairOrder(container, orderId, chats))) {
                stillLeft[orderId] = left[orderId] ?? now.toISOString();
            }
        });
        return new StepResponse<RepairedCards>({
            chats: chats.map(nameOfChat),
            left: stillLeft,
            orders: orderIds.length,
            sms,
        });
    },
);

export const repairCards = createWorkflow(
    'repair-cards',
    () => new WorkflowResponse(repairCardsStep()),
);
