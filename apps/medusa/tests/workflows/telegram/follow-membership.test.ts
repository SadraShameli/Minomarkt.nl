import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer } from '@medusajs/framework/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TELEGRAM_MODULE } from '~/modules/telegram/index';
import {
    followMembership,
    type Membership,
} from '~/workflows/telegram/follow-membership';

const { raise } = vi.hoisted(() => ({ raise: vi.fn() }));

vi.mock('~/workflows/messages/raise-alert', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    const step = sdk.createStep(
        'raise-alert',
        async (input: Record<string, unknown>) => {
            raise(input);
            return new sdk.StepResponse(undefined);
        },
    );
    return {
        raiseAlert: (kind: unknown, subject: unknown, values: unknown) =>
            step({ kind, subject, values }),
    };
});

const chat = {
    id: 'tgchat_1',
    label: 'Invented group',
    last_fault: null as string | null,
};
let isKnown = true;

const scope = createMedusaContainer();
scope.register(
    TELEGRAM_MODULE,
    asValue({
        listTelegramChats: async () => (isKnown ? [{ ...chat }] : []),
        updateTelegramChats: async (change: Partial<typeof chat>) => {
            Object.assign(chat, change);
        },
    }),
);

const follow = (membership: Membership) =>
    followMembership(scope).run({
        input: {
            bot: 'kitchen',
            chat: '-1001',
            membership,
            updateId: 'tgupd_1',
        },
    });

beforeEach(() => {
    raise.mockReset();
    chat.last_fault = null;
    isKnown = true;
});

describe('follow-membership', () => {
    it('raises one alert about a chat that lost the bot', async () => {
        await follow('removed');
        await follow('removed');
        expect(chat.last_fault).toBe('bot_removed');
        expect(raise).toHaveBeenCalledExactlyOnceWith({
            kind: 'bot_removed',
            subject: {
                event: 'tgupd_1',
                id: 'tgchat_1',
                type: 'telegram_chat',
            },
            values: { chat: 'Invented group' },
        });
    });

    it('forgets the fault in silence when the bot is back', async () => {
        chat.last_fault = 'bot_removed';
        await follow('returned');
        expect(chat.last_fault).toBeNull();
        expect(raise).not.toHaveBeenCalled();
    });

    it('tells that the bot became administrator', async () => {
        await follow('promoted');
        expect(raise).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ kind: 'bot_promoted' }),
        );
    });

    it('raises nothing about a chat that the shop does not use', async () => {
        isKnown = false;
        const { result } = await follow('removed');
        expect(result.isKnown).toBe(false);
        expect(raise).not.toHaveBeenCalled();
    });
});
