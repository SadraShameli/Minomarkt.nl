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

import { TELEGRAM_MODULE } from '../../modules/telegram/index.ts';
import type { TelegramService } from '../../modules/telegram/service.ts';

export interface SaveTelegramUpdateInput {
    readonly bot: string;
    readonly content: Readonly<Record<string, unknown>>;
    readonly number: number;
}

const saveUpdate = createStep(
    'save-update',
    async (input: SaveTelegramUpdateInput, { container }) => {
        const id = await container
            .resolve<TelegramService>(TELEGRAM_MODULE)
            .addUpdate({ ...input, receivedAt: new Date() });
        return new StepResponse(id, id);
    },
    async (id, { container }) => {
        if (id) {
            await container
                .resolve<TelegramService>(TELEGRAM_MODULE)
                .deleteTelegramUpdates(id);
        }
    },
);

export const saveTelegramUpdate = createWorkflow(
    'save-telegram-update',
    (input: WorkflowData<SaveTelegramUpdateInput>) => {
        const id = saveUpdate(input);
        when({ id }, ({ id }) => id !== null).then(() => {
            emitEventStep({
                data: transform({ id }, ({ id }) => ({ updateId: id })),
                eventName: ShopEvent.TelegramUpdate,
            });
        });
        return new WorkflowResponse(id);
    },
);
