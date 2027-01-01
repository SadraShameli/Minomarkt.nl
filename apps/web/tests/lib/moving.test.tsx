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
import { noteLeaving, watchLeaving } from '~/lib/page-leaving';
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

it('keeps the page that is left, and says it when it takes long', async () => {
    const { promise, resolve } = Promise.withResolvers<string>();
    render(
        <MovingProvider>
            <Pages next={promise} />
        </MovingProvider>,
    );
    const status = screen.getByRole('status');

    await act(async () => {
        fireEvent.click(screen.getByRole('button'));
    });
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

function Leaves() {
    const move = useMove();
    return (
        <button onClick={() => move(noteLeaving)} type="button">
            Naar afrekenen
        </button>
    );
}

it('says that another document loads, until this page shows again', async () => {
    watchLeaving();
    render(
        <MovingProvider>
            <Leaves />
        </MovingProvider>,
    );
    const status = screen.getByRole('status');
    await act(async () => {
        fireEvent.click(screen.getByRole('button'));
    });
    await pass(SAID_AFTER_MS);
    expect(status.textContent).toBe('Laden…');
    await act(async () => {
        fireEvent(window, new Event('pageshow'));
    });
    expect(status.textContent).toBe('');
});

it('goes on without the provider', () => {
    const go = vi.fn();
    const { result } = renderHook(useMove);
    result.current(go);
    expect(go).toHaveBeenCalledOnce();
});
