'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const PasswordView = dynamic(
    askedAgain(async () => (await import('./password-view')).PasswordView),
);
