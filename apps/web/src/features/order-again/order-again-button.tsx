'use client';

import type { ComponentProps } from 'react';

import { Button } from '~/components/ui/button';
import { useFreshPage } from '~/lib/use-fresh-page';
import { cn } from '~/lib/utils';
import type { OrderAccess } from '~/server/shop';

import { useOrderAgain } from './use-order-again';

interface OrderAgainButtonProps extends Pick<
    ComponentProps<typeof Button>,
    'children' | 'className' | 'size' | 'variant'
> {
    readonly order: OrderAccess;
}

export function OrderAgainButton({
    className,
    order,
    ...button
}: OrderAgainButtonProps) {
    const { isBusy, orderAgain, prepare } = useOrderAgain({
        fromLink: false,
        order,
    });
    useFreshPage();

    return (
        <Button
            aria-disabled={isBusy}
            className={cn('noscript:hidden', className)}
            onClick={orderAgain}
            onFocus={prepare}
            onPointerDown={prepare}
            onPointerEnter={prepare}
            {...button}
        />
    );
}
