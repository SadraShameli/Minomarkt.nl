import { describe, expect, it } from 'vitest';

import {
    aboutPageNode,
    contactPageNode,
} from '~/features/findability/structured-data/information-page';

import { facts, SITE } from './facts';

const page = {
    address: '/over-ons/',
    changedAt: '2027-01-05T09:05:46.000Z',
    description: 'Maak kennis met ons.',
    headline: 'Over ons in Voorbeeldstad',
    madeAt: '2025-03-08T20:19:43.000Z',
    name: 'Over ons',
    photo: {
        address: '/api/media/file/zaak.webp',
        alternativeText: 'De zaak',
        height: 683,
        id: '2',
        width: 1024,
    },
};

describe('the records of the about and contact page', () => {
    it('have every field of today', () => {
        const url = `${SITE}/over-ons/`;
        const photo = `${SITE}/api/media/file/zaak.webp`;
        expect(aboutPageNode(page, facts)).toEqual({
            '@id': `${url}#schema-webpage`,
            '@type': 'AboutPage',
            dateModified: page.changedAt,
            datePublished: page.madeAt,
            description: page.description,
            headline: page.headline,
            image: {
                '@id': `${url}#schema-article-image`,
                '@type': 'ImageObject',
                contentUrl: photo,
                height: '683',
                url: photo,
                width: '1024',
            },
            isPartOf: `${SITE}/#schema-website`,
            name: 'Over ons',
            publisher: { '@id': `${SITE}/#schema-publishing-organization` },
            thumbnailUrl: photo,
            url,
        });
        expect(
            contactPageNode({ ...page, address: '/contact/' }, facts),
        ).toMatchObject({
            '@id': `${SITE}/contact/#schema-webpage`,
            '@type': 'ContactPage',
        });
    });

    it('leave out what is not known', () => {
        const node = aboutPageNode(
            { ...page, madeAt: null, photo: null },
            facts,
        );
        for (const field of ['datePublished', 'image', 'thumbnailUrl']) {
            expect(node).not.toHaveProperty(field);
        }
    });
});
