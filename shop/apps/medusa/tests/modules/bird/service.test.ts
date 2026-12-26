import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { keepMessage } from '../../../src/lib/kept-message.ts';
import { readSendFault } from '../../../src/lib/sending.ts';
import {
    getSmsStatus,
    postSms,
} from '../../../src/modules/bird/client.ts';
import {
    BirdService,
    readSmsState,
} from '../../../src/modules/bird/service.ts';
import { readKey } from '../../../src/modules/system/settings/read.ts';

vi.mock('../../../src/lib/kept-message.ts', () => ({ keepMessage: vi.fn() }));

vi.mock('../../../src/modules/bird/client.ts', () => ({
    getSmsStatus: vi.fn(),
    postSms: vi.fn(async () => 'sms_1'),
}));

vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readKey: vi.fn(),
    readSettings: async () => ({ birdSender: 'Winkel' }),
}));

const NUMBER = '+31612345678';
const SMS = {
    channel: 'sms',
    content: { text: 'Je bestelling is klaar.' },
    provider_data: { key: 'order:order_1:order_ready_sms', message: 'msg_1' },
    template: 'order_ready_sms',
    to: '06 12345678',
};

const service = new BirdService();

async function faultOf(work: Promise<unknown>) {
    return readSendFault(
        await work.then(
            () => null,
            (reason: unknown) => reason,
        ),
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('SHOP_MODE', 'live');
    vi.stubEnv('TEST_RECEIVERS', '');
    vi.mocked(readKey).mockResolvedValue({
        ok: true,
        value: 'bk_eu1_invented',
    });
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('sending', () => {
    it('cleans the number and adds the sender of the settings', async () => {
        expect(await service.send(SMS)).toEqual({ id: 'sms_1' });
        expect(postSms).toHaveBeenCalledWith('bk_eu1_invented', {
            from: 'Winkel',
            key: 'order:order_1:order_ready_sms',
            message: 'msg_1',
            text: 'Je bestelling is klaar.',
            to: NUMBER,
        });
    });

    it.each(['12', 'no number', '061234'])(
        'refuses the number %s',
        async (to) => {
            expect(await faultOf(service.send({ ...SMS, to }))).toMatchObject({
                isFinal: true,
                name: 'receiver_wrong',
            });
            expect(postSms).not.toHaveBeenCalled();
        },
    );

    it('waits for a key', async () => {
        vi.mocked(readKey).mockResolvedValue({ ok: false, reason: 'missing' });
        expect(await faultOf(service.send(SMS))).toMatchObject({
            name: 'key_missing',
        });
    });
});

describe('the modes', () => {
    it('keeps the SMS on the computer in local', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        expect(await service.send(SMS)).toEqual({});
        expect(keepMessage).toHaveBeenCalledWith('msg_1', {
            buttons: [],
            channel: 'sms',
            html: null,
            kind: 'order_ready_sms',
            receiver: NUMBER,
            subject: '',
            text: 'Je bestelling is klaar.',
        });
        expect(postSms).not.toHaveBeenCalled();
    });

    it('sends in test only to the numbers of the list', async () => {
        vi.stubEnv('SHOP_MODE', 'test');
        expect(await faultOf(service.send(SMS))).toMatchObject({
            name: 'held_back',
        });
        vi.stubEnv('TEST_RECEIVERS', NUMBER);
        expect(await service.send(SMS)).toEqual({ id: 'sms_1' });
    });
});

describe('the state of an SMS', () => {
    it.each([
        ['accepted', 'underway'],
        ['scheduled', 'underway'],
        ['sent', 'underway'],
        ['delivered', 'delivered'],
        ['undelivered', 'failed'],
        ['failed', 'failed'],
        ['rejected', 'failed'],
        ['expired', 'failed'],
        ['canceled', 'failed'],
    ] as const)('%s is %s', async (status, state) => {
        vi.mocked(getSmsStatus).mockResolvedValue(status);
        expect(await readSmsState('sms_1', NUMBER)).toBe(state);
    });

    it('is not asked in local', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        expect(await faultOf(readSmsState('sms_1', NUMBER))).toMatchObject({
            name: 'held_back',
        });
        expect(getSmsStatus).not.toHaveBeenCalled();
    });
});
