import { afterEach, beforeEach, expect, it, vi } from 'vitest';

function addPart(): HTMLElement {
    const element = document.createElement('section');
    document.body.append(element);

    return element;
}

beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers({
        toFake: [
            'cancelAnimationFrame',
            'performance',
            'requestAnimationFrame',
        ],
    });
});

afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
});

it('lets the parts of one view enter in the order of the page', async () => {
    const { enterInTurn } = await import('~/components/motion/in-view');
    const entered: [string, number][] = [];
    const [first, second] = [addPart(), addPart()];
    enterInTurn({
        element: second,
        enter: (wait) => {
            entered.push(['second', wait]);
        },
        isImmediate: false,
        step: 80,
    });
    enterInTurn({
        element: first,
        enter: (wait) => {
            entered.push(['first', wait]);
        },
        isImmediate: false,
        step: 110,
    });
    vi.advanceTimersToNextFrame();
    expect(entered).toEqual([
        ['first', 0],
        ['second', 110],
    ]);
});

it('forgets a part that no longer waits', async () => {
    const { enterInTurn } = await import('~/components/motion/in-view');
    const enter = vi.fn();
    const leave = enterInTurn({
        element: addPart(),
        enter,
        isImmediate: false,
        step: 80,
    });
    leave();
    vi.advanceTimersToNextFrame();
    expect(enter).not.toHaveBeenCalled();
});

it('waits until the first screen has opened', async () => {
    const { enterInTurn, waitForOpening } =
        await import('~/components/motion/in-view');
    const enter = vi.fn<(wait: number) => void>();
    waitForOpening(500);
    enterInTurn({ element: addPart(), enter, isImmediate: false, step: 80 });
    vi.advanceTimersToNextFrame();
    const [wait = 0] = enter.mock.calls[0] ?? [];
    expect(wait).toBeGreaterThan(400);
    expect(wait).toBeLessThanOrEqual(500);
});
