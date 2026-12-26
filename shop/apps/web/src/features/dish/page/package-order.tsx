'use client';

import type { Package } from '@minomarkt/shared/shapes/catalogue';

import { OrderPageLink } from '~/components/page/order-page-link';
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
        <OrderPageLink className={className} variant="dark">
            Bekijk alle gerechten
        </OrderPageLink>
    );
}
