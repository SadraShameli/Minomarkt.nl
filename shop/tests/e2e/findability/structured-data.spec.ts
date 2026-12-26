import type { APIRequestContext } from '@playwright/test';
import { z } from 'zod';

import { questions } from '../../../infra/start-data/data/pages.ts';
import { expect, test } from '../fixtures/shop.ts';
import { categoryOf } from '../menu/catalogue-steps.ts';
import { dishOf, dishPage, packagePage } from '../menu/shop-data.ts';
import {
    ONE_PROJECT,
    onSite,
    type RecordOfPage,
    recordsIn,
} from './look.ts';

const text = z.string().trim().min(1);
const url = z.url();
const moment = z.iso.datetime({ offset: true });
const manyOf = <Shape extends z.ZodType>(shape: Shape) =>
    z.union([shape.transform((one) => [one]), z.array(shape).min(1)]);

const Business = z.object({
    '@id': url,
    address: z.object({
        '@type': z.literal('PostalAddress'),
        addressCountry: text,
        addressLocality: text,
        postalCode: text,
        streetAddress: text,
    }),
    name: text,
    openingHoursSpecification: z.array(z.object({ dayOfWeek: z.unknown() })),
    telephone: text,
    url,
});

const Offer = z.object({
    '@type': z.literal('Offer'),
    availability: z.enum([
        'https://schema.org/InStock',
        'https://schema.org/OutOfStock',
        'https://schema.org/PreOrder',
    ]),
    price: z.coerce.number().positive(),
    priceCurrency: z.literal('EUR'),
});

const Information = z.object({
    '@id': url,
    dateModified: moment,
    description: text,
    headline: text,
    name: text,
    url,
});

const MenuSection: z.ZodType = z.object({
    get hasMenuSection() {
        return z.array(MenuSection).optional();
    },
    hasMenuItem: z
        .array(z.object({ name: text, offers: Offer.optional(), url }))
        .optional(),
    name: text,
});

const SHAPES: Readonly<Record<string, z.ZodType>> = {
    AboutPage: Information,
    Article: z.object({
        author: z.object({ '@id': url }),
        dateModified: moment,
        datePublished: moment,
        headline: text,
        image: url,
        mainEntityOfPage: url,
        publisher: z.object({ '@id': url }),
    }),
    BreadcrumbList: z.object({
        itemListElement: z
            .array(
                z.object({
                    '@type': z.literal('ListItem'),
                    item: url,
                    name: text,
                    position: z.int().positive(),
                }),
            )
            .min(2),
    }),
    CollectionPage: z.object({
        mainEntity: z.object({
            '@type': z.literal('ItemList'),
            itemListElement: z
                .array(z.object({ name: text, position: z.int(), url }))
                .min(1),
        }),
        url,
    }),
    ContactPage: Information,
    FAQPage: z.object({
        mainEntity: z
            .array(
                z.object({
                    '@type': z.literal('Question'),
                    acceptedAnswer: z.object({
                        '@type': z.literal('Answer'),
                        text,
                    }),
                    name: text,
                }),
            )
            .min(1),
    }),
    GroceryStore: Business,
    Menu: z.object({ '@id': url, hasMenuSection: z.array(MenuSection).min(1) }),
    Organization: z.object({ '@id': url, name: text, url }),
    Product: z.object({
        '@id': url,
        image: manyOf(url),
        name: text,
        offers: Offer,
        url,
    }),
    Restaurant: Business.extend({ servesCuisine: manyOf(text) }),
    Service: z.object({ name: text, provider: z.object({ '@id': url }), url }),
    WebSite: z.object({ '@id': url, name: text, url }),
};

const EVERYWHERE = ['Organization', 'WebSite'] as const;
const PLACED = ['Restaurant', 'BreadcrumbList'] as const;

const PAGES: readonly (readonly [string, readonly string[]])[] = [
    ['/', ['Restaurant']],
    ['/menu/', [...PLACED, 'Menu']],
    ['/producten/', [...PLACED, 'CollectionPage']],
    [
        `/product-category/${categoryOf('burgers').address}/`,
        [...PLACED, 'CollectionPage'],
    ],
    ['/product-tag/proef-pittig/', [...PLACED, 'CollectionPage']],
    ['/pakketten/', [...PLACED, 'CollectionPage']],
    [dishPage('burger-tractor'), [...PLACED, 'Product']],
    [packagePage('duo'), [...PLACED, 'Product']],
    ['/winkel/', ['GroceryStore', 'BreadcrumbList']],
    ['/catering/', [...PLACED, 'Service', 'FAQPage']],
    ['/over-ons/', [...PLACED, 'AboutPage']],
    ['/contact/', [...PLACED, 'ContactPage']],
    [
        '/kennisbank/hoeveel-eten-voor-een-groep/',
        ['Article', 'BreadcrumbList'],
    ],
    ['/vragen/', [...PLACED, 'FAQPage']],
    ['/privacybeleid/', PLACED],
    ['/cookiebeleid/', PLACED],
];

