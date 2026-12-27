'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const CheckoutForm = dynamic(
    askedAgain(async () => (await import('./checkout-form')).CheckoutForm),
);
