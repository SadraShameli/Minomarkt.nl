import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import { matching } from '@minomarkt/medusa/tests/matching';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { SignupState } from '@minomarkt/shared/values/requests';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BrevoResult } from '~/lib/brevo/answers';
import { PEOPLE_MODULE } from '~/modules/people/index';
import {
    alertAboutOptOut,
    keepOptOutAddress,
    sendOptOut,
} from '~/workflows/newsletter/send-opt-out';
import { setNewsletter } from '~/workflows/newsletter/set-newsletter';

const { raiseAlert, removeFromList, sendOutsideCopy } = vi.hoisted(() => ({
    raiseAlert: vi.fn(),
    removeFromList: vi.fn(),
    sendOutsideCopy: vi.fn(),
}));

vi.mock('~/environment', () => ({
    readEnvironment: () => ({
        PERSON_KEY: 'invented-key-with-enough-characters',
    }),
}));
vi.mock('~/lib/brevo/client', () => ({
    openBrevo: async () => ({ removeFromList }),
}));
vi.mock('~/lib/locks', () => ({
    SmallLock: { newsletter: (key: string) => `newsletter:${key}` },
    underSmallLock: (_scope: unknown, _lock: string, work: () => unknown) =>
        work(),
}));
vi.mock('~/outside-copies/brevo', () => ({
    default: {},
    optOutSubject: ({ customerId }: { customerId: string }) => customerId,
}));
vi.mock('~/lib/outside-copy', () => ({ sendOutsideCopy }));
vi.mock('~/workflows/newsletter/send-signup', () => ({
    sendSignup: vi.fn(),
}));
vi.mock('~/api/limits/count', () => ({ isReached: vi.fn() }));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlertAlone: () => ({ run: raiseAlert }),
}));

interface Signup {
    contact: string | null;
    email_key: string;
    id: string;
    request_id: string | null;
    state: SignupState;
}

const EMAIL = 'noor@example.test';
const ADDRESS = { email: EMAIL, emailKey: 'invented_key' };
const NO_ANSWER = { result: BrevoResult.TryAgain, status: null };

let signups: Signup[];
let hasConsent: boolean;
let scope: MedusaContainer;

const people = {
    createNewsletterSignups: async (values: Omit<Signup, 'id'>) => {
        const made = {
            ...values,
            id: `signup_${signups.length}`,
            request_id: null,
        };
        signups.push(made);
        return made;
    },
    listCustomerProfiles: async (wanted: { newsletter_consent?: boolean }) =>
        wanted.newsletter_consent === undefined ||
        wanted.newsletter_consent === hasConsent
            ? [{ id: 'cusprof_1' }]
            : [],
    listNewsletterSignups: async ({
        email_key: key,
        id,
        state,
    }: Partial<Omit<Signup, 'state'>> & {
        state?: SignupState | SignupState[];
    }) =>
        signups.filter(
            (row) =>
                (id === undefined || row.id === id) &&
                (key === undefined || row.email_key === key) &&
                (state === undefined || [state].flat().includes(row.state)),
        ),
    updateCustomerProfiles: async (values: { newsletter_consent: boolean }) => {
        hasConsent = values.newsletter_consent;
    },
    updateNewsletterSignups: async ({ id, ...values }: Partial<Signup>) => {
        signups = signups.map((row) =>
            row.id === id ? { ...row, ...values } : row,
        );
    },
};

async function optOut() {
    return {
        customerId: 'cus_1',
        signupId: await keepOptOutAddress(scope, ADDRESS),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    signups = [];
    hasConsent = true;
    scope = createMedusaContainer();
    scope.register(PEOPLE_MODULE, asValue(people));
    scope.register(
        Modules.CUSTOMER,
        asValue({
            listCustomers: async () => [{ id: 'cus_1' }],
            retrieveCustomer: async () => ({ email: EMAIL }),
        }),
    );
});

describe('switching the newsletter off', () => {
    it('is off in the shop before Brevo is asked', async () => {
        const seen: boolean[] = [];
        sendOutsideCopy.mockImplementation(async () => {
            seen.push(hasConsent);
        });
        const { result } = await setNewsletter(scope).run({
            input: { customerId: 'cus_1', on: false },
        });
        expect(result).toBeNull();
        expect(seen).toEqual([false]);
        expect(signups).toEqual([
            expect.objectContaining({
                contact: EMAIL,
                state: SignupState.Cancelled,
            }),
        ]);
    });

    it('keeps the address while Brevo gives no answer', async () => {
        hasConsent = false;
        removeFromList.mockResolvedValue(NO_ANSWER);
        await expect(sendOptOut(scope, await optOut())).rejects.toThrow(
            'Brevo did not take the opt-out',
        );
        expect(signups[0]?.contact).toBe(EMAIL);
    });

    it('keeps the address while the shop goes on trying', async () => {
        hasConsent = false;
        await alertAboutOptOut(scope, await optOut(), false);
        expect(raiseAlert).toHaveBeenCalledExactlyOnceWith({
            input: matching(
                expect.objectContaining({
                    values: { customerId: 'cus_1', email: EMAIL, isGivenUp: false },
                }),
            ),
        });
        expect(signups[0]?.contact).toBe(EMAIL);
    });

    it('asks staff to do it at Brevo, once', async () => {
        hasConsent = false;
        const asked = await optOut();
        await alertAboutOptOut(scope, asked, true);
        await alertAboutOptOut(scope, asked, true);
        expect(raiseAlert).toHaveBeenCalledExactlyOnceWith({
            input: matching(
                expect.objectContaining({
                    kind: AlertKind.OptOutFailed,
                    values: { customerId: 'cus_1', email: EMAIL, isGivenUp: true },
                }),
            ),
        });
        expect(signups[0]?.contact).toBeNull();
    });
});
