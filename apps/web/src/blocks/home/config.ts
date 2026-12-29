import type { Block, GroupField } from 'payload';

import { facts } from '~/content/fields/facts';
import { link } from '~/content/fields/link';
import { part } from '~/content/fields/part';
import { photo } from '~/content/fields/photo';
import { quotes } from '~/content/fields/quotes';
import { ShopItemKind, shopItems } from '~/content/fields/shop-items';
import { usualText } from '~/content/utilities/usual-text';

const MOST_DISHES = 12;

function step(name: string, label: string): GroupField {
    return {
        fields: [
            { label: 'Kop', localized: true, name: 'title', type: 'text' },
            {
                admin: { rows: 2 },
                label: 'Tekst',
                localized: true,
                name: 'text',
                type: 'textarea',
            },
        ],
        label,
        name,
        type: 'group',
    };
}

export const home: Block = {
    slug: 'home',
    fields: [
        {
            admin: {
                description:
                    'Niet zichtbaar op de homepage. Google en schermlezers lezen deze kop wel.',
            },
            label: 'Kop voor Google',
            localized: true,
            name: 'title',
            required: true,
            type: 'text',
        },
        shopItems({
            description:
                'De eerste groep gerechten, bovenaan. Sleep ze in de gewenste volgorde. Alleen zichtbare gerechten die op voorraad zijn staan erin.',
            kind: ShopItemKind.Dish,
            label: 'Favorieten',
            maximum: MOST_DISHES,
            name: 'dishes',
        }),
        {
            admin: {
                description:
                    'De openingstijden, de kaart en de zin met het adres maakt de site zelf.',
            },
            fields: [
                {
                    admin: {
                        description:
                            'Staat achter de zin met het adres. Leeg: er staat alleen het adres.',
                        rows: 3,
                    },
                    label: 'Tekst',
                    localized: true,
                    name: 'text',
                    type: 'textarea',
                },
                photo({
                    description:
                        'De grote foto. Leeg: de tekst gebruikt de hele breedte.',
                }),
                facts({ hasLinks: true }),
            ],
            label: 'Onze winkel',
            name: 'shop',
            type: 'group',
        },
        part({ label: 'Catering', name: 'catering' }, [
            { label: 'Kop', localized: true, name: 'title', type: 'text' },
            {
                admin: { description: 'Staat onder de kop.', rows: 3 },
                label: 'Tekst',
                localized: true,
                name: 'text',
                type: 'textarea',
            },
            photo({
                description:
                    'De grote foto. Leeg: de tekst gebruikt de hele breedte.',
            }),
            facts(),
            link({
                description: 'Staat onderaan. Leeg: er staat geen knop.',
                label: 'Knop',
                name: 'button',
            }),
        ]),
        part({ label: 'Beoordelingen', name: 'reviews' }, [
            {
                admin: {
                    description:
                        'Bepaalt hoeveel sterren er gevuld zijn. Gebruik een punt voor een halve, bijvoorbeeld 4.8. Leeg: geen sterren en geen cijfer.',
                    step: 0.1,
                },
                label: 'Cijfer bij Google',
                name: 'rating',
                type: 'number',
            },
            {
                admin: { description: 'Bijvoorbeeld: op Google.' },
                label: 'Tekst achter het cijfer',
                localized: true,
                name: 'ratingText',
                type: 'text',
            },
            quotes(),
        ]),
        part({ label: 'Zo bestel je', name: 'steps' }, [
            { label: 'Kop', localized: true, name: 'title', type: 'text' },
            step('first', 'Stap 1'),
            step('second', 'Stap 2'),
            step('third', 'Stap 3'),
        ]),
        part(
            {
                description:
                    'De nieuwste artikelen komen er vanzelf in te staan.',
                label: 'Uit de kennisbank',
                name: 'articles',
            },
            [
                {
                    defaultValue: usualText(
                        ({ pages }) => pages.usual.articles,
                    ),
                    label: 'Kop',
                    localized: true,
                    name: 'title',
                    type: 'text',
                },
            ],
        ),
    ],
    labels: { plural: 'Homepage', singular: 'Homepage' },
};
