import type {
    CategoryKind,
    CategoryPlace,
    ChoiceKind,
    DishUnit,
    PriceRule,
    TermKind,
} from '@minomarkt/shared/values/catalogue';
import type { VatClass } from '@minomarkt/shared/values/order';

export interface Moment {
    readonly daysFromNow: number;
    readonly time: `${number}:${number}`;
}

type Availability = 'off' | 'off_until_tomorrow' | 'on';

export interface Category {
    readonly address: string;
    readonly hiddenPlaces: readonly CategoryPlace[];
    readonly homeName: string | null;
    readonly homePosition: number | null;
    readonly key: string;
    readonly kind: CategoryKind | null;
    readonly name: string;
    readonly photo: PhotoKey | null;
    readonly searchDescription: string;
    readonly searchTitle: string;
    readonly text: string;
}

interface ChoiceChange {
    readonly availability?: Availability;
    readonly choice: ChoiceKey;
    readonly label?: string;
    readonly priceCents?: number;
    readonly stock?: number;
}

export interface Dish {
    readonly address: string;
    readonly allowBackorder: boolean;
    readonly areAllergensChecked: boolean;
    readonly availability: Availability;
    readonly categories: readonly CategoryKey[];
    readonly choiceChanges: readonly ChoiceChange[];
    readonly choiceGroups: readonly ChoiceGroupKey[];
    readonly depositCents: number | null;
    readonly extras: readonly string[];
    readonly isHidden: boolean;
    readonly isOncePerOrder: boolean;
    readonly isPackaged: boolean | null;
    readonly key: string;
    readonly lowStockAt: number | null;
    readonly name: string;
    readonly noteInMail: string;
    readonly photos: readonly PhotoKey[];
    readonly preorder: {
        readonly orderUntil: Moment;
        readonly pickupInDays: number;
    } | null;
    readonly priceCents: number;
    readonly related: {
        readonly button: {
            readonly address: string;
            readonly opensNewTab: boolean;
            readonly text: string;
        };
        readonly text: string;
        readonly title: string;
    } | null;
    readonly searchDescription: string;
    readonly searchTitle: string;
    readonly shortText: string;
    readonly state: 'draft' | 'published';
    readonly stock: number | null;
    readonly tags: readonly (typeof tags)[number]['key'][];
    readonly terms: readonly TermKey[];
    readonly text: string;
    readonly unit: DishUnit;
    readonly usage: string;
    readonly vat: VatClass | null;
    readonly weightGrams: number | null;
}

export interface Choice {
    readonly allergens: readonly TermKey[];
    readonly availability: Availability;
    readonly ingredient: TermKey | null;
    readonly isDefault: boolean;
    readonly key: string;
    readonly label: string;
    readonly priceCents: number;
    readonly shortText: string;
    readonly stock: number | null;
}

export interface ChoiceGroup {
    readonly choices: readonly (Partial<Choice> &
        Pick<Choice, 'key' | 'label'>)[];
    readonly help?: string;
    readonly isRequired: boolean;
    readonly key: string;
    readonly kind: ChoiceKind;
    readonly maximum: number;
    readonly minimum: number;
    readonly shownWhen?: {
        readonly choices: readonly string[];
        readonly group: string;
    };
    readonly staffName: string;
    readonly title: string;
}

export type PackagePrice =
    | {
          readonly discountCents: number;
          readonly rule: typeof PriceRule.FixedDiscount;
      }
    | { readonly percent: number; readonly rule: typeof PriceRule.Percent }
    | {
          readonly priceCents: number;
          readonly rule: typeof PriceRule.FixedPrice;
      }
    | { readonly rule: typeof PriceRule.Sum };

export interface Package {
    readonly address: string;
    readonly description: string;
    readonly items: readonly {
        readonly amount: number;
        readonly dish: DishKey;
    }[];
    readonly key: string;
    readonly name: string;
    readonly photo: PhotoKey;
    readonly price: PackagePrice;
    readonly searchDescription: string;
    readonly searchTitle: string;
    readonly squarePhoto: PhotoKey | null;
    readonly subtitle: string;
}

