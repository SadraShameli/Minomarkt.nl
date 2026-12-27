import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { holdPlace } from '~/lib/hold-place';

const DURATION = 400;

let resize: () => void;
let top: number;
const scrollBy = vi.fn();

class FakeObserver {
    public readonly observe = vi.fn();

    public constructor(callback: () => void) {
        resize = callback;
    }

    public disconnect(): void {
        resize = () => undefined;
    }
}

function hold(): void {
    const question = document.createElement('button');
    document.body.append(question);
    question.getBoundingClientRect = () => new DOMRect(0, top, 100, 50);
    holdPlace(question, { duration: DURATION, within: document.body });
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('ResizeObserver', FakeObserver);
    scrollBy.mockReset();
    vi.stubGlobal('scrollBy', scrollBy);
    top = 300;
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.replaceChildren();
});

describe('holdPlace', () => {
    it('scrolls along when a part above it folds', () => {
        hold();
        top = 180;
        resize();
        expect(scrollBy).toHaveBeenCalledWith({
            behavior: 'instant',
            top: -120,
        });
    });

    it('leaves the page alone when nothing moved', () => {
        hold();
        resize();
        expect(scrollBy).not.toHaveBeenCalled();
    });

    it('stops when the visitor scrolls', () => {
        hold();
        window.dispatchEvent(new Event('wheel'));
        top = 180;
        resize();
        expect(scrollBy).not.toHaveBeenCalled();
    });

    it('stops after the fold', () => {
        hold();
        vi.advanceTimersByTime(DURATION);
        top = 180;
        resize();
        expect(scrollBy).not.toHaveBeenCalled();
    });
});
