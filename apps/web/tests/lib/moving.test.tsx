import {
    act,
    fireEvent,
    render,
    renderHook,
    screen,
} from '@testing-library/react';
import { Activity, use, useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { MovingProvider, useMove } from '~/lib/moving';
import { useSaidWaiting } from '~/lib/said-waiting';

const SAID_AFTER_MS = 700;

function Pages({ next }: { readonly next: Promise<string> }) {
    const move = useMove();
    const [isNext, setIsNext] = useState(false);
    return isNext ? (
        <h1>{use(next)}</h1>
    ) : (
        <button onClick={() => move(() => setIsNext(true))} type="button">
            Verder
        </button>
    );
}

const pass = (milliseconds: number) =>
    act(() => vi.advanceTimersByTimeAsync(milliseconds));

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

it('marks the page that is left, and says it when it takes long', async () => {
    const { dataset } = document.documentElement;
    const { promise, resolve } = Promise.withResolvers<string>();
    render(
        <MovingProvider>
            <Pages next={promise} />
        </MovingProvider>,
    );
    const status = screen.getByRole('status');
    expect(dataset.pageLeaving).toBeUndefined();

    await act(async () => {
        fireEvent.click(screen.getByRole('button'));
    });
    expect(dataset.pageLeaving).toBe('');
    expect(screen.getByRole('button')).toBeDefined();
    await pass(SAID_AFTER_MS - 1);
    expect(status.textContent).toBe('');
    await pass(1);
    expect(status.textContent).toBe('Laden…');

    await act(async () => {
        resolve('Contact');
        await promise;
    });
    expect(screen.getByRole('heading').textContent).toBe('Contact');
    expect(dataset.pageLeaving).toBeUndefined();
    expect(status.textContent).toBe('');
});

function Busy() {
    useSaidWaiting();
    return null;
}

it('says that a button takes long, and leaves the page as it is', async () => {
    const { rerender } = render(
        <MovingProvider>
            <Busy />
            <Busy />
        </MovingProvider>,
    );
    const status = screen.getByRole('status');
    await pass(SAID_AFTER_MS - 1);
    expect(status.textContent).toBe('');
    await pass(1);
    expect(status.textContent).toBe('Even geduld');
    expect(document.documentElement.dataset.pageLeaving).toBeUndefined();

    rerender(
        <MovingProvider>
            <Busy />
        </MovingProvider>,
    );
    expect(status.textContent).toBe('Even geduld');
    rerender(<MovingProvider>{null}</MovingProvider>);
    expect(status.textContent).toBe('');
});

it('counts no waiting button of a page that is kept hidden', async () => {
    const pageWith = (mode: 'hidden' | 'visible') => (
        <MovingProvider>
            <Activity mode={mode}>
                <Busy />
            </Activity>
        </MovingProvider>
    );
    const { rerender } = render(pageWith('visible'));
    const status = screen.getByRole('status');
    await pass(SAID_AFTER_MS);
    expect(status.textContent).toBe('Even geduld');
    rerender(pageWith('hidden'));
    await pass(SAID_AFTER_MS);
    expect(status.textContent).toBe('');
});

it('goes on without the provider', () => {
    const go = vi.fn();
    const { result } = renderHook(useMove);
    result.current(go);
    expect(go).toHaveBeenCalledOnce();
});

it('shows the page again when Back brings it from memory', () => {
    const { dataset } = document.documentElement;
    render(<MovingProvider>{null}</MovingProvider>);
    dataset.pageLeaving = '';
    fireEvent(window, new Event('pageshow'));
    expect(dataset.pageLeaving).toBe('');
    fireEvent(
        window,
        Object.assign(new Event('pageshow'), { persisted: true }),
    );
    expect(dataset.pageLeaving).toBeUndefined();
});
