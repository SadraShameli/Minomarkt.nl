'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const MovingRow = dynamic(
    askedAgain(async () => (await import('./moving-row')).MovingRow),
);
