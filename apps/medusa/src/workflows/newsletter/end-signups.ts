import type { MedusaContainer } from '@medusajs/framework/types';
import { LinkKind } from '@minomarkt/shared/values/people';
import { SignupState } from '@minomarkt/shared/values/requests';

import { BrevoResult } from '~/lib/brevo/answers';
import { mayAskBrevo, openBrevo } from '~/lib/brevo/client';
import { SmallLock, underSmallLock } from '~/lib/locks';
import { personKeys } from '~/lib/person-key';
import { peopleOf } from '~/modules/people/people-of';
import type { PeopleService } from '~/modules/people/service';

import { cancelled, OPEN_STATES } from './states.ts';

export type WhoseSignups =
    | { readonly email_key: string }
    | { readonly id: string }
    | { readonly request_id: string };

async function perAddress(
    scope: MedusaContainer,
    whose: WhoseSignups,
    work: (wanted: { email_key: string } & WhoseSignups) => Promise<void>,
): Promise<void> {
    const signups = await peopleOf(scope).listNewsletterSignups(whose, {
        select: ['email_key'],
    });
    for (const emailKey of new Set(signups.map((row) => row.email_key))) {
        await underSmallLock(scope, SmallLock.newsletter(emailKey), () =>
            work({ ...whose, email_key: emailKey }),
        );
    }
}

export function cancelSignups(
    scope: MedusaContainer,
    whose: WhoseSignups,
): Promise<void> {
    const people = peopleOf(scope);
    const states =
        'email_key' in whose
            ? [...OPEN_STATES, SignupState.Accepted]
            : [...OPEN_STATES];
    return perAddress(scope, whose, async (wanted) => {
        const open = await people.listNewsletterSignups({
            ...wanted,
            state: states,
        });
        for (const signup of open) {
            const { next_attempt_at, state } = cancelled(signup);
            await people.updateNewsletterSignups({
                id: signup.id,
                next_attempt_at,
                state,
            });
        }
    });
}

async function removeLinks(
    people: PeopleService,
    signupIds: string[],
): Promise<void> {
    const links = await people.listOneTimeLinks(
        { kind: LinkKind.Newsletter, subject: signupIds },
        { select: ['id'] },
    );
    await people.deleteOneTimeLinks(links.map(({ id }) => id));
}

export function forgetSignups(
    scope: MedusaContainer,
    whose: WhoseSignups,
): Promise<void> {
    const people = peopleOf(scope);
    return perAddress(scope, whose, async (wanted) => {
        const signups = await people.listNewsletterSignups(wanted);
        for (const signup of signups) {
            const { next_attempt_at, state } = cancelled(signup);
            await people.updateNewsletterSignups({
                contact: null,
                id: signup.id,
                next_attempt_at,
                state,
            });
        }
        await removeLinks(
            people,
            signups.map(({ id }) => id),
        );
    });
}

export function eraseSignups(
    scope: MedusaContainer,
    whose: WhoseSignups,
): Promise<void> {
    const people = peopleOf(scope);
    return perAddress(scope, whose, async (wanted) => {
        const signups = await people.listNewsletterSignups(wanted, {
            select: ['id'],
        });
        const ids = signups.map(({ id }) => id);
        await removeLinks(people, ids);
        await people.deleteNewsletterSignups(ids);
    });
}

export interface ForgottenContact {
    readonly isForgotten: boolean;
    readonly status: number | null;
}

export async function forgetContact(
    scope: MedusaContainer,
    email: string,
): Promise<ForgottenContact> {
    const { emailKey } = personKeys({ email });
    if (emailKey === undefined) {
        return { isForgotten: true, status: null };
    }
    await forgetSignups(scope, { email_key: emailKey });
    if (!mayAskBrevo()) {
        return { isForgotten: true, status: null };
    }
    const brevo = await openBrevo();
    if (brevo === null) {
        return { isForgotten: false, status: null };
    }
    const { result, status } = await brevo.forget(email.trim().toLowerCase());
    return { isForgotten: result === BrevoResult.Accepted, status };
}
