'use client';

import dynamic from 'next/dynamic';

export const CheckoutForm = dynamic(
    async () => (await import('./checkout-form')).CheckoutForm,
);
