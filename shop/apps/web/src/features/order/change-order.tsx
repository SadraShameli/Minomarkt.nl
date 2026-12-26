'use client';

import type { ComponentProps } from 'react';

import { Button } from '~/components/ui/button';

import { submitChange } from './actions';
import type { AskedOrder } from './order-address';
import { useOrderPress } from './use-order-press';

interface ChangeOrderProps extends Pick<
    ComponentProps<typeof Button>,
    'children' | 'className' | 'size' | 'variant'
> {
    readonly order: AskedOrder;
}

export function ChangeOrder({ order, ...button }: ChangeOrderProps) {
    const { isBusy, press } = useOrderPress(order, submitChange);

    return (
        <Button
            aria-disabled={isBusy}
            onClick={() => {
                void press();
            }}
            {...button}
        />
    );
}
