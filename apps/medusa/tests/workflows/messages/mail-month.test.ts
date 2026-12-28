import type { MedusaContainer } from '@medusajs/framework/types';
import { LimitName } from '@minomarkt/shared/limits';
import { MAIL_MONTHS, MailMonth } from '@minomarkt/shared/mail-month';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    findUsedUp,
    isMonthNearlyUsed,
    mailLimitAlert,
} from '~/workflows/messages/mail-month';

const listMessages = vi.fn();
const scope = {
    resolve: () => ({ listMessages }),
} as unknown as MedusaContainer;

function used(mails: Readonly<Partial<Record<MessageKind, number>>>): void {
    listMessages.mockResolvedValue(
        Object.entries(mails).flatMap(([kind, number]) =>
            Array.from({ length: number }, () => ({ kind })),
        ),
    );
}

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-09T12:00:00Z') });
    used({});
});

afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
});

describe('the room for a mail', () => {
    it('counts the mails of 31 days that Lettermint took or will get', async () => {
        await findUsedUp(scope, MessageKind.SignInLink);
        expect(listMessages).toHaveBeenCalledExactlyOnceWith(
            {
                $or: [
                    { state: ['open', 'sending'] },
                    { service_number: { $ne: null } },
                ],
                channel: 'email',
                created_at: { $gte: new Date('2026-12-09T12:00:00Z') },
            },
            { select: ['kind'], take: null },
        );
    });

    it('ends with its own part, and leaves the other parts alone', async () => {
        used({ sign_in_link_new: 40, shop_form_new: 19 });
        expect(await findUsedUp(scope, MessageKind.FormReceipt)).toBeNull();
        used({ sign_in_link_new: 40, shop_form_new: 20 });
        expect(await findUsedUp(scope, MessageKind.FormReceipt)).toBe(
            MailMonth.Strangers,
        );
        expect(await findUsedUp(scope, MessageKind.SignInLink)).toBeNull();
    });

    it('ends for everything but orders when the month is nearly used', async () => {
        used({ order_confirmed: MAIL_MONTHS[MailMonth.All] });
        expect(await findUsedUp(scope, MessageKind.SignInLink)).toBe(
            MailMonth.All,
        );
        expect(await findUsedUp(scope, MessageKind.ShopTechnical)).toBe(
            MailMonth.All,
        );
    });

    it('never ends for what somebody must know about their account', async () => {
        used({ password_changed: MAIL_MONTHS[MailMonth.All] });
        for (const kind of [
            MessageKind.EmailChanged,
            MessageKind.PasswordChanged,
            MessageKind.PrivacyCopyReady,
            MessageKind.PrivacyErased,
        ]) {
            expect(await findUsedUp(scope, kind)).toBeNull();
        }
        expect(await findUsedUp(scope, MessageKind.PasswordReset)).toBe(
            MailMonth.Accounts,
        );
    });

    it('ends for a request for a review before the month is used', async () => {
        used({ review_request: MAIL_MONTHS[MailMonth.Reviews] });
        expect(await findUsedUp(scope, MessageKind.ReviewRequest)).toBe(
            MailMonth.Reviews,
        );
    });

    it('never ends for an order', async () => {
        used({ order_confirmed: 1000 });
        for (const kind of [
            MessageKind.OrderConfirmed,
            MessageKind.ShopOrderNew,
        ]) {
            expect(await findUsedUp(scope, kind)).toBeNull();
        }
    });
});

it('is nearly used from 240 mails', async () => {
    used({ order_confirmed: 239 });
    expect(await isMonthNearlyUsed(scope)).toBe(false);
    used({ order_confirmed: 239, sign_in_link: 1 });
    expect(await isMonthNearlyUsed(scope)).toBe(true);
});

describe('the alert', () => {
    it.each([
        [LimitName.AccountMailTotal, '2027-01-09'],
        [MailMonth.All, '2027-01'],
        [MailMonth.Accounts, '2027-01'],
    ])('about %s comes once in %s', (limit, period) => {
        expect(mailLimitAlert(limit)).toEqual({
            kind: 'mail_limit_reached',
            subject: { id: `${limit}:${period}`, type: 'limit' },
            values: { limit },
        });
    });
});
