'use client';

import type { ComponentProps } from 'react';

import { Button } from '~/components/ui/button';

import { changeWithoutScripts, submitChange } from './actions';
import type { AskedOrder } from './order-address';
import { PressForm } from './press-form';
import { useOrderPress } from './use-order-press';

interface ChangeOrderProps extends Pick<
    ComponentProps<typeof Button>,
    'children' | 'size' | 'variant'
> {
    readonly order: AskedOrder;
}

export function ChangeOrder({ order, ...button }: ChangeOrderProps) {
    const { isBusy, press } = useOrderPress(order, submitChange);

    return (
        <PressForm
            onPress={() => {
                void press();
            }}
            order={order}
            submit={changeWithoutScripts}
        >
            <Button aria-disabled={isBusy} type="submit" {...button} />
        </PressForm>
    );
}
