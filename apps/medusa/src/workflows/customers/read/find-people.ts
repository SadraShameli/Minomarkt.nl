import type { MedusaContainer } from '@medusajs/framework/types';
import type { PersonForStaff } from '@minomarkt/shared/shapes/people';
import { ActorKind } from '@minomarkt/shared/values/people';

import { textOrNull } from '~/lib/text-or-null';
import { escapeLike } from '~/lib/typed-words';

import {
    DIGITS_OF_PHONE,
    type MatchedPeople,
    PeopleOrder,
    PERSON_OF_CUSTOMER,
    type PersonRow,
    readPersonRows,
} from './person-rows.ts';

export const MOST_PEOPLE = 24;

const FEWEST_DIGITS = 6;
const PHONE_CHARACTERS = /^\+?[\d\s()./-]+$/;
const COUNTRY_OR_ZERO = /^(?:0031|31|0)0*/;

const ALL_ACCOUNTS = `
    select "customer"."id" as "person" from "customer"
    where "customer"."has_account" and "customer"."deleted_at" is null`;

const NAMED_IN_CUSTOMER = `("customer"."first_name" ilike ?
    or "customer"."last_name" ilike ?
    or "customer"."email" ilike ?
    or "customer"."company_name" ilike ?)`;

const NAMED_IN_ORDER = `"id" in (
    select "id" from "order"
    where "email" ilike ? and "deleted_at" is null
    union
    select "order"."id" from "order_address" as "address"
    join "order" on "order"."shipping_address_id" = "address"."id"
        and "order"."deleted_at" is null
    where "address"."first_name" ilike ? or "address"."last_name" ilike ?
)`;

export type FoundPerson = Pick<
    PersonForStaff,
    | 'contact'
    | 'customerId'
    | 'customerSince'
    | 'guestKey'
    | 'kind'
    | 'lastOrderAt'
    | 'orders'
    | 'pickedUpOrders'
    | 'sameEmailAsAnother'
>;

export function phoneDigitsOf(words: string): string | null {
    const digits = words.replaceAll(/\D/g, '');
    return PHONE_CHARACTERS.test(words) && digits.length >= FEWEST_DIGITS
        ? digits.replace(COUNTRY_OR_ZERO, '')
        : null;
}

function matchPeople(
    inOrder: MatchedPeople,
    inCustomer: MatchedPeople,
): MatchedPeople {
    return {
        sql: `
            select "person" from "person_order" where ${inOrder.sql}
            union
            select ${PERSON_OF_CUSTOMER} from "customer"
            where "customer"."deleted_at" is null
                and ("customer"."has_account"
                    or "customer"."email" is not null)
                and ${inCustomer.sql}`,
        values: [...inOrder.values, ...inCustomer.values],
    };
}

function matchPhone(digits: string): MatchedPeople {
    const has = (phone: string): MatchedPeople => ({
        sql: `${DIGITS_OF_PHONE(phone)} like ?`,
        values: [`%${digits}%`],
    });
    return matchPeople(has('"phone"'), has('"customer"."phone"'));
}

function matchWords(words: string): MatchedPeople {
    const tokens = words
        .split(/\s+/)
        .map((word) => `%${escapeLike(word)}%`);
    const every = (named: string, columns: number): MatchedPeople => ({
        sql: tokens.map(() => named).join(' and '),
        values: tokens.flatMap((token) =>
            Array.from({ length: columns }, () => token),
        ),
    });
    return matchPeople(every(NAMED_IN_ORDER, 3), every(NAMED_IN_CUSTOMER, 4));
}

export function toFoundPerson(row: PersonRow): FoundPerson {
    const account = row.has_account;
    const known = {
        firstName: row.known_first_name ?? '',
        lastName: row.known_last_name ?? '',
    };
    const latest = {
        firstName: row.first_name ?? '',
        lastName: row.last_name ?? '',
    };
    const [first, second] = account ? [known, latest] : [latest, known];
    const phones = [row.known_phone, row.phone];
    return {
        contact: {
            email: textOrNull(row.email),
            ...(first.firstName || first.lastName ? first : second),
            phone: (account ? phones : phones.toReversed()).find(Boolean) ?? '',
        },
        customerId: row.customer_id,
        customerSince: account
            ? (row.known_since?.toISOString() ?? null)
            : null,
        guestKey: account ? null : row.first_order,
        kind: account ? ActorKind.Customer : ActorKind.Guest,
        lastOrderAt: row.last_order_at?.toISOString() ?? null,
        orders: row.orders,
        pickedUpOrders: row.picked_up,
        sameEmailAsAnother: row.same_email,
    };
}

async function findNewestAccounts(
    scope: MedusaContainer,
): Promise<PersonRow[]> {
    return readPersonRows(
        scope,
        { sql: ALL_ACCOUNTS, values: [] },
        { order: PeopleOrder.NewestAccount, take: MOST_PEOPLE },
    );
}

async function findRows(
    scope: MedusaContainer,
    words: string,
): Promise<PersonRow[]> {
    const newest = { order: PeopleOrder.NewestOrder, take: MOST_PEOPLE };
    const digits = phoneDigitsOf(words);
    const byPhone = digits
        ? await readPersonRows(scope, matchPhone(digits), newest)
        : [];
    return byPhone.length > 0
        ? byPhone
        : readPersonRows(scope, matchWords(words), newest);
}

export async function findPeople(
    scope: MedusaContainer,
    words: string,
): Promise<FoundPerson[]> {
    const wanted = words.trim();
    const rows =
        wanted === ''
            ? await findNewestAccounts(scope)
            : await findRows(scope, wanted);
    return rows.map(toFoundPerson);
}

const CUSTOMER_ID = /^cus_\w{1,60}$/;

export async function findAccountId(
    scope: MedusaContainer,
    idOrEmail: string,
): Promise<string | null> {
    if (CUSTOMER_ID.test(idOrEmail)) {
        return idOrEmail;
    }
    const wanted = idOrEmail.toLowerCase();
    const person = (await findPeople(scope, idOrEmail)).find(
        ({ contact, kind }) =>
            kind === ActorKind.Customer &&
            contact.email?.toLowerCase() === wanted,
    );
    return person?.customerId ?? null;
}
