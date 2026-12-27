import { showInDashboard } from '@minomarkt/medusa/tests/admin/components/orders/pretend-dashboard';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NotRead } from '~/admin/components/not-read';
import { hasFailed } from '~/admin/lib/fresh';

const read = vi.fn<() => Promise<string>>();

function Whole() {
    const query = useQuery({ queryFn: read, queryKey: ['invented'] });
    return query.data === undefined ? (
        <NotRead query={query} />
    ) : (
        <p>{query.data}</p>
    );
}

function BesideOther() {
    const query = useQuery({ queryFn: read, queryKey: ['invented'] });
    return (
        <>
            {hasFailed(query) && <NotRead query={query} />}
            <p>{query.data}</p>
        </>
    );
}

function Paged() {
    const [page, setPage] = useState(1);
    const query = useQuery({
        placeholderData: keepPreviousData,
        queryFn: read,
        queryKey: ['invented', page],
    });
    return (
        <>
            {hasFailed(query) && <NotRead query={query} />}
            <button onClick={() => setPage(2)} type="button">
                {query.data ?? 'Leeg'}
            </button>
        </>
    );
}

function retryButton(): Promise<HTMLElement> {
    return screen.findByRole('button', { name: 'reading.retry' });
}

beforeEach(() => {
    read.mockReset().mockRejectedValueOnce(new Error('gone'));
});

describe.each([
    ['in the place of the content', Whole],
    ['beside the content', BesideOther],
])('a part that could not be read, %s', (_, Part) => {
    it('shows that it is asked for again until it is there', async () => {
        const answer: PromiseWithResolvers<string> = Promise.withResolvers();
        read.mockReturnValueOnce(answer.promise);
        showInDashboard(<Part />);
        const button = await retryButton();
        expect(button).toHaveProperty('disabled', false);
        await act(async () => {
            fireEvent.click(button);
        });
        expect(await retryButton()).toHaveProperty('disabled', true);
        expect(screen.getByText('reading.failed')).toBeDefined();
        await act(async () => {
            answer.resolve('Verzonnen inhoud');
            await answer.promise;
        });
        expect(await screen.findByText('Verzonnen inhoud')).toBeDefined();
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('can be asked for once more when it fails again', async () => {
        read.mockRejectedValueOnce(new Error('gone'));
        showInDashboard(<Part />);
        fireEvent.click(await retryButton());
        await vi.waitFor(async () => {
            expect(read).toHaveBeenCalledTimes(2);
            expect(await retryButton()).toHaveProperty('disabled', false);
        });
    });
});

it('shows it above the rows of the page before', async () => {
    read.mockReset()
        .mockResolvedValueOnce('Eerste pagina')
        .mockRejectedValueOnce(new Error('gone'))
        .mockReturnValue(new Promise(() => undefined));
    showInDashboard(<Paged />);
    fireEvent.click(
        await screen.findByRole('button', { name: 'Eerste pagina' }),
    );
    fireEvent.click(await retryButton());
    expect(
        await screen.findByRole('button', { name: 'Eerste pagina' }),
    ).toBeDefined();
    expect(await retryButton()).toHaveProperty('disabled', true);
});

it('says nothing beside other content while it is read the first time', () => {
    read.mockReset().mockReturnValue(new Promise(() => undefined));
    showInDashboard(<BesideOther />);
    expect(screen.queryByText('reading.wait')).toBeNull();
});
