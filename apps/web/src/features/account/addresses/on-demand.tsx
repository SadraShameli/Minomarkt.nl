'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

export const loadForm = askedAgain(
    async () => (await import('./address-form')).AddressForm,
);

export const AddressForm = dynamic(loadForm);
