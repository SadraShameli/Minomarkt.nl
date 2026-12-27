import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Activity, useRef } from 'react';
import { afterEach, expect, it } from 'vitest';

import { LeftPage } from '~/components/frame/left-page';
import { useShownMark } from '~/components/frame/use-shown-mark';

const MARK = '[data-page-bar]';

function Bar() {
    const bar = useRef<HTMLDivElement>(null);
    useShownMark(bar, 'data-page-bar');
    return <div data-page-bar="" ref={bar} />;
}

function Page({ isOpen }: { readonly isOpen: boolean }) {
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

afterEach(cleanup);

it('empties a page once it is left, and starts it again', async () => {
    const { container, rerender } = render(<Page isOpen />);
    fireEvent.change(screen.getByLabelText('Wachtwoord'), {
        target: { value: 'typed' },
    });
    rerender(<Page isOpen={false} />);
    await expect.poll(() => container.querySelector('input')).toBeNull();
    rerender(<Page isOpen />);
    expect(screen.getByLabelText<HTMLInputElement>('Wachtwoord').value).toBe(
        '',
    );
});

it('keeps what was typed while the page is open', () => {
    const { rerender } = render(<Page isOpen />);
    fireEvent.change(screen.getByLabelText('Wachtwoord'), {
        target: { value: 'typed' },
    });
    rerender(<Page isOpen />);
    expect(screen.getByLabelText<HTMLInputElement>('Wachtwoord').value).toBe(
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
