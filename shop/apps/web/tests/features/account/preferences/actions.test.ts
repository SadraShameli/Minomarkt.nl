import { ProblemCode } from '@minomarkt/shared/problems';
import { NewsletterChange } from '@minomarkt/shared/shapes/account';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { submitPreferences } from '~/features/account/preferences/actions';

const shop = vi.hoisted(() => ({
    readAccount: vi.fn(),
    saveMessages: vi.fn(),
    savePickupTime: vi.fn(),
}));

vi.mock('~/server/shop', () => shop);

const MESSAGES = { newsletter: true, reminder: true, reviewRequest: true };
const SIGNED_OUT = { code: ProblemCode.NotAllowed, values: {} };

beforeEach(() => {
    vi.resetAllMocks();
    shop.readAccount.mockResolvedValue({
        customerId: 'cus_1',
        messages: MESSAGES,
        pickupTime: null,
    });
    shop.savePickupTime.mockImplementation(
        async (input: { time: string | null }) => input,
    );
    shop.saveMessages.mockImplementation(async (messages: unknown) => ({
        messages,
        newsletterChange: null,
    }));
});

describe('saving the preferences', () => {
    it('keeps a newsletter that was confirmed while the page was open', async () => {
        await submitPreferences({
            changes: { reminder: false },
            owner: 'cus_1',
        });
        expect(shop.saveMessages).toHaveBeenCalledWith({
            ...MESSAGES,
            reminder: false,
        });
        expect(shop.savePickupTime).not.toHaveBeenCalled();
    });

    it('saves only the time when only the time changed', async () => {
        expect(
            await submitPreferences({
                changes: { pickupTime: '18:00' },
                owner: 'cus_1',
            }),
        ).toEqual({
            newsletterChange: null,
            result: 'done',
            saved: { ...MESSAGES, pickupTime: '18:00' },
        });
        expect(shop.saveMessages).not.toHaveBeenCalled();
    });

    it('takes the preferred time away', async () => {
        await submitPreferences({
            changes: { pickupTime: null },
            owner: 'cus_1',
        });
        expect(shop.savePickupTime).toHaveBeenCalledWith({ time: null });
    });

    it.each(Object.values(NewsletterChange))(
        'passes on the answer "%s" of the newsletter',
        async (newsletterChange) => {
            shop.saveMessages.mockResolvedValue({
                messages: { ...MESSAGES, newsletter: false },
                newsletterChange,
            });
            expect(
                await submitPreferences({
                    changes: { newsletter: true },
                    owner: 'cus_1',
                }),
            ).toMatchObject({ newsletterChange, saved: { newsletter: false } });
        },
    );

    it('saves nothing for another customer', async () => {
        expect(
            await submitPreferences({
                changes: { pickupTime: '18:00', reminder: false },
                owner: 'cus_2',
            }),
        ).toEqual({ result: 'other-customer' });
        expect(shop.saveMessages).not.toHaveBeenCalled();
        expect(shop.savePickupTime).not.toHaveBeenCalled();
    });

    it('tells that the session has ended', async () => {
        const sent = { changes: { reminder: false }, owner: 'cus_1' };
        shop.saveMessages.mockResolvedValue(SIGNED_OUT);
        expect(await submitPreferences(sent)).toEqual({ result: 'signed-out' });
        shop.readAccount.mockResolvedValue(SIGNED_OUT);
        expect(await submitPreferences(sent)).toEqual({ result: 'signed-out' });
    });
});
