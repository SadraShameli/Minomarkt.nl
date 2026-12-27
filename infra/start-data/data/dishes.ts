import {
    CategoryKind,
    CategoryPlace,
    DishUnit,
} from '@minomarkt/shared/values/catalogue';
import { VatClass } from '@minomarkt/shared/values/order';

import { Availability } from './choices.ts';
import type { ChoiceGroupKey, ChoiceKey } from './choices.ts';
import type { Moment } from './moment.ts';
import type { PhotoKey } from './photos.ts';
import type { TermKey } from './terms.ts';

export const PublishState = {
    Published: 'published',
    Draft: 'draft',
} as const;

export type PublishState = (typeof PublishState)[keyof typeof PublishState];

export type Category = {
    key: string;
    name: string;
    address: string;
    text: string;
    photo: PhotoKey | null;
    kind: CategoryKind | null;
    homeName: string | null;
    homePosition: number | null;
    hiddenPlaces: readonly CategoryPlace[];
    searchTitle: string;
    searchDescription: string;
};

export type Tag = {
    key: string;
    name: string;
    address: string;
};

export type ChoiceChange = {
    choice: ChoiceKey;
    availability: Availability | null;
    priceCents: number | null;
    label: string | null;
    stock: number | null;
};

export type Dish = {
    key: string;
    name: string;
    shortText: string;
    text: string;
    address: string;
    number: string;
    state: PublishState;
    publishAt: Moment | null;
    categories: readonly CategoryKey[];
    tags: readonly TagKey[];
    photos: readonly PhotoKey[];
    priceCents: number;
    vat: VatClass | null;
    unit: DishUnit;
    weightGrams: number | null;
    stock: number | null;
    allowBackorder: boolean;
    lowStockAt: number | null;
    isOncePerOrder: boolean;
    availability: Availability;
    isHidden: boolean;
    isPackaged: boolean | null;
    depositCents: 15 | 25 | null;
    preorder: { pickupInDays: number; orderUntil: Moment } | null;
    terms: readonly TermKey[];
    areAllergensChecked: boolean;
    choiceGroups: readonly ChoiceGroupKey[];
    choiceChanges: readonly ChoiceChange[];
    extras: readonly string[];
    usage: string;
    noteInMail: string;
    related: {
        title: string;
        text: string;
        button: { text: string; address: string; opensNewTab: boolean };
    } | null;
    searchTitle: string;
    searchDescription: string;
};

export type Offer = {
    key: string;
    name: string;
    state: 'active' | 'draft';
    startsAt: Moment;
    endsAt: Moment;
    prices: readonly { dish: DishKey; priceCents: number }[];
};

const plainCategory = {
    photo: null,
    kind: null,
    homeName: null,
    homePosition: null,
    hiddenPlaces: [],
    searchTitle: '',
    searchDescription: '',
} as const satisfies Partial<Category>;

