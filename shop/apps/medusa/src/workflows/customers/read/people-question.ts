import type { MedusaContainer } from '@medusajs/framework/types';
import { Id } from '@minomarkt/shared/shapes/basics';
import { ActorKind } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import {
    type AccountDetails,
    readAccountDetails,
} from './account-details.ts';
import { findPeople, type FoundPerson } from './find-people.ts';
import { type OpenedPerson, readPerson } from './person.ts';
import { type PersonOrders, readPersonOrders } from './person-orders.ts';
import { type PointsHistory, readPointsHistory } from './points-history.ts';

const FEWEST_LETTERS = 2;
const LONGEST_WORDS = 200;

const PageNumber = z.int().positive().default(1);

export const SearchPeople = z.strictObject({
    words: z.string().trim().min(FEWEST_LETTERS).max(LONGEST_WORDS),
});

export type SearchPeople = z.infer<typeof SearchPeople>;

export const OpenPerson = z.strictObject({
    ordersPage: PageNumber,
    person: Id,
    pointsPage: PageNumber,
});

export type OpenPerson = z.infer<typeof OpenPerson>;

export interface FoundPeople {
    readonly people: readonly FoundPerson[];
}

export interface PersonPage {
    readonly account: AccountDetails | null;
    readonly orders: PersonOrders;
    readonly person: OpenedPerson;
    readonly points: PointsHistory | null;
}

export async function searchPeople(
    scope: MedusaContainer,
    { words }: SearchPeople,
): Promise<FoundPeople> {
    return { people: await findPeople(scope, words) };
}

export async function openPerson(
    scope: MedusaContainer,
    { ordersPage, person: personId, pointsPage }: OpenPerson,
): Promise<PersonPage> {
    const person = await readPerson(scope, personId);
    const { contact, customerId, kind } = person;
    const accountId = kind === ActorKind.Customer ? customerId : null;
    const [account, orders, points] = await Promise.all([
        accountId === null
            ? null
            : readAccountDetails(scope, accountId, contact),
        readPersonOrders(scope, personId, ordersPage),
        accountId === null
            ? null
            : readPointsHistory(scope, accountId, pointsPage),
    ]);
    return { account, orders, person, points };
}
