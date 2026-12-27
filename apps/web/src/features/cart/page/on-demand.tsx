'use client';

import dynamic from 'next/dynamic';

export const CartScreen = dynamic(
    async () => (await import('./cart-screen')).CartScreen,
);
