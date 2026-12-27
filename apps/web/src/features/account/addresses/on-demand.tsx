'use client';

import dynamic from 'next/dynamic';

export const AddressForm = dynamic(
    async () => (await import('./address-form')).AddressForm,
);
