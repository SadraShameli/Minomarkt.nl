import { OrderSource } from '@minomarkt/shared/values/order';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    followOrigin,
    ORIGIN_COOKIE,
    readOrderOrigin,
} from '~/features/measuring/order-origin';

const { listeners } = vi.hoisted(() => ({
    listeners: new Set<() => void>(),
}));

vi.mock('~/features/consent/consent', () => ({
    onConsentChange: (listener: () => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    },
}));

const SITE = 'https://shop.example.test';
const YES = 'mino_consent=1.statistics';
const NO = 'mino_consent=1';

const jar = new Map<string, string>();
const written: string[] = [];
const browser = {
    referrer: '',
    get cookie(): string {
        return [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
    },
    set cookie(entry: string) {
        written.push(entry);
        const [pair = ''] = entry.split(';');
        const place = pair.indexOf('=');
        jar.set(pair.slice(0, place), pair.slice(place + 1));
    },
};

function openPage(path: string, referrer = ''): () => void {
    browser.referrer = referrer;
    vi.stubGlobal('document', browser);
    vi.stubGlobal('window', {
        location: { href: `${SITE}${path}`, protocol: 'https:' },
    });
    return followOrigin();
}

function choose(choice: string): void {
    const place = choice.indexOf('=');
    jar.set(choice.slice(0, place), choice.slice(place + 1));
}

beforeEach(() => {
    jar.clear();
    written.length = 0;
});

afterEach(() => {
    listeners.clear();
    vi.unstubAllGlobals();
});

describe('where an order came from', () => {
    it.each([
        ['google', 'gbp', OrderSource.GoogleBusiness],
        ['google', 'maps', OrderSource.GoogleBusiness],
        ['google', 'local', OrderSource.GoogleBusiness],
        ['google', 'cpc', OrderSource.GoogleAds],
        ['google', 'ppc', OrderSource.GoogleAds],
        ['google', 'paid', OrderSource.GoogleAds],
        ['Google', 'ADS', OrderSource.GoogleAds],
        ['qr', 'print', OrderSource.QrCode],
        ['instagram', 'social', OrderSource.Instagram],
        ['ig', 'social', OrderSource.Instagram],
        ['facebook', 'social', OrderSource.Facebook],
        ['fb', 'social', OrderSource.Facebook],
        ['tiktok', 'social', OrderSource.TikTok],
        ['review_request', 'email', OrderSource.Email],
    ])('knows source %s with medium %s', (source, medium, expected) => {
        openPage(`/?utm_source=${source}&utm_medium=${medium}&utm_campaign=x`);
        expect(readOrderOrigin(browser.cookie)).toEqual({
            source: expected,
            detail: `${medium} / x`,
        });
    });

    it.each([
        ['/?utm_source=qr', OrderSource.QrCode, ''],
        ['/menukaart/?utm_source=QR&utm_medium=tafel', OrderSource.QrCode, 'tafel'],
        ['/?gclid=invented', OrderSource.GoogleAds, ''],
        [
            '/?utm_source=google&utm_medium=maps&gclid=invented',
            OrderSource.GoogleBusiness,
            'maps',
        ],
        [
            '/?utm_source=google&utm_medium=organic&utm_campaign=profile',
            OrderSource.Campaign,
            'google / organic / profile',
        ],
        ['/?utm_campaign=folder', OrderSource.Campaign, 'folder'],
    ])('reads the address %s', (path, source, detail) => {
        openPage(path);
        expect(readOrderOrigin(browser.cookie)).toEqual({ source, detail });
    });

    it.each([
        ['https://www.google.nl/', OrderSource.SearchEngine, 'google'],
        ['https://www.google.co.uk/', OrderSource.SearchEngine, 'google'],
        [
            'android-app://com.google.android.googlequicksearchbox/',
            OrderSource.SearchEngine,
            'google',
        ],
        ['https://www.bing.com/', OrderSource.SearchEngine, 'bing'],
        ['https://duckduckgo.com/', OrderSource.SearchEngine, 'duckduckgo'],
        [
            'https://l.instagram.com/',
            OrderSource.Instagram,
            'l.instagram.com',
        ],
        ['https://facebook.com/', OrderSource.Facebook, 'facebook.com'],
        ['https://fb.me/x', OrderSource.Facebook, 'fb.me'],
        ['https://www.tiktok.com/', OrderSource.TikTok, 'www.tiktok.com'],
        [
            'https://notfacebook.com/',
            OrderSource.Referral,
            'notfacebook.com',
        ],
        [
            'https://news.example.test/private/page?name=invented',
            OrderSource.Referral,
            'news.example.test',
        ],
        ['', OrderSource.Direct, ''],
        ['broken', OrderSource.Direct, ''],
        [`${SITE}/menukaart/`, OrderSource.Direct, ''],
    ])('knows the site before: %s', (referrer, source, detail) => {
        openPage('/', referrer);
        expect(readOrderOrigin(browser.cookie)).toEqual({ source, detail });
    });

    it('is unknown without a cookie or with a broken one', () => {
        const unknown = { source: OrderSource.Unknown, detail: '' };
        expect(readOrderOrigin('')).toEqual(unknown);
        expect(readOrderOrigin(`${ORIGIN_COOKIE}=%7Bbroken`)).toEqual(unknown);
        expect(readOrderOrigin(`${ORIGIN_COOKIE}=%E0%A4%A`)).toEqual(unknown);
    });

    it('keeps the detail at 80 characters', () => {
        openPage(`/?utm_source=${'a'.repeat(90)}&utm_campaign=b`);
        expect(readOrderOrigin(browser.cookie).detail).toBe('a'.repeat(80));
    });
});

describe('the cookie of a visit', () => {
    it('ends with the browser and holds no whole address', () => {
        openPage('/', 'https://news.example.test/private?name=invented');
        expect(written).toHaveLength(1);
        expect(written[0]).not.toContain('Max-Age');
        expect(written[0]).not.toContain('invented');
        expect(written[0]).toContain('; Secure');
    });

    it('stays when the address is typed and changes with a campaign', () => {
        openPage('/', 'https://www.google.nl/');
        openPage('/menukaart/');
        openPage('/menukaart/', 'https://accounts.google.com/');
        expect(readOrderOrigin(browser.cookie).detail).toBe('google');
        openPage('/?utm_source=qr');
        expect(readOrderOrigin(browser.cookie).source).toBe(
            OrderSource.QrCode,
        );
    });

    it('is not written on a private page', () => {
        openPage('/account/link/?utm_source=qr');
        expect(written).toEqual([]);
    });

    it('is not written or read after a refusal', () => {
        openPage('/', 'https://www.google.nl/');
        const kept = `${browser.cookie}; ${NO}`;
        expect(readOrderOrigin(kept).source).toBe(OrderSource.Unknown);

        jar.clear();
        written.length = 0;
        choose(NO);
        openPage('/', 'https://www.google.nl/');
        expect(written).toEqual([]);
    });

    it('starts at a yes after a refusal and never replaces a visit', () => {
        choose(NO);
        openPage('/', 'https://www.google.nl/');
        choose(YES);
        for (const listener of listeners) {
            listener();
        }
        expect(readOrderOrigin(browser.cookie).detail).toBe('google');

        openPage('/?utm_source=qr', 'https://www.google.nl/');
        vi.stubGlobal('window', {
            location: { href: `${SITE}/menukaart/`, protocol: 'https:' },
        });
        for (const listener of listeners) {
            listener();
        }
        expect(readOrderOrigin(browser.cookie).source).toBe(
            OrderSource.QrCode,
        );
    });
});
