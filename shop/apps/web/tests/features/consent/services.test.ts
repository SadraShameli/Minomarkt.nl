import { ConsentKind } from '@minomarkt/shared/values/people';
import { describe, expect, it } from 'vitest';

import * as texts from '~/features/consent/notice/texts';
import {
    browserValuesToClear,
    cookiesToClear,
    SERVICES,
    ServiceStart,
    startedAfterYes,
    tabValuesToClear,
} from '~/features/consent/services';

const GONE = [
    'WordPress',
    'WooCommerce',
    'LiteSpeed',
    'WPMU DEV',
    'wordpress_',
    'woocommerce_',
    'sbjs_',
    '_pk_',
    '_lscache',
    'cmplz_',
];
const IN_CONTRACT = [
    '__Host-mino_cart',
    '__Host-mino_order_pass',
    'mino_cart_count',
    '__Host-mino_welcome',
    '__Host-mino_told_coupons',
    '__Host-mino_customer',
    'mino_signed_in',
    '__Host-mino_account_link',
    '__Host-mino_google_state',
    'mino_messages',
    'mino_page_*',
    'mino_cookies',
    'mino_consent',
    'mino_map',
    'mino_analytics_flash',
    'mino_origin',
    '_ga',
    '_ga_*',
    '_clck',
    '_clsk',
    '_ALGOLIA',
    'mino_algolia_attribution',
    'AlgoliaObjectQueryCache',
    '__Host-staff',
    '__Host-staff_state',
    '__Host-mino_preview',
    '__prerender_bypass',
    'payload-*',
    '__Host-medusa',
    'lng',
    'medusa_admin_theme',
    'medusa_preload_error_reloaded_at',
    'notificationsLastReadAt',
    'mino-checkout-draft',
    'mino-form-draft',
    'mino-order-again',
    'mino-order-again-*',
    'mino-tv-theme-choice',
    'mino-tv-print',
    'mino-tv-last-download',
    'sentryReplaySession',
];

const names = SERVICES.flatMap(({ stored }) => stored.map(({ name }) => name));
const choice = { statistics: true, marketing: false };
const allTexts = JSON.stringify([
    SERVICES,
    texts.KIND_TITLES,
    texts.KIND_EXPLANATIONS,
    texts.NOTICE_TEXTS,
    texts.SWITCH_TEXTS,
    texts.COOKIE_LIST_TEXTS,
    texts.chosenText(choice),
    texts.savedText(choice),
]);

describe('the list of services', () => {
    it.each(SERVICES)('gives $name a kind, a start and a use', (service) => {
        expect(Object.values(ConsentKind)).toContain(service.kind);
        expect(Object.values(ServiceStart)).toContain(service.start);
        expect(service.use).not.toBe('');
        expect(service.sharing).not.toBe('');
    });

    it('runs what is functional always, and marketing only after a yes', () => {
        for (const { kind, start } of SERVICES) {
            const isAlways = start === ServiceStart.Always;
            expect(isAlways).toBe(kind === ConsentKind.Functional);
            if (kind === ConsentKind.Marketing) {
                expect(start).toBe(ServiceStart.AfterYes);
            }
        }
    });

    it('holds each name of the contract once', () => {
        expect(names.toSorted()).toEqual(IN_CONTRACT.toSorted());
        expect(new Set(names).size).toBe(names.length);
    });

    it('names no service that is gone', () => {
        for (const gone of GONE) {
            expect(allTexts).not.toContain(gone);
        }
    });

    it('says je', () => {
        expect(allTexts).not.toMatch(/\b(?:u|uw)\b/i);
    });

    it('tells searching and measuring at Algolia apart', () => {
        const algolia = SERVICES.filter(({ sharing }) =>
            sharing.includes('Algolia'),
        );
        expect(algolia.map(({ kind, start }) => [kind, start])).toEqual([
            [ConsentKind.Functional, ServiceStart.Always],
            [ConsentKind.Statistics, ServiceStart.AfterYes],
        ]);
    });
});

describe('what a refusal clears', () => {
    it('knows the cookies of statistics', () => {
        expect(cookiesToClear(ConsentKind.Statistics)).toEqual([
            '_ga',
            /^_ga_/,
            'mino_analytics_flash',
            'mino_origin',
            '_clck',
            '_clsk',
            '_ALGOLIA',
            'mino_algolia_attribution',
        ]);
        expect(tabValuesToClear(ConsentKind.Statistics)).toEqual([
            'sentryReplaySession',
        ]);
        expect(browserValuesToClear(ConsentKind.Statistics)).toEqual([
            'AlgoliaObjectQueryCache',
        ]);
    });

    it('knows the cookie of marketing', () => {
        expect(cookiesToClear(ConsentKind.Marketing)).toEqual(['mino_map']);
        expect(tabValuesToClear(ConsentKind.Marketing)).toEqual([]);
        expect(browserValuesToClear(ConsentKind.Marketing)).toEqual([]);
    });

    it('leaves everything functional alone', () => {
        const cleared = [
            ...cookiesToClear(ConsentKind.Statistics),
            ...tabValuesToClear(ConsentKind.Statistics),
            ...browserValuesToClear(ConsentKind.Statistics),
            ...cookiesToClear(ConsentKind.Marketing),
            ...tabValuesToClear(ConsentKind.Marketing),
        ];
        const functional = SERVICES.filter(
            ({ kind }) => kind === ConsentKind.Functional,
        ).flatMap(({ stored }) => stored);
        for (const { name } of functional) {
            const isCleared = cleared.some((known) =>
                typeof known === 'string' ? known === name : known.test(name),
            );
            expect(isCleared).toBe(false);
        }
    });
});

describe('what goes to Google', () => {
    it('names Tag Manager, which runs until a refusal', () => {
        const manager = SERVICES.find(
            ({ name }) => name === 'Google Tag Manager',
        );
        expect(manager?.start).toBe(ServiceStart.UntilRefused);
        expect(manager?.use).toContain('IP-adres');
    });

    it('says that a yes to marketing allows advertising', () => {
        const ads = SERVICES.find(
            ({ name }) => name === 'Google-advertenties',
        );
        expect([ads?.kind, ads?.start]).toEqual([
            ConsentKind.Marketing,
            ServiceStart.AfterYes,
        ]);
        expect(texts.KIND_EXPLANATIONS[ConsentKind.Marketing]).toContain(
            'profiel voor reclame, ook op andere sites',
        );
    });
});

describe('the sentence on statistics', () => {
    it('names every service that waits for a yes', () => {
        const sentence = texts.KIND_EXPLANATIONS[ConsentKind.Statistics];
        for (const name of startedAfterYes(ConsentKind.Statistics)) {
            expect(sentence).toContain(name);
        }
        expect(sentence).toContain('Clarity, Algolia-metingen en Sentry-');
    });
});
