'use client';

import dynamic from 'next/dynamic';

export const SignInColumn = dynamic(
    async () => (await import('./sign-in-column')).SignInColumn,
);
