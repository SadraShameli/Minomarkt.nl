'use client';

import dynamic from 'next/dynamic';

export const CatalogueBar = dynamic(
    async () => (await import('./browser-parts')).CatalogueBar,
);

export const CatalogueList = dynamic(
    async () => (await import('./browser-parts')).CatalogueList,
);

export const CatalogueWishProvider = dynamic(
    async () => (await import('./browser-parts')).CatalogueWishProvider,
);

export const CategoryList = dynamic(
    async () => (await import('./browser-parts')).CategoryList,
);
