'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const LateDishRow = dynamic(
    askedAgain(async () => (await import('./dish-row')).DishRow),
);
