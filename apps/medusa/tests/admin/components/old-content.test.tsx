import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { OldContent } from '~/admin/components/old-content';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

const NOW = new Date('2027-01-09T17:42:00Z');

function show(changes: object = {}, everyMs?: number | null) {
    const query = {
        data: {},
        dataUpdatedAt: NOW.getTime(),
        isError: false,
        refetch: vi.fn(),
        ...changes,
    };
    return render(<OldContent everyMs={everyMs} query={query} />);
}

const isShown = (): boolean => screen.queryByRole('alert') !== null;

beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the warning above old content', () => {
    it('stands there after a reading that failed', () => {
        show({ isError: true });
        expect(isShown()).toBe(true);
    });

    it('stands there when no reading ends, as with a line that hangs', () => {
        show();
        act(() => {
            vi.advanceTimersByTime(30_000);
        });
        expect(isShown()).toBe(false);
        act(() => {
            vi.advanceTimersByTime(15_000);
        });
        expect(isShown()).toBe(true);
    });

    it('does not count the time in a hidden tab', () => {
        const sight = vi.spyOn(document, 'visibilityState', 'get');
        sight.mockReturnValue('hidden');
        show();
        act(() => {
            vi.advanceTimersByTime(300_000);
        });
        sight.mockRestore();
        act(() => {
            vi.advanceTimersByTime(5000);
        });
        expect(isShown()).toBe(false);
    });

    it('goes away as soon as new content is there', () => {
        const { rerender } = show();
        act(() => {
            vi.advanceTimersByTime(45_000);
        });
        rerender(
            <OldContent
                query={{
                    data: {},
                    dataUpdatedAt: Date.now(),
                    isError: false,
                    refetch: vi.fn(),
                }}
            />,
        );
        expect(isShown()).toBe(false);
    });

    it('waits for no turn on a page that does not ask by itself', () => {
        show({}, null);
        act(() => {
            vi.advanceTimersByTime(300_000);
        });
        expect(isShown()).toBe(false);
    });

    it('shows that it is asked for again until the answer is there', async () => {
        const answer: PromiseWithResolvers<void> = Promise.withResolvers();
        show({ isError: true, refetch: () => answer.promise });
        const button = screen.getByRole('button', { name: 'reading.retry' });
        expect(button).toHaveProperty('disabled', false);
        fireEvent.click(button);
        expect(button).toHaveProperty('disabled', true);
        await act(async () => {
            answer.resolve();
            await answer.promise;
        });
        expect(button).toHaveProperty('disabled', false);
    });

    it('can be pressed while a reading of the page itself hangs', () => {
        show({ isError: true, isFetching: true });
        expect(
            screen.getByRole('button', { name: 'reading.retry' }),
        ).toHaveProperty('disabled', false);
    });

    it('leaves a page without content to its own text', () => {
        show({ data: undefined, dataUpdatedAt: 0, isError: true });
        act(() => {
            vi.advanceTimersByTime(60_000);
        });
        expect(isShown()).toBe(false);
    });
});
