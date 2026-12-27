import { ChoiceKind } from '@minomarkt/shared/values/catalogue';

import type { TermKey } from './terms.ts';

export const Availability = {
    On: 'on',
    Off: 'off',
    OffUntilTomorrow: 'off_until_tomorrow',
} as const;

export type Availability = (typeof Availability)[keyof typeof Availability];

export type Choice = {
    key: string;
    label: string;
    shortText: string;
    priceCents: number;
    stock: number | null;
    isDefault: boolean;
    availability: Availability;
    allergens: readonly TermKey[];
    ingredient: TermKey | null;
};

export type ChoiceGroup = {
    key: string;
    title: string;
    staffName: string;
    help: string;
    kind: ChoiceKind;
    isRequired: boolean;
    minimum: number;
    maximum: number;
    shownWhen: { group: string; choices: readonly string[] } | null;
    position: number;
    choices: readonly Choice[];
};

const plain = {
    shortText: '',
    priceCents: 0,
    stock: null,
    isDefault: false,
    availability: Availability.On,
    allergens: [],
    ingredient: null,
} as const satisfies Partial<Choice>;

const groupList = [
    {
        key: 'bodem',
        title: 'Bodem',
        staffName: "Bodem bij pizza's",
        help: 'Kies hoe je de bodem wilt.',
        kind: ChoiceKind.Single,
        isRequired: true,
        minimum: 1,
        maximum: 1,
        shownWhen: null,
        position: 1,
        choices: [
            {
                ...plain,
                key: 'bodem-dun',
                label: 'Dun',
                isDefault: true,
                allergens: ['gluten'],
            },
            {
                ...plain,
                key: 'bodem-dik',
                label: 'Dik',
                shortText: 'Luchtig en hoog',
                priceCents: 110,
                allergens: ['gluten'],
            },
            {
                ...plain,
                key: 'bodem-gevuld',
                label: 'Gevulde rand',
                shortText: 'Met kaas in de rand',
                priceCents: 235,
                allergens: ['gluten', 'melk'],
                ingredient: 'kaas',
            },
        ],
    },
    {
        key: 'saus-bij-rol',
        title: 'Saus',
        staffName: 'Saus bij rollen',
        help: '',
        kind: ChoiceKind.Single,
        isRequired: true,
        minimum: 1,
        maximum: 1,
        shownWhen: null,
        position: 2,
        choices: [
            {
                ...plain,
                key: 'saus-munt',
                label: 'Muntsaus',
                allergens: ['melk'],
            },
            {
                ...plain,
                key: 'saus-peper',
                label: 'Pepersaus',
                shortText: 'Pittig',
            },
            { ...plain, key: 'saus-geen', label: 'Zonder saus' },
        ],
    },
    {
        key: 'saus-bij-schaal',
        title: 'Saus',
        staffName: 'Saus bij schalen',
        help: 'Kies er hoogstens twee.',
        kind: ChoiceKind.Multiple,
        isRequired: false,
        minimum: 0,
        maximum: 2,
        shownWhen: null,
        position: 3,
        choices: [
            {
                ...plain,
                key: 'schaalsaus-yoghurt',
                label: 'Yoghurtsaus',
                allergens: ['melk'],
            },
            {
                ...plain,
                key: 'schaalsaus-tomaat',
                label: 'Tomatensaus',
                ingredient: 'tomaat',
            },
            {
                ...plain,
                key: 'schaalsaus-mosterd',
                label: 'Mosterdsaus',
                priceCents: 45,
                allergens: ['mosterd'],
            },
        ],
    },
    {
        key: 'extra-beleg',
        title: 'Extra beleg',
        staffName: 'Extra beleg, zonder maximum',
        help: 'Kies zo veel als je wilt.',
        kind: ChoiceKind.Multiple,
        isRequired: false,
        minimum: 0,
        maximum: 0,
        shownWhen: null,
        position: 4,
        choices: [
            {
                ...plain,
                key: 'beleg-kaas',
                label: 'Kaas',
                priceCents: 130,
                allergens: ['melk'],
                ingredient: 'kaas',
            },
            {
                ...plain,
                key: 'beleg-ui',
                label: 'Ui',
                priceCents: 55,
                ingredient: 'ui',
            },
            {
                ...plain,
                key: 'beleg-paprika',
                label: 'Paprika',
                priceCents: 85,
                stock: 12,
                ingredient: 'paprika',
            },
            {
                ...plain,
                key: 'beleg-champignon',
                label: 'Champignons',
                priceCents: 95,
                availability: Availability.OffUntilTomorrow,
                ingredient: 'champignon',
            },
        ],
    },
    {
        key: 'toppings',
        title: 'Vulling',
        staffName: 'Vulling van de aardappel',
        help: 'Kies er twee of drie.',
        kind: ChoiceKind.Multiple,
        isRequired: true,
        minimum: 2,
        maximum: 3,
        shownWhen: null,
        position: 5,
        choices: [
            { ...plain, key: 'topping-mais', label: 'Mais', isDefault: true },
            {
                ...plain,
                key: 'topping-olijf',
                label: 'Olijven',
                isDefault: true,
            },
            { ...plain, key: 'topping-kool', label: 'Rode kool' },
            {
                ...plain,
                key: 'topping-ui',
                label: 'Gebakken ui',
                ingredient: 'ui',
            },
        ],
    },
    {
        key: 'drankje-erbij',
        title: 'Drankje erbij?',
        staffName: 'Drankje erbij, ja of nee',
        help: '',
        kind: ChoiceKind.Single,
        isRequired: false,
        minimum: 0,
        maximum: 1,
        shownWhen: null,
        position: 6,
        choices: [
            {
                ...plain,
                key: 'drankje-nee',
                label: 'Nee, dank je',
                isDefault: true,
            },
            {
                ...plain,
                key: 'drankje-ja',
                label: 'Ja, graag',
                priceCents: 215,
            },
        ],
    },
    {
        key: 'welk-drankje',
        title: 'Welk drankje?',
        staffName: 'Welk drankje, alleen na ja',
        help: '',
        kind: ChoiceKind.Single,
        isRequired: true,
        minimum: 1,
        maximum: 1,
        shownWhen: { group: 'drankje-erbij', choices: ['drankje-ja'] },
        position: 7,
        choices: [
            { ...plain, key: 'welk-vlierwolk', label: 'Limonade Vlierwolk' },
            { ...plain, key: 'welk-bron', label: 'Bronwater' },
            {
                ...plain,
                key: 'welk-sneeuw',
                label: 'Yoghurtdrank Sneeuw',
                availability: Availability.Off,
                allergens: ['melk'],
            },
        ],
    },
] as const satisfies readonly ChoiceGroup[];

export type ChoiceGroupKey = (typeof groupList)[number]['key'];
export type ChoiceKey = (typeof groupList)[number]['choices'][number]['key'];

export const choiceGroups: readonly (Omit<ChoiceGroup, 'choices' | 'key'> & {
    key: ChoiceGroupKey;
    choices: readonly (Choice & { key: ChoiceKey })[];
})[] = groupList;
