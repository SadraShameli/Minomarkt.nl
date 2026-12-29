import { TermKind } from '@minomarkt/shared/values/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import type { Metadata } from 'next';
import { describe, expect, it } from 'vitest';

import type { PhotoView } from '~/content/utilities/photo-from-media';
import {
    articleMetadata,
    categoryMetadata,
    closedMetadata,
    contentPageMetadata,
    dishMetadata,
    menuBoardMetadata,
    type MetadataFacts,
    missingMetadata,
    packageMetadata,
    packagesMetadata,
    searchMetadata,
    siteMetadata,
    tagMetadata,
    termMetadata,
    topicMetadata,
} from '~/features/findability/metadata';

const SITE = 'https://shop.example.test';

function photo(name: string, width = 2400): PhotoView {
    return {
        address: `/api/media/file/${name}.webp`,
        alternativeText: name,
        height: width / 2,
        id: name,
        width,
    };
}

function shownPhoto(name: string): string {
    return `${SITE}/_next/image?url=%2Fapi%2Fmedia%2Ffile%2F${name}.webp&w=1200&q=75`;
}

const facts: MetadataFacts = {
    place: { city: 'Voorbeeldstad', locality: 'winkelcentrum Voorbeeld' },
    site: { icon: photo('icoon', 512), socialPhoto: photo('winkel') },
    locale: Locale.Dutch,
    siteAddress: SITE,
    t: translatorIn(Locale.Dutch, 'findability'),
};

const OFFERED = [Locale.English, Locale.Persian];

const page = {
    address: '/contact/',
    isOutOfGoogle: false,
    photo: photo('contact'),
    searchDescription: 'Eigen beschrijving',
    searchTitle: 'Eigen titel',
    title: 'Contact',
    titleLanguages: OFFERED,
};

const dish = {
    paths: {
        en: '/gerecht/test-pizza/',
        nl: '/gerecht/pizza-test/',
    },
    description: '',
    name: 'Pizza Test',
    photo: null,
    searchDescription: '',
    searchTitle: '',
    text: '',
    titleLanguages: OFFERED,
};

const category = {
    paths: { nl: '/categorie/kapsalon/' },
    name: 'Kapsalon',
    photo: null,
    searchDescription: '',
    searchTitle: '',
    text: 'Friet met döner.',
    titleLanguages: OFFERED,
};

const box = {
    paths: { nl: '/pakketten/familiebox/' },
    description: 'Voor vier.',
    items: [],
    name: 'Familiebox',
    photo: null,
    searchDescription: '',
    searchTitle: '',
    titleLanguages: OFFERED,
};

const article = {
    address: '/kennisbank/wat-is-lahmacun/',
    date: '2027-01-04T11:00:00.000Z',
    isOutOfGoogle: false,
    photo: null,
    searchDescription: '',
    searchTitle: '',
    summary: 'Een dunne pizza.',
    title: 'Wat is lahmacun?',
    titleLanguages: OFFERED,
    updatedAt: '2027-01-05T11:00:00.000Z',
    wordCount: 3,
};

const topic = {
    paths: { nl: '/kennisbank/?onderwerp=halal' },
    isOutOfGoogle: false,
    name: 'Halal',
    searchDescription: 'Alles over halal.',
    searchTitle: '',
    titleLanguages: OFFERED,
};

const term = { kind: TermKind.Allergen, name: 'Melk', text: '' };

const PUBLIC: readonly (readonly [string, Metadata, string])[] = [
    ['a page', contentPageMetadata(page, '', facts), '/contact/'],
    ['an article', articleMetadata(article, facts), article.address],
    ['a dish', dishMetadata(dish, facts), dish.paths.nl],
    ['a category', categoryMetadata(category, facts), category.paths.nl],
    [
        'a tag',
        tagMetadata(
            {
                paths: { nl: '/kenmerk/pittig/' },
                name: 'Pittig',
                titleLanguages: OFFERED,
            },
            facts,
        ),
        '/kenmerk/pittig/',
    ],
    [
        'the packages page',
        packagesMetadata(
            {
                address: '/pakketten/',
                description: 'Voordelig samen.',
                photo: null,
                title: 'Pakketten',
                titleLanguages: OFFERED,
            },
            facts,
        ),
        '/pakketten/',
    ],
    ['a package', packageMetadata(box, [], facts), box.paths.nl],
    ['a topic', topicMetadata(topic, page, '', facts), topic.paths.nl],
];

