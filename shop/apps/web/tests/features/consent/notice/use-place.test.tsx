import { PageType } from '@minomarkt/shared/shapes/measuring';
import { describe, expect, it, vi } from 'vitest';

import {
    isSwiped,
    leanTo,
    poseBehind,
    startsSwipe,
} from '~/features/consent/notice/pile';
import {
    overlaps,
    standsBesideOrder,
} from '~/features/consent/notice/use-place';

vi.mock('~/features/measuring', () => ({ currentPageType: vi.fn() }));

const FILLED = 'mino_cart_count=2.invented';
const BOX = { bottom: 200, left: 100, right: 200, top: 100 };

describe('the side of the notice', () => {
    it.each([
        [PageType.Product, '', true],
        [PageType.Bundle, '', true],
        [PageType.Cart, FILLED, true],
        [PageType.Checkout, FILLED, true],
        [PageType.Cart, '', false],
        [PageType.Cart, 'mino_cart_count=0.invented', false],
        [PageType.Home, FILLED, false],
        [PageType.Bundles, FILLED, false],
    ])('on %s with the cookie "%s"', (page, cookies, isBeside) => {
        expect(standsBesideOrder(page, cookies)).toBe(isBeside);
    });
});

describe('what stands under the notice', () => {
    it.each([
        [{ ...BOX, left: 150, right: 250 }, 0, true],
        [{ ...BOX, left: 205, right: 250 }, 0, false],
        [{ ...BOX, left: 205, right: 250 }, 12, true],
        [{ ...BOX, bottom: 90, top: 20 }, 12, true],
        [{ ...BOX, bottom: 80, top: 20 }, 12, false],
    ])('sees %j with %i pixels of room', (other, gap, isUnder) => {
        expect(overlaps(BOX, other, gap)).toBe(isUnder);
    });
});

describe('the pile', () => {
    it.each([
        [4, 0, false],
        [-8, 3, false],
        [12, 20, false],
        [-12, 5, true],
        [9, 0, true],
    ])('takes a move of %i by %i as a swipe: %s', (x, y, isSwipe) => {
        expect(startsSwipe({ x, y })).toBe(isSwipe);
    });

    it.each([
        [90, 0, true],
        [-90, 0, true],
        [30, 0, false],
        [30, 500, true],
        [30, -500, false],
    ])('swiped %i pixels at %i: %s', (distance, speed, isGone) => {
        expect(isSwiped(distance, speed, 400)).toBe(isGone);
    });

    it('is tilted half as much on a small screen', () => {
        const pose = { rotate: -2, x: -12, y: -16 };
        expect(poseBehind(pose, false)).toEqual(pose);
        expect(poseBehind(pose, true)).toEqual({ rotate: -1, x: -6, y: -8 });
    });

    it('leans to a mouse nearby only', () => {
        const box = new DOMRect(0, 0, 400, 300);
        const far = leanTo({ clientX: 2000, clientY: 150 }, box);
        const near = leanTo({ clientX: 400, clientY: 150 }, box);
        expect(far).toEqual({ x: 0, y: 0 });
        expect(near.x).toBeGreaterThan(0);
        expect(near.y).toBe(0);
    });
});
