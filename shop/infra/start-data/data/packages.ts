import { PriceRule } from '@minomarkt/shared/values/catalogue';

import { PublishState } from './dishes.ts';
import type { DishKey } from './dishes.ts';
import type { Moment } from './moment.ts';
import type { PhotoKey } from './photos.ts';

export type PackagePrice =
    | { rule: typeof PriceRule.Sum }
    | { rule: typeof PriceRule.Percent; percent: number }
    | { rule: typeof PriceRule.FixedDiscount; discountCents: number }
    | { rule: typeof PriceRule.FixedPrice; priceCents: number };

export type Package = {
    key: string;
    name: string;
    address: string;
    subtitle: string;
    description: string;
    photo: PhotoKey;
    squarePhoto: PhotoKey | null;
    state: PublishState;
    publishAt: Moment | null;
    price: PackagePrice;
    items: readonly { dish: DishKey; amount: number }[];
    searchTitle: string;
    searchDescription: string;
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
        state: PublishState.Published,
        publishAt: null,
        price: { rule: PriceRule.Percent, percent: 12.5 },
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
        photo: 'pakket-gezin',
        squarePhoto: null,
        state: PublishState.Published,
        publishAt: null,
        price: { rule: PriceRule.FixedPrice, priceCents: 3350 },
        items: [
            { dish: 'pizza-zonnewijzer', amount: 1 },
            { dish: 'pizza-kompas', amount: 1 },
            { dish: 'salade-boomgaard', amount: 1 },
            { dish: 'limonade-vlierwolk', amount: 4 },
        ],
        searchTitle: '',
        searchDescription: '',
    },
    {
        key: 'lunch',
        name: 'Pakket Bankje',
        address: 'pakket-bankje',
        subtitle: 'Voor onderweg',
        description:
            'Een rol en ijsthee, met een tas. Eet het op waar je wilt.',
        photo: 'pakket-lunch',
        squarePhoto: null,
        state: PublishState.Published,
        publishAt: null,
        price: { rule: PriceRule.FixedDiscount, discountCents: 175 },
        items: [
            { dish: 'rol-noorderwind', amount: 1 },
            { dish: 'thee-ochtendmist', amount: 1 },
            { dish: 'linnen-tas', amount: 1 },
        ],
        searchTitle: '',
        searchDescription: '',
    },
    {
        key: 'feest',
        name: 'Pakket Slinger',
        address: 'pakket-slinger',
        subtitle: 'Voor een klein feest',
        description:
            'Twee schalen en vier stukken taart. Zonder korting, wel makkelijk.',
        photo: 'pakket-feest',
        squarePhoto: null,
        state: PublishState.Published,
        publishAt: null,
        price: { rule: PriceRule.Sum },
        items: [
            { dish: 'schaal-kampvuur', amount: 2 },
            { dish: 'taart-honingraat', amount: 4 },
        ],
        searchTitle: '',
        searchDescription: '',
    },
    {
        key: 'niet-te-bestellen',
        name: 'Pakket Windstil',
        address: 'pakket-windstil',
        subtitle: 'Nu niet te bestellen',
        description: 'Een van de gerechten staat uit. Kijk later nog eens.',
        photo: 'pakket-lunch',
        squarePhoto: null,
        state: PublishState.Published,
        publishAt: null,
        price: { rule: PriceRule.Percent, percent: 5 },
        items: [
            { dish: 'bak-groentedek', amount: 1 },
            { dish: 'water-bron', amount: 1 },
        ],
        searchTitle: '',
        searchDescription: '',
    },
    {
        key: 'gepland',
        name: 'Pakket Lentefris',
        address: 'pakket-lentefris',
        subtitle: 'Komt binnenkort',
        description: 'Twee salades met ijsthee. Nog even geduld.',
        photo: 'pakket-lunch',
        squarePhoto: null,
        state: PublishState.Draft,
        publishAt: { daysFromNow: 5, time: '09:00' },
        price: { rule: PriceRule.Percent, percent: 10 },
        items: [
            { dish: 'salade-boomgaard', amount: 2 },
            { dish: 'thee-ochtendmist', amount: 2 },
        ],
        searchTitle: '',
        searchDescription: '',
    },
] as const satisfies readonly Package[];

export type PackageKey = (typeof packageList)[number]['key'];

export const packages: readonly (Package & { key: PackageKey })[] = packageList;
