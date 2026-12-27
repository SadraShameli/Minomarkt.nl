'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const RequestForm = dynamic(
    askedAgain(async () => (await import('./request-form')).RequestForm),
);
