'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const MenuCard = dynamic(
    askedAgain(async () => (await import('./whole-card')).WholeCard),
);
