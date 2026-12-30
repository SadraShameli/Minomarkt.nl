import 'server-only';

import { paymentAddress } from '@minomarkt/shared/payment-address';
import type { PlacedOrder } from '@minomarkt/shared/shapes/order';

export function whereToPay({
    address,
    payAddress,
}: Pick<PlacedOrder, 'address' | 'payAddress'>): string {
    return paymentAddress(payAddress) ?? address;
}
