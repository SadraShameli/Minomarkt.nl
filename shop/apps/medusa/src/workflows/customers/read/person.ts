import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { PersonForStaff } from '@minomarkt/shared/shapes/people';
import { ActorKind, SignInWay } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';

import { personKeys } from '../../../lib/person-key.ts';
import { throwProblem } from '../../../lib/problem.ts';
import { OLD_PASSWORD_PROVIDER } from '../../../modules/old-password/service.ts';
import { PEOPLE_MODULE } from '../../../modules/people/index.ts';
import type { PeopleService } from '../../../modules/people/service.ts';
import { POINTS_MODULE } from '../../../modules/points/index.ts';
import type { PointsService } from '../../../modules/points/service.ts';
import { SIGN_IN_LINK_PROVIDER } from '../../../modules/sign-in-link/service.ts';
import { readSettings } from '../../../modules/system/settings/read.ts';
import { toFoundPerson } from './find-people.ts';
import { readPersonRow } from './person-rows.ts';

const WAY_OF_PROVIDER: ReadonlyMap<string, SignInWay> = new Map([
    ['emailpass', SignInWay.Password],
    [OLD_PASSWORD_PROVIDER, SignInWay.Password],
    [SIGN_IN_LINK_PROVIDER, SignInWay.Link],
    ['google', SignInWay.Google],
]);

export interface PointsOfPerson {
    readonly expiryIsUnknown: boolean;
    readonly points: PersonForStaff['points'];
}

export type OpenedPerson = PersonForStaff &
    Pick<PointsOfPerson, 'expiryIsUnknown'>;

type AccountFacts = Pick<
    PersonForStaff,
    'emailConfirmed' | 'lastSignInAt' | 'signInWays'
>;

const NO_POINTS: PointsOfPerson = {
    expiryIsUnknown: false,
    points: { balance: 0, held: 0, nextExpiry: null, pending: 0 },
};

const NO_ACCOUNT: AccountFacts = {
    emailConfirmed: false,
    lastSignInAt: null,
    signInWays: [],
};

async function readNextExpiry(
    points: PointsService,
    customerId: string,
): Promise<PersonForStaff['points']['nextExpiry']> {
    const next = await points.nextExpiry(
        customerId,
        await readSettings(SettingGroup.Points),
    );
    return next && { day: dayOf(next.at), points: next.points };
}

export async function readPointsOfPerson(
    scope: MedusaContainer,
    customerId: string,
): Promise<PointsOfPerson> {
    const points = scope.resolve<PointsService>(POINTS_MODULE);
    const [{ balance, free, pending }, expiry] = await Promise.all([
        points.readBalance(customerId),
        readNextExpiry(points, customerId).catch((cause: unknown) => {
            captureException(
                new Error('The next expiry of points is unknown', { cause }),
            );
            return undefined;
        }),
    ]);
    return {
        expiryIsUnknown: expiry === undefined,
        points: {
            balance,
            held: balance - free,
            nextExpiry: expiry ?? null,
            pending,
        },
    };
}

async function readBlockedAddress(
    scope: MedusaContainer,
    email: string | null,
): Promise<PersonForStaff['blockedAddress']> {
    const { emailKey } = personKeys({ email });
    if (!emailKey) {
        return null;
    }
    const [block] = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listBlockedAddresses(
            { email_key: emailKey, released_by: null },
            { order: { time: 'DESC' }, take: 1 },
        );
    return block
        ? { at: block.time.toISOString(), reason: block.reason }
        : null;
}

async function readAccount(
    scope: MedusaContainer,
    customerId: string,
    email: string | null,
): Promise<AccountFacts> {
    const [identities, [profile]] = await Promise.all([
        scope
            .resolve(Modules.AUTH)
            .listAuthIdentities(
                { app_metadata: { customer_id: customerId } },
                { relations: ['provider_identities'] },
            ),
        scope
            .resolve<PeopleService>(PEOPLE_MODULE)
            .listCustomerProfiles({ customer_id: customerId }, { take: 1 }),
    ]);
    const ways = identities
        .flatMap(({ provider_identities: own }) => own ?? [])
        .flatMap(({ provider }) => WAY_OF_PROVIDER.get(provider) ?? []);
    return {
        emailConfirmed:
            email !== null &&
            profile?.confirmed_email?.toLowerCase() === email.toLowerCase(),
        lastSignInAt: profile?.last_sign_in_at?.toISOString() ?? null,
        signInWays: Object.values(SignInWay).filter((way) =>
            ways.includes(way),
        ),
    };
}

export async function readPerson(
    scope: MedusaContainer,
    personId: string,
): Promise<OpenedPerson> {
    const row = await readPersonRow(scope, personId);
    if (!row) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const person = toFoundPerson(row);
    const { contact, customerId, kind } = person;
    const accountId = kind === ActorKind.Customer ? customerId : null;
    const [points, blockedAddress, account] = await Promise.all([
        accountId === null ? NO_POINTS : readPointsOfPerson(scope, accountId),
        readBlockedAddress(scope, contact.email),
        accountId === null
            ? NO_ACCOUNT
            : readAccount(scope, accountId, contact.email),
    ]);
    return { ...person, ...points, ...account, blockedAddress };
}
