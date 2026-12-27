'use client';

import dynamic from 'next/dynamic';

export const MenuCard = dynamic(
    async () => (await import('./menu-card')).MenuCard,
);