const categoryList = [
    {
        ...plainCategory,
        key: 'pizzas',
        name: "Pizza's van de proefkeuken",
        address: 'proef-pizzas',
        text: 'Ronde bodems uit de verzonnen oven.',
        kind: CategoryKind.Pizza,
        photo: 'pizza-zonnewijzer',
        homeName: 'Pizza',
        homePosition: 1,
        searchTitle: "Pizza's om te proberen",
        searchDescription: "Bekijk de verzonnen pizza's van de proefkeuken.",
    },
    {
        ...plainCategory,
        key: 'gevouwen',
        name: 'Dichtgevouwen',
        address: 'proef-dichtgevouwen',
        text: 'Alles zit binnenin.',
        kind: CategoryKind.Calzone,
        photo: 'calzone-vuurtoren',
    },
    {
        ...plainCategory,
        key: 'aardappels',
        name: 'Gevulde aardappels',
        address: 'proef-aardappels',
        text: 'Uit de oven, met vulling die je zelf kiest.',
        kind: CategoryKind.Kumpir,
        photo: 'kumpir-wolkenveld',
        homeName: 'Aardappels',
        homePosition: 2,
    },
    {
        ...plainCategory,
        key: 'plaatbroden',
        name: 'Plaatbroden',
        address: 'proef-plaatbroden',
        text: 'Dun brood met beleg.',
        kind: CategoryKind.TurkishPizza,
        photo: 'plaatbrood-molenwiek',
    },
    {
        ...plainCategory,
        key: 'rollen',
        name: 'Rollen',
        address: 'proef-rollen',
        text: 'Handig voor onderweg.',
        kind: CategoryKind.Wraps,
        photo: 'rol-noorderwind',
        homePosition: 3,
    },
    {
        ...plainCategory,
        key: 'bakken',
        name: 'Bakken met laagjes',
        address: 'proef-bakken',
        text: 'Friet onderop, de rest erboven.',
        kind: CategoryKind.Kapsalon,
        photo: 'bak-driehoog',
    },
    {
        ...plainCategory,
        key: 'schalen',
        name: 'Schalen',
        address: 'proef-schalen',
        text: 'Voor jezelf of om te delen.',
        kind: CategoryKind.Platters,
        photo: 'schaal-kampvuur',
    },
    {
        ...plainCategory,
        key: 'burgers',
        name: 'Burgers',
        address: 'proef-burgers',
        text: 'Op een zacht broodje.',
        kind: CategoryKind.Burgers,
        photo: 'burger-tractor',
    },
    {
        ...plainCategory,
        key: 'salades',
        name: 'Salades',
        address: 'proef-salades',
        text: 'Fris uit de koeling.',
        kind: CategoryKind.Salads,
        photo: 'salade-vijver',
        hiddenPlaces: [CategoryPlace.Home],
    },
    {
        ...plainCategory,
        key: 'dranken',
        name: 'Dranken',
        address: 'proef-dranken',
        text: 'Koud en lekker.',
        kind: CategoryKind.Drinks,
        photo: 'limonade-vlierwolk',
        hiddenPlaces: [CategoryPlace.Header],
    },
    {
        ...plainCategory,
        key: 'toetjes',
        name: 'Toetjes',
        address: 'proef-toetjes',
        text: 'Voor na het eten.',
        kind: CategoryKind.Desserts,
        photo: 'taart-honingraat',
    },
    {
        ...plainCategory,
        key: 'winkeltje',
        name: 'Uit het winkeltje',
        address: 'proef-winkeltje',
        text: 'Niet om op te eten.',
        hiddenPlaces: [
            CategoryPlace.Home,
            CategoryPlace.Header,
            CategoryPlace.Menu,
        ],
    },
    {
        ...plainCategory,
        key: 'seizoen',
        name: 'Van het seizoen',
        address: 'proef-seizoen',
        text: 'Hier staat nu niets.',
    },
] as const satisfies readonly Category[];

export type CategoryKey = (typeof categoryList)[number]['key'];

export const categories: readonly (Category & { key: CategoryKey })[] =
    categoryList;

const tagList = [
    { key: 'pittig', name: 'Pittig', address: 'pittig' },
    { key: 'nieuw', name: 'Nieuw', address: 'nieuw' },
] as const satisfies readonly Tag[];

export type TagKey = (typeof tagList)[number]['key'];

export const tags: readonly (Tag & { key: TagKey })[] = tagList;

const plain = {
    text: '',
    state: PublishState.Published,
    publishAt: null,
    tags: [],
    vat: VatClass.Low,
    unit: DishUnit.Piece,
    weightGrams: null,
    stock: null,
    allowBackorder: false,
    lowStockAt: null,
    isOncePerOrder: false,
    availability: Availability.On,
    isHidden: false,
    isPackaged: null,
    depositCents: null,
    preorder: null,
    areAllergensChecked: true,
    choiceGroups: [],
    choiceChanges: [],
    extras: [],
    usage: '',
    noteInMail: '',
    related: null,
    searchTitle: '',
    searchDescription: '',
} as const satisfies Partial<Dish>;

