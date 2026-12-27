import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { focusInView } from '~/lib/focus-in-view';
import type * as FollowPage from '~/lib/follow-page';

const { room } = vi.hoisted(() => ({
    room: { bars: 0, keyboard: 0, reduced: false },
}));

vi.mock('~/components/messages/place', () => ({
    floorOfBars: () => room.bars,
}));
vi.mock('~/lib/follow-page', async (load) => ({
    ...(await load<typeof FollowPage>()),
    keyboardHeight: () => room.keyboard,
}));
vi.mock('~/components/motion/reduced', () => ({
    hasReducedMotion: () => room.reduced,
}));

const scrollBy = vi.fn();

function place(element: Element | null, top: number, height: number): void {
    vi.spyOn(element as HTMLElement, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, top, 300, height),
    );
}

function focusFieldAt(top: number): void {
    document.body.innerHTML =
        '<header></header>' + '<div data-slot="field"><input /></div>';
    const header = document.querySelector<HTMLElement>('header');
    if (header) {
        header.checkVisibility = () => true;
    }
    place(header, 0, 80);
    place(document.querySelector('[data-slot="field"]'), top, 100);
    const input = document.querySelector('input');
    if (input) {
        focusInView(input);
    }
    vi.advanceTimersByTime(20);
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('innerHeight', 800);
    vi.stubGlobal('scrollBy', scrollBy);
    Object.assign(room, { bars: 0, keyboard: 0, reduced: false });
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    document.body.innerHTML = '';
});

describe('a field that gets the focus after a mistake', () => {
    it('stays where it is when it is free', () => {
        focusFieldAt(300);
        expect(document.activeElement?.tagName).toBe('INPUT');
        expect(scrollBy).not.toHaveBeenCalled();
    });

    it.each([
        ['the header', 40, {}, -56],
        ['the order bar', 650, { bars: 100 }, 66],
        ['the keyboard', 500, { keyboard: 300 }, 116],
    ])('comes out from under %s', (_name, top, own, distance) => {
        Object.assign(room, own);
        focusFieldAt(top);
        expect(scrollBy).toHaveBeenCalledWith({
            behavior: 'smooth',
            top: distance,
        });
    });

    it('moves without motion for who asked for less', () => {
        room.reduced = true;
        focusFieldAt(40);
        expect(scrollBy).toHaveBeenCalledWith(
            expect.objectContaining({ behavior: 'instant' }),
        );
    });

    it('stops when the visitor scrolls', () => {
        focusFieldAt(40);
        window.dispatchEvent(new Event('wheel'));
        vi.advanceTimersByTime(2000);
        expect(scrollBy).toHaveBeenCalledOnce();
    });
});
