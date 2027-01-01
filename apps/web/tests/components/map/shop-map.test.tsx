import { LOCALES } from '@minomarkt/shared/values/locale';
import { withMessages } from '@minomarkt/web/tests/with-messages';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MapCanvas } from '~/components/map/map-canvas';
import { MAP_STYLES } from '~/components/map/map-colors';
import { routeAddress, ShopMap } from '~/components/map/shop-map';

const { allowMap, browser, google, readSettings, showMissingPart } = vi.hoisted(
    () => ({
        readSettings: vi.fn(),
        allowMap: vi.fn(),
        browser: { isAllowed: false, isNear: false },
        google: {
            drawn: undefined as (() => void) | undefined,
            failed: undefined as (() => void) | undefined,
            isBroken: false,
        },
        showMissingPart: vi.fn(),
    }),
);

vi.mock('@vis.gl/react-google-maps', () => ({
    APIProvider: ({
        children,
        language,
        onError,
    }: PropsWithChildren<{ language: string; onError: () => void }>) => {
        google.failed = onError;
        return (
            <div data-testid="google" lang={language}>
                {children}
            </div>
        );
    },
    Map: ({ onTilesLoaded }: { onTilesLoaded: () => void }) => {
        if (google.isBroken) {
            throw new Error('Google broke');
        }
        google.drawn = onTilesLoaded;
        return null;
    },
    useMap: () => null,
    useMapsLibrary: () => null,
}));
vi.mock('~/lib/on-demand', async () => {
    const startedMap = await import('~/components/map/started-map');
    return { onDemand: () => null, useLatePart: () => startedMap };
});
vi.mock('motion/react', () => ({ useInView: () => browser.isNear }));
vi.mock('~/components/messages', () => ({ showMissingPart }));
vi.mock('~/components/motion/enter', () => ({
    Enter: ({ children }: PropsWithChildren) => children,
}));
vi.mock('~/features/consent', () => ({
    allowMap,
    isMapAllowed: () => browser.isAllowed,
    useConsent: () => null,
}));
vi.mock('~/server/shop', () => ({ readSettings }));

const PLACE = { lat: 52.1, lng: 4.9 };

function map({ apiKey = 'invented-key', waitsForScroll = false } = {}) {
    return (
        <MapCanvas
            apiKey={apiKey}
            coordinates={PLACE}
            name="Verzonnen winkel"
            placeId=""
            waitsForScroll={waitsForScroll}
            zoom={17}
        />
    );
}

function button(): HTMLElement {
    return screen.getByRole('button', { name: 'Kaart tonen' });
}

function isGoogleAsked(): boolean {
    return screen.queryByTestId('google') !== null;
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({ matches: false })),
    );
    browser.isAllowed = false;
    browser.isNear = false;
    google.isBroken = false;
    allowMap.mockImplementation(() => {
        browser.isAllowed = true;
    });
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

describe('before Google may be asked', () => {
    it('shows the drawing with the pin and the button', () => {
        browser.isNear = true;
        render(map());
        expect(isGoogleAsked()).toBe(false);
        expect(screen.getByText('Verzonnen winkel')).toBeDefined();
        expect(button()).toBeDefined();
    });

    it('has no button without a key', () => {
        browser.isAllowed = true;
        browser.isNear = true;
        render(map({ apiKey: '' }));
        expect(isGoogleAsked()).toBe(false);
        expect(screen.queryByRole('button')).toBeNull();
    });
});

