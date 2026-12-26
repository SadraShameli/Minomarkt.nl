import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { SignupState } from '@minomarkt/shared/values/requests';
import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';
import { addMinutes } from 'date-fns';

import { describeError } from '../../lib/describe-error.ts';
import { sendOutsideCopy } from '../../lib/outside-copy.ts';
import { personKeys } from '../../lib/person-key.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import brevo, { optOutSubject } from '../../outside-copies/brevo.ts';
import { saveConsent } from './account-consent.ts';
import { cancelSignups } from './end-signups.ts';
import { keepOptOutAddress } from './send-opt-out.ts';
import { sendSignup } from './send-signup.ts';
import { saveSignup } from './set-newsletter.ts';

const MINUTES_FOR_THE_CHANGE = 5;

export interface NewsletterMove {
    readonly customerId: string;
    readonly newEmail: string;
    readonly oldEmail: string;
}

interface MoveUndo {
    readonly consent: {
        readonly id: string;
        readonly newsletter_consent: boolean;
        readonly newsletter_consent_at: Date | null;
        readonly newsletter_consent_text: string | null;
    };
    signupId: string | null;
}

function peopleOf(scope: MedusaContainer): PeopleService {
    return scope.resolve<PeopleService>(PEOPLE_MODULE);
}

function addressOf(email: string) {
    const { emailKey } = personKeys({ email });
    if (emailKey === undefined) {
        throw new Error('The newsletter moves between two addresses');
    }
    return { email, emailKey };
}

async function putNewsletterBack(
    scope: MedusaContainer,
    { consent, signupId }: MoveUndo,
): Promise<void> {
    if (signupId !== null) {
        await cancelSignups(scope, { id: signupId });
    }
    const { newsletter_consent_at: at } = consent;
    await peopleOf(scope).updateCustomerProfiles({
        ...consent,
        newsletter_consent_at: at && new Date(at),
    });
}

export const moveNewsletter = createStep(
    'move-newsletter-to-address',
    async (
        { customerId, newEmail, oldEmail }: NewsletterMove,
        { container },
    ) => {
        const [profile] = await peopleOf(container).listCustomerProfiles(
            { customer_id: customerId, newsletter_consent: true },
            { take: 1 },
        );
        if (!profile) {
            return new StepResponse(undefined, null);
        }
        const from = addressOf(oldEmail);
        const undo: MoveUndo = {
            consent: {
                id: profile.id,
                newsletter_consent: profile.newsletter_consent,
                newsletter_consent_at: profile.newsletter_consent_at,
                newsletter_consent_text: profile.newsletter_consent_text,
            },
            signupId: null,
        };
        const later = addMinutes(new Date(), MINUTES_FOR_THE_CHANGE);
        try {
            await saveConsent(container, customerId, null);
            await cancelSignups(container, { email_key: from.emailKey });
            const optOutId = await keepOptOutAddress(container, from);
            await container
                .resolve<SystemService>(SYSTEM_MODULE)
                .addOutsideCopies({
                    nextAttemptAt: later,
                    service: OutsideCopyService.Brevo,
                    subjects: [
                        optOutSubject({ customerId, signupId: optOutId }),
                    ],
                });
            undo.signupId = await saveSignup(
                container,
                addressOf(newEmail),
                later,
            );
        } catch (error) {
            await putNewsletterBack(container, undo);
            throw error;
        }
        return new StepResponse(undefined, undo);
    },
    async (undo, { container }) => {
        if (undo) {
            await putNewsletterBack(container, undo);
        }
    },
);

async function sendKeptOptOut(
    scope: MedusaContainer,
    { customerId, oldEmail }: NewsletterMove,
): Promise<void> {
    const [kept] = await peopleOf(scope).listNewsletterSignups(
        {
            contact: { $ne: null },
            email_key: addressOf(oldEmail).emailKey,
            request_id: null,
            state: SignupState.Cancelled,
        },
        { select: ['id'], take: 1 },
    );
    if (kept) {
        await sendOutsideCopy(
            scope,
            brevo,
            optOutSubject({ customerId, signupId: kept.id }),
        );
    }
}

async function sendKeptSignup(
    scope: MedusaContainer,
    { newEmail }: NewsletterMove,
): Promise<void> {
    const people = peopleOf(scope);
    const [kept] = await people.listNewsletterSignups(
        {
            email_key: addressOf(newEmail).emailKey,
            request_id: null,
            state: SignupState.Pending,
        },
        { select: ['id'], take: 1 },
    );
    if (kept) {
        await people.updateNewsletterSignups({
            id: kept.id,
            next_attempt_at: new Date(),
        });
        await sendSignup(scope).run({ input: { signupId: kept.id } });
    }
}

export async function sendMovedNewsletter(
    scope: MedusaContainer,
    move: NewsletterMove,
): Promise<void> {
    const results = await Promise.allSettled([
        sendKeptOptOut(scope, move),
        sendKeptSignup(scope, move),
    ]);
    for (const result of results) {
        if (result.status === 'rejected') {
            scope
                .resolve(ContainerRegistrationKeys.LOGGER)
                .error(
                    `The newsletter of ${move.customerId} moves later: ` +
                        describeError(result.reason),
                );
        }
    }
}
