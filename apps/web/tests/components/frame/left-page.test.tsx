import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import { Activity, startTransition, Suspense, use, useRef } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { LeftPage } from '~/components/frame/left-page';
import { useShownMark } from '~/components/frame/use-shown-mark';

const MARK = '[data-page-bar]';
const ACCOUNT = 'account';
const CART = 'winkelmandje';

const place = vi.hoisted(() => ({ segment: '' }));

vi.mock('next/navigation', () => ({
    useSelectedLayoutSegment: () => place.segment,
}));

function Bar() {
    const bar = useRef<HTMLDivElement>(null);
    useShownMark(bar, 'data-page-bar');
    return <div data-page-bar="" ref={bar} />;
}

function Page({ isOpen }: { readonly isOpen: boolean }) {
    place.segment = isOpen ? ACCOUNT : CART;
    return (
        <Activity mode={isOpen ? 'visible' : 'hidden'}>
            <LeftPage>
                <form>
                    <input aria-label="Wachtwoord" />
                </form>
            </LeftPage>
        </Activity>
    );
}

function Answer({ answer }: { readonly answer: Promise<string> }) {
    return <p>{use(answer)}</p>;
}

function Pages({
    answer,
    open,
}: {
    readonly answer: Promise<string>;
    readonly open: string;
}) {
    return (
        <Suspense fallback="empty">
            <Activity mode={open === ACCOUNT ? 'visible' : 'hidden'}>
                <LeftPage>
                    <Answer answer={answer} />
                </LeftPage>
            </Activity>
            {open === CART && <p>Cart</p>}
        </Suspense>
    );
}

beforeEach(() => {
    place.segment = ACCOUNT;
});

afterEach(cleanup);

it('empties a page once it is left, and starts it again', async () => {
    const { container, rerender } = render(<Page isOpen />);
    fireEvent.change(screen.getByLabelText('Wachtwoord'), {
        target: { value: 'typed' },
    });
    rerender(<Page isOpen={false} />);
    await expect.poll(() => container.querySelector('input')).toBeNull();
    rerender(<Page isOpen />);
    expect(screen.getByLabelText('Wachtwoord')).toHaveProperty('value', '');
});

it('stays on the open page until the page that returns is whole', async () => {
    const first = Promise.resolve('Account');
    const { container, rerender } = await act(async () =>
        render(<Pages answer={first} open={ACCOUNT} />),
    );
    expect(container.textContent).toBe('Account');

    const { promise, resolve } = Promise.withResolvers<string>();
    await act(async () => {
        place.segment = CART;
        rerender(<Pages answer={promise} open={CART} />);
    });
    expect(container.textContent).toBe('Cart');

    await act(async () => {
        place.segment = ACCOUNT;
        startTransition(() => {
            rerender(<Pages answer={promise} open={ACCOUNT} />);
        });
    });
    expect(container.textContent).toBe('Cart');

    await act(async () => {
        resolve('Account again');
    });
    expect(container.textContent).toBe('Account again');
});

it('keeps what was typed while the page is open', () => {
    const { rerender } = render(<Page isOpen />);
    fireEvent.change(screen.getByLabelText('Wachtwoord'), {
        target: { value: 'typed' },
    });
    rerender(<Page isOpen />);
    expect(screen.getByLabelText('Wachtwoord')).toHaveProperty(
        'value',
        'typed',
    );
});

it('takes the mark of a page away at the moment it is left', () => {
    const { container, rerender } = render(
        <Activity mode="visible">
            <Bar />
        </Activity>,
    );
    expect(container.querySelector(MARK)).not.toBeNull();
    rerender(
        <Activity mode="hidden">
            <Bar />
        </Activity>,
    );
    expect(container.querySelector(MARK)).toBeNull();
    rerender(
        <Activity mode="visible">
            <Bar />
        </Activity>,
    );
    expect(container.querySelector(MARK)).not.toBeNull();
});
