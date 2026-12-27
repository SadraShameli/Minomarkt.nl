'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const SlicedDish = dynamic(
    askedAgain(async () => (await import('./sliced-dish')).SlicedDish),
);
