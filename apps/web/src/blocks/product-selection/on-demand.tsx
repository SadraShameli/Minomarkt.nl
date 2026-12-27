'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const DishGrid = dynamic(
    askedAgain(async () => (await import('./dish-grid')).DishGrid),
);
