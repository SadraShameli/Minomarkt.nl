import { useEffect, useRef, useState } from 'react';

import { reportPaymentRedirect } from '~/features/order/actions';
import {
    type AskedOrder,
    privateAddress,
} from '~/features/order/order-address';
import { openAddress, replaceAddress } from '~/lib/i18n/open-address';
import { LONGEST_LEAVING_MS } from '~/lib/page-leaving';
import { useFreshPage } from '~/lib/use-fresh-page';

interface Leaving {
    readonly address: string;
    readonly order: AskedOrder;
    wasHidden: boolean;
    returning: boolean;
}

async function reportBlocked(order: AskedOrder): Promise<void> {
    try {
        await reportPaymentRedirect(order);
    } catch {
        reportError(new Error('Payment redirect report failed'));
    }
}

export function useOpenPayment() {
    const leaving = useRef<Leaving | null>(null);
    const [recovery, setRecovery] = useState<AskedOrder | null>(null);

    useEffect(() => {
        if (!recovery) {
            return;
        }
        const timer = window.setTimeout(() => {
            const payment = leaving.current;
            if (
                payment &&
                !payment.wasHidden &&
                !payment.returning &&
                document.visibilityState === 'visible'
            ) {
                void reportBlocked(recovery);
            }
        }, LONGEST_LEAVING_MS);
        return () => window.clearTimeout(timer);
    }, [recovery]);

    function resume(): void {
        const payment = leaving.current;
        if (
            !payment ||
            payment.returning ||
            !payment.wasHidden ||
            document.visibilityState !== 'visible' ||
            !navigator.onLine
        ) {
            return;
        }
        payment.returning = true;
        try {
            replaceAddress(payment.address);
        } catch {
            payment.returning = false;
            void reportBlocked(payment.order);
        }
    }

    useFreshPage(() => {
        if (leaving.current === null) {
            window.location.reload();
            return;
        }
        leaving.current.wasHidden = true;
        resume();
    });

    useEffect(() => {
        const ended = new AbortController();
        const { signal } = ended;
        function follow(): void {
            if (leaving.current && document.visibilityState === 'hidden') {
                leaving.current.wasHidden = true;
            }
            resume();
        }
        document.addEventListener('visibilitychange', follow, { signal });
        window.addEventListener('online', follow, { signal });
        return () => ended.abort();
    }, []);

    async function openPayment(
        address: string,
        order: AskedOrder,
    ): Promise<void> {
        setRecovery(order);
        const back = privateAddress(order);
        leaving.current = {
            address: back,
            order,
            returning: false,
            wasHidden: document.visibilityState === 'hidden',
        };
        try {
            openAddress(address);
        } catch {
            leaving.current = null;
            await reportBlocked(order);
            if (address !== back) {
                openAddress(back);
            }
        }
    }

    return { openPayment, recovery };
}
