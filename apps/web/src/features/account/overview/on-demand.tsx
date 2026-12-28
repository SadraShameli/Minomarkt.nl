'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const ClaimOrders = dynamic(
    askedAgain(async () => (await import('./claim-orders')).ClaimOrders),
);