describe('what the owner keeps out of Google', () => {
    const hidden = { isOutOfGoogle: true };

    it.each([
        ['a page', contentPageMetadata({ ...page, ...hidden }, '', facts)],
        ['an article', articleMetadata({ ...article, ...hidden }, facts)],
        ['a topic', topicMetadata({ ...topic, ...hidden }, page, '', facts)],
        [
            'a topic of a hidden list',
            topicMetadata(topic, { ...page, ...hidden }, '', facts),
        ],
    ])('says so for %s, and keeps its links', (_name, { robots }) => {
        expect(robots).toEqual({ follow: true, index: false });
    });
});

describe('the metadata of a public page', () => {
    it.each(PUBLIC)('is complete for %s', (_name, metadata, address) => {
        expect(metadata.robots).toBeUndefined();
        expect(metadata.description).toBeTruthy();
        expect(metadata.alternates).toMatchObject({
            canonical: `${SITE}${address}`,
            types: { 'application/rss+xml': [{ url: '/feed/' }] },
        });
        const { title } = metadata;
        const text =
            typeof title === 'object' && title !== null && 'absolute' in title
                ? title.absolute
                : '';
        expect(text).not.toBe('');
        expect(metadata.openGraph).toMatchObject({
            description: metadata.description,
            locale: 'nl_NL',
            siteName: 'Mino Grill & Pizza',
            title: text,
            url: `${SITE}${address}`,
        });
        expect(metadata.openGraph?.images).toHaveLength(1);
        expect(metadata.twitter).toMatchObject({
            card: 'summary_large_image',
            title: text,
        });
    });

    it('uses own search texts exactly', () => {
        expect(contentPageMetadata(page, 'Tekst', facts)).toMatchObject({
            description: 'Eigen beschrijving',
            title: { absolute: 'Eigen titel' },
        });
    });

    it('makes the texts of a dish by the rules of today', () => {
        expect(dishMetadata(dish, facts)).toMatchObject({
            description:
                'Pizza Test. Bestel online bij Mino Grill & Pizza in winkelcentrum Voorbeeld, Voorbeeldstad en haal je eten op.',
            title: {
                absolute:
                    'Pizza Test bestellen in Voorbeeldstad | Mino Grill & Pizza',
            },
        });
    });

    it('gives a later page of a list its own address', () => {
        expect(categoryMetadata(category, facts, 2)).toMatchObject({
            alternates: {
                canonical: `${SITE}/categorie/kapsalon/?pagina=2`,
            },
            title: { absolute: 'Kapsalon | Mino Grill & Pizza | Pagina 2' },
        });
    });

    it('says when an article was made and changed', () => {
        expect(articleMetadata(article, facts).openGraph).toMatchObject({
            modifiedTime: article.updatedAt,
            publishedTime: article.date,
            type: 'article',
        });
    });
});

