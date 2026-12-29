import type { Metadata } from 'next';

export const NO_OWN_LINKS = {
    address: false,
    date: false,
    email: false,
    telephone: false,
} as const satisfies Metadata['formatDetection'];
