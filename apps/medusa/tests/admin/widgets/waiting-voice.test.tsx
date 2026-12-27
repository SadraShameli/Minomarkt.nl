import { showInDashboard } from '@minomarkt/medusa/tests/admin/components/orders/pretend-dashboard';
import { useQuery } from '@tanstack/react-query';
import { act } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { NotRead } from '~/admin/components/not-read';
import WaitingVoice from '~/admin/widgets/waiting-voice';

const PARTS = ['order', 'payments', 'prints'];
const read = vi.fn<(part: string) => Promise<string>>();

function Part({ name }: { readonly name: string }) {
    const query = useQuery({ queryFn: () => read(name), queryKey: [name] });
    return query.data === undefined ? <NotRead query={query} /> : query.data;
}

function voices(): (string | null)[] {
    return Array.from(
        document.querySelectorAll('[aria-live], [role="status"]'),
        ({ textContent }) => textContent,
    );
}

function show(): void {
    showInDashboard(
        <>
            <WaitingVoice />
            {PARTS.map((name) => (
                <Part key={name} name={name} />
            ))}
        </>,
    );
}

async function pass(ms: number): Promise<void> {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
    });
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
    read.mockReset();
});

it('says once that a page with several parts is loading', async () => {
    const { promise, resolve } = Promise.withResolvers<string>();
    read.mockReturnValue(promise);
    show();
    await pass(600);
    expect(voices()).toEqual(['']);
    await pass(200);
    expect(voices()).toEqual(['reading.wait']);
    expect(document.querySelectorAll('[aria-busy="true"]')).toHaveLength(3);
    resolve('gelezen');
    await pass(10);
    expect(voices()).toEqual(['']);
});

it('says nothing about a part that could not be read', async () => {
    read.mockRejectedValue(new Error('invented fault'));
    show();
    await pass(1000);
    expect(voices()).toEqual(['']);
    expect(document.querySelectorAll('[role="alert"]')).toHaveLength(3);
});
