'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const CartScreen = dynamic(
    askedAgain(async () => (await import('./cart-screen')).CartScreen),
);
