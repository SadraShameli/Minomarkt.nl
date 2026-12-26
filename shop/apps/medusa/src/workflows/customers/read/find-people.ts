import type { MedusaContainer } from '@medusajs/framework/types';
import type { PersonForStaff } from '@minomarkt/shared/shapes/people';
import { ActorKind } from '@minomarkt/shared/values/people';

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

const NAMES_OF_CUSTOMER = `concat_ws(' ', "customer"."first_name",
    "customer"."last_name", "customer"."email", "customer"."company_name")`;

const NAMES_OF_ORDER = `concat_ws(' ', "first_name", "last_name", "email")`;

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

function likeText(word: string): string {
    return `%${word.replaceAll(/[\\%_]/g, String.raw`\$&`)}%`;
}

function conditionOn(
    names: string,
    phone: string,
    words: string,
): MatchedPeople {
    const digits = phoneDigitsOf(words);
    const tokens = words.split(/\s+/);
    const byName = tokens.map(() => `${names} ilike ?`).join(' and ');
    return digits
        ? {
              sql: `((${byName}) or ${DIGITS_OF_PHONE(phone)} like ?)`,
              values: [...tokens.map(likeText), `%${digits}%`],
          }
        : { sql: `(${byName})`, values: tokens.map(likeText) };
}

function matchWords(words: string): MatchedPeople {
    const order = conditionOn(NAMES_OF_ORDER, '"phone"', words);
    const customer = conditionOn(
        NAMES_OF_CUSTOMER,
        '"customer"."phone"',
        words,
    );
    return {
        sql: `
            select "person" from "person_order" where ${order.sql}
            union
            select ${PERSON_OF_CUSTOMER} from "customer"
            where "customer"."deleted_at" is null
                and ("customer"."has_account"
                    or "customer"."email" is not null)
                and ${customer.sql}`,
        values: [...order.values, ...customer.values],
    };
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
            email: row.email || null,
            ...(first.firstName || first.lastName ? first : second),
            phone:
                (account ? phones : phones.toReversed()).find(Boolean) ?? '',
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

export async function findPeople(
    scope: MedusaContainer,
    words: string,
): Promise<FoundPerson[]> {
    const wanted = words.trim();
    const rows =
        wanted === ''
            ? await readPersonRows(
                  scope,
                  { sql: ALL_ACCOUNTS, values: [] },
                  { order: PeopleOrder.NewestAccount, take: MOST_PEOPLE },
              )
            : await readPersonRows(scope, matchWords(wanted), {
                  order: PeopleOrder.NewestOrder,
                  take: MOST_PEOPLE,
              });
    return rows.map(toFoundPerson);
}
