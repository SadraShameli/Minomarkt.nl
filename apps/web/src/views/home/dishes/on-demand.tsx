'use client';

import dynamic from 'next/dynamic';

export const DishShow = dynamic(
    async () => (await import('./dish-show')).DishShow,
);
