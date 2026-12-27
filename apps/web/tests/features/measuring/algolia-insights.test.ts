import { choiceCookie } from '@minomarkt/web/tests/cookies';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    algoliaMeasuring,
    followAlgoliaMeasuring,
    readAlgoliaClicks,
    readAlgoliaToken,
} from '~/features/measuring/algolia-insights';

const { listeners } = vi.hoisted(() => ({
    listeners: new Set<() => void>(),
}));

vi.mock('~/features/consent/consent', () => ({
    onConsentChange: (listener: () => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    },
}));

const YES = choiceCookie(['statistics']);
const NO = choiceCookie(['marketing']);
const TOKEN = 'anonymous-invented-visitor';
const SITE = 'https://shop.example.test';

const jar = new Map<string, string>();
const browser = {
    get cookie(): string {
        return [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
    },
    set cookie(written: string) {
        const [entry = ''] = written.split(';', 1);
        const place = entry.indexOf('=');
        jar.set(entry.slice(0, place), entry.slice(place + 1));
    },
};

function visit(path: string, ...cookies: string[]): void {
    jar.clear();
    for (const cookie of cookies) {
        browser.cookie = cookie;
    }
    vi.stubGlobal('document', browser);
    vi.stubGlobal('window', { location: { href: `${SITE}${path}` } });
}

function click(dishId: string, queryNumber = 'query') {
    return { dishId, queryNumber, listName: 'site_1' };
}

beforeEach(() => {
    visit('/', YES);
});

afterEach(() => {
    listeners.clear();
    vi.unstubAllGlobals();
});

describe('whether Algolia may measure', () => {
    it.each([
        ['before a choice', '/', '', true],
        ['after a refusal', '/', NO, true],
        ['on a private page', '/afmelden/', YES, true],
        ['outside the live shop', '/', YES, false],
    ])('answers no and keeps nothing %s', (_, path, choice, mayLeave) => {
        visit(path, choice);
        expect(algoliaMeasuring(mayLeave)).toBeNull();
        expect(readAlgoliaToken(browser.cookie)).toBeNull();
    });

    it('gives the same visitor the same token', () => {
        const first = algoliaMeasuring(true)?.visitorToken;
        expect(first).toMatch(/^anonymous-/);
        expect(algoliaMeasuring(true)?.visitorToken).toBe(first);
    });

    it('keeps the token of an earlier visit', () => {
        visit('/', YES, `_ALGOLIA=${TOKEN}`);
        expect(algoliaMeasuring(true)?.visitorToken).toBe(TOKEN);
    });

    it('answers no when the token cannot be saved', () => {
        const refuse = vi.fn<(cookie: string) => void>();
        vi.stubGlobal('document', {
            get cookie() {
                return YES;
            },
            set cookie(cookie: string) {
                refuse(cookie);
            },
        });
        expect(algoliaMeasuring(true)).toBeNull();
    });

    it('tells who follows it about a yes and a refusal', () => {
        visit('/');
        const follow = vi.fn();
        const stop = followAlgoliaMeasuring(true, follow);
        expect(follow).toHaveBeenLastCalledWith(null);
        browser.cookie = YES;
        for (const tell of listeners) {
            tell();
        }
        expect(follow.mock.lastCall?.[0]).not.toBeNull();
        browser.cookie = NO;
        for (const tell of listeners) {
            tell();
        }
        expect(follow).toHaveBeenLastCalledWith(null);
        stop();
        expect(listeners.size).toBe(0);
    });
});

describe('clicks that are kept for the order', () => {
    it('keeps the last 20, the newest first', () => {
        const measuring = algoliaMeasuring(true);
        for (let number = 1; number <= 25; number += 1) {
            measuring?.keepClick(click(`dish_${number}`));
        }
        const clicks = readAlgoliaClicks(browser.cookie);
        expect(clicks).toHaveLength(20);
        expect(clicks[0]).toEqual(click('dish_25'));
        expect(clicks.at(-1)).toEqual(click('dish_6'));
    });

    it('keeps one click per dish', () => {
        const measuring = algoliaMeasuring(true);
        measuring?.keepClick(click('dish_1', 'first'));
        measuring?.keepClick(click('dish_2'));
        measuring?.keepClick(click('dish_1', 'second'));
        expect(readAlgoliaClicks(browser.cookie)).toEqual([
            click('dish_1', 'second'),
            click('dish_2'),
        ]);
    });

    it('stays small enough for a cookie', () => {
        const measuring = algoliaMeasuring(true);
        for (let number = 1; number <= 20; number += 1) {
            measuring?.keepClick(click(`${number}`.padEnd(200, 'x')));
        }
        const text = jar.get('mino_algolia_attribution') ?? '';
        expect(text.length).toBeLessThanOrEqual(3800);
        expect(readAlgoliaClicks(browser.cookie).length).toBeGreaterThan(5);
    });

    it('keeps nothing after a refusal', () => {
        const measuring = algoliaMeasuring(true);
        browser.cookie = NO;
        measuring?.keepClick(click('dish_1'));
        expect(readAlgoliaClicks(browser.cookie)).toEqual([]);
    });

    it.each(['broken', '%7B%7D', '%E0%A4%A', '%5B%5B%22dish%22%5D%5D'])(
        'reads nothing from %s',
        (value) => {
            const cookies = `mino_algolia_attribution=${value}`;
            expect(readAlgoliaClicks(cookies)).toEqual([]);
        },
    );
});
