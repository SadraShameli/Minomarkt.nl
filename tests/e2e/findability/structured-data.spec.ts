import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import type { Package } from '@minomarkt/shared/shapes/catalogue';
import { PageLink } from '@minomarkt/web/src/content/utilities/page-link-list';
import type { APIRequestContext } from '@playwright/test';
import { z } from 'zod';

import type { FoundMenu } from '../fixtures/found-menu.ts';
import type { FoundPages } from '../fixtures/found-pages.ts';
import { expect, test } from '../fixtures/shop.ts';
import { categoryPage, dishPage, packagePage } from '../menu/shop-data.ts';
import { ONE_PROJECT, onSite, type RecordOfPage, recordsIn } from './look.ts';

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

interface KindOfPage {
    readonly address: string;
    readonly own: readonly string[];
}

async function withPhoto(menu: FoundMenu): Promise<Package> {
    const { packages } = await menu.read();
    return (
        packages.find(({ photo }) => photo !== null) ?? (await menu.package())
    );
}

async function readKinds(
    menu: FoundMenu,
    pages: FoundPages,
): Promise<readonly KindOfPage[]> {
    const chosen = async (link: PageLink) => (await pages.chosen(link)).address;
    const [category] = await menu.categories();
    const article = (await pages.articles()).find(
        ({ isInvented, isPublished }) => isPublished && !isInvented,
    );
    return [
        { address: '/', own: ['Restaurant'] },
        { address: await chosen(PageLink.Menu), own: [...PLACED, 'Menu'] },
        {
            address: await chosen(PageLink.Order),
            own: [...PLACED, 'CollectionPage'],
        },
        { address: '/pakketten/', own: [...PLACED, 'CollectionPage'] },
        {
            address: dishPage(await menu.dish()),
            own: [...PLACED, 'Product'],
        },
        {
            address: packagePage(await withPhoto(menu)),
            own: [...PLACED, 'Product'],
        },
        {
            address: await chosen(PageLink.Shop),
            own: ['GroceryStore', 'BreadcrumbList'],
        },
        {
            address: await chosen(PageLink.Catering),
            own: [...PLACED, 'Service'],
        },
        {
            address: await chosen(PageLink.About),
            own: [...PLACED, 'AboutPage'],
        },
        {
            address: await chosen(PageLink.Contact),
            own: [...PLACED, 'ContactPage'],
        },
        { address: await chosen(PageLink.Privacy), own: PLACED },
        { address: await chosen(PageLink.Cookies), own: PLACED },
        ...(category
            ? [
                  {
                      address: categoryPage(category),
                      own: [...PLACED, 'CollectionPage'],
                  },
              ]
            : []),
        ...(article
            ? [{ address: article.address, own: ['Article', 'BreadcrumbList'] }]
            : []),
    ];
}

const WITHOUT = [
    '/winkelmandje/',
    '/afrekenen/',
    '/account/',
    '/zoeken/?zoek=pizza',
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

test('a page of every kind tells Google everything it needs, once', async ({
    menu,
    pages,
    request,
}) => {
    test.slow();
    for (const { address, own } of await readKinds(menu, pages)) {
        await test.step(address, async () => {
            const records = await read(request, address);
            const types = typesOf(records);
            expect(new Set(types).size, types.join(', ')).toBe(types.length);
            expect(types).toEqual(
                expect.arrayContaining([...EVERYWHERE, ...own]),
            );
            for (const record of records) {
                const type = record['@type'];
                const checked = SHAPES[type]?.safeParse(record);
                expect(checked, `${type} is known here`).toBeDefined();
                expect(checked?.error?.issues ?? [], type).toEqual([]);
            }
        });
    }
});

for (const address of WITHOUT) {
    test(`${address} has no records`, async ({ request }) => {
        expect(await read(request, address)).toEqual([]);
    });
}

test('the folds of a legal text are no questions', async ({
    pages,
    request,
}) => {
    const { address } = await pages.chosen(PageLink.Privacy);
    expect(typesOf(await read(request, address))).not.toContain('FAQPage');
});

test('the breadcrumb starts at home and ends at the page', async ({
    menu,
    request,
}) => {
    const address = dishPage(await menu.dish());
    const { itemListElement } = z
        .object({ itemListElement: z.array(z.object({ item: z.string() })) })
        .parse(only(await read(request, address), 'BreadcrumbList'));
    expect(itemListElement.at(0)?.item).toBe(onSite('/'));
    expect(itemListElement.at(-1)?.item).toBe(onSite(address));
});

test('Google hears if a dish can be ordered', async ({
    make,
    menu,
    request,
}) => {
    test.slow();
    const today = dayOf(new Date());
    const off = await make.dish();
    await make.do('/admin/shop/availability', {
        id: off.id,
        seen: 'on',
        wanted: 'off',
    });
    const preorder = (orderUntil: Date) => ({
        details: {
            order_until: orderUntil.toISOString(),
            preorder_day: addDays(today, 4),
        },
    });
    const open = await make.dish(
        preorder(momentOf(addDays(today, 2), '18:00')),
    );
    const late = await make.dish(
        preorder(momentOf(addDays(today, -1), '18:00')),
    );
    for (const [dish, state] of [
        [await menu.dish(), 'InStock'],
        [await menu.shown(off), 'OutOfStock'],
        [await menu.shown(open), 'PreOrder'],
        [await menu.shown(late), 'OutOfStock'],
    ] as const) {
        const product = only(await read(request, dishPage(dish)), 'Product');
        expect(product, state).toMatchObject({
            offers: { availability: `https://schema.org/${state}` },
        });
    }
});

test('a dish says nothing that a visitor cannot see', async ({
    menu,
    page,
}) => {
    const address = dishPage(await menu.dish());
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

test('every question for Google stands on the page', async ({
    page,
    pages,
}) => {
    const { address } = await pages.withBlock('accordion');
    await page.goto(address);
    const { mainEntity } = z
        .object({
            mainEntity: z.array(
                z.object({
                    acceptedAnswer: z.object({ text }),
                    name: text,
                }),
            ),
        })
        .parse(only(await read(page.request, address), 'FAQPage'));
    const shown = (await page.getByRole('main').textContent()) ?? '';
    for (const { acceptedAnswer, name } of mainEntity) {
        expect(shown).toContain(name);
        expect(shown).toContain(acceptedAnswer.text);
    }
});