const dishList = [
    {
        ...plain,
        key: 'pizza-zonnewijzer',
        name: 'Pizza Zonnewijzer',
        shortText: 'Kaas, tomaat en paprika in een kring',
        text: 'Een verzonnen pizza met groente, elke punt een andere kleur.',
        address: 'pizza-zonnewijzer',
        number: 'PROEF-001',
        categories: ['pizzas'],
        tags: ['nieuw'],
        photos: ['pizza-zonnewijzer', 'keuken'],
        priceCents: 1137,
        terms: ['gluten', 'melk', 'kaas', 'tomaat', 'paprika', 'vegetarisch'],
        choiceGroups: ['bodem', 'extra-beleg', 'drankje-erbij', 'welk-drankje'],
        extras: ['limonade-vlierwolk', 'taart-honingraat'],
        related: {
            title: 'Maak er een avond van',
            text: 'Lekker met iets kouds erbij.',
            button: {
                text: 'Bekijk de dranken',
                address: '/product-category/proef-dranken/',
                opensNewTab: false,
            },
        },
        searchTitle: 'Pizza Zonnewijzer afhalen',
        searchDescription: 'Bestel de verzonnen Pizza Zonnewijzer.',
    },
    {
        ...plain,
        key: 'pizza-kompas',
        name: 'Pizza Kompas',
        shortText: 'Champignons en ui in vier richtingen',
        address: 'pizza-kompas',
        number: 'PROEF-002',
        categories: ['pizzas'],
        photos: ['pizza-kompas'],
        priceCents: 1283,
        terms: ['gluten', 'melk', 'kaas', 'champignon', 'ui', 'vegetarisch'],
        choiceGroups: ['bodem', 'extra-beleg'],
        choiceChanges: [
            {
                choice: 'bodem-dik',
                availability: null,
                priceCents: 60,
                label: null,
                stock: null,
            },
            {
                choice: 'bodem-gevuld',
                availability: null,
                priceCents: null,
                label: 'Rand met extra kaas',
                stock: 4,
            },
            {
                choice: 'beleg-ui',
                availability: Availability.Off,
                priceCents: null,
                label: null,
                stock: null,
            },
            {
                choice: 'beleg-champignon',
                availability: Availability.On,
                priceCents: null,
                label: null,
                stock: null,
            },
        ],
    },
    {
        ...plain,
        key: 'calzone-vuurtoren',
        name: 'Calzone Vuurtoren',
        shortText: 'Dichtgevouwen met kaas en kip',
        address: 'calzone-vuurtoren',
        number: 'PROEF-003',
        categories: ['gevouwen'],
        photos: ['calzone-vuurtoren'],
        priceCents: 1219,
        terms: ['gluten', 'melk', 'kaas', 'kip'],
    },
    {
        ...plain,
        key: 'kumpir-wolkenveld',
        name: 'Aardappel Wolkenveld',
        shortText: 'Romige aardappel met vulling naar keuze',
        address: 'aardappel-wolkenveld',
        number: 'PROEF-004',
        categories: ['aardappels'],
        photos: ['kumpir-wolkenveld'],
        priceCents: 943,
        terms: ['melk', 'kaas', 'vegetarisch'],
        choiceGroups: ['toppings'],
    },
    {
        ...plain,
        key: 'kumpir-duinpad',
        name: 'Aardappel Duinpad',
        shortText: 'Met rode kool, vandaag uitverkocht',
        address: 'aardappel-duinpad',
        number: 'PROEF-005',
        categories: ['aardappels'],
        photos: ['kumpir-duinpad'],
        priceCents: 987,
        stock: 0,
        terms: ['melk', 'vegetarisch'],
    },
    {
        ...plain,
        key: 'plaatbrood-molenwiek',
        name: 'Plaatbrood Molenwiek',
        shortText: 'Gekruid gehakt op dun brood',
        address: 'plaatbrood-molenwiek',
        number: 'PROEF-006',
        categories: ['plaatbroden'],
        tags: ['pittig'],
        photos: ['plaatbrood-molenwiek'],
        priceCents: 463,
        terms: ['gluten', 'rund', 'ui'],
    },
    {
        ...plain,
        key: 'plaatbrood-regenboog',
        name: 'Plaatbrood Regenboog',
        shortText: 'Met paprika, tot morgen niet te bestellen',
        address: 'plaatbrood-regenboog',
        number: 'PROEF-007',
        categories: ['plaatbroden'],
        photos: ['plaatbrood-regenboog'],
        priceCents: 437,
        availability: Availability.OffUntilTomorrow,
        terms: ['gluten', 'paprika', 'veganistisch', 'vegetarisch'],
    },
    {
        ...plain,
        key: 'rol-noorderwind',
        name: 'Rol Noorderwind',
        shortText: 'Kip, sla en saus naar keuze',
        address: 'rol-noorderwind',
        number: 'PROEF-008',
        categories: ['rollen'],
        photos: ['rol-noorderwind'],
        priceCents: 817,
        terms: ['gluten', 'kip'],
        choiceGroups: ['saus-bij-rol', 'extra-beleg'],
        usage: 'Eet de rol warm, het liefst binnen een half uur.',
    },
    {
        ...plain,
        key: 'rol-tuinhek',
        name: 'Rol Tuinhek',
        shortText: 'Groente en kikkererwten',
        address: 'rol-tuinhek',
        number: 'PROEF-009',
        categories: ['rollen'],
        photos: ['rol-tuinhek'],
        priceCents: 763,
        terms: ['gluten', 'sesam', 'veganistisch', 'vegetarisch'],
        choiceGroups: ['saus-bij-rol'],
    },
    {
        ...plain,
        key: 'bak-driehoog',
        name: 'Bak Driehoog',
        shortText: 'Friet, vlees en gesmolten kaas',
        address: 'bak-driehoog',
        number: 'PROEF-010',
        categories: ['bakken'],
        photos: ['bak-driehoog'],
        priceCents: 1067,
        terms: ['melk', 'kaas', 'rund'],
        areAllergensChecked: false,
    },
    {
        ...plain,
        key: 'bak-groentedek',
        name: 'Bak Groentedek',
        shortText: 'Friet met een dikke laag groente',
        address: 'bak-groentedek',
        number: 'PROEF-011',
        categories: ['bakken'],
        photos: ['bak-groentedek'],
        priceCents: 973,
        availability: Availability.Off,
        terms: ['vegetarisch'],
    },
    {
        ...plain,
        key: 'schaal-kampvuur',
        name: 'Schaal Kampvuur',
        shortText: 'Spiesen met rijst en salade',
        address: 'schaal-kampvuur',
        number: 'PROEF-012',
        categories: ['schalen'],
        photos: ['schaal-kampvuur'],
        priceCents: 1693,
        weightGrams: 850,
        terms: ['kip', 'rund'],
        choiceGroups: ['saus-bij-schaal'],
        noteInMail: 'Vergeet niet: de saus zit apart in een bakje.',
    },
    {
        ...plain,
        key: 'feestschaal-lantaarn',
        name: 'Feestschaal Lantaarn',
        shortText: 'Grote schaal, alleen vooraf te bestellen',
        address: 'feestschaal-lantaarn',
        number: 'PROEF-013',
        categories: ['schalen'],
        photos: ['feestschaal-lantaarn'],
        priceCents: 4387,
        weightGrams: 9000,
        stock: 15,
        lowStockAt: 5,
        preorder: {
            pickupInDays: 4,
            orderUntil: { daysFromNow: 2, time: '18:00' },
        },
        terms: ['kip', 'rund'],
    },
    {
        ...plain,
        key: 'gemiste-feestschaal',
        name: 'Feestschaal Avondrood',
        shortText: 'De besteltijd is voorbij',
        address: 'feestschaal-avondrood',
        number: 'PROEF-014',
        categories: ['schalen'],
        photos: [],
        priceCents: 3979,
        stock: 6,
        preorder: {
            pickupInDays: 1,
            orderUntil: { daysFromNow: -1, time: '18:00' },
        },
        terms: ['rund'],
    },
    {
        ...plain,
        key: 'gehakt-per-kilo',
        name: 'Gegrild gehakt',
        shortText: 'Prijs per kilo',
        address: 'proef-gegrild-gehakt',
        number: 'PROEF-015',
        categories: ['schalen'],
        photos: ['gehakt-per-kilo'],
        priceCents: 2159,
        unit: DishUnit.Kilo,
        weightGrams: 1000,
        isPackaged: false,
        terms: ['rund'],
    },
    {
        ...plain,
        key: 'burger-tractor',
        name: 'Burger Tractor',
        shortText: 'Rundvlees met kaas',
        address: 'burger-tractor',
        number: 'PROEF-016',
        categories: ['burgers'],
        photos: ['burger-tractor'],
        priceCents: 893,
        terms: ['gluten', 'melk', 'sesam', 'kaas', 'rund'],
        choiceGroups: ['extra-beleg'],
    },
    {
        ...plain,
        key: 'burger-moestuin',
        name: 'Burger Moestuin',
        shortText: 'Met een groene schijf',
        address: 'burger-moestuin',
        number: 'PROEF-017',
        categories: ['burgers'],
        photos: ['burger-moestuin'],
        priceCents: 859,
        terms: ['gluten', 'soja', 'veganistisch', 'vegetarisch'],
    },
    {
        ...plain,
        key: 'salade-vijver',
        name: 'Salade Vijver',
        shortText: 'Komkommer, tomaat en munt',
        address: 'salade-vijver',
        number: 'PROEF-018',
        categories: ['salades'],
        photos: ['salade-vijver'],
        priceCents: 647,
        stock: 2,
        terms: ['tomaat', 'veganistisch', 'vegetarisch'],
    },
    {
        ...plain,
        key: 'salade-boomgaard',
        name: 'Salade Boomgaard',
        shortText: 'Appel, walnoot en zachte kaas',
        address: 'salade-boomgaard',
        number: 'PROEF-019',
        categories: ['salades'],
        photos: ['salade-boomgaard'],
        priceCents: 721,
        terms: ['melk', 'noten', 'kaas', 'vegetarisch'],
    },
    {
        ...plain,
        key: 'limonade-vlierwolk',
        name: 'Limonade Vlierwolk',
        shortText: 'Blikje van 330 ml',
        address: 'limonade-vlierwolk',
        number: 'PROEF-020',
        categories: ['dranken'],
        photos: ['limonade-vlierwolk'],
        priceCents: 243,
        depositCents: 15,
        terms: ['veganistisch', 'vegetarisch'],
    },
    {
        ...plain,
        key: 'water-bron',
        name: 'Bronwater',
        shortText: 'Fles van een liter',
        address: 'proef-bronwater',
        number: 'PROEF-021',
        categories: ['dranken'],
        photos: ['water-bron'],
        priceCents: 187,
        stock: 0,
        allowBackorder: true,
        isPackaged: true,
        depositCents: 25,
        terms: ['veganistisch', 'vegetarisch'],
    },
    {
        ...plain,
        key: 'thee-ochtendmist',
        name: 'IJsthee Ochtendmist',
        shortText: 'Vers gezet en gekoeld',
        address: 'ijsthee-ochtendmist',
        number: 'PROEF-022',
        categories: ['dranken'],
        photos: ['thee-ochtendmist'],
        priceCents: 317,
        isPackaged: false,
        terms: ['honing', 'vegetarisch'],
    },
    {
        ...plain,
        key: 'yoghurtdrank-sneeuw',
        name: 'Yoghurtdrank Sneeuw',
        shortText: 'Fris en een beetje zout',
        address: 'yoghurtdrank-sneeuw',
        number: 'PROEF-023',
        categories: ['dranken'],
        photos: ['yoghurtdrank-sneeuw'],
        priceCents: 229,
        terms: ['melk', 'vegetarisch'],
    },
    {
        ...plain,
        key: 'taart-honingraat',
        name: 'Taart Honingraat',
        shortText: 'Zoete laagjes met honing',
        address: 'taart-honingraat',
        number: 'PROEF-024',
        categories: ['toetjes'],
        photos: ['taart-honingraat'],
        priceCents: 419,
        terms: ['gluten', 'melk', 'ei', 'noten', 'honing', 'vegetarisch'],
    },
    {
        ...plain,
        key: 'pudding-schemer',
        name: 'Pudding Schemer',
        shortText: 'Eén per bestelling',
        address: 'pudding-schemer',
        number: 'PROEF-025',
        categories: ['toetjes'],
        photos: ['pudding-schemer'],
        priceCents: 383,
        isOncePerOrder: true,
        isPackaged: true,
        terms: ['melk', 'vegetarisch'],
    },
    {
        ...plain,
        key: 'linnen-tas',
        name: 'Linnen tas',
        shortText: 'Sterke tas met lange hengsels',
        address: 'proef-linnen-tas',
        number: 'PROEF-026',
        categories: ['winkeltje'],
        photos: ['linnen-tas'],
        priceCents: 679,
        vat: VatClass.High,
        isPackaged: true,
        terms: [],
    },
    {
        ...plain,
        key: 'verborgen-proefje',
        name: 'Proefje van de kok',
        shortText: 'Staat niet in de lijst, wel op zijn eigen adres',
        address: 'proefje-van-de-kok',
        number: 'PROEF-027',
        categories: ['toetjes'],
        photos: [],
        priceCents: 0,
        isHidden: true,
        terms: ['vegetarisch'],
    },
    {
        ...plain,
        key: 'ontwerp-stoofpot',
        name: 'Stoofpot Winterslaap',
        shortText: 'Nog niet af',
        address: 'stoofpot-winterslaap',
        number: 'PROEF-028',
        state: PublishState.Draft,
        categories: ['schalen'],
        photos: [],
        priceCents: 1357,
        vat: null,
        areAllergensChecked: false,
        terms: [],
    },
    {
        ...plain,
        key: 'geplande-soep',
        name: 'Soep Morgenrood',
        shortText: 'Komt vanzelf online',
        address: 'soep-morgenrood',
        number: 'PROEF-029',
        state: PublishState.Draft,
        publishAt: { daysFromNow: 2, time: '12:00' },
        categories: ['salades'],
        photos: [],
        priceCents: 573,
        terms: ['tomaat', 'veganistisch', 'vegetarisch'],
    },
] as const satisfies readonly Dish[];

