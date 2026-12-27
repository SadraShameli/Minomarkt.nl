'use client';

import dynamic from 'next/dynamic';

export const PasswordView = dynamic(
    async () => (await import('./password-view')).PasswordView,
);
