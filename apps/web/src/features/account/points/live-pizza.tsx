'use client';

import { type ReactNode, useState } from 'react';

import { onDemand, useLatePart } from '~/lib/on-demand';

const pizza = onDemand(
    async () =>
        (await import('~/components/drawings/points-pizza')).PointsPizza,
);

export function LivePizza({
    children,
    slices,
}: {
    readonly children: ReactNode;
    readonly slices: number;
}) {
    const [first] = useState(slices);
    const Pizza = useLatePart(pizza, slices !== first);

    return Pizza === null || slices === first ? (
        children
    ) : (
        <Pizza slices={slices} />
    );
}
