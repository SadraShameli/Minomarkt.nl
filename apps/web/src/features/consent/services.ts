import { ConsentKind } from '@minomarkt/shared/values/people';

import { LOCALE_COOKIE } from '~/lib/i18n/locale-cookie';
import type { Messages } from '~/lib/i18n/messages';

import type { AskedKind } from './choice';
import { CHOICE_COOKIE, MAP_COOKIE } from './choice';

export const ServiceStart = {
    Always: 'always',
    UntilRefused: 'until_refused',
    AfterYes: 'after_yes',
} as const;
export type ServiceStart = (typeof ServiceStart)[keyof typeof ServiceStart];

const StorePlace = {
    Cookie: 'cookie',
    Tab: 'tab',
    Browser: 'browser',
} as const;
type StorePlace = (typeof StorePlace)[keyof typeof StorePlace];

type CookieWords = Messages['pages']['cookies'];
type Purpose = keyof CookieWords['purposes'];

export const AS_LONG_AS_THE_CART = 'cart';
type Period = keyof CookieWords['periods'] | typeof AS_LONG_AS_THE_CART;

export type StoredValue = {
    readonly name: string;
    readonly place: StorePlace;
    readonly purpose: Purpose;
    readonly period: Period;
};

export type ConsentService = {
    readonly id: keyof CookieWords['services'];
    readonly kind: ConsentKind;
    readonly start: ServiceStart;
    readonly sharedWith: string | null;
    readonly stored: readonly StoredValue[];
};

const ANY_ENDING = '*';

function cookie(name: string, purpose: Purpose, period: Period): StoredValue {
    return { name, place: StorePlace.Cookie, purpose, period };
}

function inTab(name: string, purpose: Purpose, period: Period): StoredValue {
    return { name, place: StorePlace.Tab, purpose, period };
}

function inBrowser(
    name: string,
    purpose: Purpose,
    period: Period,
): StoredValue {
    return { name, place: StorePlace.Browser, purpose, period };
}

