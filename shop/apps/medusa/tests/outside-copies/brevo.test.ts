import type { MedusaContainer } from '@medusajs/framework/types';
import { subDays } from 'date-fns';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import brevo, {
    optOutSubject,
    pickupSubject,
} from '../../src/outside-copies/brevo.ts';

const { alertAboutOptOut, findPickupsToSend, sendOptOut } = vi.hoisted(() => ({
    alertAboutOptOut: vi.fn(),
    findPickupsToSend: vi.fn(async () => ['order_1']),
    sendOptOut: vi.fn(),
}));

vi.mock('../../src/workflows/newsletter/send-opt-out.ts', () => ({
    alertAboutOptOut,
    sendOptOut,
}));
vi.mock('../../src/workflows/newsletter/update-contact.ts', () => ({
    findPickupsToSend,
    updateContact: vi.fn(),
}));

const scope = {} as MedusaContainer;
const optOut = { customerId: 'cus_1', signupId: 'signup_1' };

beforeEach(() => {
    vi.clearAllMocks();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the copies for Brevo', () => {
    it('are tried again after 5, 10, 20 and 40 minutes, then every hour', () => {
        expect(brevo.waits).toEqual([
            { minutes: 5 },
            { minutes: 10 },
            { minutes: 20 },
            { minutes: 40 },
            { hours: 1 },
        ]);
    });

    it('are given up after 1 day for an opt-out and 7 for a pickup', () => {
        const ageOf = (subject: string) =>
            typeof brevo.maximumAge === 'function'
                ? brevo.maximumAge(subject)
                : brevo.maximumAge;
        expect(ageOf(optOutSubject(optOut))).toEqual({ days: 1 });
        expect(ageOf(pickupSubject('order_1'))).toEqual({ days: 7 });
    });

    it('look 7 days back for a lost pickup', async () => {
        const now = new Date('2027-01-09T12:00:00.000Z');
        vi.useFakeTimers({ now });
        expect(await brevo.findMissing?.(subDays(now, 3), scope)).toEqual([
            pickupSubject('order_1'),
        ]);
        expect(findPickupsToSend).toHaveBeenCalledWith(
            scope,
            subDays(now, 7),
        );
    });

    it('know the customer and the address of an opt-out', async () => {
        await brevo.send(scope, optOutSubject(optOut));
        expect(sendOptOut).toHaveBeenCalledWith(scope, optOut);
    });

    it('raise the alert only for an opt-out', async () => {
        await brevo.whenClosed?.(scope, pickupSubject('order_1'));
        expect(alertAboutOptOut).not.toHaveBeenCalled();
        await brevo.whenClosed?.(scope, optOutSubject(optOut));
        expect(alertAboutOptOut).toHaveBeenCalledWith(scope, optOut);
    });

    it('refuse work with another name', () => {
        expect(() => brevo.send(scope, 'other')).toThrow('no work');
    });
});
