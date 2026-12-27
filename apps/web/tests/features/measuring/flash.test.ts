import type { MeasuredItem } from '@minomarkt/shared/shapes/measuring';
import { BrowserEventName } from '@minomarkt/shared/values/measuring';
import { choiceCookie } from '@minomarkt/web/tests/cookies';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    flashCookie,
    measureFlash,
    measureOrderedAgain,
} from '~/features/measuring/flash';

const senders = vi.hoisted(() => ({
    measureAddToCart: vi.fn<(items: readonly MeasuredItem[]) => void>(),
    measureLogin: vi.fn(),
    measureReviewSubmit: vi.fn(),
    measureSignUp: vi.fn(),
}));

vi.mock('~/features/measuring/events', () => senders);

const { Login, ReviewSubmit, SignUp } = BrowserEventName;
const SITE = 'https://shop.example.test';
const asked = {
    cookies: '',
    events: [SignUp, Login],
    isStaff: false,
    orderedAgain: [],
};
const page = { cookie: '' };

function visit(path: string, cookie: string): void {
    page.cookie = cookie;
    vi.stubGlobal('document', page);
    vi.stubGlobal('window', { location: { href: `${SITE}${path}` } });
}

beforeEach(() => {
    vi.clearAllMocks();
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('what the server keeps for the next page', () => {
    it('holds the names for 2 minutes', () => {
        expect(flashCookie(asked)).toEqual({
            name: 'mino_analytics_flash',
            value: 'sign_up,login',
            options: {
                httpOnly: false,
                maxAge: 120,
                path: '/',
                sameSite: 'lax',
                secure: true,
            },
        });
    });

    it('is nothing after a refusal, and nothing for staff', () => {
        const cookies = choiceCookie(['marketing']);
        expect(flashCookie({ ...asked, cookies })).toBeNull();
        expect(flashCookie({ ...asked, isStaff: true })).toBeNull();
        expect(flashCookie({ ...asked, events: [] })).toBeNull();
    });

    it('holds which lines were ordered again', () => {
        const orderedAgain = [
            { id: 'line_1', pieces: 2 },
            { id: 'package_1', pieces: 1 },
        ];
        const cookie = flashCookie({ ...asked, events: [], orderedAgain });
        expect(cookie?.value).toBe('line_1*2,package_1*1');
    });
});

describe('what the next page sends', () => {
    it('sends each name once', () => {
        visit('/account/', 'mino_analytics_flash=sign_up%2Clogin%2Cunknown');
        measureFlash();
        expect(senders.measureSignUp).toHaveBeenCalledOnce();
        expect(senders.measureLogin).toHaveBeenCalledOnce();
        expect(senders.measureReviewSubmit).not.toHaveBeenCalled();
        expect(page.cookie).toContain('mino_analytics_flash=unknown;');
    });

    it('removes the cookie when all is sent', () => {
        visit('/gerecht/pizza/', `mino_analytics_flash=${ReviewSubmit}`);
        measureFlash();
        expect(senders.measureReviewSubmit).toHaveBeenCalledOnce();
        expect(page.cookie).toContain('mino_analytics_flash=; Max-Age=0');
    });

    it('waits on a private page', () => {
        visit('/account/link/', 'mino_analytics_flash=login');
        measureFlash();
        expect(senders.measureLogin).not.toHaveBeenCalled();
        expect(page.cookie).toBe('mino_analytics_flash=login');
    });

    it('leaves the lines for the cart', () => {
        visit('/winkelmandje/', 'mino_analytics_flash=login%2Cline_1*2');
        measureFlash();
        expect(page.cookie).toContain('mino_analytics_flash=line_1*2;');
    });
});

describe('ordering again', () => {
    const line = {
        id: 'line_1',
        googleId: '101',
        name: 'Pizza Margherita',
        pieceCents: 1050,
        pieces: 3,
    };
    const cart = { lines: [line], packages: [] };

    it('sends the pieces that were added, all in one event', () => {
        visit('/winkelmandje/', 'mino_analytics_flash=line_1*2%2Cgone*1');
        measureOrderedAgain(cart);
        expect(senders.measureAddToCart.mock.calls).toEqual([
            [
                [
                    {
                        googleId: '101',
                        name: 'Pizza Margherita',
                        priceCents: 1050,
                        quantity: 2,
                    },
                ],
            ],
        ]);
        expect(page.cookie).toContain('mino_analytics_flash=; Max-Age=0');
    });
});