export interface Term {
    readonly address: string;
    readonly description: string;
    readonly key: string;
    readonly kind: TermKind;
    readonly name: string;
}

export const photos = [
    { key: 'pizza-zonnewijzer', text: 'Tekening van een pizza met groente' },
    { key: 'kumpir-wolkenveld', text: 'Tekening van een gevulde aardappel' },
    { key: 'rol-noorderwind', text: 'Tekening van een rol met kip' },
    { key: 'schaal-kampvuur', text: 'Tekening van spiesen op een schaal' },
    { key: 'burger-tractor', text: 'Tekening van een burger met kaas' },
    { key: 'salade-vijver', text: 'Tekening van een groene salade' },
    { key: 'limonade-vlierwolk', text: 'Tekening van een blikje' },
    { key: 'taart-honingraat', text: 'Tekening van een stuk taart' },
    { key: 'pakket-duo', text: 'Tekening van twee burgers en twee blikjes' },
    { key: 'pakket-duo-vierkant', text: 'Tekening van een pakket voor twee' },
    { key: 'zaak', text: 'Tekening van de voorkant van een winkel' },
    { key: 'keuken', text: null },
    { key: 'logo-proefkeuken', text: 'Logo van de proefkeuken' },
] as const;

export type PhotoKey = (typeof photos)[number]['key'];

export function photoFile(key: PhotoKey): string {
    return `${key}.${key.startsWith('logo-') ? 'svg' : 'webp'}`;
}

const termList = [
    {
        kind: 'allergen',
        key: 'gluten',
        name: 'Gluten',
        description: 'Zit in tarwe, rogge, gerst en haver.',
    },
    {
        kind: 'allergen',
        key: 'melk',
        name: 'Melk',
        description: 'Zit in kaas, yoghurt en room.',
    },
    {
        kind: 'allergen',
        key: 'ei',
        name: 'Ei',
        description: 'Zit in mayonaise en sommige soorten deeg.',
    },
    {
        kind: 'allergen',
        key: 'noten',
        name: 'Noten',
        description: 'Zoals walnoot, amandel en pistache.',
    },
    {
        kind: 'allergen',
        key: 'sesam',
        name: 'Sesamzaad',
        address: 'sesamzaad',
        description: 'Zit op broodjes en in tahin.',
    },
    {
        kind: 'allergen',
        key: 'soja',
        name: 'Soja',
        description: 'Zit in tofu en sojasaus.',
    },
    {
        kind: 'allergen',
        key: 'mosterd',
        name: 'Mosterd',
        description: 'Zit in mosterd en in sommige sauzen.',
    },
    {
        kind: 'ingredient',
        key: 'kaas',
        name: 'Kaas',
        description: 'Gerechten met kaas.',
    },
    {
        kind: 'ingredient',
        key: 'tomaat',
        name: 'Tomaat',
        description: 'Gerechten met tomaat.',
    },
    {
        kind: 'ingredient',
        key: 'ui',
        name: 'Ui',
        description: 'Gerechten met ui.',
    },
    {
        kind: 'ingredient',
        key: 'champignon',
        name: 'Champignon',
        description: 'Gerechten met champignons.',
    },
    {
        kind: 'ingredient',
        key: 'paprika',
        name: 'Paprika',
        description: 'Gerechten met paprika.',
    },
    {
        kind: 'ingredient',
        key: 'kip',
        name: 'Kip',
        description: 'Gerechten met kip.',
    },
    {
        kind: 'ingredient',
        key: 'rund',
        name: 'Rundvlees',
        address: 'rundvlees',
        description: 'Gerechten met rundvlees.',
    },
    {
        kind: 'ingredient',
        key: 'honing',
        name: 'Honing',
        description: 'Gerechten met honing.',
    },
    {
        kind: 'diet',
        key: 'vegetarisch',
        name: 'Vegetarisch',
        description: 'Zonder vlees en vis.',
    },
    {
        kind: 'diet',
        key: 'veganistisch',
        name: 'Veganistisch',
        description: 'Zonder producten van dieren.',
    },
] as const satisfies readonly (Omit<Term, 'address'> &
    Partial<Term>)[];

