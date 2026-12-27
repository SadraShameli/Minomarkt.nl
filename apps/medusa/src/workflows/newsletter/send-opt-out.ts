import type { MedusaContainer } from '@medusajs/framework/types';
import { dayOf } from '@minomarkt/shared/dates';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { SignupState } from '@minomarkt/shared/values/requests';

import { BrevoResult } from '~/lib/brevo/answers';
import { mayAskBrevo, openBrevo } from '~/lib/brevo/client';
import { SmallLock, underSmallLock } from '~/lib/locks';
import type { SentCopy } from '~/lib/outside-copy';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';

import { raiseAlertAlone } from '../messages/raise-alert.ts';
import { findCustomers } from './account-consent.ts';
import { cancelled, started } from './states.ts';

export interface OptOut {
    readonly customerId: string;
    readonly signupId: string;
}

interface KeptAddress {
    readonly email: string;
    readonly emailKey: string;
}

function peopleOf(scope: MedusaContainer): PeopleService {
    return scope.resolve<PeopleService>(PEOPLE_MODULE);
}

export function keepOptOutAddress(
    scope: MedusaContainer,
    { email, emailKey }: KeptAddress,
): Promise<string> {
    const people = peopleOf(scope);
    return underSmallLock(scope, SmallLock.newsletter(emailKey), async () => {
        const values = {
            ...cancelled(started(new Date())),
            contact: email,
            email_key: emailKey,
        };
        const [earlier] = await people.listNewsletterSignups(
            { email_key: emailKey, request_id: null },
            { select: ['id'], take: 1 },
        );
        if (earlier) {
            await people.updateNewsletterSignups({
                ...values,
                id: earlier.id,
            });
            return earlier.id;
        }
        const { id } = await people.createNewsletterSignups(values);
        return id;
    });
}

async function readAddress(
    scope: MedusaContainer,
    signupId: string,
): Promise<KeptAddress | null> {
    const [signup] = await peopleOf(scope).listNewsletterSignups(
        { id: signupId },
        { take: 1 },
    );
    return signup?.contact && signup.state === SignupState.Cancelled
        ? { email: signup.contact, emailKey: signup.email_key }
        : null;
}

async function isWanted(
    scope: MedusaContainer,
    { email, emailKey }: KeptAddress,
): Promise<boolean> {
    const [signup] = await peopleOf(scope).listNewsletterSignups(
        { email_key: emailKey, state: SignupState.Accepted },
        { select: ['id'], take: 1 },
    );
    if (signup) {
        return true;
    }
    const customers = await findCustomers(scope, email);
    const [profile] =
        customers.length === 0
            ? []
            : await peopleOf(scope).listCustomerProfiles(
                  { customer_id: customers, newsletter_consent: true },
                  { select: ['id'], take: 1 },
              );
    return profile !== undefined;
}

async function forgetAddress(
    scope: MedusaContainer,
    signupId: string,
): Promise<void> {
    await peopleOf(scope).updateNewsletterSignups({
        contact: null,
        id: signupId,
    });
}

async function underAddress<Result>(
    scope: MedusaContainer,
    signupId: string,
    work: (email: string) => Promise<Result>,
): Promise<Result | null> {
    const found = await readAddress(scope, signupId);
    return found === null
        ? null
        : underSmallLock(
              scope,
              SmallLock.newsletter(found.emailKey),
              async () => {
                  const kept = await readAddress(scope, signupId);
                  return kept === null || (await isWanted(scope, kept))
                      ? null
                      : work(kept.email);
              },
          );
}

export function sendOptOut(
    scope: MedusaContainer,
    { signupId }: OptOut,
): Promise<SentCopy | null> {
    return underAddress(scope, signupId, async (email) => {
        if (!mayAskBrevo()) {
            await forgetAddress(scope, signupId);
            return null;
        }
        const brevo = await openBrevo();
        if (brevo === null) {
            throw new Error('Brevo has no key or list');
        }
        const { result, status } = await brevo.removeFromList(email);
        if (result !== BrevoResult.Accepted) {
            throw Object.assign(
                new Error('Brevo did not take the opt-out'),
                status === null ? {} : { status },
            );
        }
        await forgetAddress(scope, signupId);
        return { fingerprint: null };
    });
}

export async function alertAboutOptOut(
    scope: MedusaContainer,
    { customerId, signupId }: OptOut,
    isGivenUp: boolean,
): Promise<void> {
    await underAddress(scope, signupId, async (email) => {
        await raiseAlertAlone(scope).run({
            input: {
                kind: AlertKind.OptOutFailed,
                subject: {
                    event: `${signupId}:${dayOf(new Date())}`,
                    id: customerId,
                    type: 'customer',
                },
                values: { customerId, email, isGivenUp },
            },
        });
        if (isGivenUp) {
            await forgetAddress(scope, signupId);
        }
    });
}
