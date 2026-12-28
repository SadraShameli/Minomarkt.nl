'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const FaultView = dynamic(
    askedAgain(async () => (await import('./fault-view')).FaultView),
);
