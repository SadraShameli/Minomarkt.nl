import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import { pretendEventBus } from '@minomarkt/medusa/tests/workflows/pretend-event-bus';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TELEGRAM_MODULE } from '~/modules/telegram/index';
import {
    readChatsForOwner,
    saveChats,
    type WantedChat,
} from '~/workflows/settings/save-chats';

const calls = vi.hoisted(() => ({
    createTelegramChats: vi.fn(),
    emit: vi.fn(),
    listTelegramChats: vi.fn(),
    logAction: vi.fn(),
    readSettings: vi.fn(),
    softDeleteTelegramChats: vi.fn(),
    updateTelegramChats: vi.fn<(chats: readonly object[]) => unknown>(),
}));

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: calls.readSettings,
}));
vi.mock('~/workflows/access/log-action', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        logAction: sdk.createStep('log-action', async (line: unknown) => {
            calls.logAction(line);
            return new sdk.StepResponse(null);
        }),
    };
});

const owner: StaffPerson = {
    id: 'staff_1',
    userId: 'user_1',
    name: 'Invented Owner',
    email: 'owner@example.test',
    role: Role.Owner,
    telegramNumbers: [],
    secondStepDone: true,
};
const STORED = {
    alerts: ['orders'],
    bot: 'main',
    chat_id: '-1001',
    events: ['received'],
    forms: [],
    id: 'tgchat_1',
    label: 'Keuken',
    last_fault: 'blocked',
    on: true,
    silent: false,
    topics: { orders: 4 },
};
const CHAT: WantedChat = {
    alerts: ['orders'],
    bot: 'main',
    chatId: '-1001',
    events: ['received'],
    forms: [],
    id: 'tgchat_1',
    label: 'Keuken',
    on: true,
    silent: false,
};

let scope: MedusaContainer;

async function save(...chats: WantedChat[]) {
    const { savedState: seen } = await readChatsForOwner(scope);
    return saveChats(scope).run({
        input: { chats, key: 'invented-key', person: owner, seen },
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    scope = createMedusaContainer();
    scope.register(TELEGRAM_MODULE, asValue(calls));
    scope.register(Modules.EVENT_BUS, asValue(pretendEventBus(calls.emit)));
    calls.listTelegramChats.mockResolvedValue([STORED]);
    calls.createTelegramChats.mockResolvedValue([]);
    calls.readSettings.mockResolvedValue({
        bots: [{ enabled: true, id: 'main' }],
    });
});

describe('the chats of Telegram', () => {
    it('writes nothing when nothing changed', async () => {
        const { result } = await save(CHAT);
        expect(result).toEqual({ isChanged: false });
        expect(calls.logAction).not.toHaveBeenCalled();
    });

    it('saves who gets the technical alerts', async () => {
        await save({ ...CHAT, alerts: ['orders', 'technical'] });
        const [changed] = calls.updateTelegramChats.mock.lastCall ?? [];
        expect(changed).toMatchObject([
            { alerts: ['orders', 'technical'], id: 'tgchat_1' },
        ]);
    });

    it('keeps the alerts when an older form does not send them', async () => {
        const { alerts: _alerts, ...chat } = CHAT;
        await save({ ...chat, label: 'Balie' });
        const [changed] = calls.updateTelegramChats.mock.lastCall ?? [];
        expect(changed?.[0]).not.toHaveProperty('alerts');
    });

    it('keeps the topics, but not for another chat number', async () => {
        await save({ ...CHAT, label: 'Balie' });
        const [named] = calls.updateTelegramChats.mock.lastCall ?? [];
        expect(named?.[0]).toMatchObject({ id: 'tgchat_1', label: 'Balie' });
        expect(named?.[0]).not.toHaveProperty('topics');
        await save({ ...CHAT, chatId: '-1002' });
        expect(calls.updateTelegramChats.mock.calls[1]?.[0][0]).toMatchObject({
            last_fault: null,
            topics: null,
        });
    });

    it('refuses a list that somebody else changed meanwhile', async () => {
        const { savedState: seen } = await readChatsForOwner(scope);
        const added = { ...STORED, chat_id: '-1003', id: 'tgchat_2' };
        calls.listTelegramChats.mockResolvedValue([STORED, added]);
        await expect(
            saveChats(scope).run({
                input: {
                    chats: [CHAT],
                    key: 'invented-key',
                    person: owner,
                    seen,
                },
            }),
        ).rejects.toMatchObject({ code: 'shop:changed_meanwhile' });
        expect(calls.softDeleteTelegramChats).not.toHaveBeenCalled();
    });

    it('sees no change in a topic that the bot made', async () => {
        const { savedState } = await readChatsForOwner(scope);
        calls.listTelegramChats.mockResolvedValue([
            { ...STORED, topics: { orders: 4, requests: 5 } },
        ]);
        expect((await readChatsForOwner(scope)).savedState).toBe(savedState);
    });

    it('refuses a number twice at one bot', async () => {
        await expect(save(CHAT, { ...CHAT, id: null })).rejects.toMatchObject({
            code: 'shop:details_missing',
            message: expect.stringContaining('1.chatId') as unknown,
        });
        expect(calls.createTelegramChats).not.toHaveBeenCalled();
    });

    it('needs one chat for a bot that is on', async () => {
        await expect(save({ ...CHAT, on: false })).rejects.toMatchObject({
            code: 'shop:details_missing',
        });
        calls.readSettings.mockResolvedValue({
            bots: [{ enabled: false, id: 'main' }],
        });
        await save();
        expect(calls.softDeleteTelegramChats).toHaveBeenCalledWith([
            'tgchat_1',
        ]);
    });
});
