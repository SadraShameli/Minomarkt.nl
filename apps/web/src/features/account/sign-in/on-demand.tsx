'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const SignInColumn = dynamic(
    askedAgain(async () => (await import('./sign-in-column')).SignInColumn),
);
