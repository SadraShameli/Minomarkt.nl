import type { MedusaContainer } from '@medusajs/framework/types';
import { LinkKind } from '@minomarkt/shared/values/people';
import { SignupState } from '@minomarkt/shared/values/requests';

import { SmallLock, underSmallLock } from '../../lib/locks.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { cancelled, OPEN_STATES } from './states.ts';

export type WhoseSignups =
    | { readonly email_key: string }
    | { readonly id: string }
    | { readonly request_id: string };

function peopleOf(scope: MedusaContainer): PeopleService {
    return scope.resolve<PeopleService>(PEOPLE_MODULE);
}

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
