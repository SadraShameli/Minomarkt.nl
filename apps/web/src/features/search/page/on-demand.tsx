'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const loadSearchSection = askedAgain(
    async () => (await import('./search-section')).SearchSection,
);

export const SearchSection = dynamic(loadSearchSection);
