import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readSendFault } from '../../src/lib/sending.ts';
import { connectWith } from '../../src/telegram/connection.ts';

const place = vi.hoisted(() => ({
    settings: {} as { TELEGRAM_API_ROOT?: string },
}));

vi.mock('../../src/environment.ts', () => ({
    readEnvironment: () => place.settings,
}));

const TOKEN = '55:invented-token';

beforeEach(() => {
    place.settings = {};
    vi.stubEnv('SHOP_MODE', 'test');
    vi.stubEnv('TEST_RECEIVERS', '55,1001');
});

afterEach(() => {
    vi.unstubAllEnvs();
});

async function faultOf(work: Promise<unknown>): Promise<string | undefined> {
    const error = await work.then(
        () => null,
        (reason: unknown) => reason,
    );
    return readSendFault(error)?.name;
}

describe('a bot on a test system', () => {
    const { api } = connectWith('kitchen', TOKEN);

    it('never writes to a chat that is not on the list', async () => {
        expect(await faultOf(api.sendMessage('1002', 'a'))).toBe('held_back');
    });

    it('never takes over the bot of the live shop', async () => {
        const live = connectWith('kitchen', '99:invented-token').api;
        const address = 'https://test.example.test';
        expect(await faultOf(live.setWebhook(address))).toBe('held_back');
        expect(await faultOf(live.setMyCommands([]))).toBe('held_back');
    });
});

describe('a local shop', () => {
    beforeEach(() => {
        vi.stubEnv('SHOP_MODE', 'local');
    });

    it('calls nobody without the pretend Telegram', async () => {
        const { api } = connectWith('kitchen', TOKEN);
        expect(await faultOf(api.getMe())).toBe('held_back');
    });

    it('gives the address of the pretend Telegram to the bot', () => {
        place.settings = { TELEGRAM_API_ROOT: 'http://127.0.0.1:5001/' };
        expect(connectWith('kitchen', TOKEN).client.apiRoot).toBe(
            'http://127.0.0.1:5001',
        );
    });
});
