import { ConsentKind, MeasuringChoice } from '@minomarkt/shared/values/people';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { connectMeasure } = vi.hoisted(() => ({ connectMeasure: vi.fn() }));

vi.mock('~/lib/measure', () => ({ connectMeasure }));

const { Marketing, Statistics } = ConsentKind;
const { NotChosen, Refused, Yes } = MeasuringChoice;

function clearBrowser(): void {
    for (const entry of document.cookie.split(';')) {
        document.cookie = `${entry.split('=')[0]?.trim()}=; Max-Age=-1; Path=/`;
    }
    window.sessionStorage.clear();
    window.localStorage.clear();
    Reflect.deleteProperty(window, '_ccRun');
}

function setCookies(...cookies: string[]): void {
    for (const cookie of cookies) {
        document.cookie = `${cookie}; Path=/`;
    }
}

async function loadConsent() {
    const consent = await import('~/features/consent/consent');
    const choice = await import('~/features/consent/choice');
    return { ...consent, ...choice };
}

beforeEach(() => {
    vi.resetModules();
    clearBrowser();
    connectMeasure.mockClear();
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe('taking over the choice of the old shop', () => {
    it.each([
        ['1', Refused, Refused],
        ['1.statistics', Yes, Refused],
        ['1.marketing', Refused, Yes],
        ['1.statistics.marketing', Yes, Yes],
        ['2.statistics', NotChosen, NotChosen],
        ['broken', NotChosen, NotChosen],
    ])('reads %s', async (value, statistics, marketing) => {
        setCookies(`mino_consent=${value}`, 'mino_map=1');
        const { currentConsent, startConsent } = await loadConsent();
        startConsent();
        expect(currentConsent()).toEqual({ statistics, marketing, map: true });
        const isTaken = document.cookie.includes('mino_cookies=');
        expect(isTaken).toBe(statistics !== NotChosen);
        expect(document.cookie).not.toContain('mino_consent');
    });

    it('does not send a refusal again', async () => {
        setCookies('mino_consent=1');
        const { beforeStatisticsStop, startConsent } = await loadConsent();
        const stopped = vi.fn();
        beforeStatisticsStop(stopped);
        startConsent();
        expect(stopped).not.toHaveBeenCalled();
        expect(connectMeasure).toHaveBeenCalledWith(null);
    });
});

describe('saving a choice', () => {
    it('keeps not chosen and yes apart', async () => {
        const consent = await loadConsent();
        consent.startConsent();
        expect(consent.runsUntilRefused(Statistics)).toBe(true);
        expect(consent.isAllowed(Statistics)).toBe(false);
        consent.saveChoice({ statistics: true, marketing: false });
        expect(consent.isAllowed(Statistics)).toBe(true);
        expect(consent.isAllowed(Marketing)).toBe(false);
    });

    it.each([
        ['1', { statistics: true, marketing: true }],
        ['1.statistics.marketing', { statistics: false, marketing: false }],
    ])('wins from %s of the old shop', async (old, choice) => {
        setCookies(`mino_consent=${old}`);
        const { readChoice, saveChoice } = await loadConsent();
        saveChoice(choice);
        expect(document.cookie).not.toContain('mino_consent');
        expect(readChoice(document.cookie)).toEqual(choice);
    });

    it('clears statistics and leaves the rest alone', async () => {
        setCookies(
            '_ga=GA1.1.1.1',
            '_ga_TEST=GS1.1.1',
            '_clck=1',
            'mino_origin=qr',
            'mino_cart_count=2',
            'payload-theme=light',
        );
        window.sessionStorage.setItem('sentryReplaySession', '{}');
        window.sessionStorage.setItem('mino-checkout-draft', '{}');
        window.localStorage.setItem('AlgoliaObjectQueryCache', '{}');
        window.localStorage.setItem('mino-tv-print', '{}');
        const { saveChoice } = await loadConsent();
        const written = vi.spyOn(document, 'cookie', 'set');
        saveChoice({ statistics: false, marketing: true });
        expect(document.cookie).not.toMatch(/_ga|_clck|mino_origin/);
        expect(document.cookie).toContain('mino_cart_count=2');
        expect(document.cookie).toContain('payload-theme=light');
        expect(written.mock.calls.join(',')).not.toContain('__Host-');
        expect(window.sessionStorage.getItem('sentryReplaySession')).toBeNull();
        expect(window.sessionStorage.getItem('mino-checkout-draft')).toBe('{}');
        expect(
            window.localStorage.getItem('AlgoliaObjectQueryCache'),
        ).toBeNull();
        expect(window.localStorage.getItem('mino-tv-print')).toBe('{}');
    });

    it('stops statistics before their cookies go', async () => {
        setCookies('_ga=GA1.1.1.1');
        const { beforeStatisticsStop, saveChoice } = await loadConsent();
        const seen: boolean[] = [];
        beforeStatisticsStop(() => {
            seen.push(document.cookie.includes('_ga='));
        });
        saveChoice({ statistics: false, marketing: false });
        expect(seen).toEqual([true]);
        expect(connectMeasure).toHaveBeenCalledWith(null);
    });

    it('removes the map and the cookies of the tool before', async () => {
        setCookies('mino_map=1', 'cmplz_marketing=allow');
        const { isMapAllowed, saveChoice } = await loadConsent();
        saveChoice({ statistics: true, marketing: false });
        expect(document.cookie).not.toMatch(/mino_map|cmplz_/);
        expect(isMapAllowed()).toBe(false);
    });

    it('holds for this page when cookies cannot be saved', async () => {
        vi.spyOn(document, 'cookie', 'set').mockImplementation(() => undefined);
        const { allowMap, isMapAllowed, runsUntilRefused, saveChoice } =
            await loadConsent();
        saveChoice({ statistics: false, marketing: false });
        expect(document.cookie).toBe('');
        expect(runsUntilRefused(Statistics)).toBe(false);
        allowMap();
        expect(isMapAllowed()).toBe(true);
        expect(runsUntilRefused(Statistics)).toBe(false);
    });

    it('refuses in a browser that blocks all storage', async () => {
        vi.spyOn(document, 'cookie', 'set').mockImplementation(() => undefined);
        vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
            throw new DOMException('blocked', 'SecurityError');
        });
        const { onConsentChange, runsUntilRefused, saveChoice } =
            await loadConsent();
        const changed = vi.fn();
        onConsentChange(changed);
        saveChoice({ statistics: false, marketing: false });
        expect(runsUntilRefused(Statistics)).toBe(false);
        expect(changed).toHaveBeenCalledOnce();
    });

    it('starts nothing on a yes that cannot be saved', async () => {
        vi.spyOn(document, 'cookie', 'set').mockImplementation(() => undefined);
        const { currentConsent, saveChoice, whenAllowed } = await loadConsent();
        const start = vi.fn();
        whenAllowed(Marketing, start);
        saveChoice({ statistics: true, marketing: true });
        expect(currentConsent().statistics).toBe(NotChosen);
        expect(start).not.toHaveBeenCalled();
    });
});

