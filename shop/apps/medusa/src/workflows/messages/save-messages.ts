import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import { ShopEvent } from '@minomarkt/shared/events';
import { MessageState } from '@minomarkt/shared/values/message-kinds';

import { describeError } from '../../lib/describe-error.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type {
    AddedMessage,
    NewMessage,
    SystemService,
} from '../../modules/system/service.ts';

interface StepScope {
    readonly container: MedusaContainer;
    readonly eventGroupId?: string;
}

async function wakeWorker(
    { container, eventGroupId }: StepScope,
    added: readonly AddedMessage[],
): Promise<void> {
    const now = new Date();
    const waiting = added.filter(
        ({ dueAt, state }) => state === MessageState.Open && dueAt <= now,
    );
    if (waiting.length === 0) {
        return;
    }
    try {
        await container.resolve(Modules.EVENT_BUS).emit(
            waiting.map(({ id }) => ({
                name: ShopEvent.MessageQueued,
                data: { messageId: id },
                metadata: eventGroupId ? { eventGroupId } : {},
            })),
        );
    } catch (error) {
        container
            .resolve(ContainerRegistrationKeys.LOGGER)
            .error(
                'The worker was not woken for a message, so the job ' +
                    `messages sends it: ${describeError(error)}`,
            );
    }
}

export async function saveMessages(
    step: StepScope,
    messages: readonly NewMessage[],
): Promise<AddedMessage[]> {
    const added = await step.container
        .resolve<SystemService>(SYSTEM_MODULE)
        .addMessages(messages);
    await wakeWorker(step, added);
    return added;
}

export async function undoMessages(
    { container, eventGroupId }: StepScope,
    ids: readonly string[] | undefined,
): Promise<void> {
    if (!ids || ids.length === 0) {
        return;
    }
    await container
        .resolve<SystemService>(SYSTEM_MODULE)
        .removeUnsentMessages(ids);
    if (eventGroupId) {
        await container
            .resolve(Modules.EVENT_BUS)
            .clearGroupedEvents(eventGroupId, {
                eventNames: [ShopEvent.MessageQueued],
            });
    }
}
