import { LOCALES } from '@minomarkt/shared/values/locale';
import { ConsentKind } from '@minomarkt/shared/values/people';
import { describe, expect, it } from 'vitest';

import {
    browserValuesToClear,
    cookiesToClear,
    SERVICES,
    ServiceStart,
    tabValuesToClear,
} from '~/features/consent/services';
import { messagesIn } from '~/lib/i18n/messages';
import { consent } from '~/lib/i18n/messages/nl/consent';
import { pages } from '~/lib/i18n/messages/nl/pages';

const IN_CONTRACT = [
    '__Host-mino_cart',
    '__Host-mino_order_pass',
    'mino_cart_size',
    '__Host-mino_welcome',
    '__Host-mino_told_coupons',
    '__Host-mino_customer',
    'mino_signed_in',
    'mino_language',
    '__Host-mino_account_link',
    '__Host-mino_google_state',
    'mino_messages',
    'mino_page_*',
    'mino_cookies',
    'mino_show_map',
    'mino_passed_events',
    'mino_origin',
    '_ga',
    '_ga_*',
    '_clck',
    '_clsk',
    '_ALGOLIA',
    'mino_search_clicks',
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
    'mino-account-draft',
    'mino-order-again-*',
    'mino-board-theme',
    'mino-board-print',
    'mino-board-last-download',
    'sentryReplaySession',
];

const names = SERVICES.flatMap(({ stored }) => stored.map(({ name }) => name));
const { services } = pages.cookies;
const allTexts = JSON.stringify([consent, pages.cookies]);

describe('the list of services', () => {
    it.each(SERVICES)('gives $id a kind and a start', (service) => {
        expect(Object.values(ConsentKind)).toContain(service.kind);
        expect(Object.values(ServiceStart)).toContain(service.start);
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

    it('says je', () => {
        expect(allTexts).not.toMatch(/\b(?:u|uw)\b/i);
    });

    it('tells searching and measuring at Algolia apart', () => {
        const algolia = SERVICES.filter(
            ({ sharedWith }) => sharedWith === 'Algolia',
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
            'mino_passed_events',
            'mino_origin',
            '_clck',
            '_clsk',
            '_ALGOLIA',
            'mino_search_clicks',
        ]);
        expect(tabValuesToClear(ConsentKind.Statistics)).toEqual([
            'sentryReplaySession',
        ]);
        expect(browserValuesToClear(ConsentKind.Statistics)).toEqual([
            'AlgoliaObjectQueryCache',
        ]);
    });

    it('knows the cookie of marketing', () => {
        expect(cookiesToClear(ConsentKind.Marketing)).toEqual([
            'mino_show_map',
        ]);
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
        const manager = SERVICES.find(({ id }) => id === 'tagManager');
        expect(manager?.start).toBe(ServiceStart.UntilRefused);
        expect(services.tagManager.use).toContain('IP-adres');
    });

    it('says that a yes to marketing allows advertising', () => {
        const ads = SERVICES.find(({ id }) => id === 'ads');
        expect([ads?.kind, ads?.start]).toEqual([
            ConsentKind.Marketing,
            ServiceStart.AfterYes,
        ]);
        expect(consent.kinds.marketing.text).toContain(
            'profiel voor reclame, ook op andere sites',
        );
    });
});

describe('the sentence on statistics', () => {
    it('names every service that waits for a yes', () => {
        const waiting = SERVICES.filter(
            ({ kind, start }) =>
                kind === ConsentKind.Statistics &&
                start === ServiceStart.AfterYes,
        );
        expect(waiting.map(({ id }) => id)).toEqual([
            'clarity',
            'algoliaMeasuring',
            'sentry',
        ]);
        for (const { id } of waiting) {
            expect(consent.kinds.statistics.text).toContain(services[id].name);
        }
    });

    it.each(LOCALES)('names the same services in %s', (locale) => {
        const { text } = messagesIn(locale).consent.kinds.statistics;
        for (const name of ['Clarity', 'Algolia', 'Sentry']) {
            expect(text).toContain(name);
        }
    });
});
