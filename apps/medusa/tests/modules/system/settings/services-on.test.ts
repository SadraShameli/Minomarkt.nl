import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    isAddressSearchOn,
    isSmsOn,
    readConfirmationWays,
} from '~/modules/system/settings/services-on';

const calls = vi.hoisted(() => ({ readKey: vi.fn(), readSettings: vi.fn() }));

vi.mock('~/modules/system/settings/read', () => calls);

const SET = { ok: true, value: 'invented' };
const MISSING = { ok: false, reason: 'missing' };
const UNREADABLE = { ok: false, reason: 'unreadable' };

beforeEach(() => {
    vi.resetAllMocks();
    calls.readSettings.mockResolvedValue({ smsEnabled: true });
});

describe('SMS', () => {
    it.each([
        ['with a key', SET, true],
        ['without a key', MISSING, false],
        [
            'with a key that cannot be read, so its alert is seen',
            UNREADABLE,
            true,
        ],
    ])('%s', async (_, key, isOn) => {
        calls.readKey.mockResolvedValue(key);
        expect(await isSmsOn()).toBe(isOn);
        expect(calls.readKey).toHaveBeenCalledWith('keys', 'birdKey');
    });

    it('is off when the owner switched it off', async () => {
        calls.readSettings.mockResolvedValue({ smsEnabled: false });
        calls.readKey.mockResolvedValue(SET);
        expect(await isSmsOn()).toBe(false);
    });
});

describe('the confirmation of an order', () => {
    it('also goes out as the short mail', async () => {
        calls.readKey.mockResolvedValue(MISSING);
        calls.readSettings.mockResolvedValue({
            kinds: { order_confirmed: false, order_received_short: true },
            smsEnabled: false,
        });
        expect((await readConfirmationWays()).confirmsByMail).toBe(true);
    });

    it.each([
        [true, true, SET, { confirmsByMail: true, confirmsBySms: true }],
        [true, true, MISSING, { confirmsByMail: true, confirmsBySms: false }],
        [false, false, SET, { confirmsByMail: false, confirmsBySms: false }],
    ])('mail %s, SMS %s', async (mail, sms, key, ways) => {
        calls.readKey.mockResolvedValue(key);
        calls.readSettings.mockResolvedValue({
            kinds: {
                order_confirmed: mail,
                order_confirmed_sms: sms,
                order_received_short: false,
            },
            smsEnabled: true,
        });
        expect(await readConfirmationWays()).toEqual(ways);
    });
});

describe('the address search', () => {
    it.each([
        ['both halves', SET, SET, true],
        ['only the key', SET, MISSING, false],
        ['only the secret', MISSING, SET, false],
        ['nothing', MISSING, MISSING, false],
    ])('with %s', async (_, key, secret, isOn) => {
        calls.readKey.mockImplementation(
            async (_group: string, name: string) =>
                name === 'postcodeKey' ? key : secret,
        );
        expect(await isAddressSearchOn()).toBe(isOn);
    });
});
