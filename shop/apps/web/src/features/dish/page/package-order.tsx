'use client';

import type { Package } from '@minomarkt/shared/shapes/catalogue';

import { ButtonLink } from '~/components/page/button-link';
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
        <ButtonLink className={className} href="/producten/" variant="dark">
            Bekijk alle gerechten
        </ButtonLink>
    );
}
