import 'server-only';

import { readMode, ShopMode } from '@minomarkt/shared/mode';
import type { PlacedOrder } from '@minomarkt/shared/shapes/order';

import { environment } from '~/environment';

const MOLLIE = /(?:^|\.)mollie\.com$/;
const SECURE = 'https:';
const THIS_COMPUTER = 'localhost';

function isMollie({ hostname, protocol }: URL): boolean {
    return protocol === SECURE && MOLLIE.test(hostname);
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
        isMollie(target) ||
        isPretendMollie(target);
    return isTrusted ? target.href : null;
}

export function whereToPay({
    address,
    payAddress,
}: Pick<PlacedOrder, 'address' | 'payAddress'>): string {
    return (payAddress && trustedPayAddress(payAddress)) || address;
}
