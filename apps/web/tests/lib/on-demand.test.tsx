import { act, render, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import {
    type OnDemand,
    onDemand,
    useLatePart,
    usePart,
} from '~/lib/on-demand';

function Shown({ source }: { readonly source: OnDemand<string> }) {
    return usePart(source) ?? 'nog niets';
}

afterEach(() => {
    vi.unstubAllGlobals();
});

it('asks once for everybody and shows the part when it is there', async () => {
    const ask = vi.fn(() => Promise.resolve('klaar'));
    const source = onDemand(ask);
    const { container } = render(<Shown source={source} />);
    expect(container.textContent).toBe('nog niets');
    expect(ask).not.toHaveBeenCalled();
    await act(async () => {
        await Promise.all([source.load(), source.load()]);
    });
    expect(container.textContent).toBe('klaar');
    expect(ask).toHaveBeenCalledOnce();
});

it('asks again after a fault', async () => {
    const ask = vi
        .fn<() => Promise<string>>()
        .mockRejectedValueOnce(new Error('Offline'))
        .mockResolvedValueOnce('klaar');
    const source = onDemand(ask);
    await expect(source.load()).rejects.toThrow('Offline');
    expect(source.read()).toBeNull();
    await expect(source.load()).resolves.toBe('klaar');
});

it('is fetched when it is wanted, and again at the next wish', async () => {
    const report = vi.fn();
    const onFail = vi.fn();
    vi.stubGlobal('reportError', report);
    const ask = vi
        .fn<() => Promise<string>>()
        .mockRejectedValueOnce(new Error('Offline'))
        .mockResolvedValueOnce('klaar');
    const source = onDemand(ask);
    const { rerender, result } = renderHook(
        (isWanted: boolean) => useLatePart(source, isWanted, onFail),
        { initialProps: false },
    );
    expect(ask).not.toHaveBeenCalled();
    rerender(true);
    await waitFor(() => expect(onFail).toHaveBeenCalledOnce());
    expect(report).toHaveBeenCalledOnce();
    expect(result.current).toBeNull();
    rerender(false);
    rerender(true);
    await waitFor(() => expect(result.current).toBe('klaar'));
    expect(onFail).toHaveBeenCalledOnce();
});
