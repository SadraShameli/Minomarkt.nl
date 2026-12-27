'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const AddressForm = dynamic(
    askedAgain(async () => (await import('./address-form')).AddressForm),
);