const WITHOUT = [
    '/cart/',
    '/afrekenen/',
    '/account/',
    '/?s=pizza',
    '/besloten/',
    '/menu-tv/',
    '/dit-adres-is-er-niet/',
];

function typesOf(records: readonly RecordOfPage[]): string[] {
    return records.map((record) => record['@type']);
}

async function read(
    request: APIRequestContext,
    address: string,
): Promise<RecordOfPage[]> {
    return recordsIn(await request.get(onSite(address)));
}

function only(records: readonly RecordOfPage[], type: string): RecordOfPage {
    const [record, second] = records.filter((one) => one['@type'] === type);
    if (record === undefined || second !== undefined) {
        throw new Error(`There is not one ${type}.`);
    }
    return record;
}

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'The source of a page is the same in every browser.',
    );
});

for (const [address, own] of PAGES) {
    test(`${address} tells Google everything it needs, once`, async ({
        request,
    }) => {
        const records = await read(request, address);
        const types = typesOf(records);
        expect(new Set(types).size, types.join(', ')).toBe(types.length);
        expect(types).toEqual(expect.arrayContaining([...EVERYWHERE, ...own]));
        for (const record of records) {
            const type = record['@type'];
            const checked = SHAPES[type]?.safeParse(record);
            expect(checked, `${type} is known here`).toBeDefined();
            expect(checked?.error?.issues ?? [], type).toEqual([]);
        }
    });
}

for (const address of WITHOUT) {
    test(`${address} has no records`, async ({ request }) => {
        expect(await read(request, address)).toEqual([]);
    });
}

test('the folds of a legal text are no questions', async ({ request }) => {
    expect(typesOf(await read(request, '/privacybeleid/'))).not.toContain(
        'FAQPage',
    );
});

test('the breadcrumb starts at home and ends at the page', async ({
    request,
}) => {
    const address = dishPage('burger-tractor');
    const { itemListElement } = z
        .object({ itemListElement: z.array(z.object({ item: z.string() })) })
        .parse(only(await read(request, address), 'BreadcrumbList'));
    expect(itemListElement.at(0)?.item).toBe(onSite('/'));
    expect(itemListElement.at(-1)?.item).toBe(onSite(address));
});

for (const [key, state] of [
    ['burger-tractor', 'InStock'],
    ['bak-groentedek', 'OutOfStock'],
    ['plaatbrood-regenboog', 'OutOfStock'],
    ['feestschaal-lantaarn', 'PreOrder'],
    ['gemiste-feestschaal', 'OutOfStock'],
] as const) {
    test(`${dishOf(key).name} is ${state} for Google`, async ({ request }) => {
        const product = only(await read(request, dishPage(key)), 'Product');
        expect(product).toMatchObject({
            offers: { availability: `https://schema.org/${state}` },
        });
    });
}

test('a dish says nothing that a visitor cannot see', async ({ page }) => {
    const address = dishPage('burger-tractor');
    await page.goto(address);
    const product = z
        .object({ name: text, offers: Offer })
        .parse(only(await read(page.request, address), 'Product'));
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 1 })).toHaveText(
        product.name,
    );
    await expect(main).toContainText(
        product.offers.price.toFixed(2).replace('.', ','),
    );
});

test('every question for Google stands on the page', async ({ page }) => {
    await page.goto('/vragen/');
    const { mainEntity } = z
        .object({
            mainEntity: z.array(
                z.object({
                    acceptedAnswer: z.object({ text }),
                    name: text,
                }),
            ),
        })
        .parse(only(await read(page.request, '/vragen/'), 'FAQPage'));
    const shown = (await page.getByRole('main').textContent()) ?? '';
    for (const { acceptedAnswer, name } of mainEntity) {
        expect(shown).toContain(name);
        expect(shown).toContain(acceptedAnswer.text);
    }
    expect(mainEntity.map(({ name }) => name)).toEqual(
        expect.arrayContaining(
            questions
                .filter(
                    ({ group, key }) =>
                        group !== 'groepen' && key !== 'vraag-ander',
                )
                .map(({ question }) => question),
        ),
    );
});
