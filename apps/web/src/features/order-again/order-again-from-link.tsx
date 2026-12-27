'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef } from 'react';

import { Button } from '~/components/ui/button';
import type { OrderAccess } from '~/server/shop';

import { useOrderAgain } from './use-order-again';

export function OrderAgainFromLink({ order }: { readonly order: OrderAccess }) {
    const t = useTranslations('common');
    const hasStarted = useRef(false);
    const { isBusy, orderAgain } = useOrderAgain({ fromLink: true, order });
    const start = useEffectEvent(orderAgain);

    useEffect(() => {
        if (!hasStarted.current) {
            hasStarted.current = true;
            void start();
        }
    }, []);

    return (
        <Button aria-disabled={isBusy} onClick={() => void orderAgain()}>
            {t(isBusy ? 'wait' : 'orderAgain')}
        </Button>
    );
}
