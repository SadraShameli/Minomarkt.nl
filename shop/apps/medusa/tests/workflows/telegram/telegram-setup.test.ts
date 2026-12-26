import { createMedusaContainer } from '@medusajs/framework/utils';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { telegramSetup } from '../../../src/workflows/telegram/telegram-setup.ts';

const calls = vi.hoisted(() => ({
    logAction: vi.fn(),
    readBots: vi.fn(),
    setUpBot: vi.fn(),
}));

vi.mock('../../../src/telegram/connection.ts', () => ({
    readBots: calls.readBots,
}));
vi.mock('../../../src/telegram/setup.ts', () => ({
    SetupWork: { Commands: 'commands', Connection: 'connection' },
    setUpBot: calls.setUpBot,
}));
vi.mock('../../../src/workflows/access/log-action.ts', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        logAction: sdk.createStep('log-action', async (line: unknown) => {
            calls.logAction(line);
            return new sdk.StepResponse(null);
        }),
    };
});

const person = {
    email: 'owner@example.test',
    id: 'staff_1',
    name: 'Invented Owner',
    role: Role.Owner,
    secondStepDone: true,
    telegramNumbers: ['1001'],
    userId: 'user_1',
};
const kitchen = { id: 'kitchen' };
const office = { id: 'office' };

function run(input: object) {
    return telegramSetup(createMedusaContainer()).run({
        input: { person, ...input },
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.readBots.mockResolvedValue([kitchen, office]);
    calls.setUpBot.mockImplementation(async (_: unknown, { id }) => ({
        bot: id,
        chats: [],
        fault: id === 'office' ? 'key_refused' : null,
    }));
});

describe('telegram-setup', () => {
    it('is logged for the shop itself without a person', async () => {
        await run({ bot: 'kitchen', person: null });
        expect(calls.logAction).toHaveBeenCalledWith(
            expect.objectContaining({ person: { kind: 'system' } }),
        );
    });

    it('sets up one bot after its key was saved', async () => {
        const { result } = await run({ bot: 'kitchen' });
        expect(result.bots.map(({ bot }) => bot)).toEqual(['kitchen']);
        expect(calls.setUpBot).toHaveBeenCalledExactlyOnceWith(
            expect.anything(),
            kitchen,
            'connection',
        );
        expect(calls.logAction).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                action: 'telegram.connect',
                channel: 'dashboard',
                details: { bot: 'kitchen' },
                result: 'done',
            }),
        );
    });

    it('sets up every bot, names the failed one and writes it down', async () => {
        const { result } = await run({
            channel: Channel.Telegram,
            work: 'commands',
        });
        expect(result.bots).toEqual([
            { bot: 'kitchen', chats: [], fault: null },
            { bot: 'office', chats: [], fault: 'key_refused' },
        ]);
        expect(calls.logAction).toHaveBeenCalledWith(
            expect.objectContaining({
                action: 'telegram.commands',
                channel: 'telegram',
                result: 'failed',
            }),
        );
    });

    it('counts no bots at all as failed', async () => {
        calls.readBots.mockResolvedValue([]);
        const { result } = await run({});
        expect(result.bots).toEqual([]);
        expect(calls.logAction).toHaveBeenCalledWith(
            expect.objectContaining({ result: 'failed' }),
        );
    });
});
