import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { TELEGRAM_MODULE } from '../../modules/telegram/index.ts';
import type { TelegramService } from '../../modules/telegram/service.ts';
import { raiseAlert } from '../messages/raise-alert.ts';

export const Membership = {
    Changed: 'changed',
    Promoted: 'promoted',
    Removed: 'removed',
    Returned: 'returned',
} as const;

export type Membership = (typeof Membership)[keyof typeof Membership];

export interface FollowMembershipInput {
    readonly bot: string;
    readonly chat: string;
    readonly membership: Membership;
    readonly updateId: string;
}

interface KnownChat {
    readonly id: string;
    readonly isNews: boolean;
    readonly label: string;
}

interface EarlierFault {
    readonly id: string;
    readonly last_fault: string | null;
}

const markMembership = createStep(
    'mark-membership',
    async (
        { bot, chat: chatId, membership }: FollowMembershipInput,
        { container },
    ) => {
        const telegram = container.resolve<TelegramService>(TELEGRAM_MODULE);
        const [chat] = await telegram.listTelegramChats(
            { bot, chat_id: chatId, on: true },
            { take: 1 },
        );
        if (!chat) {
            return new StepResponse<KnownChat | null, EarlierFault | null>(
                null,
                null,
            );
        }
        const { id, label, last_fault: earlier } = chat;
        const isRemoved = membership === Membership.Removed;
        await telegram.updateTelegramChats({
            id,
            last_fault: isRemoved ? AlertKind.BotRemoved : null,
        });
        return new StepResponse<KnownChat | null, EarlierFault | null>(
            {
                id,
                isNews:
                    membership === Membership.Promoted ||
                    (isRemoved && earlier !== AlertKind.BotRemoved),
                label,
            },
            { id, last_fault: earlier },
        );
    },
    async (earlier, { container }) => {
        if (earlier) {
            await container
                .resolve<TelegramService>(TELEGRAM_MODULE)
                .updateTelegramChats(earlier);
        }
    },
);

export const followMembership = createWorkflow(
    'follow-membership',
    (input: WorkflowData<FollowMembershipInput>) => {
        const chat = markMembership(input);
        const subject = transform({ chat, input }, ({ chat, input }) => ({
            event: input.updateId,
            id: chat?.id ?? '',
            type: 'telegram_chat',
        }));
        const values = transform({ chat }, ({ chat }) => ({
            chat: chat?.label ?? '',
        }));
        when(
            'bot-was-removed',
            { chat, input },
            ({ chat, input: { membership } }) =>
                chat?.isNews === true && membership === Membership.Removed,
        ).then(() => {
            raiseAlert(AlertKind.BotRemoved, subject, values).config({
                name: 'raise-bot-removed',
            });
        });
        when(
            'bot-was-promoted',
            { chat, input },
            ({ chat, input: { membership } }) =>
                chat?.isNews === true && membership === Membership.Promoted,
        ).then(() => {
            raiseAlert(AlertKind.BotPromoted, subject, values).config({
                name: 'raise-bot-promoted',
            });
        });
        return new WorkflowResponse(
            transform({ chat }, ({ chat }) => ({ isKnown: chat !== null })),
        );
    },
);
