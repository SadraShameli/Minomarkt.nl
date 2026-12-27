'use client';

import type { ComponentProps } from 'react';

import { Button } from '~/components/ui/button';
import { useFreshPage } from '~/lib/use-fresh-page';
import type { OrderAccess } from '~/server/shop';

import { useOrderAgain } from './use-order-again';

interface OrderAgainButtonProps extends Pick<
    ComponentProps<typeof Button>,
    'children' | 'className' | 'size' | 'variant'
> {
    readonly order: OrderAccess;
}

export function OrderAgainButton({ order, ...button }: OrderAgainButtonProps) {
    const { isBusy, orderAgain } = useOrderAgain({ fromLink: false, order });
    useFreshPage();

    return (
        <Button
            aria-disabled={isBusy}
            onClick={() => void orderAgain()}
            {...button}
        />
    );
}
