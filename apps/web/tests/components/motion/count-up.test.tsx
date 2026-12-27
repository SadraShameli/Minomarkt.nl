import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    CountUp,
    findNumber,
    formatCount,
} from '~/components/motion/count-up';
import type { usePlayOnEnter } from '~/components/motion/enter';

type PlayInside = Parameters<typeof usePlayOnEnter>[0];

const { entered } = vi.hoisted(() => ({
    entered: { play: null as PlayInside | null },
}));

vi.mock('~/components/motion/enter', () => ({
    usePlayOnEnter: (play: PlayInside) => {
        entered.play = play;
    },
}));

afterEach(() => {
    vi.restoreAllMocks();
});

function countHalfway(text: string): string | null {
    const counted = findNumber(text);

    return counted && formatCount(counted, 0.5);
}

describe('findNumber', () => {
    it('keeps the text around the number', () => {
        expect(findNumber('Je hebt 12 bestellingen')).toEqual({
            after: ' bestellingen',
            before: 'Je hebt ',
            end: 12,
            number: '12',
        });
    });

    it('reads Dutch thousands', () => {
        expect(findNumber('1.234.567 punten')?.end).toBe(1_234_567);
    });

    it('does not count zero or a text without a number', () => {
        expect(findNumber('0 punten')).toBeNull();
        expect(findNumber('Geen punten')).toBeNull();
    });
});

describe('formatCount', () => {
    it('writes thousands as the end number does', () => {
        expect(countHalfway('3.000 punten')).toBe('1.500');
        expect(countHalfway('3000 punten')).toBe('1500');
    });

    it('starts at zero and ends at the number itself', () => {
        const counted = findNumber('1.250');
        expect(counted && formatCount(counted, 0)).toBe('0');
        expect(counted && formatCount(counted, 1)).toBe('1.250');
    });
});

describe('CountUp', () => {
    it('counts from zero to the number, and stops there', () => {
        const clock = {
            playState: 'running',
            progress: 0 as number | null,
        };
        const frames: FrameRequestCallback[] = [];
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation((next) =>
            frames.push(next),
        );
        Element.prototype.animate = vi.fn(
            () =>
                ({
                    effect: { getComputedTiming: () => clock },
                    get playState() {
                        return clock.playState;
                    },
                }) as unknown as Animation,
        );
        const { container } = render(<CountUp>1.000 punten</CountUp>);
        const shown = () =>
            container.querySelector('[aria-hidden] > :last-child')?.textContent;
        expect(shown()).toBe('1.000');

        act(() => {
            entered.play?.({ drawingWait: 0, isOpening: false, wait: 0 });
        });
        expect(shown()).toBe('0');

        clock.progress = 0.5;
        act(() => frames.shift()?.(0));
        expect(shown()).toBe('875');

        clock.progress = null;
        clock.playState = 'finished';
        act(() => frames.shift()?.(0));
        expect(shown()).toBe('1.000');
        expect(frames).toEqual([]);
    });

    it('stands still at the opening of the page', () => {
        render(<CountUp>12 punten</CountUp>);
        expect(
            entered.play?.({ drawingWait: 0, isOpening: true, wait: 0 }),
        ).toEqual([]);
    });
});
