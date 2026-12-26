'use client';

import type { Package } from '@minomarkt/shared/shapes/catalogue';
import Link from 'next/link';

import { Button } from '~/components/ui/button';
import { OrderButton, useVisitor } from '~/features/menu';

import { type DishInPackage, packageNeedsChoices } from '../package-choices';

interface PackageOrderProps {
    readonly className?: string;
    readonly dishes: readonly DishInPackage[];
    readonly isShort?: boolean;
    readonly offered: Package;
}

export function PackageOrder({
    className,
    dishes,
    isShort,
    offered,
}: PackageOrderProps) {
    const { mayOrder } = useVisitor();

    return mayOrder && offered.priceCents !== null ? (
        <OrderButton
            className={className}
            dishes={dishes}
            offered={offered}
        >
            {isShort && !packageNeedsChoices(offered, dishes)
                ? 'In winkelmandje'
                : undefined}
        </OrderButton>
    ) : (
        <Button
            className={className}
            nativeButton={false}
            render={<Link href="/producten/" />}
            variant="dark"
        >
            Bekijk alle gerechten
        </Button>
    );
}
