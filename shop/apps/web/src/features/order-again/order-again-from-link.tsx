'use client';

import { useEffect, useEffectEvent, useRef } from 'react';

import { NativeForm } from '~/components/page/native-form';
import { Button } from '~/components/ui/button';
import type { OrderAccess } from '~/server/shop';

import { useOrderAgain } from './use-order-again';
import { orderAgainWithoutScripts } from './without-scripts';

export function OrderAgainFromLink({ order }: { readonly order: OrderAccess }) {
    const hasStarted = useRef(false);
    const ordered = { fromLink: true, order };
    const { isBusy, orderAgain } = useOrderAgain(ordered);
    const start = useEffectEvent(orderAgain);

    useEffect(() => {
        if (!hasStarted.current) {
            hasStarted.current = true;
            void start();
        }
    }, []);

    return (
        <NativeForm
            action={orderAgainWithoutScripts.bind(null, ordered)}
            onSend={() => {
                void orderAgain();
            }}
        >
            <Button aria-disabled={isBusy} type="submit">
                {isBusy ? 'Even geduld' : 'Opnieuw bestellen'}
            </Button>
        </NativeForm>
    );
}
