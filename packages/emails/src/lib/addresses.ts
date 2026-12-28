import { localizedPath } from '@minomarkt/shared/locale-path';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';
import * as z from 'zod';

import type { ShopDetails } from '../define.ts';

export const LinkAddress = z.string().regex(/^\/(?![/\\])/);

export type LinkAddress = z.infer<typeof LinkAddress>;

export const MAIL_LETTERS = '/mail/gabarito-latin.woff2';
export const MAIL_LETTERS_EXTENDED = '/mail/gabarito-latin-ext.woff2';
export const MAIL_LOGO = '/mail/logo.png';
export const ACCOUNT_PAGE = '/account/';
export const PRIVACY_PAGE = '/privacybeleid/';

export const DashboardPage = {
    Orders: '/orders',
    Customers: '/customers',
    PersonalData: '/klantgegevens',
    Dishes: '/products',
    Requests: '/aanvragen',
    Reviews: '/beoordelingen',
    Receipts: '/bonnen',
    Figures: '/cijfers',
    Settings: '/settings/winkel',
    Staff: '/settings/medewerkers',
    Status: '/settings/status',
    Log: '/settings/logboek',
} as const;

export type DashboardPage = (typeof DashboardPage)[keyof typeof DashboardPage];

export function onSite(address: LinkAddress, { siteUrl }: ShopDetails): string {
    return new URL(address, siteUrl).href;
}

export function pageOnSite(
    address: LinkAddress,
    shop: ShopDetails,
    locale: Locale,
): string {
    return onSite(localizedPath(address, locale), shop);
}

export function onDashboard(
    address: LinkAddress,
    { dashboardUrl }: ShopDetails,
): string {
    return `${dashboardUrl.replace(/\/$/, '')}${address}`;
}

export function inDashboard(
    page: DashboardPage,
    shop: ShopDetails,
    part?: Id,
): string {
    const address =
        part === undefined ? page : `${page}/${encodeURIComponent(part)}`;
    return onDashboard(address, shop);
}
