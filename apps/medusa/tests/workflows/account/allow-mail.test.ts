import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer } from '@medusajs/framework/utils';
import {
    createWorkflow,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { LimitName } from '@minomarkt/shared/limits';
import { MAIL_MONTHS, MailMonth } from '@minomarkt/shared/mail-month';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SYSTEM_MODULE } from '~/modules/system/index';
import {
    countAccountMail,
    mayMailNewAddress,
    requireRoomForMail,
} from '~/workflows/account/allow-mail';

const calls = vi.hoisted(() => ({
    answerWithoutCounter: vi.fn(),
    captureError: vi.fn(),
    countAttempt: vi.fn(),
    giveBackAttempt: vi.fn(),
    isReached: vi.fn(),
    listMessages: vi.fn(),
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

const scope = { resolve: () => calls } as unknown as MedusaContainer;
const ROOM = { allowed: true, waitSeconds: 0 };
const FULL = { allowed: false, waitSeconds: 60 };

const countOne = createWorkflow('test-count-account-mail', () => {
    countAccountMail(MessageKind.EmailConfirm);
    return new WorkflowResponse(null);
});

const VISITOR = '192.0.2.1';

const ask = () => requireRoomForMail(scope, MessageKind.SignInLink, VISITOR);
const askNew = () => mayMailNewAddress(scope, VISITOR);

function alertOf(limit: LimitName | MailMonth, period = '2027-01-09') {
    return {
        input: {
            kind: 'mail_limit_reached',
            subject: { id: `${limit}:${period}`, type: 'limit' },
            values: { limit },
        },
    };
}

function used(kind: MessageKind, number: number): void {
    calls.listMessages.mockResolvedValue(
        Array.from({ length: number }, () => ({ kind })),
    );
}

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-09T12:00:00Z') });
    calls.countAttempt.mockResolvedValue(ROOM);
    calls.isReached.mockResolvedValue(ROOM);
    calls.listMessages.mockResolvedValue([]);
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
            new Error('The limit account_mail_total is reached'),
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
            VISITOR,
        );
        expect(calls.raise).not.toHaveBeenCalled();
    });
});

describe('the mails for accounts of one month', () => {
    it('are refused when they are used up, without counting the day', async () => {
        used(MessageKind.SignInLink, MAIL_MONTHS[MailMonth.Accounts]);
        await expect(ask()).rejects.toMatchObject({
            code: 'shop:mail_limit',
            message: '{"period":"month"}',
        });
        expect(calls.isReached).not.toHaveBeenCalled();
        expect(calls.raise).toHaveBeenCalledExactlyOnceWith(
            alertOf(MailMonth.Accounts, '2027-01'),
        );
    });

    it('are told before a limit of the day', async () => {
        used(MessageKind.SignInLink, MAIL_MONTHS[MailMonth.Accounts]);
        calls.countAttempt.mockResolvedValue(FULL);
        calls.isReached.mockResolvedValue(FULL);
        await expect(ask()).rejects.toMatchObject({
            code: 'shop:mail_limit',
            message: '{"period":"month"}',
        });
        expect(calls.countAttempt).not.toHaveBeenCalled();
    });

    it.each([
        ['month', MAIL_MONTHS[MailMonth.Accounts]],
        ['day', 0],
    ])(
        'say %s when a mail inside the account finds no room',
        async (period, number) => {
            used(MessageKind.EmailConfirm, number);
            calls.countAttempt.mockResolvedValue(FULL);
            const container = createMedusaContainer();
            container.register(SYSTEM_MODULE, asValue(calls));
            await expect(countOne(container).run()).rejects.toMatchObject({
                code: 'shop:mail_limit',
                message: JSON.stringify({ period }),
            });
        },
    );

    it('stay when strangers used up theirs', async () => {
        used(MessageKind.SignInLinkNew, MAIL_MONTHS[MailMonth.Strangers]);
        await expect(ask()).resolves.toBeUndefined();
        expect(await askNew()).toBe(false);
        expect(calls.countAttempt).toHaveBeenCalledExactlyOnceWith(
            LimitName.MagicLinkIpDay,
            VISITOR,
        );
        expect(calls.raise).toHaveBeenCalledExactlyOnceWith(
            alertOf(MailMonth.Strangers, '2027-01'),
        );
    });
});
