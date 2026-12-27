import { splitLocale } from '@minomarkt/shared/locale-path';

import { openAddress } from '~/lib/i18n/open-address';
import { folders, routes } from '~/lib/routes';

export const PRIVATE_PARAMETERS = [
    'key',
    'id',
    'email',
    'token',
    'code',
] as const;

export const PRIVATE_PATHS = [
    `${folders.orderReceived}/`,
    `${folders.orderPay}/`,
    routes.checkout.testOrder,
    routes.account.link,
    routes.account.google,
    routes.account.orderAgain,
    routes.newsletterResult,
    routes.stopMessages,
    routes.stockAlert,
    routes.shopMailbox,
    routes.ownData,
    `${folders.preview}/`,
] as const;

const ANY_SITE = 'https://shop.example.test';

export function hasPrivateParameter(address: string): boolean {
    const { searchParams } = new URL(address, ANY_SITE);
    return PRIVATE_PARAMETERS.some((name) => searchParams.has(name));
}

export function isPrivateAddress(address: string): boolean {
    const { pathname } = splitLocale(new URL(address, ANY_SITE).pathname);
    const path = `${pathname}/`;
    return (
        PRIVATE_PATHS.some((start) => path.startsWith(start)) ||
        hasPrivateParameter(address)
    );
}

export function openPrivatePage(address: string): void {
    openAddress(address);
}
