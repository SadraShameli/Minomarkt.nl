import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { afterFirstTouch } from '~/features/measuring/first-touch';

const start = vi.fn();
let stop: () => void = () => undefined;

beforeEach(() => {
    vi.useFakeTimers();
    window.history.replaceState(null, '', '/menu/');
});

afterEach(() => {
    stop();
    start.mockClear();
    vi.useRealTimers();
});

it('waits four seconds when nobody touches the page', () => {
    stop = afterFirstTouch(start);
    vi.advanceTimersByTime(3999);
    expect(start).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(start).toHaveBeenCalledOnce();
});

it.each(['keydown', 'pointerdown', 'scroll'])(
    'starts once after the first %s, not during it',
    (name) => {
        stop = afterFirstTouch(start);
        window.dispatchEvent(new Event(name));
        expect(start).not.toHaveBeenCalled();
        vi.advanceTimersByTime(0);
        window.dispatchEvent(new Event(name));
        vi.advanceTimersByTime(5000);
        expect(start).toHaveBeenCalledOnce();
    },
);

it('does not wait for a visitor from a campaign', () => {
    window.history.replaceState(null, '', '/?utm_source=brevo');
    stop = afterFirstTouch(start);
    vi.advanceTimersByTime(0);
    expect(start).toHaveBeenCalledOnce();
});

it('never starts after it is stopped', () => {
    afterFirstTouch(start)();
    window.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(5000);
    expect(start).not.toHaveBeenCalled();
});
