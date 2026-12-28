import {
    choiceCookie,
    clearCookies,
    setCookies,
} from '@minomarkt/web/tests/cookies';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/script', () => ({
    default: ({ nonce, src }: { nonce?: string; src: string }) => (
        <i data-testid="tags" title={nonce}>
            {src}
        </i>
    ),
}));

const OPT_OUT = 'ga-disable-G-INVENTED1';
const HIT = 'https://region1.google-analytics.com/g/collect?v=2';
const VISITOR = '_ga=GA1.1.1234567890.1700000000';
const YES = { marketing: true, statistics: true };
const NO = { marketing: false, statistics: false };

const send = vi.fn(async () => new Response(null));
const beacon = vi.fn(() => true);

function clearBrowser(): void {
    clearCookies();
    Reflect.deleteProperty(window, '_ccRun');
}

function commands(): unknown[][] {
    return (window.dataLayer ?? [])
        .filter((entry): entry is unknown[] => Array.isArray(entry))
        .map((entry) => [...entry]);
}

async function open({
    containerId = 'GTM-INVENTED',
    cookies = [] as string[],
    mayLeave = true,
    path = '/',
} = {}) {
    setCookies(...cookies);
    window.history.replaceState(null, '', path);
    const consent = await import('~/features/consent/consent');
    const { TagManager } = await import('~/features/measuring/tag-manager');
    await consent.prepareChoice();
    consent.startConsent();
    render(
        <TagManager
            containerId={containerId}
            mayLeave={mayLeave}
            measurementId="G-INVENTED1"
            nonce="invented"
        />,
    );
    act(() => {
        vi.runOnlyPendingTimers();
    });
    return consent;
}

it('gives Tag Manager the nonce of the page', async () => {
    await open();
    const tags = screen.getByTestId('tags');
    expect(tags.title).toBe('invented');
    expect(tags.textContent).toBe(
        'https://www.googletagmanager.com/gtm.js?id=GTM-INVENTED',
    );
});

it('starts Tag Manager once, also when it is shown again', async () => {
    const { saveChoice } = await open();
    act(() => saveChoice(NO));
    act(() => saveChoice(YES));
    expect(window.dataLayer?.filter((entry) => 'gtm.start' in entry)).toEqual([
        { event: 'gtm.js', 'gtm.start': expect.any(Number) },
    ]);
});

function isLoaded(): boolean {
    return screen.queryByTestId('tags') !== null;
}

beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    clearBrowser();
    vi.stubGlobal('fetch', send);
    Object.defineProperty(navigator, 'sendBeacon', {
        configurable: true,
        value: beacon,
        writable: true,
    });
    Object.assign(window, {
        [OPT_OUT]: undefined,
        dataLayer: [],
        gtag: (...command: unknown[]) => {
            window.dataLayer?.push(command);
        },
        isPrivateLanding: false,
    });
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

describe('when Tag Manager loads', () => {
    it.each([
        ['before a choice', [], true, false],
        [
            'after a yes',
            [choiceCookie(['statistics', 'marketing'])],
            true,
            true,
        ],
        ['with only marketing', [choiceCookie(['marketing'])], true, false],
        ['after a refusal', [choiceCookie([])], false, false],
    ])('%s', async (_, cookies, loads, startsClarity) => {
        await open({ cookies });
        expect(isLoaded()).toBe(loads);
        const started = window.dataLayer?.filter(
            (entry) =>
                (entry as { event?: string }).event === 'statistics_allowed',
        );
        expect(started).toHaveLength(startsClarity ? 1 : 0);
    });

    it.each([
        ['outside the live shop', { mayLeave: false }],
        ['without a container', { containerId: '' }],
        ['on a private page', { path: '/afrekenen/bestelling-ontvangen/1/' }],
        ['with a key in the address', { path: '/menu/?code=invented' }],
    ])('never %s', async (_, settings) => {
        await open({ cookies: [choiceCookie(['statistics'])], ...settings });
        expect(isLoaded()).toBe(false);
        expect(window.dataLayer).toEqual([]);
    });
});

describe('a refusal', () => {
    it('stops everything and tells the shop the number once', async () => {
        const { saveChoice } = await open({ cookies: [VISITOR] });
        const clarity = vi.fn();
        Object.assign(window, { clarity });
        act(() => saveChoice(NO));

        expect(window[OPT_OUT]).toBe(true);
        expect(commands()).toEqual([
            [
                'consent',
                'update',
                expect.objectContaining({ analytics_storage: 'denied' }),
            ],
        ]);
        expect(clarity).toHaveBeenCalledWith('stop');
        expect(document.cookie).not.toContain('_ga=');
        expect(send).toHaveBeenCalledExactlyOnceWith(
            '/api/measuring/refusal',
            expect.objectContaining({
                body: '{"clientId":"1234567890.1700000000"}',
            }),
        );

        act(() => saveChoice(NO));
        expect(send).toHaveBeenCalledOnce();
    });

    it('holds back hits that still waited, and nothing else', async () => {
        const { saveChoice } = await open();
        act(() => saveChoice(NO));
        send.mockClear();
        expect((await window.fetch(HIT)).status).toBe(204);
        expect(navigator.sendBeacon(HIT)).toBe(true);
        expect(send).not.toHaveBeenCalled();
        expect(beacon).not.toHaveBeenCalled();
        await window.fetch('/api/requests/start');
        expect(send).toHaveBeenCalledOnce();
    });

    it('also reaches the shop from a private page', async () => {
        const { saveChoice } = await open({
            cookies: [VISITOR],
            path: '/afrekenen/bestelling-ontvangen/1/',
        });
        act(() => saveChoice(NO));
        expect(send).toHaveBeenCalledOnce();
    });
});

describe('a yes after a refusal', () => {
    it('gives one page view when the tags were there already', async () => {
        const { saveChoice } = await open();
        act(() => saveChoice(NO));
        Object.assign(window, { dataLayer: [] });
        act(() => saveChoice(YES));
        expect(window[OPT_OUT]).toBe(false);
        expect(commands()).toEqual([
            [
                'consent',
                'update',
                expect.objectContaining({
                    ad_storage: 'granted',
                    analytics_storage: 'granted',
                }),
            ],
            ['event', 'page_view'],
        ]);
        await window.fetch(HIT);
        expect(send).toHaveBeenCalledWith(HIT, undefined);
    });

    it('leaves the first page view to the tags when they load now', async () => {
        const { saveChoice } = await open({ cookies: [choiceCookie([])] });
        act(() => saveChoice(YES));
        expect(isLoaded()).toBe(true);
        expect(commands().map(([, name]) => name)).toEqual(['update']);
    });
});
