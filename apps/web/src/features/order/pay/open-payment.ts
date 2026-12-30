import { reportPaymentRedirect } from '~/features/order/actions';
import type { AskedOrder } from '~/features/order/order-address';
import { openAddress } from '~/lib/i18n/open-address';

export function openPayment(address: string, order: AskedOrder): void {
    try {
        openAddress(address);
    } catch {
        if (address.startsWith('https://')) {
            void reportPaymentRedirect(order).catch(() => {
                reportError(new Error('Payment redirect report failed'));
            });
        }
        throw new Error('Payment navigation failed');
    }
}
