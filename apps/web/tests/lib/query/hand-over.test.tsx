import { WithQuery } from '@minomarkt/web/tests/with-query';
import { useQuery } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { type ReactNode, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { onDemand } from '~/lib/on-demand';
import { HandOver } from '~/lib/query/hand-over';
import { useAskedAgain, useLiveView } from '~/lib/query/handed-over';
import { createQueryClient } from '~/lib/query/query-client';

const { connection } = vi.hoisted(() => ({
    connection: vi.fn(() => Promise.resolve()),
}));

vi.mock('next/server', () => ({ connection }));

const KEY = ['person', 'customer-1', 'cart'];

const ask = vi.fn(() => Promise.resolve({ count: 9 }));

function Count() {
    const { data } = useQuery({
        queryFn: ask,
        queryKey: KEY,
        ...useAskedAgain(),
    });
    const [first] = useState(data?.count ?? 0);
    return (
        <p>
            {data ? `${data.count} gerechten` : 'niets'}, eerst {first}
        </p>
    );
}

function page(count: number | null): Promise<ReactNode> {
    return HandOver({
        answers: count === null ? [] : [{ answer: { count }, queryKey: KEY }],
        children: <Count />,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
});

it('gives the browser the answer of the page, so it asks nothing twice', async () => {
    render(<WithQuery>{await page(2)}</WithQuery>);
    expect(screen.getByText('2 gerechten, eerst 2')).toBeTruthy();
    expect(ask).not.toHaveBeenCalled();
    expect(connection).toHaveBeenCalledOnce();
});

it('lets the browser ask what the page could not give', async () => {
    render(<WithQuery>{await page(null)}</WithQuery>);
    expect(await screen.findByText(/^9 gerechten/)).toBeTruthy();
});

it('shows a newer page at once, over what the browser knew', async () => {
    const client = createQueryClient();
    client.setQueryData(KEY, { count: 1 });
    render(<WithQuery client={client}>{await page(3)}</WithQuery>);
    expect(screen.getByText('3 gerechten, eerst 3')).toBeTruthy();
    expect(ask).not.toHaveBeenCalled();
});

it('still knows the answer when a left page comes back much later', async () => {
    vi.useFakeTimers();
    ask.mockReturnValue(Promise.withResolvers<{ count: number }>().promise);
    const client = createQueryClient();
    const left = await page(2);
    const { rerender } = render(<WithQuery client={client}>{left}</WithQuery>);
    rerender(<WithQuery client={client}>{null}</WithQuery>);
    await vi.advanceTimersByTimeAsync(60 * 60_000);
    rerender(<WithQuery client={client}>{left}</WithQuery>);
    expect(screen.getByText(/^2 gerechten/)).toBeTruthy();
    vi.useRealTimers();
    ask.mockResolvedValue({ count: 9 });
});

it('never puts the old answer of a left page back, and asks again', async () => {
    const client = createQueryClient();
    const left = await page(2);
    const { rerender } = render(<WithQuery client={client}>{left}</WithQuery>);
    rerender(<WithQuery client={client}>{null}</WithQuery>);
    client.setQueryData(KEY, { count: 5 });
    rerender(<WithQuery client={client}>{left}</WithQuery>);
    expect(screen.getByText(/^5 gerechten/)).toBeTruthy();
    await waitFor(() => {
        expect(screen.getByText(/^9 gerechten/)).toBeTruthy();
    });
    expect(ask).toHaveBeenCalledOnce();
});

describe('what the server drew', () => {
    const late = onDemand(() =>
        Promise.resolve({
            View: ({ count }: { readonly count: number }) => (
                <p>{count}, getekend in de browser</p>
            ),
        }),
    );

    function Drawn() {
        const { data } = useQuery({
            queryFn: ask,
            queryKey: KEY,
            ...useAskedAgain(),
        });
        const live = useLiveView(KEY, data, late);
        return live ? (
            <live.view.View count={live.answer.count} />
        ) : (
            <p>getekend door de server</p>
        );
    }

    it('stays while the answer says the same, and loads nothing', async () => {
        const client = createQueryClient();
        render(
            <WithQuery client={client}>
                {await HandOver({
                    answers: [{ answer: { count: 2 }, queryKey: KEY }],
                    children: <Drawn />,
                })}
            </WithQuery>,
        );
        act(() => {
            client.setQueryData(KEY, { count: 2 });
        });
        expect(screen.getByText('getekend door de server')).toBeTruthy();
        expect(late.isAsked()).toBe(false);
    });

    it('gives way to the browser when the answer is another one', async () => {
        const client = createQueryClient();
        render(
            <WithQuery client={client}>
                {await HandOver({
                    answers: [{ answer: { count: 2 }, queryKey: KEY }],
                    children: <Drawn />,
                })}
            </WithQuery>,
        );
        act(() => {
            client.setQueryData(KEY, { count: 3 });
        });
        expect(screen.getByText('getekend door de server')).toBeTruthy();
        expect(
            await screen.findByText('3, getekend in de browser'),
        ).toBeTruthy();
    });
});
