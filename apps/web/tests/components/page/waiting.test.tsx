import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { showMessage } from '~/components/messages';
import { Waiting, WaitingLimit, WaitingPart } from '~/components/page/waiting';
import { MovingProvider } from '~/lib/moving';

vi.mock('~/components/messages', () => ({
    MessageType: { Error: 'error' },
    showMessage: vi.fn(),
}));

function part(isWaiting: boolean, longest?: WaitingLimit) {
    return (
        <Waiting data-testid="part" isWaiting={isWaiting} longest={longest}>
            <WaitingPart>€9,50</WaitingPart>
        </Waiting>
    );
}

function pass(time: number): void {
    act(() => {
        vi.advanceTimersByTime(time);
    });
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    cleanup();
    vi.mocked(showMessage).mockReset();
    vi.useRealTimers();
});

it('is ready when nothing waits', () => {
    const { getByTestId } = render(part(false));

    expect(getByTestId('part').getAttribute('aria-busy')).toBe('false');
});

it('says once that several parts wait, and keeps the old content', () => {
    const { getAllByRole, getByTestId } = render(
        <MovingProvider>
            {part(true)}
            <Waiting isWaiting />
        </MovingProvider>,
    );
    pass(700);

    expect(getByTestId('part').getAttribute('aria-busy')).toBe('true');
    expect(getByTestId('part').textContent).toBe('€9,50');
    expect(getAllByRole('status').map((status) => status.textContent)).toEqual([
        'Even geduld',
    ]);
});

it('stays at least 0.4 seconds once it shows', () => {
    const { getByTestId, rerender } = render(part(true));
    pass(50);
    rerender(part(false));
    pass(300);
    expect(getByTestId('part').getAttribute('aria-busy')).toBe('true');
    pass(50);
    expect(getByTestId('part').getAttribute('aria-busy')).toBe('false');
});

it('ends with a message when the answer takes too long', () => {
    const { getByTestId } = render(part(true, WaitingLimit.Reading));
    pass(WaitingLimit.Reading - 1);
    expect(showMessage).not.toHaveBeenCalled();
    pass(1);
    expect(showMessage).toHaveBeenCalledExactlyOnceWith({
        kind: 'error',
        text: 'Dit duurt te lang. Controleer je internet en probeer het opnieuw.',
    });
    expect(getByTestId('part').getAttribute('aria-busy')).toBe('false');
});

it('shows nothing on a page that the browser kept', () => {
    const { getByTestId } = render(part(true));
    act(() => {
        window.dispatchEvent(
            Object.assign(new Event('pageshow'), { persisted: true }),
        );
    });
    expect(getByTestId('part').getAttribute('aria-busy')).toBe('false');
});