export type DishKey = (typeof dishList)[number]['key'];

export const dishes: readonly (Dish & { key: DishKey })[] = dishList;

export const offers: readonly Offer[] = [
    {
        key: 'proefweek',
        name: 'Proefweek',
        state: 'active',
        startsAt: { daysFromNow: -2, time: '00:00' },
        endsAt: { daysFromNow: 12, time: '23:59' },
        prices: [
            { dish: 'calzone-vuurtoren', priceCents: 1049 },
            { dish: 'burger-moestuin', priceCents: 729 },
        ],
    },
    {
        key: 'straks-goedkoper',
        name: 'Straks goedkoper',
        state: 'active',
        startsAt: { daysFromNow: 14, time: '00:00' },
        endsAt: { daysFromNow: 21, time: '23:59' },
        prices: [{ dish: 'rol-tuinhek', priceCents: 659 }],
    },
    {
        key: 'afgelopen-actie',
        name: 'Afgelopen actie',
        state: 'active',
        startsAt: { daysFromNow: -30, time: '00:00' },
        endsAt: { daysFromNow: -10, time: '23:59' },
        prices: [{ dish: 'salade-boomgaard', priceCents: 599 }],
    },
    {
        key: 'actie-in-de-maak',
        name: 'Actie in de maak',
        state: 'draft',
        startsAt: { daysFromNow: 3, time: '00:00' },
        endsAt: { daysFromNow: 9, time: '23:59' },
        prices: [{ dish: 'schaal-kampvuur', priceCents: 1499 }],
    },
];
