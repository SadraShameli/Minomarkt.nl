import type { MedusaContainer } from '@medusajs/framework/types';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readTelegramStatus } from '../../../src/modules/system/status/chats.ts';
import telegram from '../../../src/scripts/shop/telegram.ts';
import { readSetupPlan } from '../../../src/telegram/setup.ts';

const { run } = vi.hoisted(() => ({ run: vi.fn() }));

vi.mock('../../../src/modules/system/status/chats.ts', async (load) => ({
    ...(await load<
        typeof import('../../../src/modules/system/status/chats.ts')
    >()),
    readTelegramStatus: vi.fn(),
}));
vi.mock('../../../src/telegram/setup.ts', async (load) => ({
    ...(await load<typeof import('../../../src/telegram/setup.ts')>()),
    readSetupPlan: vi.fn(),
}));
vi.mock('../../../src/workflows/telegram/telegram-setup.ts', () => ({
    telegramSetup: () => ({ run }),
}));

const context = {
    page: 1,
    person: {
        email: 'owner@example.test',
        id: 'staff_owner',
        name: 'Invented Owner',
        role: Role.Owner,
        secondStepDone: true,
        telegramNumbers: [],
        userId: 'user_owner',
    },
    scope: {} as MedusaContainer,
};
const { commands, connect, status } = telegram.works;

beforeEach(() => {
    vi.clearAllMocks();
    run.mockResolvedValue({
        result: { bots: [{ bot: 'kitchen', chats: [], fault: null }] },
    });
    vi.mocked(readSetupPlan).mockResolvedValue([
        {
            address: 'https://example.test/webhook/kitchen',
            bot: 'kitchen',
            chats: ['Keuken', 'Balie'],
        },
    ]);
});

describe('the command telegram', () => {
    it.each([
        [commands, StaffAction.TelegramCommands, 'commands'],
        [connect, StaffAction.TelegramConnect, 'connection'],
    ])('sets up what is asked', async (work, action, wanted) => {
        expect(work?.action).toBe(action);
        const answer = await work?.run(context, {});
        expect(run).toHaveBeenCalledExactlyOnceWith({
            input: {
                channel: Channel.System,
                person: context.person,
                work: wanted,
            },
        });
        expect(JSON.stringify(answer)).toContain('kitchen');
    });

    it('fails when a bot was not set up', async () => {
        run.mockResolvedValue({
            result: {
                bots: [{ bot: 'kitchen', chats: [], fault: 'key_refused' }],
            },
        });
        await expect(connect?.run(context, {})).rejects.toThrow(
            'Telegram weigert de sleutel',
        );
    });

    it('shows with test what would be renewed, and calls nothing', async () => {
        if (!connect?.changes) {
            throw new Error('This command changes something.');
        }
        expect(await connect.test(context, {})).toEqual({
            rows: [
                {
                    bot: 'kitchen',
                    chats: 'Keuken, Balie',
                    opdrachten: 33,
                    webadres: 'https://example.test/webhook/kitchen',
                },
            ],
        });
        expect(run).not.toHaveBeenCalled();
    });

    it('shows the state of bots and chats', async () => {
        vi.mocked(readTelegramStatus).mockResolvedValue({
            bots: [
                {
                    connection: 'connected',
                    id: 'kitchen',
                    lastError: null,
                    lastErrorAt: null,
                    lastUpdateAt: '2027-01-09T16:00:00.000Z',
                    name: 'example_bot',
                    waiting: 0,
                },
            ],
            chats: [
                {
                    bot: 'kitchen',
                    fault: 'bot_removed',
                    id: 'tgchat_1',
                    label: 'Keuken',
                    lastSentAt: null,
                    on: true,
                },
            ],
        });
        expect(await status?.run(context, {})).toMatchObject({
            rows: [
                { naam: 'kitchen', soort: 'bot', stand: 'gekoppeld' },
                { fout: 'bot_removed', naam: 'Keuken', soort: 'chat' },
            ],
        });
    });
});
