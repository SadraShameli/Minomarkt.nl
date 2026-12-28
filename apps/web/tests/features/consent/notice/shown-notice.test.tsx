import { act, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { ShownNotice } from '~/features/consent/notice/shown-notice';

vi.mock('~/features/consent/notice/use-place', () => ({
    isWindowOpen: () => false,
    usePlace: () => ({ isAside: false, isBesideOrder: false, isShown: true }),
}));

const onGone = vi.fn();

function Notice({ isShown }: { readonly isShown: boolean }) {
    return (
        <ShownNotice
            isCookieDrawn={false}
            isShown={isShown}
            onClose={vi.fn()}
            onGone={onGone}
            onSave={vi.fn()}
            policyAddress="/cookiebeleid/"
            present={null}
        />
    );
}

beforeEach(() => {
    vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({
            addEventListener: vi.fn(),
            matches: false,
            removeEventListener: vi.fn(),
        })),
    );
});

it('leaves with its movement and then gives the focus back', async () => {
    const { promise, resolve }: PromiseWithResolvers<void> =
        Promise.withResolvers();
    const { rerender } = render(<Notice isShown />);
    expect(screen.getByRole('dialog')).toBeDefined();

    Element.prototype.getAnimations = () => [
        { finished: promise } as unknown as Animation,
    ];
    rerender(<Notice isShown={false} />);
    expect(screen.getByRole('dialog', { hidden: true }).inert).toBe(true);
    expect(onGone).not.toHaveBeenCalled();

    await act(async () => {
        resolve();
        await promise;
    });
    expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
    expect(onGone).toHaveBeenCalledOnce();
});
