import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import type { ReportBlock, ReportValue } from '@minomarkt/shared/shapes/report';
import { z } from 'zod';

import { textOrNull } from '~/lib/text-or-null';

import { momentsOf, type Period } from '../period.ts';
import { cents, count, dayOfMoment, text } from '../view.ts';
import {
    ERASED_CUSTOMER,
    fullName,
    type OrderContact,
    type PersonOfOrder,
    readContacts,
    readPeopleOfOrders,
} from './people.ts';
import {
    comparisonBlocks,
    courseBlock,
    type DatedOrder,
    readDatedOrders,
    readWithCompared,
    soldIn,
    sortedTable,
    type StandardQuestion,
} from './question.ts';

const COLUMNS = [
    'Naam',
    'Account of gast',
    'Laatst actief',
    'Klant sinds',
    'E-mail',
    'Telefoon',
    'Bestellingen',
    'Totaal besteed',
    'Gemiddeld',
    'Adres',
    'Postcode',
    'Plaats',
];

const words = z.string().nullish();

const Account = z.object({
    id: z.string(),
    created_at: z.coerce.date(),
    email: words,
    first_name: words,
    last_name: words,
    phone: words,
    addresses: z
        .array(
            z.object({
                address_1: words,
                address_2: words,
                city: words,
                postal_code: words,
            }),
        )
        .nullish(),
});
type Account = z.infer<typeof Account>;

type Cell = ReportValue | null;

interface Buyer {
    readonly contact: OrderContact | null;
    readonly orders: readonly DatedOrder[];
}

interface Customers {
    readonly accounts: readonly Account[];
    readonly buyers: readonly Buyer[];
    readonly orders: readonly DatedOrder[];
}

function cellOf(value: string | null | undefined): Cell {
    return value ? text(value) : null;
}

function spentOn(orders: readonly DatedOrder[]): number {
    return orders.reduce(
        (total, { money }) =>
            total +
            money.ledger.reduce((sum, { net_cents }) => sum + net_cents, 0),
        0,
    );
}

function averageOf(orders: readonly DatedOrder[]): number {
    return orders.length === 0
        ? 0
        : Math.round(spentOn(orders) / orders.length);
}

async function readAccounts(
    scope: MedusaContainer,
    accountIds: readonly string[],
    period: Period,
): Promise<Account[]> {
    const { from, until } = momentsOf(period);
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'customer',
            fields: [
                'id',
                'created_at',
                'email',
                'first_name',
                'last_name',
                'phone',
                'addresses.address_1',
                'addresses.address_2',
                'addresses.city',
                'addresses.postal_code',
            ],
            filters: {
                has_account: true,
                $or: [
                    { id: [...accountIds] },
                    { created_at: { $gte: from, $lt: until } },
                ],
            },
        });
    return z.array(Account).parse(data);
}

function buyersOf(
    orders: readonly DatedOrder[],
    people: ReadonlyMap<string, PersonOfOrder>,
    contacts: ReadonlyMap<string, OrderContact>,
): Buyer[] {
    const perPerson = Map.groupBy(
        orders,
        ({ record }) =>
            people.get(record.order_id)?.personId ?? record.order_id,
    );
    return [...perPerson.values()].map((own) => {
        const newestFirst = own.toSorted(
            (one, other) =>
                other.record.placed_at.getTime() -
                one.record.placed_at.getTime(),
        );
        const newest = newestFirst[0];
        return {
            contact: newest
                ? (contacts.get(newest.record.order_id) ?? null)
                : null,
            orders: newestFirst,
        };
    });
}

async function readCustomers(
    scope: MedusaContainer,
    { date }: StandardQuestion,
    period: Period,
): Promise<Customers> {
    const orders = soldIn(await readDatedOrders(scope, date, period), period);
    const orderIds = orders.map(({ record }) => record.order_id);
    const [people, contacts] = await Promise.all([
        readPeopleOfOrders(scope, orderIds),
        readContacts(scope, orderIds),
    ]);
    const buyers = buyersOf(orders, people, contacts);
    const accounts = await readAccounts(
        scope,
        buyers.flatMap(({ contact }) => contact?.accountId ?? []),
        period,
    );
    return { accounts, buyers, orders };
}

function customerRow(
    { contact, orders }: Buyer,
    account: Account | undefined,
): Cell[] {
    const address = account?.addresses?.find(({ address_1 }) => address_1);
    const newest = orders[0]?.record.placed_at ?? account?.created_at ?? null;
    const oldest =
        account?.created_at ?? orders.at(-1)?.record.placed_at ?? null;
    return [
        text(
            textOrNull(fullName(account)) ??
                textOrNull(contact?.name) ??
                textOrNull(account?.email) ??
                ERASED_CUSTOMER,
        ),
        text(account === undefined ? 'Gast' : 'Account'),
        dayOfMoment(newest),
        dayOfMoment(oldest),
        cellOf(account?.email ?? contact?.email),
        cellOf(account?.phone ?? contact?.phone),
        count(orders.length),
        cents(spentOn(orders)),
        cents(averageOf(orders)),
        cellOf(
            [address?.address_1, address?.address_2].filter(Boolean).join(' '),
        ),
        cellOf(address?.postal_code),
        cellOf(address?.city),
    ];
}

function rowsOf({ accounts, buyers }: Customers): Cell[][] {
    const known = new Map(accounts.map((account) => [account.id, account]));
    const bought = new Set(
        buyers.map(({ contact }) => contact?.accountId ?? null),
    );
    const accountOf = ({ contact }: Buyer): Account | undefined =>
        known.get(contact?.accountId ?? '');
    return [
        ...buyers.map((buyer) => customerRow(buyer, accountOf(buyer))),
        ...accounts
            .filter(({ id }) => !bought.has(id))
            .map((account) =>
                customerRow({ contact: null, orders: [] }, account),
            ),
    ];
}

function totalsOf({ buyers, orders }: Customers): ReportValue[] {
    return [
        count(buyers.length),
        count(orders.length),
        cents(spentOn(orders)),
        cents(averageOf(orders)),
    ];
}

export async function customersReport(
    scope: MedusaContainer,
    question: StandardQuestion,
    period: Period,
): Promise<ReportBlock[]> {
    const [customers, earlier] = await readWithCompared(
        question.compare,
        period,
        (asked) => readCustomers(scope, question, asked),
    );
    const rows = rowsOf(customers);
    const totals = totalsOf(customers);
    const nothing = [null, null, null];
    const bySpent = { column: 7, descending: true };
    return [
        sortedTable('Klanten', COLUMNS, rows, question.sort ?? bySpent, [
            count(rows.length),
            null,
            ...nothing,
            ...totals.slice(1),
            ...nothing,
        ]),
        ...comparisonBlocks(
            question.compare,
            [
                'Klanten met een bestelling',
                'Bestellingen',
                'Totaal besteed',
                'Gemiddeld',
            ],
            totals,
            earlier && totalsOf(earlier),
        ),
        courseBlock(
            period,
            customers.orders.map(({ at, day, money }) => ({
                at,
                day: day ?? period.from,
                value: money.ledger.reduce(
                    (sum, { net_cents }) => sum + net_cents,
                    0,
                ),
            })),
            cents,
        ),
    ];
}
