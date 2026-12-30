import 'server-only';

import { readMode, ShopMode } from '@minomarkt/shared/mode';
import type { PlacedOrder } from '@minomarkt/shared/shapes/order';

import { environment } from '~/environment';

const MOLLIE = /(?:^|\.)mollie\.com$/;
const IDEAL_HOST = 'pay.ideal.nl';
const SECURE = 'https:';
const THIS_COMPUTER = 'localhost';

function isPaymentPage({ host, hostname, protocol }: URL): boolean {
    return (
        protocol === SECURE &&
        (host === IDEAL_HOST || MOLLIE.test(hostname))
    );
}

function isPretendMollie({ hostname }: URL): boolean {
    return readMode() === ShopMode.Local && hostname === THIS_COMPUTER;
}

export function trustedPayAddress(address: string): string | null {
    const own = environment.SITE_ADDRESS;
    if (!URL.canParse(address, own)) {
        return null;
    }
    const target = new URL(address, own);
    const isTrusted =
        target.origin === new URL(own).origin ||
        isPaymentPage(target) ||
        isPretendMollie(target);
    return isTrusted ? target.href : null;
}

export function whereToPay({
    address,
    payAddress,
}: Pick<PlacedOrder, 'address' | 'payAddress'>): string {
    return (payAddress && trustedPayAddress(payAddress)) || address;
}
