import { splitLocale } from '@minomarkt/shared/locale-path';

import { shownPath } from '~/lib/inside-paths';
import { isCheckout } from '~/lib/is-checkout';

import { openAddress, replaceAddress } from './open-address';

function isCheckoutAt({ pathname }: Pick<URL, 'pathname'>): boolean {
    return isCheckout(shownPath(splitLocale(pathname).pathname));
}

export function opensOwnDocument(address: string): boolean {
    const { location } = window;
    const next = new URL(address, location.href);
    return (
        next.origin === location.origin &&
        isCheckoutAt(next) !== isCheckoutAt(location)
    );
}

export function openDocument(address: string, isReplacing: boolean): void {
    if (isReplacing) {
        replaceAddress(address);
    } else {
        openAddress(address);
    }
}
