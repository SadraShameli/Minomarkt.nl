import { WithQuery } from '@minomarkt/web/tests/with-query';
import { useQuery } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { HandOver } from '~/lib/query/hand-over';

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
        refetchOnMount: false,
        staleTime: 0,
    });
    return <p>{data ? `${data.count} gerechten` : 'niets'}</p>;
}

async function show(answers: Parameters<typeof HandOver>[0]['answers']) {
    render(
        <WithQuery>
            {await HandOver({ answers, children: <Count /> })}
        </WithQuery>,
    );
}

beforeEach(() => {
    vi.clearAllMocks();
});

it('gives the browser the answer of the page, so it asks nothing twice', async () => {
    await show([{ answer: { count: 2 }, queryKey: KEY }]);
    expect(screen.getByText('2 gerechten')).toBeTruthy();
    expect(ask).not.toHaveBeenCalled();
    expect(connection).toHaveBeenCalledOnce();
});

it('lets the browser ask what the page could not give', async () => {
    await show([]);
    expect(await screen.findByText('9 gerechten')).toBeTruthy();
});