describe('the map', () => {
    it('opens alone, and leaves marketing off', async () => {
        const { allowMap, currentConsent } = await loadConsent();
        allowMap();
        expect(document.cookie).toContain('mino_map=1');
        expect(currentConsent()).toEqual({
            statistics: NotChosen,
            marketing: NotChosen,
            map: true,
        });
    });
});

describe('who follows the choice', () => {
    it('starts once, at the yes', async () => {
        const { saveChoice, whenAllowed } = await loadConsent();
        const start = vi.fn();
        whenAllowed(Statistics, start);
        saveChoice({ statistics: false, marketing: true });
        expect(start).not.toHaveBeenCalled();
        saveChoice({ statistics: true, marketing: true });
        saveChoice({ statistics: true, marketing: false });
        expect(start).toHaveBeenCalledOnce();
    });

    it('starts at once after an earlier yes', async () => {
        setCookies('mino_consent=1.marketing');
        const { whenAllowed } = await loadConsent();
        const start = vi.fn();
        whenAllowed(Marketing, start);
        expect(start).toHaveBeenCalledOnce();
    });

    it('does not start after it stopped waiting', async () => {
        const { saveChoice, whenAllowed } = await loadConsent();
        const start = vi.fn();
        whenAllowed(Statistics, start)();
        saveChoice({ statistics: true, marketing: true });
        expect(start).not.toHaveBeenCalled();
    });

    it('gives screens the present choice', async () => {
        const { saveChoice, useConsent } = await loadConsent();
        const { result } = renderHook(() => useConsent());
        expect(result.current.statistics).toBe(NotChosen);
        act(() => saveChoice({ statistics: true, marketing: false }));
        expect(result.current).toEqual({
            statistics: Yes,
            marketing: Refused,
            map: false,
        });
    });

    it('follows a refusal in another tab', async () => {
        const consent = await loadConsent();
        consent.saveChoice({ statistics: true, marketing: true });
        const stopped = vi.fn();
        const changed = vi.fn();
        consent.beforeStatisticsStop(stopped);
        consent.onConsentChange(changed);
        document.dispatchEvent(new Event('visibilitychange'));
        expect(changed).not.toHaveBeenCalled();

        document.cookie = 'mino_cookies=; Max-Age=-1; Path=/';
        setCookies('mino_consent=1', '_ga=GA1.1.1.1');
        document.dispatchEvent(new Event('visibilitychange'));
        expect(stopped).toHaveBeenCalledOnce();
        expect(changed).toHaveBeenCalledOnce();
        expect(document.cookie).not.toContain('_ga=');
    });
});
