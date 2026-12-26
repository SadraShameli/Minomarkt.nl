import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { holdPress } from '~/lib/press-guard';

interface Spot {
    readonly clientX?: number;
    readonly clientY?: number;
    readonly detail?: number;
}

const done = vi.fn();

function button(finish = false): HTMLButtonElement {
    const element = document.createElement('button');
    element.addEventListener('click', () => {
        done();
        if (finish) {
            holdPress()();
        }
    });
    document.body.append(element);
    return element;
}

function press(
    element: Element,
    { clientX = 100, clientY = 100, detail = 1 }: Spot = {},
): void {
    element.dispatchEvent(
        new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            clientX,
            clientY,
            detail,
        }),
    );
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.advanceTimersByTime(1000);
    press(document.body, { clientX: 9999 });
    vi.useRealTimers();
    document.body.replaceChildren();
    done.mockClear();
});

describe('a second press', () => {
    it('on the same button does nothing', () => {
        const element = button(true);
        press(element);
        press(element, { clientX: 400 });
        expect(done).toHaveBeenCalledTimes(1);
    });

    it('with the keyboard on the same button does nothing', () => {
        const element = button(true);
        press(element, { detail: 0 });
        press(element, { detail: 0 });
        expect(done).toHaveBeenCalledTimes(1);
    });

    it('on the same spot does nothing, also on what came there', () => {
        press(button(true));
        press(button(), { clientX: 110, clientY: 120 });
        expect(done).toHaveBeenCalledTimes(1);
    });

    it('on another button at another spot works', () => {
        press(button(true));
        press(button(), { clientX: 125 });
        expect(done).toHaveBeenCalledTimes(2);
    });

    it('works after half a second', () => {
        const element = button(true);
        press(element);
        vi.advanceTimersByTime(500);
        press(element);
        expect(done).toHaveBeenCalledTimes(2);
    });

    it('works at once on a button that holds nothing', () => {
        const element = button();
        press(element);
        press(element);
        expect(done).toHaveBeenCalledTimes(2);
    });
});
