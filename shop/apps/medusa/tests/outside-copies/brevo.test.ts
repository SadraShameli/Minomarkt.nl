import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import brevo, {
    optOutSubject,
    pickupSubject,
} from '../../src/outside-copies/brevo.ts';

const { alertAboutOptOut, sendOptOut } = vi.hoisted(() => ({
    alertAboutOptOut: vi.fn(),
    sendOptOut: vi.fn(),
}));

vi.mock('../../src/workflows/newsletter/send-opt-out.ts', () => ({
    alertAboutOptOut,
    sendOptOut,
}));
vi.mock('../../src/workflows/newsletter/update-contact.ts', () => ({
    findPickupsToSend: async () => ['order_1'],
    updateContact: vi.fn(),
}));

const scope = {} as MedusaContainer;
const optOut = { customerId: 'cus_1', signupId: 'signup_1' };

beforeEach(() => {
    vi.clearAllMocks();
});

describe('the copies for Brevo', () => {
    it('are tried again after 5, 10, 20 and 40 minutes, then every hour, for 7 days', () => {
        expect(brevo.waits).toEqual([
            { minutes: 5 },
            { minutes: 10 },
            { minutes: 20 },
            { minutes: 40 },
            { hours: 1 },
        ]);
        expect(brevo.maximumAge).toEqual({ days: 7 });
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
