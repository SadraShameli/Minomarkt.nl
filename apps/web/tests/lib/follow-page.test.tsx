import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    followPage,
    keyboardHeight,
    onNextFrame,
    overlaps,
    whenAtRest,
} from '~/lib/follow-page';

const PHONE = { height: 844, width: 390 };
const BOX = { bottom: 200, left: 100, right: 200, top: 100 };

function show(
    page: { readonly height: number; readonly width: number },
    seen: number,
    scale = 1,
): void {
    vi.stubGlobal('screen', PHONE);
    vi.stubGlobal('innerHeight', page.height);
    vi.stubGlobal('innerWidth', page.width);
    vi.stubGlobal('visualViewport', { height: seen, offsetTop: 0, scale });
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('what stands under a part', () => {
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

describe('following the page', () => {
    it('hears every move until it stops', () => {
        const hear = vi.fn();
        const stop = followPage({ hear, moves: ['click', 'scroll'] });
        window.dispatchEvent(new Event('scroll'));
        window.dispatchEvent(new Event('click'));
        window.dispatchEvent(new Event('resize'));
        expect(hear).toHaveBeenCalledTimes(2);
        stop();
        window.dispatchEvent(new Event('scroll'));
        expect(hear).toHaveBeenCalledTimes(2);
    });

    it('looks once in a frame', () => {
        const look = vi.fn();
        const { plan } = onNextFrame(look);
        plan();
        plan();
        vi.advanceTimersByTime(20);
        expect(look).toHaveBeenCalledOnce();
        plan();
        vi.advanceTimersByTime(20);
        expect(look).toHaveBeenCalledTimes(2);
    });

    it('looks when the page is at rest', () => {
        const look = vi.fn();
        const { cancel, plan } = whenAtRest(look);
        plan();
        vi.advanceTimersByTime(100);
        plan();
        vi.advanceTimersByTime(100);
        expect(look).not.toHaveBeenCalled();
        vi.advanceTimersByTime(50);
        expect(look).toHaveBeenCalledOnce();
        plan();
        cancel();
        vi.advanceTimersByTime(200);
        expect(look).toHaveBeenCalledOnce();
    });
});

describe('the height of the keyboard', () => {
    it('is what the keyboard covers', () => {
        show(PHONE, 544);
        expect(keyboardHeight()).toBe(300);
    });

    it('is nothing while the page is wider than the screen', () => {
        show({ height: 3376, width: 1560 }, 844);
        expect(keyboardHeight()).toBe(0);
    });

    it('is nothing on a page that is zoomed in', () => {
        show(PHONE, 422, 2);
        expect(keyboardHeight()).toBe(0);
    });
});
