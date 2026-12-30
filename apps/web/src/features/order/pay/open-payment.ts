import { reportPaymentRedirect } from '~/features/order/actions';
import {
    type AskedOrder,
    privateAddress,
} from '~/features/order/order-address';
import { openAddress } from '~/lib/i18n/open-address';

export async function openPayment(
    address: string,
    order: AskedOrder,
): Promise<void> {
    try {
        openAddress(address);
    } catch {
        if (!address.startsWith('https://')) {
            throw new Error('Order navigation failed');
        }
        try {
            await reportPaymentRedirect(order);
        } catch {
            reportError(new Error('Payment redirect report failed'));
        }
        openAddress(privateAddress(order));
    }
}
