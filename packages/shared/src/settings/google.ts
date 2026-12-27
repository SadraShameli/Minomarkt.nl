import * as z from 'zod';

import {
    Digits,
    HttpsAddress,
    isWithoutDoubles,
    KeyText,
    orEmpty,
    ShortText,
} from './fields.ts';

export const GooglePermission = {
    BusinessProfile: 'business_profile',
    Analytics: 'analytics',
    SearchConsole: 'search_console',
    MerchantCenter: 'merchant_center',
} as const;

export type GooglePermission =
    (typeof GooglePermission)[keyof typeof GooglePermission];

const SearchConsoleSite = z.union([
    z.string().regex(/^sc-domain:[a-z0-9.-]+$/),
    HttpsAddress,
]);

export const GoogleSettings = z.object({
    clientId: ShortText.default(''),
    permissions: z
        .object({
            given: z
                .array(z.enum(GooglePermission))
                .refine(isWithoutDoubles)
                .default([]),
            fingerprint: z.string().default(''),
        })
        .prefault({}),
    menuEnabled: z.boolean().default(true),
    accountId: orEmpty(Digits),
    locationId: orEmpty(Digits),
    analyticsPropertyId: orEmpty(Digits),
    searchConsoleSite: orEmpty(SearchConsoleSite),
    customerClientId: ShortText.default(''),
    tagManagerId: orEmpty(z.string().regex(/^GTM-[A-Z0-9]+$/)),
    measurementId: orEmpty(z.string().regex(/^G-[A-Z0-9]+$/)),
    merchantAccountId: orEmpty(Digits),
    merchantDataSource: orEmpty(Digits),
});

export type GoogleSettings = z.infer<typeof GoogleSettings>;

export const GoogleKeys = z.object({
    clientSecret: KeyText,
    refreshToken: KeyText,
    customerClientSecret: KeyText,
    measurementSecret: KeyText,
});
