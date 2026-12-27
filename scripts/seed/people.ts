import {
    AcceptedPayment,
    PriceRange,
    SocialIcon,
} from '@minomarkt/shared/shapes/site-settings';
import {
    DepositMode,
    OrderSource,
    OrderState,
    PaperLayout,
    PayMethod,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';

import type { ChoiceKey, DishKey, Moment, PackageKey } from './catalogue.ts';

export const staff = [
    {
        key: 'eigenaar',
        email: 'eigenaar@example.test',
        firstName: 'Eva',
        lastName: 'Eigenaar',
        passwordSetting: 'LOCAL_OWNER_PASSWORD',
        role: Role.Owner,
        telegram: '1001',
    },
    {
        key: 'medewerker',
        email: 'medewerker@example.test',
        firstName: 'Mees',
        lastName: 'Medewerker',
        passwordSetting: 'LOCAL_STAFF_PASSWORD',
        role: Role.Staff,
        telegram: '1002',
    },
] as const;

export type StaffKey = (typeof staff)[number]['key'];

export const customers = [
    {
        key: 'noor',
        email: 'noor@example.test',
        firstName: 'Noor',
        lastName: 'Voorbeeld',
        phone: '+31200000001',
        addresses: [
            {
                address_1: 'Verzonnenlaan 1',
                address_name: 'Thuis',
                city: 'Proefstad',
                company: null,
                is_default_shipping: true,
                phone: '+31200000001',
                postal_code: '1000 SS',
            },
            {
                address_1: 'Bedachtestraat 22 b',
                address_name: 'Werk',
                city: 'Proefstad',
                company: 'Proefbedrijf',
                is_default_shipping: false,
                phone: '+31200000002',
                postal_code: '1000 SD',
            },
        ],
        avoidedAllergens: ['mosterd'],
        hasPassword: true,
        isEmailConfirmed: true,
        points: [
            { expiresAt: null, points: 400, reason: 'Beginsaldo' },
            {
                expiresAt: { daysFromNow: 7, time: '23:59' },
                points: 60,
                reason: 'Bedankje dat bijna vervalt',
            },
        ],
        preferredPickupTime: '18:15',
        refusesMeasuring: false,
        savedDishes: [
            'pizza-zonnewijzer',
            'kumpir-duinpad',
            'limonade-vlierwolk',
        ],
        wantsNewsletter: true,
    },
    {
        key: 'yara',
        email: 'yara@example.test',
        firstName: 'Yara',
        lastName: 'van der Bedenksel-Proefpersoon',
        phone: '+31200000004',
        addresses: [],
        avoidedAllergens: ['ei'],
        hasPassword: false,
        isEmailConfirmed: true,
        points: [],
        preferredPickupTime: null,
        refusesMeasuring: true,
        savedDishes: [],
        wantsNewsletter: false,
    },
    {
        key: 'nieuw',
        email: 'sam@example.test',
        firstName: 'Sam',
        lastName: 'Proef',
        phone: '+31200000005',
        addresses: [],
        avoidedAllergens: ['noten', 'sesam'],
        hasPassword: true,
        isEmailConfirmed: false,
        points: [],
        preferredPickupTime: null,
        refusesMeasuring: false,
        savedDishes: [],
        wantsNewsletter: false,
    },
] as const;

export type CustomerKey = (typeof customers)[number]['key'];

export const settings = {
    company: {
        address: {
            city: 'Proefstad',
            latitude: 53.5,
            locality: 'Winkelhof Nergens',
            longitude: 4,
            postcode: '1000 SA',
            street: 'Bedachtplein 0',
        },
        email: 'winkel@example.test',
        kvk: '00000000',
        name: 'Proefkeuken De Verzonnen Pan',
        phone: '+31200000090',
        socials: [
            {
                icon: SocialIcon.Instagram,
                name: 'Instagram',
                url: 'https://instagram.example.test/proefkeuken',
            },
            {
                icon: SocialIcon.WhatsApp,
                name: 'WhatsApp',
                url: 'https://whatsapp.example.test/proefkeuken',
            },
        ],
        vat: 'NL000000000B00',
    },
    messages: { shopMailbox: 'meldingen@example.test' },
    ordering: {
        depositMode: DepositMode.Included,
        showPickupNote: true,
        showSavedAddresses: true,
    },
    restaurant: {
        acceptsReservations: false,
        alternateNames: ['De Verzonnen Pan'],
        areaServed: 'Proefstad',
        cuisines: ['Verzonnen', 'Proefkeuken'],
        deliveryUrl: 'https://bezorgen.example.test/proefkeuken',
        paymentAccepted: [
            AcceptedPayment.Cash,
            AcceptedPayment.Ideal,
            AcceptedPayment.CreditCard,
        ],
        priceRange: PriceRange.Middle,
    },
    reviews: { googleUrl: 'https://beoordelen.example.test/proefkeuken' },
} as const;

export const pickupDays = [
    {
        closes: null,
        daysFromNow: 5,
        isClosed: true,
        opens: null,
        reason: 'Schoonmaak van de proefkeuken',
    },
    {
        closes: '18:00',
        daysFromNow: 6,
        isClosed: false,
        opens: '14:00',
        reason: 'Kortere dag',
    },
] as const;

export const printStation = {
    name: 'Proefprinter bij de balie',
    paper: PaperLayout.Thermal,
} as const;

type CouponDiscount =
    | { readonly amountCents: number; readonly kind: 'fixed' | 'per_product' }
    | { readonly kind: 'percent'; readonly percentHundredths: number };

interface Coupon {
    readonly allowedEmails?: readonly string[];
    readonly code: string;
    readonly discount: CouponDiscount;
    readonly isOver?: boolean;
    readonly isWelcomeOffer?: boolean;
    readonly maximumCents?: number;
    readonly maximumPieces?: number;
    readonly minimumCents?: number;
    readonly note: string;
    readonly onlyDishes?: readonly DishKey[];
    readonly standsAlone?: boolean;
    readonly timesPerPerson?: number;
}

export const coupons: readonly Coupon[] = [
    {
        code: 'PROEFWELKOM',
        discount: { kind: 'percent', percentHundredths: 1500 },
        isWelcomeOffer: true,
        minimumCents: 2000,
        note: 'Verzonnen welkomstaanbieding.',
        standsAlone: true,
        timesPerPerson: 1,
    },
    {
        code: 'PROEF5',
        discount: { kind: 'percent', percentHundredths: 500 },
        note: 'Zonder voorwaarden, samen te gebruiken.',
    },
    {
        code: 'PROEFDRIE',
        discount: { amountCents: 300, kind: 'fixed' },
        maximumCents: 5000,
        note: 'Tot en met 50 euro.',
    },
    {
        code: 'PROEFSTUK',
        discount: { amountCents: 75, kind: 'per_product' },
        maximumPieces: 2,
        note: 'Voor hoogstens twee gerechten.',
    },
    {
        code: 'PROEFBURGER',
        discount: { kind: 'percent', percentHundredths: 2000 },
        note: 'Alleen voor één gerecht.',
        onlyDishes: ['burger-tractor'],
    },
    {
        allowedEmails: ['noor@example.test', '*@vrienden.example.test'],
        code: 'PROEFVRIEND',
        discount: { amountCents: 450, kind: 'fixed' },
        note: 'Alleen voor deze adressen.',
    },
    {
        code: 'PROEFOUD',
        discount: { kind: 'percent', percentHundredths: 900 },
        isOver: true,
        note: 'De einddatum is voorbij.',
    },
];

interface Contact {
    readonly email: string | null;
    readonly firstName: string;
    readonly lastName: string;
    readonly phone: string;
}

export interface Order {
    readonly buyer: Contact | CustomerKey;
    readonly coupons?: readonly string[];
    readonly key: string;
    readonly lines: readonly {
        readonly amount: number;
        readonly choices?: readonly ChoiceKey[];
        readonly dish: DishKey;
    }[];
    readonly method: PayMethod | null;
    readonly note?: string;
    readonly oldNumber?: number;
    readonly packages?: readonly {
        readonly choices: readonly ChoiceKey[];
        readonly package: PackageKey;
    }[];
    readonly pickupAt: Moment;
    readonly placedAt: Moment;
    readonly points?: number;
    readonly source: OrderSource;
    readonly state: OrderState;
}

const GIJS: Contact = {
    email: 'gijs@example.test',
    firstName: 'Gijs',
    lastName: 'Gast',
    phone: '+31200000010',
};

export const orders: readonly Order[] = [
    {
        key: 'uit-de-oude-winkel',
        buyer: {
            email: 'otto@example.test',
            firstName: 'Otto',
            lastName: 'Oudewinkel',
            phone: '+31200000013',
        },
        lines: [
            {
                amount: 1,
                choices: ['bodem-dik', 'beleg-ui'],
                dish: 'pizza-zonnewijzer',
            },
        ],
        method: null,
        oldNumber: 90_417,
        pickupAt: { daysFromNow: -45, time: '18:00' },
        placedAt: { daysFromNow: -45, time: '15:00' },
        source: OrderSource.Direct,
        state: OrderState.PickedUp,
    },
    {
        key: 'opgehaald-contant',
        buyer: 'nieuw',
        coupons: ['PROEFWELKOM'],
        lines: [
            {
                amount: 1,
                choices: ['schaalsaus-yoghurt', 'schaalsaus-mosterd'],
                dish: 'schaal-kampvuur',
            },
            { amount: 2, dish: 'yoghurtdrank-sneeuw' },
        ],
        method: null,
        pickupAt: { daysFromNow: -6, time: '18:30' },
        placedAt: { daysFromNow: -6, time: '15:00' },
        source: OrderSource.ReorderLink,
        state: OrderState.PickedUp,
    },
    {
        key: 'opgehaald-online',
        buyer: 'noor',
        lines: [{ amount: 1, dish: 'pudding-schemer' }],
        method: PayMethod.Ideal,
        packages: [{ choices: ['bodem-dun'], package: 'gezin' }],
        pickupAt: { daysFromNow: -3, time: '17:15' },
        placedAt: { daysFromNow: -3, time: '14:10' },
        source: OrderSource.Email,
        state: OrderState.PickedUp,
    },
    {
        key: 'niet-opgehaald',
        buyer: GIJS,
        lines: [{ amount: 2, dish: 'plaatbrood-molenwiek' }],
        method: null,
        pickupAt: { daysFromNow: -2, time: '15:00' },
        placedAt: { daysFromNow: -2, time: '12:30' },
        source: OrderSource.Facebook,
        state: OrderState.NotPickedUp,
    },
    {
        key: 'geannuleerd',
        buyer: 'noor',
        lines: [{ amount: 1, dish: 'burger-moestuin' }],
        method: PayMethod.Ideal,
        pickupAt: { daysFromNow: 1, time: '15:30' },
        placedAt: { daysFromNow: -1, time: '11:00' },
        source: OrderSource.Direct,
        state: OrderState.Cancelled,
    },
    {
        key: 'in-voorbereiding',
        buyer: 'yara',
        coupons: ['PROEF5', 'PROEFDRIE'],
        lines: [{ amount: 1, dish: 'salade-boomgaard' }],
        method: PayMethod.Ideal,
        packages: [{ choices: ['beleg-kaas'], package: 'duo' }],
        pickupAt: { daysFromNow: 1, time: '12:15' },
        placedAt: { daysFromNow: 0, time: '12:00' },
        source: OrderSource.SearchEngine,
        state: OrderState.Preparing,
    },
    {
        key: 'staat-klaar',
        buyer: GIJS,
        lines: [
            {
                amount: 2,
                choices: ['topping-mais', 'topping-kool', 'topping-ui'],
                dish: 'kumpir-wolkenveld',
            },
        ],
        method: PayMethod.CreditCard,
        pickupAt: { daysFromNow: 1, time: '12:00' },
        placedAt: { daysFromNow: 0, time: '12:00' },
        source: OrderSource.Direct,
        state: OrderState.Ready,
    },
    {
        key: 'ontvangen-online',
        buyer: 'noor',
        lines: [
            {
                amount: 1,
                choices: ['bodem-gevuld', 'beleg-kaas', 'beleg-paprika'],
                dish: 'pizza-kompas',
            },
            { amount: 3, dish: 'limonade-vlierwolk' },
        ],
        method: PayMethod.Ideal,
        note: 'Graag niet te donker gebakken.',
        pickupAt: { daysFromNow: 1, time: '18:15' },
        placedAt: { daysFromNow: 0, time: '12:20' },
        points: 60,
        source: OrderSource.GoogleBusiness,
        state: OrderState.Received,
    },
    {
        key: 'ontvangen-contant',
        buyer: {
            email: null,
            firstName: 'Femke',
            lastName: '',
            phone: '+31200000011',
        },
        lines: [
            {
                amount: 1,
                choices: ['saus-peper', 'beleg-ui', 'beleg-paprika'],
                dish: 'rol-noorderwind',
            },
            { amount: 1, dish: 'water-bron' },
        ],
        method: null,
        pickupAt: { daysFromNow: 1, time: '12:30' },
        placedAt: { daysFromNow: 0, time: '12:25' },
        source: OrderSource.QrCode,
        state: OrderState.Received,
    },
    {
        key: 'ontvangen-vooraf-besteld',
        buyer: 'noor',
        lines: [{ amount: 1, dish: 'feestschaal-lantaarn' }],
        method: PayMethod.CreditCard,
        pickupAt: { daysFromNow: 4, time: '17:00' },
        placedAt: { daysFromNow: 0, time: '12:40' },
        source: OrderSource.Campaign,
        state: OrderState.Received,
    },
];