export type TermKey = (typeof termList)[number]['key'];

export const terms: readonly (Term & { readonly key: TermKey })[] =
    termList.map((term) => ({ address: term.key, ...term }));

const categoryList = [
    {
        kind: 'pizza',
        key: 'pizzas',
        name: "Pizza's van de proefkeuken",
        address: 'proef-pizzas',
        text: 'Ronde bodems uit de verzonnen oven.',
        photo: 'pizza-zonnewijzer',
        homeName: 'Pizza',
        homePosition: 1,
        searchTitle: "Pizza's om te proberen",
        searchDescription: "Bekijk de verzonnen pizza's van de proefkeuken.",
    },
    {
        kind: 'calzone',
        key: 'gevouwen',
        name: 'Dichtgevouwen',
        address: 'proef-dichtgevouwen',
        text: 'Alles zit binnenin.',
        photo: 'pizza-zonnewijzer',
    },
    {
        kind: 'kumpir',
        key: 'aardappels',
        name: 'Gevulde aardappels',
        address: 'proef-aardappels',
        text: 'Uit de oven, met vulling die je zelf kiest.',
        photo: 'kumpir-wolkenveld',
        homeName: 'Aardappels',
        homePosition: 2,
    },
    {
        kind: 'turkish_pizza',
        key: 'plaatbroden',
        name: 'Plaatbroden',
        address: 'proef-plaatbroden',
        text: 'Dun brood met beleg.',
        photo: 'pizza-zonnewijzer',
    },
    {
        kind: 'wraps',
        key: 'rollen',
        name: 'Rollen',
        address: 'proef-rollen',
        text: 'Handig voor onderweg.',
        photo: 'rol-noorderwind',
        homePosition: 3,
    },
    {
        kind: 'kapsalon',
        key: 'bakken',
        name: 'Bakken met laagjes',
        address: 'proef-bakken',
        text: 'Friet onderop, de rest erboven.',
        photo: 'schaal-kampvuur',
    },
    {
        kind: 'platters',
        key: 'schalen',
        name: 'Schalen',
        address: 'proef-schalen',
        text: 'Voor jezelf of om te delen.',
        photo: 'schaal-kampvuur',
    },
    {
        kind: 'burgers',
        key: 'burgers',
        name: 'Burgers',
        address: 'proef-burgers',
        text: 'Op een zacht broodje.',
        photo: 'burger-tractor',
    },
    {
        kind: 'salads',
        key: 'salades',
        name: 'Salades',
        address: 'proef-salades',
        text: 'Fris uit de koeling.',
        photo: 'salade-vijver',
        hiddenPlaces: ['home'],
    },
    {
        kind: 'drinks',
        key: 'dranken',
        name: 'Dranken',
        address: 'proef-dranken',
        text: 'Koud en lekker.',
        photo: 'limonade-vlierwolk',
        hiddenPlaces: ['header'],
    },
    {
        kind: 'desserts',
        key: 'toetjes',
        name: 'Toetjes',
        address: 'proef-toetjes',
        text: 'Voor na het eten.',
        photo: 'taart-honingraat',
    },
    {
        key: 'winkeltje',
        name: 'Uit het winkeltje',
        address: 'proef-winkeltje',
        text: 'Niet om op te eten.',
        hiddenPlaces: ['home', 'header', 'menu'],
    },
    {
        key: 'seizoen',
        name: 'Van het seizoen',
        address: 'proef-seizoen',
        text: 'Hier staat nu niets.',
    },
] as const satisfies readonly (Partial<Category> &
    Pick<Category, 'address' | 'key' | 'name' | 'text'>)[];

export type CategoryKey = (typeof categoryList)[number]['key'];

export const categories: readonly (Category & {
    readonly key: CategoryKey;
})[] = categoryList.map((category) => ({
    hiddenPlaces: [],
    homeName: null,
    homePosition: null,
    kind: null,
    photo: null,
    searchDescription: '',
    searchTitle: '',
    ...category,
}));

export const tags = [
    { key: 'pittig', name: 'Pittig', address: 'pittig' },
    { key: 'nieuw', name: 'Nieuw', address: 'nieuw' },
] as const;