describe('the metadata in another language', () => {
    const inLanguage = (locale: Locale): MetadataFacts => ({
        ...facts,
        locale,
        t: translatorIn(locale, 'findability'),
    });

    it('has its own address, and all that the page has', () => {
        const { alternates, openGraph } = dishMetadata(
            dish,
            inLanguage(Locale.Persian),
        );
        expect(alternates).toMatchObject({
            canonical: `${SITE}/fa/dish/pizza-test/`,
        });
        expect(alternates?.languages).toEqual({
            en: `${SITE}/en/dish/test-pizza/`,
            fa: `${SITE}/fa/dish/pizza-test/`,
            nl: `${SITE}/gerecht/pizza-test/`,
            'x-default': `${SITE}/gerecht/pizza-test/`,
        });
        expect(openGraph).toMatchObject({
            locale: 'fa_IR',
            url: `${SITE}/fa/dish/pizza-test/`,
        });
    });

    const polish = inLanguage(Locale.Polish);

    it.each<readonly [string, Metadata, string]>([
        ['a page', contentPageMetadata(page, '', polish), page.address],
        ['an article', articleMetadata(article, polish), article.address],
        ['a dish', dishMetadata(dish, polish), dish.paths.nl],
        ['a category', categoryMetadata(category, polish), category.paths.nl],
        ['a package', packageMetadata(box, [], polish), box.paths.nl],
        [
            'a topic of a list that has no name',
            topicMetadata(
                topic,
                { ...page, titleLanguages: [] },
                '',
                inLanguage(Locale.English),
            ),
            topic.paths.nl,
        ],
    ])(
        'names the Dutch address for %s without a name',
        (_name, { alternates, openGraph }, address) => {
            expect(alternates?.canonical).toBe(`${SITE}${address}`);
            expect(alternates?.languages).not.toHaveProperty('pl');
            expect(openGraph).toMatchObject({ url: `${SITE}${address}` });
        },
    );

    it('has the name of a tag alone, as in Dutch', () => {
        const metadata = tagMetadata(
            {
                paths: { nl: '/kenmerk/pittig/' },
                name: 'Scharf',
                titleLanguages: [Locale.German],
            },
            inLanguage(Locale.German),
        );
        expect(metadata.title).toEqual({
            absolute: 'Scharf | Mino Grill & Pizza',
        });
    });

    it('says of a tag where to pick up', () => {
        const { description } = tagMetadata(
            {
                paths: { nl: '/kenmerk/pittig/' },
                name: 'Pittig',
                titleLanguages: OFFERED,
            },
            facts,
        );
        expect(description).toMatch(
            /^Deze gerechten zijn pittig\. Bestel online bij Mino Grill & Pizza /,
        );
    });

    it('has the title of the dish as text of a photo without words', () => {
        const [shown] = [
            dishMetadata(
                { ...dish, photo: { ...photo('pizza'), alternativeText: '' } },
                inLanguage(Locale.English),
            ).openGraph?.images,
        ].flat();
        expect(shown).toMatchObject({
            alt: 'Pizza Test takeaway in Voorbeeldstad | Mino Grill & Pizza',
        });
    });
});

describe('the photo for social media', () => {
    it('is the own one, else the standard one', () => {
        expect(contentPageMetadata(page, '', facts).openGraph?.images).toEqual([
            {
                alt: 'contact',
                height: 600,
                url: shownPhoto('contact'),
                width: 1200,
            },
        ]);
        expect(dishMetadata(dish, facts).openGraph?.images).toMatchObject([
            { url: shownPhoto('winkel') },
        ]);
    });

    it('keeps the size of a small photo', () => {
        const small = { ...page, photo: photo('klein', 800) };
        expect(
            contentPageMetadata(small, '', facts).openGraph?.images,
        ).toMatchObject([{ height: 400, width: 800 }]);
    });

    it('is left out when there is none', () => {
        const metadata = dishMetadata(dish, {
            ...facts,
            site: { icon: null, socialPhoto: null },
        });
        expect(metadata.openGraph?.images).toBeUndefined();
    });
});

describe('what stays out of search engines', () => {
    it.each([
        ['search results', searchMetadata('pizza', facts)],
        ['no page', missingMetadata(facts)],
        [
            'a term',
            termMetadata({ ...term, paths: { nl: '/allergeen/melk/' } }, facts),
        ],
        [
            'the menu board',
            menuBoardMetadata({ ...page, address: '/menu-tv/' }, '', facts),
        ],
        ['a cart, account, password or preview', closedMetadata('Winkelmand')],
        [
            'a private address',
            contentPageMetadata(
                { ...page, address: '/winkelmail/' },
                '',
                facts,
            ),
        ],
    ])('tells it for %s', (_name, metadata) => {
        expect(metadata.robots).toMatchObject({ index: false });
    });

    it('tells nothing about a private address', () => {
        const metadata = contentPageMetadata(
            { ...page, address: '/mijn-gegevens/' },
            '',
            facts,
        );
        expect(metadata).not.toHaveProperty('openGraph');
        expect(metadata).not.toHaveProperty('alternates');
        expect(metadata).not.toHaveProperty('description');
    });
});

describe('the metadata of the whole site', () => {
    it('has the icon of the shop', () => {
        expect(siteMetadata(facts)).toMatchObject({
            icons: {
                apple: '/api/media/file/icoon.webp',
                icon: { url: '/api/media/file/icoon.webp' },
            },
            metadataBase: new URL(SITE),
        });
        expect(
            siteMetadata({
                ...facts,
                site: { icon: null, socialPhoto: null },
            }).icons,
        ).toBeUndefined();
    });
});
