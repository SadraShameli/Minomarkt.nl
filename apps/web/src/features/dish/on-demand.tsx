'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const StockAlert = dynamic(
    askedAgain(async () => (await import('./stock-alert')).StockAlert),
);
