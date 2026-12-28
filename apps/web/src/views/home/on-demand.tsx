'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const DishShow = dynamic(
    askedAgain(async () => (await import('./dishes/dish-show')).DishShow),
);
