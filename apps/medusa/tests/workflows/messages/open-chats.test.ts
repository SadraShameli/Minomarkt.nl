import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer } from '@medusajs/framework/utils';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, expect, it, vi } from 'vitest';

import { forgetSettings, readSettings } from '~/modules/system/settings/read';
import { TELEGRAM_MODULE } from '~/modules/telegram/index';
import { readOpenChats } from '~/workflows/messages/open-chats';

const { readRow } = vi.hoisted(() => ({ readRow: vi.fn() }));

vi.mock('~/modules/system/settings/row', async (load) => ({
    ...(await load<object>()),
    openConnection: () => ({}),
    readRow,
}));

const CHAT = { bot: 'proefbot', chat_id: '-1000000000001', on: true };

const scope = createMedusaContainer();
scope.register(
    TELEGRAM_MODULE,
    asValue({ listTelegramChats: async () => [CHAT] }),
);

function rowWith(enabled: boolean) {
    return {
        content: { bots: [{ enabled, id: CHAT.bot }] },
        encrypted_keys: {},
    };
}

beforeEach(() => {
    forgetSettings(SettingGroup.Telegram);
});

it.each([
    ['switched on', false, [CHAT]],
    ['switched off', true, []],
])('knows at once that a bot was %s', async (_, wasOn, chats) => {
    readRow.mockResolvedValue(rowWith(wasOn));
    await readSettings(SettingGroup.Telegram);
    readRow.mockResolvedValue(rowWith(!wasOn));
    expect(await readOpenChats(scope)).toEqual(chats);
});