describe('after a yes', () => {
    it('gives the drawing back when the map breaks', () => {
        const report = vi.fn();
        vi.stubGlobal('reportError', report);
        vi.spyOn(console, 'error').mockReturnValue(undefined);
        browser.isAllowed = true;
        browser.isNear = true;
        google.isBroken = true;
        render(map());
        expect(isGoogleAsked()).toBe(false);
        expect(button()).toBeDefined();
        expect(report).toHaveBeenCalled();
    });

    it.each(LOCALES)('requests the map in %s', (locale) => {
        browser.isAllowed = true;
        browser.isNear = true;
        render(withMessages(locale, map()));
        expect(screen.getByTestId('google').lang).toBe(locale);
    });

    it('loads only near the screen', () => {
        browser.isAllowed = true;
        const { rerender } = render(map());
        expect(isGoogleAsked()).toBe(false);
        browser.isNear = true;
        rerender(map());
        expect(isGoogleAsked()).toBe(true);
    });

    it('can wait for the first scroll', () => {
        browser.isAllowed = true;
        browser.isNear = true;
        render(map({ waitsForScroll: true }));
        expect(isGoogleAsked()).toBe(false);
        vi.stubGlobal('scrollY', 10);
        fireEvent.scroll(window);
        expect(isGoogleAsked()).toBe(true);
    });

    it('fails without a message when nobody asked', () => {
        browser.isAllowed = true;
        browser.isNear = true;
        render(map());
        act(() => {
            vi.advanceTimersByTime(15_000);
        });
        expect(isGoogleAsked()).toBe(false);
        expect(showMissingPart).not.toHaveBeenCalled();
        expect(button()).toBeDefined();
    });
});

describe('the button', () => {
    it('allows only the map and gives it the focus', () => {
        render(map());
        button().focus();
        fireEvent.click(button());
        expect(allowMap).toHaveBeenCalledOnce();
        expect(isGoogleAsked()).toBe(true);
        expect(button().getAttribute('aria-busy')).toBe('true');

        act(() => google.drawn?.());
        act(() => {
            vi.advanceTimersByTime(400);
        });
        expect(screen.queryByRole('button')).toBeNull();
        expect(
            document.activeElement?.contains(screen.getByTestId('google')),
        ).toBe(true);
    });

    it.each([
        ['no answer in 15 seconds', () => vi.advanceTimersByTime(15_000)],
        ['a script that cannot be loaded', () => google.failed?.()],
    ])('says so after %s and works again', (_, fail) => {
        render(map());
        fireEvent.click(button());
        act(() => {
            fail();
        });
        expect(showMissingPart).toHaveBeenCalledOnce();
        expect(isGoogleAsked()).toBe(false);
        fireEvent.click(button());
        expect(isGoogleAsked()).toBe(true);
    });
});

describe('the look and the route', () => {
    it('has a colour or a switch in every rule', () => {
        for (const { stylers } of MAP_STYLES) {
            expect(stylers.length).toBeGreaterThan(0);
        }
    });

    it('leads to the shop by its name and number', () => {
        const address = new URL(
            routeAddress({
                googleMapsPlaceId: 'invented-place',
                googleMapsPlaceName: 'Verzonnen winkel',
            }),
        );
        expect(Object.fromEntries(address.searchParams)).toEqual({
            api: '1',
            destination: 'Verzonnen winkel',
            destination_place_id: 'invented-place',
        });
    });

    it.each([
        [true, 'invented-store', 'Mino Markt', 'invented-store'],
        [true, '', 'Verzonnen grill', 'invented-grill'],
        [false, 'invented-store', 'Verzonnen grill', 'invented-grill'],
    ])(
        'for the store %s with its place "%s" goes to %s',
        async (isStore, shopGoogleMapsPlaceId, name, place) => {
            readSettings.mockResolvedValue({
                company: { address: { latitude: null, longitude: null } },
                keys: {
                    googleMapsKey: '',
                    googleMapsPlaceId: 'invented-grill',
                    googleMapsPlaceName: 'Verzonnen grill',
                    shopGoogleMapsPlaceId,
                },
            });
            render(await ShopMap({ isStore }));
            const link = screen.getByRole('link', {
                name: /Routebeschrijving/,
            });
            const { searchParams } = new URL(link.getAttribute('href') ?? '');
            expect(searchParams.get('destination')).toBe(name);
            expect(searchParams.get('destination_place_id')).toBe(place);
        },
    );
});
