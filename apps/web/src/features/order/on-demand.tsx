'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const CancelOrder = dynamic(
    askedAgain(async () => (await import('./order-question')).CancelOrder),
);
export const ChangeOrder = dynamic(
    askedAgain(async () => (await import('./order-question')).ChangeOrder),
);
export const KeepLink = dynamic(
    askedAgain(async () => (await import('./keep-link')).KeepLink),
);
