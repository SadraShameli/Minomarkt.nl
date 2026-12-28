'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';
import { nearPart } from '~/lib/near-part';

export const DishShow = dynamic(
    askedAgain(async () => (await import('./dishes/dish-show')).DishShow),
);

export const OpeningHours = nearPart(
    async () => (await import('~/components/page/opening-hours')).OpeningHours,
);
