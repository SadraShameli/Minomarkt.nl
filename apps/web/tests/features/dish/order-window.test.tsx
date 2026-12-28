import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { act, use } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { OPENER_MARK } from '~/features/dish/open-window';
import { focusAfterClosing, OrderWindow } from '~/features/dish/order-window';
import {
    OrderWindowHead,
    OrderWindowLayout,
    OrderWindowTitle,
    WindowSide,
} from '~/features/dish/window-layout';

let isDesktop = true;

function addOpener(id: string): HTMLButtonElement {
    const button = document.createElement('button');
    button.setAttribute(OPENER_MARK, id);
    document.body.append(button);
    return button;
}

function Contents({ name }: { readonly name: string }) {
    return (
        <OrderWindowLayout
            foot={<button type="submit">Bestellen</button>}
            side={null}
            sideKind={WindowSide.Photo}
        >
            <OrderWindowHead>
                <OrderWindowTitle>{name}</OrderWindowTitle>
            </OrderWindowHead>
        </OrderWindowLayout>
    );
}

beforeEach(() => {
    isDesktop = true;
    vi.stubGlobal('matchMedia', () => ({
        addEventListener: vi.fn(),
        matches: isDesktop,
        removeEventListener: vi.fn(),
    }));
    HTMLElement.prototype.checkVisibility = () => true;
});

afterEach(() => {
    cleanup();
    document.body.replaceChildren();
    vi.unstubAllGlobals();
});

describe('OrderWindow', () => {
    it.each([true, false])(
        'gives the name the focus and closes with Escape (desktop: %s)',
        async (isWide) => {
            isDesktop = isWide;
            const onClose = vi.fn();
            render(
                <OrderWindow isOpen onClose={onClose} opener={null}>
                    <Contents name="Kapsalon" />
                </OrderWindow>,
            );

            const title = screen.getByRole('heading', { name: 'Kapsalon' });
            await waitFor(() => expect(document.activeElement).toBe(title));
            fireEvent.keyDown(title, { key: 'Escape' });
            expect(onClose).toHaveBeenCalledTimes(1);
        },
    );

    it('waits with soft shapes and then gives the name the focus', async () => {
        const { promise: name, resolve: arrive } =
            Promise.withResolvers<string>();
        function Late() {
            return <Contents name={use(name)} />;
        }
        await act(async () => {
            render(
                <OrderWindow isOpen onClose={vi.fn()} opener={null}>
                    <Late />
                </OrderWindow>,
            );
        });
        await waitFor(() =>
            expect(document.activeElement).toBe(
                screen.getByRole('heading', { name: 'Laden…' }),
            ),
        );

        await act(async () => arrive('Kapsalon'));

        await waitFor(() =>
            expect(document.activeElement).toBe(
                screen.getByRole('heading', { name: 'Kapsalon' }),
            ),
        );
    });
});

describe('focus after closing', () => {
    it('returns to the button that opened the window', () => {
        addOpener('one');
        const opener = addOpener('two');

        expect(focusAfterClosing(opener, { id: 'two', place: 1 })).toBe(opener);
    });

    it('takes the same dish when the button was replaced', () => {
        const gone = addOpener('two');
        gone.remove();
        addOpener('one');
        const replaced = addOpener('two');

        expect(focusAfterClosing(gone, { id: 'two', place: 0 })).toBe(replaced);
    });

    it('takes the nearest button when the dish is gone', () => {
        addOpener('one');
        const nearest = addOpener('three');

        expect(focusAfterClosing(null, { id: 'two', place: 2 })).toBe(nearest);
    });

    it('goes to the page itself without any button', () => {
        const main = document.createElement('main');
        document.body.append(main);

        expect(focusAfterClosing(null, { id: null, place: 0 })).toBe(main);
    });
});

it('leaves the focus where somebody already is after closing', async () => {
    const opener = addOpener('two');
    const search = document.createElement('input');
    document.body.append(search);
    const contents = <Contents name="Kapsalon" />;
    const { rerender } = render(
        <OrderWindow isOpen onClose={vi.fn()} opener={opener}>
            {contents}
        </OrderWindow>,
    );
    await waitFor(() =>
        expect(document.activeElement).toBe(
            screen.getByRole('heading', { name: 'Kapsalon' }),
        ),
    );
    rerender(
        <OrderWindow isOpen={false} onClose={vi.fn()} opener={opener}>
            {contents}
        </OrderWindow>,
    );
    act(() => search.focus());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(search);
});
