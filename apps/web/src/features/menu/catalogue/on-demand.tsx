'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const CatalogueBar = dynamic(
    askedAgain(async () => (await import('./browser-parts')).CatalogueBar),
);

export const CatalogueFace = dynamic(
    askedAgain(async () => (await import('./browser-parts')).CatalogueFace),
);

export const CatalogueHere = dynamic(
    askedAgain(async () => (await import('./browser-parts')).CatalogueHere),
);

export const CatalogueList = dynamic(
    askedAgain(async () => (await import('./browser-parts')).CatalogueList),
);

export const CataloguePackages = dynamic(
    askedAgain(async () => (await import('./browser-parts')).CataloguePackages),
);

export const CategoryList = dynamic(
    askedAgain(async () => (await import('./browser-parts')).CategoryList),
);
