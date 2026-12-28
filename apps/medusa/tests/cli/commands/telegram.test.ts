import {
    OWNER_CONFIRMS,
    registerStaff,
} from '@minomarkt/medusa/tests/cli/register-staff';
import { runCli, runForRows } from '@minomarkt/medusa/tests/cli/run-cli';
import { Channel } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readTelegramStatus } from '~/modules/system/status/chats';
import { readSetupPlan } from '~/telegram/setup';

const { run } = vi.hoisted(() => ({ run: vi.fn() }));

vi.mock('~/modules/system/status/chats', async (load) => ({
    ...(await load<object>()),
    readTelegramStatus: vi.fn(),
}));
vi.mock('~/telegram/setup', async (load) => ({
    ...(await load<object>()),
    readSetupPlan: vi.fn(),
}));
vi.mock('~/workflows/telegram/telegram-setup', () => ({
    telegramSetup: () => ({ run }),
}));

beforeEach(() => {
    vi.clearAllMocks();
    registerStaff();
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
        ['commands', 'commands'],
        ['connect', 'connection'],
    ])('%s sets up what is asked', async (word, work) => {
        const { output } = await runCli('telegram', word, ...OWNER_CONFIRMS);
        expect(run).toHaveBeenCalledExactlyOnceWith({
            input: {
                channel: Channel.System,
                person: expect.objectContaining({
                    id: 'staff_owner',
                }) as unknown,
                work,
            },
        });
        expect(output).toContain('kitchen');
    });

    it('fails when a bot was not set up', async () => {
        run.mockResolvedValue({
            result: {
                bots: [{ bot: 'kitchen', chats: [], fault: 'key_refused' }],
            },
        });
        const { exitCode, output } = await runCli(
            'telegram',
            'connect',
            ...OWNER_CONFIRMS,
        );
        expect(exitCode).toBe(1);
        expect(output).toContain('Telegram weigert de sleutel');
    });

    it('shows with --dry-run what would be renewed', async () => {
        expect(await runForRows('telegram', 'connect', '--dry-run')).toEqual([
            {
                bot: 'kitchen',
                chats: 'Keuken, Balie',
                opdrachten: 33,
                webadres: 'https://example.test/webhook/kitchen',
            },
        ]);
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
        expect(await runForRows('telegram', 'status')).toMatchObject([
            { naam: 'kitchen', soort: 'bot', stand: 'gekoppeld' },
            { fout: 'bot_removed', naam: 'Keuken', soort: 'chat' },
        ]);
    });
});
