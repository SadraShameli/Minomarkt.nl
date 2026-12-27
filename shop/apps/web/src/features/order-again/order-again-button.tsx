'use client';

import type { ComponentProps } from 'react';

import { NativeForm } from '~/components/page/native-form';
import { Button } from '~/components/ui/button';
import { useFreshPage } from '~/lib/use-fresh-page';
import type { OrderAccess } from '~/server/shop';

import { useOrderAgain } from './use-order-again';
import { orderAgainWithoutScripts } from './without-scripts';

interface OrderAgainButtonProps extends Pick<
    ComponentProps<typeof Button>,
    'children' | 'className' | 'size' | 'variant'
> {
    readonly order: OrderAccess;
}

export function OrderAgainButton({
    order,
    ...button
}: OrderAgainButtonProps) {
    const ordered = { fromLink: false, order };
    const { isBusy, orderAgain } = useOrderAgain(ordered);
    useFreshPage();

    return (
        <NativeForm
            action={orderAgainWithoutScripts.bind(null, ordered)}
            onSend={() => {
                void orderAgain();
            }}
        >
            <Button aria-disabled={isBusy} type="submit" {...button} />
        </NativeForm>
    );
}
