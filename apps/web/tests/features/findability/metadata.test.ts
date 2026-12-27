import { TermKind } from '@minomarkt/shared/values/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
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
};

const page = {
    address: '/contact/',
    isOutOfGoogle: false,
    photo: photo('contact'),
    searchDescription: 'Eigen beschrijving',
    searchTitle: 'Eigen titel',
    title: 'Contact',
};

const dish = {
    address: '/product/pizza-test/',
    description: '',
    name: 'Pizza Test',
    photo: null,
    searchDescription: '',
    searchTitle: '',
    text: '',
};

const category = {
    address: '/product-category/kapsalon/',
    name: 'Kapsalon',
    photo: null,
    searchDescription: '',
    searchTitle: '',
    text: 'Friet met döner.',
};

const box = {
    address: '/pakketten/familiebox/',
    description: 'Voor vier.',
    items: [],
    name: 'Familiebox',
    photo: null,
    searchDescription: '',
    searchTitle: '',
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
    updatedAt: '2027-01-05T11:00:00.000Z',
    wordCount: 3,
};

const topic = {
    address: '/kennisbank/?_kb_category=halal',
    isOutOfGoogle: false,
    name: 'Halal',
    searchDescription: 'Alles over halal.',
    searchTitle: '',
};

const term = { kind: TermKind.Allergen, name: 'Melk', text: '' };

const PUBLIC: readonly (readonly [string, Metadata, string])[] = [
    ['a page', contentPageMetadata(page, '', facts), '/contact/'],
    ['an article', articleMetadata(article, facts), article.address],
    ['a dish', dishMetadata(dish, facts), dish.address],
    ['a category', categoryMetadata(category, facts), category.address],
    [
        'a tag',
        tagMetadata({ address: '/product-tag/pittig/', name: 'Pittig' }, facts),
        '/product-tag/pittig/',
    ],
    [
        'the packages page',
        packagesMetadata(
            {
                address: '/pakketten/',
                description: 'Voordelig samen.',
                photo: null,
                title: 'Pakketten',
            },
            facts,
        ),
        '/pakketten/',
    ],
    ['a package', packageMetadata(box, [], facts), box.address],
    ['a topic', topicMetadata(topic, page, '', facts), topic.address],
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
            siteName: 'Mino Grill & Toast',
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
                'Pizza Test. Bestel online bij Mino Grill & Toast in winkelcentrum Voorbeeld, Voorbeeldstad en haal je eten op.',
            title: {
                absolute:
                    'Pizza Test bestellen in Voorbeeldstad | Mino Grill & Toast',
            },
        });
    });

    it('gives a later page of a list its own address', () => {
        expect(categoryMetadata(category, facts, 2)).toMatchObject({
            alternates: {
                canonical: `${SITE}/product-category/kapsalon/?_paged=2`,
            },
            title: { absolute: 'Kapsalon | Mino Grill & Toast | Pagina 2' },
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
        ['search results', searchMetadata('pizza')],
        ['no page', missingMetadata()],
        [
            'a term',
            termMetadata({ ...term, address: '/allergen/melk/' }, facts),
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