const groupList = [
    {
        kind: 'single',
        key: 'bodem',
        title: 'Bodem',
        staffName: "Bodem bij pizza's",
        help: 'Kies hoe je de bodem wilt.',
        isRequired: true,
        minimum: 1,
        maximum: 1,
        choices: [
            {
                key: 'bodem-dun',
                label: 'Dun',
                isDefault: true,
                allergens: ['gluten'],
            },
            {
                key: 'bodem-dik',
                label: 'Dik',
                shortText: 'Luchtig en hoog',
                priceCents: 110,
                allergens: ['gluten'],
            },
            {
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
        kind: 'single',
        key: 'saus-bij-rol',
        title: 'Saus',
        staffName: 'Saus bij rollen',
        isRequired: true,
        minimum: 1,
        maximum: 1,
        choices: [
            { key: 'saus-munt', label: 'Muntsaus', allergens: ['melk'] },
            { key: 'saus-peper', label: 'Pepersaus', shortText: 'Pittig' },
            { key: 'saus-geen', label: 'Zonder saus' },
        ],
    },
    {
        kind: 'multiple',
        key: 'saus-bij-schaal',
        title: 'Saus',
        staffName: 'Saus bij schalen',
        help: 'Kies er hoogstens twee.',
        isRequired: false,
        minimum: 0,
        maximum: 2,
        choices: [
            {
                key: 'schaalsaus-yoghurt',
                label: 'Yoghurtsaus',
                allergens: ['melk'],
            },
            {
                key: 'schaalsaus-tomaat',
                label: 'Tomatensaus',
                ingredient: 'tomaat',
            },
            {
                key: 'schaalsaus-mosterd',
                label: 'Mosterdsaus',
                priceCents: 45,
                allergens: ['mosterd'],
            },
        ],
    },
    {
        kind: 'multiple',
        key: 'extra-beleg',
        title: 'Extra beleg',
        staffName: 'Extra beleg, zonder maximum',
        help: 'Kies zo veel als je wilt.',
        isRequired: false,
        minimum: 0,
        maximum: 0,
        choices: [
            {
                key: 'beleg-kaas',
                label: 'Kaas',
                priceCents: 130,
                allergens: ['melk'],
                ingredient: 'kaas',
            },
            { key: 'beleg-ui', label: 'Ui', priceCents: 55, ingredient: 'ui' },
            {
                key: 'beleg-paprika',
                label: 'Paprika',
                priceCents: 85,
                stock: 12,
                ingredient: 'paprika',
            },
            {
                key: 'beleg-champignon',
                label: 'Champignons',
                priceCents: 95,
                availability: 'off_until_tomorrow',
                ingredient: 'champignon',
            },
        ],
    },
    {
        kind: 'multiple',
        key: 'toppings',
        title: 'Vulling',
        staffName: 'Vulling van de aardappel',
        help: 'Kies er twee of drie.',
        isRequired: true,
        minimum: 2,
        maximum: 3,
        choices: [
            { key: 'topping-mais', label: 'Mais', isDefault: true },
            { key: 'topping-olijf', label: 'Olijven', isDefault: true },
            { key: 'topping-kool', label: 'Rode kool' },
            { key: 'topping-ui', label: 'Gebakken ui', ingredient: 'ui' },
        ],
    },
    {
        kind: 'single',
        key: 'drankje-erbij',
        title: 'Drankje erbij?',
        staffName: 'Drankje erbij, ja of nee',
        isRequired: false,
        minimum: 0,
        maximum: 1,
        choices: [
            { key: 'drankje-nee', label: 'Nee, dank je', isDefault: true },
            { key: 'drankje-ja', label: 'Ja, graag', priceCents: 215 },
        ],
    },
    {
        kind: 'single',
        key: 'welk-drankje',
        title: 'Welk drankje?',
        staffName: 'Welk drankje, alleen na ja',
        isRequired: true,
        minimum: 1,
        maximum: 1,
        shownWhen: { group: 'drankje-erbij', choices: ['drankje-ja'] },
        choices: [
            { key: 'welk-vlierwolk', label: 'Limonade Vlierwolk' },
            { key: 'welk-bron', label: 'Bronwater' },
            {
                key: 'welk-sneeuw',
                label: 'Yoghurtdrank Sneeuw',
                availability: 'off',
                allergens: ['melk'],
            },
        ],
    },
] as const satisfies readonly ChoiceGroup[];

export type ChoiceGroupKey = (typeof groupList)[number]['key'];
export type ChoiceKey = (typeof groupList)[number]['choices'][number]['key'];

export const choiceGroups: readonly ChoiceGroup[] = groupList;

const dishList = [
    {
        key: 'pizza-zonnewijzer',
        name: 'Pizza Zonnewijzer',
        shortText: 'Kaas, tomaat en paprika in een kring',
        text: 'Een verzonnen pizza met groente, elke punt een andere kleur.',
        categories: ['pizzas'],
        tags: ['nieuw'],
        photos: ['pizza-zonnewijzer', 'keuken'],
        priceCents: 1137,
        choiceGroups: [
            'bodem',
            'extra-beleg',
            'drankje-erbij',
            'welk-drankje',
        ],
        extras: ['limonade-vlierwolk', 'taart-honingraat'],
        related: {
            title: 'Maak er een avond van',
            text: 'Lekker met iets kouds erbij.',
            button: {
                address: '/product-category/proef-dranken/',
                text: 'Bekijk de dranken',
                opensNewTab: false,
            },
        },
        searchTitle: 'Pizza Zonnewijzer afhalen',
        searchDescription: 'Bestel de verzonnen Pizza Zonnewijzer.',
        terms: ['gluten', 'melk', 'kaas', 'tomaat', 'paprika', 'vegetarisch'],
    },
    {
        key: 'pizza-kompas',
        name: 'Pizza Kompas',
        shortText: 'Champignons en ui in vier richtingen',
        categories: ['pizzas'],
        photos: ['pizza-zonnewijzer'],
        priceCents: 1283,
        choiceGroups: ['bodem', 'extra-beleg'],
        choiceChanges: [
            { priceCents: 60, choice: 'bodem-dik' },
            { label: 'Rand met extra kaas', choice: 'bodem-gevuld', stock: 4 },
            { choice: 'beleg-ui', availability: 'off' },
            { choice: 'beleg-champignon', availability: 'on' },
        ],
        terms: ['gluten', 'melk', 'kaas', 'champignon', 'ui', 'vegetarisch'],
    },
    {
        key: 'calzone-vuurtoren',
        name: 'Calzone Vuurtoren',
        shortText: 'Dichtgevouwen met kaas en kip',
        categories: ['gevouwen'],
        photos: ['pizza-zonnewijzer'],
        priceCents: 1219,
        terms: ['gluten', 'melk', 'kaas', 'kip'],
    },
    {
        key: 'kumpir-wolkenveld',
        name: 'Aardappel Wolkenveld',
        address: 'aardappel-wolkenveld',
        shortText: 'Romige aardappel met vulling naar keuze',
        categories: ['aardappels'],
        photos: ['kumpir-wolkenveld'],
        priceCents: 943,
        choiceGroups: ['toppings'],
        terms: ['melk', 'kaas', 'vegetarisch'],
    },
    {
        key: 'kumpir-duinpad',
        name: 'Aardappel Duinpad',
        address: 'aardappel-duinpad',
        shortText: 'Met rode kool, vandaag uitverkocht',
        categories: ['aardappels'],
        photos: ['kumpir-wolkenveld'],
        priceCents: 987,
        stock: 0,
        terms: ['melk', 'vegetarisch'],
    },
    {
        key: 'plaatbrood-molenwiek',
        name: 'Plaatbrood Molenwiek',
        shortText: 'Gekruid gehakt op dun brood',
        categories: ['plaatbroden'],
        tags: ['pittig'],
        photos: ['pizza-zonnewijzer'],
        priceCents: 463,
        terms: ['gluten', 'rund', 'ui'],
    },
    {
        key: 'plaatbrood-regenboog',
        name: 'Plaatbrood Regenboog',
        shortText: 'Met paprika, tot morgen niet te bestellen',
        categories: ['plaatbroden'],
        photos: ['pizza-zonnewijzer'],
        priceCents: 437,
        availability: 'off_until_tomorrow',
        terms: ['gluten', 'paprika', 'veganistisch', 'vegetarisch'],
    },
    {
        key: 'rol-noorderwind',
        name: 'Rol Noorderwind',
        shortText: 'Kip, sla en saus naar keuze',
        categories: ['rollen'],
        photos: ['rol-noorderwind'],
        priceCents: 817,
        choiceGroups: ['saus-bij-rol', 'extra-beleg'],
        usage: 'Eet de rol warm, het liefst binnen een half uur.',
        terms: ['gluten', 'kip'],
    },
    {
        key: 'rol-tuinhek',
        name: 'Rol Tuinhek',
        shortText: 'Groente en kikkererwten',
        categories: ['rollen'],
        photos: ['rol-noorderwind'],
        priceCents: 763,
        choiceGroups: ['saus-bij-rol'],
        terms: ['gluten', 'sesam', 'veganistisch', 'vegetarisch'],
    },
    {
        key: 'bak-driehoog',
        name: 'Bak Driehoog',
        shortText: 'Friet, vlees en gesmolten kaas',
        categories: ['bakken'],
        photos: ['schaal-kampvuur'],
        priceCents: 1067,
        areAllergensChecked: false,
        terms: ['melk', 'kaas', 'rund'],
    },
    {
        key: 'bak-groentedek',
        name: 'Bak Groentedek',
        shortText: 'Friet met een dikke laag groente',
        categories: ['bakken'],
        photos: ['schaal-kampvuur'],
        priceCents: 973,
        availability: 'off',
        terms: ['vegetarisch'],
    },
    {
        key: 'schaal-kampvuur',
        name: 'Schaal Kampvuur',
        shortText: 'Spiesen met rijst en salade',
        categories: ['schalen'],
        photos: ['schaal-kampvuur'],
        priceCents: 1693,
        weightGrams: 850,
        choiceGroups: ['saus-bij-schaal'],
        noteInMail: 'Vergeet niet: de saus zit apart in een bakje.',
        terms: ['kip', 'rund'],
    },
    {
        key: 'feestschaal-lantaarn',
        name: 'Feestschaal Lantaarn',
        shortText: 'Grote schaal, alleen vooraf te bestellen',
        categories: ['schalen'],
        photos: ['schaal-kampvuur'],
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
        key: 'gemiste-feestschaal',
        name: 'Feestschaal Avondrood',
        address: 'feestschaal-avondrood',
        shortText: 'De besteltijd is voorbij',
        categories: ['schalen'],
        priceCents: 3979,
        stock: 6,
        preorder: {
            pickupInDays: 1,
            orderUntil: { daysFromNow: -1, time: '18:00' },
        },
        terms: ['rund'],
    },
    {
        key: 'gehakt-per-kilo',
        name: 'Gegrild gehakt',
        address: 'proef-gegrild-gehakt',
        shortText: 'Prijs per kilo',
        categories: ['schalen'],
        photos: ['schaal-kampvuur'],
        priceCents: 2159,
        unit: 'kilo',
        weightGrams: 1000,
        isPackaged: false,
        terms: ['rund'],
    },
    {
        key: 'burger-tractor',
        name: 'Burger Tractor',
        shortText: 'Rundvlees met kaas',
        categories: ['burgers'],
        photos: ['burger-tractor'],
        priceCents: 893,
        choiceGroups: ['extra-beleg'],
        terms: ['gluten', 'melk', 'sesam', 'kaas', 'rund'],
    },
    {
        key: 'burger-moestuin',
        name: 'Burger Moestuin',
        shortText: 'Met een groene schijf',
        categories: ['burgers'],
        photos: ['burger-tractor'],
        priceCents: 859,
        terms: ['gluten', 'soja', 'veganistisch', 'vegetarisch'],
    },
    {
        key: 'salade-vijver',
        name: 'Salade Vijver',
        shortText: 'Komkommer, tomaat en munt',
        categories: ['salades'],
        photos: ['salade-vijver'],
        priceCents: 647,
        stock: 2,
        terms: ['tomaat', 'veganistisch', 'vegetarisch'],
    },
    {
        key: 'salade-boomgaard',
        name: 'Salade Boomgaard',
        shortText: 'Appel, walnoot en zachte kaas',
        categories: ['salades'],
        photos: ['salade-vijver'],
        priceCents: 721,
        terms: ['melk', 'noten', 'kaas', 'vegetarisch'],
    },
    {
        key: 'limonade-vlierwolk',
        name: 'Limonade Vlierwolk',
        shortText: 'Blikje van 330 ml',
        categories: ['dranken'],
        photos: ['limonade-vlierwolk'],
        priceCents: 243,
        depositCents: 15,
        terms: ['veganistisch', 'vegetarisch'],
    },
    {
        key: 'water-bron',
        name: 'Bronwater',
        address: 'proef-bronwater',
        shortText: 'Fles van een liter',
        categories: ['dranken'],
        photos: ['limonade-vlierwolk'],
        priceCents: 187,
        stock: 0,
        allowBackorder: true,
        isPackaged: true,
        depositCents: 25,
        terms: ['veganistisch', 'vegetarisch'],
    },
    {
        key: 'thee-ochtendmist',
        name: 'IJsthee Ochtendmist',
        address: 'ijsthee-ochtendmist',
        shortText: 'Vers gezet en gekoeld',
        categories: ['dranken'],
        photos: ['limonade-vlierwolk'],
        priceCents: 317,
        isPackaged: false,
        terms: ['honing', 'vegetarisch'],
    },
    {
        key: 'yoghurtdrank-sneeuw',
        name: 'Yoghurtdrank Sneeuw',
        shortText: 'Fris en een beetje zout',
        categories: ['dranken'],
        photos: ['limonade-vlierwolk'],
        priceCents: 229,
        terms: ['melk', 'vegetarisch'],
    },
    {
        key: 'taart-honingraat',
        name: 'Taart Honingraat',
        shortText: 'Zoete laagjes met honing',
        categories: ['toetjes'],
        photos: ['taart-honingraat'],
        priceCents: 419,
        terms: ['gluten', 'melk', 'ei', 'noten', 'honing', 'vegetarisch'],
    },
    {
        key: 'pudding-schemer',
        name: 'Pudding Schemer',
        shortText: 'Eén per bestelling',
        categories: ['toetjes'],
        photos: ['taart-honingraat'],
        priceCents: 383,
        isOncePerOrder: true,
        isPackaged: true,
        terms: ['melk', 'vegetarisch'],
    },
    {
        key: 'linnen-tas',
        name: 'Linnen tas',
        address: 'proef-linnen-tas',
        shortText: 'Sterke tas met lange hengsels',
        categories: ['winkeltje'],
        photos: ['zaak'],
        priceCents: 679,
        vat: 'high',
        isPackaged: true,
    },
    {
        key: 'verborgen-proefje',
        name: 'Proefje van de kok',
        address: 'proefje-van-de-kok',
        shortText: 'Staat niet in de lijst, wel op zijn eigen adres',
        categories: ['toetjes'],
        priceCents: 0,
        isHidden: true,
        terms: ['vegetarisch'],
    },
    {
        key: 'ontwerp-stoofpot',
        name: 'Stoofpot Winterslaap',
        address: 'stoofpot-winterslaap',
        shortText: 'Nog niet af',
        categories: ['schalen'],
        priceCents: 1357,
        state: 'draft',
        vat: null,
        areAllergensChecked: false,
    },
] as const satisfies readonly (Partial<Dish> &
    Pick<Dish, 'categories' | 'key' | 'name' | 'priceCents' | 'shortText'>)[];

export type DishKey = (typeof dishList)[number]['key'];

export const dishes: readonly (Dish & { readonly key: DishKey })[] =
    dishList.map((dish) => ({
        address: dish.key,
        allowBackorder: false,
        areAllergensChecked: true,
        availability: 'on',
        choiceChanges: [],
        choiceGroups: [],
        depositCents: null,
        extras: [],
        isHidden: false,
        isOncePerOrder: false,
        isPackaged: null,
        lowStockAt: null,
        noteInMail: '',
        photos: [],
        preorder: null,
        related: null,
        searchDescription: '',
        searchTitle: '',
        state: 'published',
        stock: null,
        tags: [],
        terms: [],
        text: '',
        unit: 'piece',
        usage: '',
        vat: 'low',
        weightGrams: null,
        ...dish,
    }));

export const offer = {
    endsAt: { daysFromNow: 12, time: '23:59' },
    name: 'Proefweek',
    prices: [
        { dish: 'calzone-vuurtoren', priceCents: 1049 },
        { dish: 'burger-moestuin', priceCents: 729 },
    ],
    startsAt: { daysFromNow: -2, time: '00:00' },
} as const satisfies {
    readonly endsAt: Moment;
    readonly name: string;
    readonly prices: readonly {
        readonly dish: DishKey;
        readonly priceCents: number;
    }[];
    readonly startsAt: Moment;
};

const packageList = [
    {
        key: 'duo',
        name: 'Pakket Tandem',
        address: 'pakket-tandem',
        subtitle: 'Voor twee',
        description:
            'Twee burgers en twee blikjes. Handig voor een avond samen.',
        photo: 'pakket-duo',
        squarePhoto: 'pakket-duo-vierkant',
        price: { rule: 'percent', percent: 12.5 },
        items: [
            { dish: 'burger-tractor', amount: 2 },
            { dish: 'limonade-vlierwolk', amount: 2 },
        ],
        searchTitle: 'Pakket Tandem voor twee',
        searchDescription: 'Twee verzonnen burgers met twee blikjes.',
    },
    {
        key: 'gezin',
        name: 'Pakket Keukentafel',
        address: 'pakket-keukentafel',
        subtitle: 'Voor vier',
        description:
            "Twee pizza's, een salade en vier blikjes. Iedereen aan tafel.",
        photo: 'pakket-duo',
        price: { priceCents: 3350, rule: 'fixed_price' },
        items: [
            { dish: 'pizza-zonnewijzer', amount: 1 },
            { dish: 'pizza-kompas', amount: 1 },
            { dish: 'salade-boomgaard', amount: 1 },
            { dish: 'limonade-vlierwolk', amount: 4 },
        ],
    },
    {
        key: 'lunch',
        name: 'Pakket Bankje',
        address: 'pakket-bankje',
        subtitle: 'Voor onderweg',
        description:
            'Een rol en ijsthee, met een tas. Eet het op waar je wilt.',
        photo: 'pakket-duo',
        price: { rule: 'fixed_discount', discountCents: 175 },
        items: [
            { dish: 'rol-noorderwind', amount: 1 },
            { dish: 'thee-ochtendmist', amount: 1 },
            { dish: 'linnen-tas', amount: 1 },
        ],
    },
    {
        key: 'feest',
        name: 'Pakket Slinger',
        address: 'pakket-slinger',
        subtitle: 'Voor een klein feest',
        description:
            'Twee schalen en vier stukken taart. Zonder korting, wel makkelijk.',
        photo: 'pakket-duo',
        price: { rule: 'sum' },
        items: [
            { dish: 'schaal-kampvuur', amount: 2 },
            { dish: 'taart-honingraat', amount: 4 },
        ],
    },
    {
        key: 'niet-te-bestellen',
        name: 'Pakket Windstil',
        address: 'pakket-windstil',
        subtitle: 'Nu niet te bestellen',
        description: 'Een van de gerechten staat uit. Kijk later nog eens.',
        photo: 'pakket-duo',
        price: { rule: 'percent', percent: 5 },
        items: [
            { dish: 'bak-groentedek', amount: 1 },
            { dish: 'water-bron', amount: 1 },
        ],
    },
] as const satisfies readonly (Partial<Package> &
    Omit<Package, 'searchDescription' | 'searchTitle' | 'squarePhoto'>)[];

export type PackageKey = (typeof packageList)[number]['key'];

export const packages: readonly (Package & {
    readonly key: PackageKey;
})[] = packageList.map((one) => ({
    searchDescription: '',
    searchTitle: '',
    squarePhoto: null,
    ...one,
}));
