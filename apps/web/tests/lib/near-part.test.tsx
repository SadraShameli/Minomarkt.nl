import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { nearPart } from '~/lib/near-part';

const near = { come: (): void => undefined };

class PretendObserver {
    public constructor(tell: IntersectionObserverCallback) {
        near.come = () => {
            tell(
                [{ isIntersecting: true } as IntersectionObserverEntry],
                this as unknown as IntersectionObserver,
            );
        };
    }

    public readonly disconnect = vi.fn();
    public readonly observe = vi.fn();
}

function Living({ text }: { readonly text: string }) {
    return <p>{text}</p>;
}

beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', PretendObserver);
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

it('shows its still version and asks the code when it comes near', async () => {
    const ask = vi.fn(() => Promise.resolve(Living));
    const Part = nearPart(ask);
    render(
        <Part part={{ text: 'Nu open' }}>
            <p>Open tot 21:00</p>
        </Part>,
    );
    expect(screen.getByText('Open tot 21:00')).toBeDefined();
    expect(ask).not.toHaveBeenCalled();

    await act(async () => near.come());
    expect(ask).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Nu open')).toBeDefined();
    expect(screen.queryByText('Open tot 21:00')).toBeNull();
});

it('keeps the still version when the code does not come', async () => {
    vi.stubGlobal('reportError', vi.fn());
    const Part = nearPart<{ readonly text: string }>(() =>
        Promise.reject(new Error('No internet')),
    );
    render(
        <Part part={{ text: 'Nu open' }}>
            <p>Open tot 21:00</p>
        </Part>,
    );
    await act(async () => near.come());
    expect(screen.getByText('Open tot 21:00')).toBeDefined();
});
