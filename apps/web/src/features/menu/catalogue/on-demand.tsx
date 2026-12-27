'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const CatalogueBar = dynamic(
    askedAgain(async () => (await import('./browser-parts')).CatalogueBar),
);

export const CatalogueList = dynamic(
    askedAgain(async () => (await import('./browser-parts')).CatalogueList),
);

export const CatalogueWishProvider = dynamic(
    askedAgain(
        async () => (await import('./browser-parts')).CatalogueWishProvider,
    ),
);

export const CategoryList = dynamic(
    askedAgain(async () => (await import('./browser-parts')).CategoryList),
);
