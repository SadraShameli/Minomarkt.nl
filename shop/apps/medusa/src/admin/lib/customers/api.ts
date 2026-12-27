import { ProblemCode } from '@minomarkt/shared/problems';
import { Day, Moment } from '@minomarkt/shared/shapes/basics';
import { PersonForStaff } from '@minomarkt/shared/shapes/people';
import { NamedPerson } from '@minomarkt/shared/shapes/staff';
import {
    OrderState,
    PayState,
    PointsKind,
    PointsState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { askShop } from '../../components/access/ask-shop.ts';

const FIND = '/admin/shop/people/find';

export const CUSTOMERS_KEY = ['shop', 'customers'] as const;

const oneCustomer = (id: string) =>
    `/admin/shop/customers/${encodeURIComponent(id)}` as const;

export const CUSTOMER_ADDRESSES = {
    addresses: (id: string) => `${oneCustomer(id)}/addresses` as const,
    address: (id: string, address: string) =>
        `${oneCustomer(id)}/addresses/${encodeURIComponent(address)}` as const,
    customer: oneCustomer,
    orders: (id: string) => `${oneCustomer(id)}/orders` as const,
    passwordLink: (id: string) => `${oneCustomer(id)}/password-link` as const,
    signOut: (id: string) => `${oneCustomer(id)}/sign-out` as const,
    block: (id: string) =>
        `/admin/shop/customers/${encodeURIComponent(id)}/address-block` as const,
    points: (id: string) =>
        `/admin/shop/customers/${encodeURIComponent(id)}/points` as const,
};

const count = z.int().nonnegative();

const MessageChoice = z.object({
    isOn: z.boolean(),
    refusedAt: Moment.nullable(),
    since: Moment.nullable(),
});

export type MessageChoice = z.infer<typeof MessageChoice>;

export const PointsLine = z.object({
    at: Moment,
    expiresOn: Day.nullable(),
    id: z.string(),
    kind: z.enum(PointsKind),
    order: z.object({ id: z.string(), number: z.string() }).nullable(),
    person: NamedPerson.nullable(),
    points: z.int(),
    reason: z.string(),
    state: z.enum(PointsState),
});

export type PointsLine = z.infer<typeof PointsLine>;

const BookedAddress = z.object({
    address_1: z.string(),
    address_2: z.string(),
    address_name: z.string(),
    city: z.string(),
    company: z.string(),
    first_name: z.string(),
    id: z.string(),
    isDefault: z.boolean(),
    last_name: z.string(),
    phone: z.string(),
    postal_code: z.string(),
    savedState: z.string(),
});

export type BookedAddress = z.infer<typeof BookedAddress>;

const PersonOrder = z.object({
    id: z.string(),
    number: z.string(),
    payState: z.enum(PayState),
    placedAt: Moment,
    state: z.enum(OrderState),
    totalCents: count,
    way: z.enum(WayToPay),
});

export type PersonOrder = z.infer<typeof PersonOrder>;

export const PersonPage = z.object({
    account: z
        .object({
            addresses: z.array(BookedAddress),
            allergens: z.object({
                agreedAt: Moment.nullable(),
                names: z.array(z.string()),
            }),
            messages: z.object({
                newsletter: MessageChoice,
                reminder: MessageChoice,
                reviewRequest: MessageChoice,
            }),
            refusedMeasuring: z.boolean(),
            savedDishes: z.array(
                z.object({ id: z.string(), name: z.string() }),
            ),
        })
        .nullable(),
    orders: z.object({ orders: z.array(PersonOrder), total: count }),
    person: PersonForStaff.extend({ expiryIsUnknown: z.boolean() }),
    points: z
        .object({
            entries: z.array(PointsLine),
            total: count,
            waiting: z.array(PointsLine),
        })
        .nullable(),
});

export type PersonPage = z.infer<typeof PersonPage>;

export const FoundPerson = PersonForStaff.pick({
    contact: true,
    customerId: true,
    customerSince: true,
    guestKey: true,
    kind: true,
    lastOrderAt: true,
    orders: true,
    pickedUpOrders: true,
    sameEmailAsAnother: true,
});

export type FoundPerson = z.infer<typeof FoundPerson>;

const FoundPeople = z.object({ people: z.array(FoundPerson) });

export async function findPeople(words: string): Promise<FoundPerson[]> {
    const asked = await askShop(FIND, { body: { words } });
    if (!asked.isDone) {
        throw new Error('The people could not be read');
    }
    return FoundPeople.parse(asked.answer).people;
}

async function readPersonPage(
    person: string,
    { ordersPage, pointsPage }: PersonPages,
): Promise<PersonPage | null> {
    const asked = await askShop(FIND, {
        body: { ordersPage, person, pointsPage },
    });
    if (asked.isDone) {
        return PersonPage.parse(asked.answer);
    }
    if (asked.problem?.code === ProblemCode.NotFound) {
        return null;
    }
    throw new Error('The person could not be read');
}

export interface PersonPages {
    readonly ordersPage: number;
    readonly pointsPage: number;
}

const FIRST_PAGES: PersonPages = { ordersPage: 1, pointsPage: 1 };

export function usePerson(person: string, pages: PersonPages = FIRST_PAGES) {
    return useQuery({
        placeholderData: (last) =>
            last?.person.customerId === person ||
            last?.person.guestKey === person
                ? last
                : undefined,
        queryFn: () => readPersonPage(person, pages),
        queryKey: [
            ...CUSTOMERS_KEY,
            person,
            pages.ordersPage,
            pages.pointsPage,
        ],
        staleTime: 30_000,
    });
}
