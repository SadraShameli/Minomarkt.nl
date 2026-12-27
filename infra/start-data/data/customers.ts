import { Role } from '@minomarkt/shared/values/people';

import type { DishKey } from './dishes.ts';
import type { ClockTime, Moment } from './moment.ts';
import type { TermKey } from './terms.ts';

export type Contact = {
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string;
};

export type CustomerAddress = {
    label: string;
    firstName: string;
    lastName: string;
    company: string;
    street: string;
    houseNumber: string;
    postcode: string;
    city: string;
    phone: string;
    isDefault: boolean;
};

export type PointsGift = {
    points: number;
    reason: string;
    expiresAt: Moment | null;
};

export type Customer = Contact & {
    key: string;
    email: string;
    hasPassword: boolean;
    isEmailConfirmed: boolean;
    addresses: readonly CustomerAddress[];
    points: readonly PointsGift[];
    avoidedAllergens: readonly TermKey[];
    preferredPickupTime: ClockTime | null;
    savedDishes: readonly DishKey[];
    wantsNewsletter: boolean;
    wantsReviewRequests: boolean;
    refusesMeasuring: boolean;
};

export type StaffMember = {
    key: string;
    firstName: string;
    lastName: string;
    email: string;
    role: Role;
    isOn: boolean;
};

const plain = {
    hasPassword: true,
    isEmailConfirmed: true,
    addresses: [],
    points: [],
    avoidedAllergens: [],
    preferredPickupTime: null,
    savedDishes: [],
    wantsNewsletter: false,
    wantsReviewRequests: true,
    refusesMeasuring: false,
} as const satisfies Partial<Customer>;

const customerList = [
    {
        ...plain,
        key: 'noor',
        firstName: 'Noor',
        lastName: 'Voorbeeld',
        email: 'noor@example.test',
        phone: '+31200000001',
        addresses: [
            {
                label: 'Thuis',
                firstName: 'Noor',
                lastName: 'Voorbeeld',
                company: '',
                street: 'Verzonnenlaan',
                houseNumber: '1',
                postcode: '1000 SS',
                city: 'Proefstad',
                phone: '+31200000001',
                isDefault: true,
            },
            {
                label: 'Werk',
                firstName: 'Noor',
                lastName: 'Voorbeeld',
                company: 'Proefbedrijf',
                street: 'Bedachtestraat',
                houseNumber: '22 b',
                postcode: '1000 SD',
                city: 'Proefstad',
                phone: '+31200000002',
                isDefault: false,
            },
        ],
        points: [
            { points: 400, reason: 'Beginsaldo', expiresAt: null },
            {
                points: 60,
                reason: 'Bedankje dat bijna vervalt',
                expiresAt: { daysFromNow: 7, time: '23:59' },
            },
        ],
        avoidedAllergens: ['mosterd'],
        preferredPickupTime: '18:15',
        savedDishes: [
            'pizza-zonnewijzer',
            'kumpir-duinpad',
            'limonade-vlierwolk',
        ],
        wantsNewsletter: true,
    },
    {
        ...plain,
        key: 'bram',
        firstName: 'Bram',
        lastName: 'Verzinsel',
        email: 'bram@example.test',
        phone: '+31200000003',
        points: [
            {
                points: 49,
                reason: 'Net te weinig om in te wisselen',
                expiresAt: null,
            },
        ],
        savedDishes: ['burger-tractor'],
        wantsReviewRequests: false,
    },
    {
        ...plain,
        key: 'yara',
        firstName: 'Yara',
        lastName: 'van der Bedenksel-Proefpersoon',
        email: 'yara@example.test',
        phone: '+31200000004',
        hasPassword: false,
        refusesMeasuring: true,
        avoidedAllergens: ['ei'],
        points: [
            { points: 80, reason: 'Beginsaldo', expiresAt: null },
            { points: -95, reason: 'Correctie onder nul', expiresAt: null },
        ],
    },
    {
        ...plain,
        key: 'nieuw',
        firstName: 'Sam',
        lastName: 'Proef',
        email: 'sam@example.test',
        phone: '+31200000005',
        isEmailConfirmed: false,
        avoidedAllergens: ['noten', 'sesam'],
    },
] as const satisfies readonly Customer[];

export type CustomerKey = (typeof customerList)[number]['key'];

export const customers: readonly (Customer & { key: CustomerKey })[] =
    customerList;

const staffList = [
    {
        key: 'eigenaar',
        firstName: 'Eva',
        lastName: 'Eigenaar',
        email: 'eigenaar@example.test',
        role: Role.Owner,
        isOn: true,
    },
    {
        key: 'medewerker',
        firstName: 'Mees',
        lastName: 'Medewerker',
        email: 'medewerker@example.test',
        role: Role.Staff,
        isOn: true,
    },
    {
        key: 'uit-dienst',
        firstName: 'Ole',
        lastName: 'Oud',
        email: 'uit-dienst@example.test',
        role: Role.Staff,
        isOn: false,
    },
] as const satisfies readonly StaffMember[];

export type StaffKey = (typeof staffList)[number]['key'];

export const staff: readonly (StaffMember & { key: StaffKey })[] = staffList;
