import type { MedusaContainer } from '@medusajs/framework/types';
import { captureError } from '@minomarkt/observability/logger';
import { expect, it, vi } from 'vitest';

import { sendMovedNewsletter } from '~/workflows/newsletter/move-newsletter';

const { sendOutsideCopy, sendSignup } = vi.hoisted(() => ({
    sendOutsideCopy: vi.fn(),
    sendSignup: vi.fn(),
}));

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/environment', () => ({
    readEnvironment: () => ({
        PERSON_KEY: 'invented-key-with-enough-characters',
    }),
}));
vi.mock('~/integrations/brevo', () => ({
    default: {},
    optOutSubject: ({ customerId }: { customerId: string }) => customerId,
}));
vi.mock('~/lib/outside-copy', () => ({ sendOutsideCopy }));
vi.mock('~/modules/people/people-of', () => ({
    peopleOf: () => ({
        listNewsletterSignups: async () => [{ id: 'signup_1' }],
        updateNewsletterSignups: vi.fn(),
    }),
}));
vi.mock('~/workflows/newsletter/send-signup', () => ({
    sendSignup: () => ({ run: sendSignup }),
}));

it('reports what moves later without an address, and does the rest', async () => {
    const fault = new Error('no table');
    sendOutsideCopy.mockRejectedValue(fault);
    await sendMovedNewsletter({} as MedusaContainer, {
        customerId: 'cus_1',
        newEmail: 'new@example.test',
        oldEmail: 'old@example.test',
    });
    expect(sendSignup).toHaveBeenCalledOnce();
    expect(captureError).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ cause: fault }),
        { fields: { customer: 'cus_1' }, tag: 'newsletter' },
    );
    expect(JSON.stringify(vi.mocked(captureError).mock.calls)).not.toContain(
        '@example.test',
    );
});
