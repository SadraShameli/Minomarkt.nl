import type { MedusaContainer } from '@medusajs/framework/types';
import { LimitName } from '@minomarkt/shared/limits';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    mayMailNewAddress,
    requireRoomForMail,
} from '~/workflows/account/allow-mail';

const calls = vi.hoisted(() => ({
    captureError: vi.fn(),
    countAttempt: vi.fn(),
    giveBackAttempt: vi.fn(),
    isReached: vi.fn(),
    raise: vi.fn(),
}));

vi.mock('@minomarkt/observability/logger', () => ({
    captureError: calls.captureError,
}));
vi.mock('~/api/limits/count', () => calls);
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: () => Promise.resolve({ kinds: { sign_in_link: true } }),
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlertAlone: () => ({ run: calls.raise }),
}));

const scope = {} as MedusaContainer;
const ROOM = { allowed: true, waitSeconds: 0 };
const FULL = { allowed: false, waitSeconds: 60 };

const ask = () => requireRoomForMail(scope, MessageKind.SignInLink);
const askNew = () => mayMailNewAddress(scope, '192.0.2.1');

function alertOf(limit: LimitName) {
    return {
        input: {
            kind: 'mail_limit_reached',
            subject: { id: `${limit}:2027-01-09`, type: 'limit' },
            values: { limit },
        },
    };
}

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-09T12:00:00Z') });
    calls.countAttempt.mockResolvedValue(ROOM);
    calls.isReached.mockResolvedValue(ROOM);
    calls.raise.mockResolvedValue({ result: { ids: ['msg_1'] } });
});

afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
});

describe('the mails for accounts of one day', () => {
    it('tell nobody while there is room', async () => {
        await ask();
        expect(await askNew()).toBe(true);
        expect(calls.raise).not.toHaveBeenCalled();
    });

    it('tell the shop once, and Sentry without an address', async () => {
        calls.isReached.mockResolvedValue(FULL);
        await expect(ask()).rejects.toMatchObject({ code: 'shop:mail_limit' });
        calls.raise.mockResolvedValue({ result: { ids: [] } });
        await expect(ask()).rejects.toMatchObject({ code: 'shop:mail_limit' });
        const alert = alertOf(LimitName.AccountMailTotal);
        expect(calls.raise.mock.calls).toEqual([[alert], [alert]]);
        expect(calls.captureError).toHaveBeenCalledExactlyOnceWith(
            new Error('The limit account_mail_total of a day is reached'),
        );
    });

    it('are refused as well when the alert fails', async () => {
        const fault = new Error('no database');
        calls.isReached.mockResolvedValue(FULL);
        calls.raise.mockRejectedValue(fault);
        await expect(ask()).rejects.toMatchObject({ code: 'shop:mail_limit' });
        expect(calls.captureError).toHaveBeenCalledExactlyOnceWith(fault);
    });

    it('raise no alert when only the counter is gone', async () => {
        calls.isReached.mockResolvedValue({ ...FULL, isUncounted: true });
        await expect(ask()).rejects.toMatchObject({ code: 'shop:mail_limit' });
        expect(calls.raise).not.toHaveBeenCalled();
    });
});

describe('the mails to new addresses of one day', () => {
    it('tell the shop when all are used', async () => {
        calls.countAttempt.mockImplementation((name: LimitName) =>
            Promise.resolve(
                name === LimitName.NewAddressMailTotal ? FULL : ROOM,
            ),
        );
        expect(await askNew()).toBe(false);
        expect(calls.raise).toHaveBeenCalledExactlyOnceWith(
            alertOf(LimitName.NewAddressMailTotal),
        );
    });

    it('say nothing when one visitor used theirs', async () => {
        calls.countAttempt.mockResolvedValue(FULL);
        expect(await askNew()).toBe(false);
        expect(calls.countAttempt).toHaveBeenCalledExactlyOnceWith(
            LimitName.NewAddressMailIp,
            '192.0.2.1',
        );
        expect(calls.raise).not.toHaveBeenCalled();
    });
});
