import { act, cleanup, fireEvent, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { hasReducedMotion } from '~/components/motion/reduced';
import { useTypedWords } from '~/features/search/page/typed-words';

vi.mock('~/components/motion/reduced', () => ({ hasReducedMotion: vi.fn() }));

const START = 'Zoeken';
const WORDS = ['burger', 'salade', 'baklava', 'kapsalon'];
const LONGER_THAN_ALL = 20_000;

const onWord = vi.fn();

function show(isOn = true) {
    return renderHook(() =>
        useTypedWords({ isOn, onWord, start: START, words: WORDS }),
    ).result;
}

async function wait(duration: number): Promise<void> {
    await act(() => vi.advanceTimersByTimeAsync(duration));
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(hasReducedMotion).mockReturnValue(false);
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.clearAllMocks();
});

describe('words that type themselves', () => {
    it('come letter by letter after a rest', async () => {
        const shown = show();
        await wait(700);
        expect(shown.current).toBe(START);
        await wait(1000);
        expect(onWord).toHaveBeenCalledWith('burger');
        await wait(400);
        expect(shown.current).toBe('burger');
    });

    it('move for at most five seconds', async () => {
        const shown = show();
        await wait(5800);
        expect(shown.current).toBe(START);
        const told = onWord.mock.calls.length;
        await wait(LONGER_THAN_ALL);
        expect(shown.current).toBe(START);
        expect(onWord).toHaveBeenCalledTimes(told);
    });

    it.each(['keyDown', 'pointerDown', 'scroll'] as const)(
        'stop at %s',
        async (use) => {
            const shown = show();
            await wait(1500);
            act(() => {
                fireEvent[use](window);
            });
            expect(shown.current).toBe(START);
            await wait(LONGER_THAN_ALL);
            expect(shown.current).toBe(START);
        },
    );

    it('do not start with reduced motion', async () => {
        vi.mocked(hasReducedMotion).mockReturnValue(true);
        const shown = show();
        await wait(LONGER_THAN_ALL);
        expect(shown.current).toBe(START);
        expect(onWord).not.toHaveBeenCalled();
    });

    it('do not start when a word was asked', async () => {
        const shown = show(false);
        await wait(LONGER_THAN_ALL);
        expect(shown.current).toBe(START);
    });
});
