'use client';

import { type ReactNode, useState } from 'react';

import { onDemand, useLatePart } from '~/lib/on-demand';

const pizza = onDemand(() => import('~/components/drawings/points-pizza'));

export function LivePizza({
    children,
    slices,
}: {
    readonly children: ReactNode;
    readonly slices: number;
}) {
    const [first] = useState(slices);
    const loaded = useLatePart(pizza, slices !== first);

    return loaded === null || slices === first ? (
        children
    ) : (
        <loaded.PointsPizza slices={slices} />
    );
}
