import { useEffect, useRef } from 'react';

import { reportPaymentRedirect } from '~/features/order/actions';
import {
    type AskedOrder,
    privateAddress,
} from '~/features/order/order-address';
import { openAddress, replaceAddress } from '~/lib/i18n/open-address';
import { useFreshPage } from '~/lib/use-fresh-page';

interface Leaving {
    readonly address: string;
    wasHidden: boolean;
    returning: boolean;
}

export function useOpenPayment() {
    const leaving = useRef<Leaving | null>(null);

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
        replaceAddress(payment.address);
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

    return async (address: string, order: AskedOrder): Promise<void> => {
        if (!address.startsWith('https://')) {
            openAddress(address);
            return;
        }
        const back = privateAddress(order);
        leaving.current = {
            address: back,
            returning: false,
            wasHidden: document.visibilityState === 'hidden',
        };
        try {
            openAddress(address);
        } catch {
            leaving.current = null;
            try {
                await reportPaymentRedirect(order);
            } catch {
                reportError(new Error('Payment redirect report failed'));
            }
            openAddress(back);
        }
    };
}
