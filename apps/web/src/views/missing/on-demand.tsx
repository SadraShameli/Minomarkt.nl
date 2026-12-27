'use client';

import dynamic from 'next/dynamic';

export const SlicedDish = dynamic(
    async () => (await import('./sliced-dish')).SlicedDish,
);