export const SERVICES: readonly ConsentService[] = [
    {
        id: 'shop',
        kind: ConsentKind.Functional,
        start: ServiceStart.Always,
        sharedWith: null,
        stored: [
            cookie('__Host-mino_cart', 'cart', AS_LONG_AS_THE_CART),
            cookie('mino_cart_count', 'cartCount', AS_LONG_AS_THE_CART),
            cookie('__Host-mino_welcome', 'welcome', AS_LONG_AS_THE_CART),
            cookie('__Host-mino_told_coupons', 'toldCoupons', 'minutes30'),
            cookie('__Host-mino_customer', 'customer', 'customer'),
            cookie('mino_signed_in', 'signedIn', 'signedIn'),
            cookie('__Host-mino_account_link', 'accountLink', 'link'),
            cookie('mino_messages', 'messages', 'seen'),
            cookie('mino_page_*', 'pagePassword', 'days10'),
            cookie(CHOICE_COOKIE, 'choice', 'year'),
            cookie(LOCALE_COOKIE, 'language', 'year'),
            cookie('__Host-mino_order_pass', 'orderPass', 'testOrder'),
            inTab('mino-checkout-draft', 'checkoutDraft', 'orderOrTab'),
            inTab('mino-order-again-*', 'orderAgain', 'cartOrTab'),
            inTab('mino-form-draft', 'formDraft', 'hourOrTab'),
            inBrowser('mino-tv-theme-choice', 'menuBoard', 'cleared'),
            inBrowser('mino-tv-print', 'menuBoard', 'cleared'),
            inBrowser('mino-tv-last-download', 'menuBoard', 'cleared'),
        ],
    },
    {
        id: 'googleSignIn',
        kind: ConsentKind.Functional,
        start: ServiceStart.Always,
        sharedWith: 'Google',
        stored: [
            cookie('__Host-mino_google_state', 'googleState', 'minutes20'),
        ],
    },
    {
        id: 'mollie',
        kind: ConsentKind.Functional,
        start: ServiceStart.Always,
        sharedWith: 'Mollie',
        stored: [],
    },
    {
        id: 'algolia',
        kind: ConsentKind.Functional,
        start: ServiceStart.Always,
        sharedWith: 'Algolia',
        stored: [],
    },
    {
        id: 'tagManager',
        kind: ConsentKind.Statistics,
        start: ServiceStart.UntilRefused,
        sharedWith: 'Google',
        stored: [],
    },
    {
        id: 'analytics',
        kind: ConsentKind.Statistics,
        start: ServiceStart.UntilRefused,
        sharedWith: 'Google',
        stored: [
            cookie('_ga', 'returning', 'years2'),
            cookie('_ga_*', 'returning', 'years2'),
            cookie('mino_analytics_flash', 'analyticsFlash', 'minutes2'),
        ],
    },
    {
        id: 'origin',
        kind: ConsentKind.Statistics,
        start: ServiceStart.UntilRefused,
        sharedWith: null,
        stored: [
            cookie('mino_origin', 'origin', 'browser'),
        ],
    },
    {
        id: 'clarity',
        kind: ConsentKind.Statistics,
        start: ServiceStart.AfterYes,
        sharedWith: 'Microsoft',
        stored: [
            cookie('_clck', 'returning', 'year'),
            cookie('_clsk', 'joinPages', 'day'),
        ],
    },
    {
        id: 'algoliaMeasuring',
        kind: ConsentKind.Statistics,
        start: ServiceStart.AfterYes,
        sharedWith: 'Algolia',
        stored: [
            cookie('_ALGOLIA', 'searcher', 'months6'),
            cookie('mino_algolia_attribution', 'searchChoice', 'days14'),
            inBrowser('AlgoliaObjectQueryCache', 'searchWord', 'refusal'),
        ],
    },
    {
        id: 'sentry',
        kind: ConsentKind.Statistics,
        start: ServiceStart.AfterYes,
        sharedWith: 'Sentry',
        stored: [
            inTab('sentryReplaySession', 'recording', 'tab'),
        ],
    },
    {
        id: 'ads',
        kind: ConsentKind.Marketing,
        start: ServiceStart.AfterYes,
        sharedWith: 'Google',
        stored: [],
    },
    {
        id: 'maps',
        kind: ConsentKind.Marketing,
        start: ServiceStart.AfterYes,
        sharedWith: 'Google',
        stored: [
            cookie(MAP_COOKIE, 'map', 'year'),
        ],
    },
    {
        id: 'reviews',
        kind: ConsentKind.Marketing,
        start: ServiceStart.AfterYes,
        sharedWith: 'Google',
        stored: [],
    },
    {
        id: 'staff',
        kind: ConsentKind.Functional,
        start: ServiceStart.Always,
        sharedWith: null,
        stored: [
            cookie('__Host-staff', 'staff', 'hours10'),
            cookie('__Host-medusa', 'staff', 'hours10'),
            cookie('__Host-staff_state', 'staffState', 'minutes10'),
            cookie('__Host-mino_preview', 'dishPreview', 'hour'),
            cookie('__prerender_bypass', 'pagePreview', 'browser'),
            cookie('payload-*', 'staffLook', 'year'),
            inBrowser('lng', 'staffLanguage', 'cleared'),
            inBrowser('medusa_admin_theme', 'staffTheme', 'cleared'),
            inBrowser('notificationsLastReadAt', 'staffNotices', 'cleared'),
            inTab('medusa_preload_error_reloaded_at', 'staffReload', 'tab'),
        ],
    },
];

function storedBy(kind: AskedKind, place: StorePlace): string[] {
    return SERVICES.filter((service) => service.kind === kind)
        .flatMap(({ stored }) => stored)
        .filter((value) => value.place === place)
        .map(({ name }) => name);
}

export function cookiesToClear(kind: AskedKind): (string | RegExp)[] {
    return storedBy(kind, StorePlace.Cookie).map((name) =>
        name.endsWith(ANY_ENDING) ? new RegExp(`^${name.slice(0, -1)}`) : name,
    );
}

export function tabValuesToClear(kind: AskedKind): string[] {
    return storedBy(kind, StorePlace.Tab);
}

export function browserValuesToClear(kind: AskedKind): string[] {
    return storedBy(kind, StorePlace.Browser);
}
