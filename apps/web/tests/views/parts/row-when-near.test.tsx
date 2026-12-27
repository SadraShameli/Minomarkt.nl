import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import type * as OnDemandParts from '~/lib/on-demand';

const file = vi.hoisted(() => ({
    ask: vi.fn<() => Promise<{ MovingRow: () => string }>>(),
}));

vi.mock('motion/react', () => ({ useInView: () => true }));
vi.mock('~/lib/on-demand', async (load) => {
    const actual = await load<typeof OnDemandParts>();
    return { ...actual, onDemand: () => actual.onDemand(file.ask) };
});

async function makeRow() {
    const { RowWhenNear } = await import('~/views/parts/row-when-near');
    return (
        <RowWhenNear
            heading={<h2>Populair</h2>}
            label="Populaire gerechten"
            names={{ next: 'Volgende', previous: 'Vorige' }}
        >
            <a href="/product/kapsalon/">Kapsalon</a>
        </RowWhenNear>
    );
}

afterEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
});

it('keeps the still row when its file fails, and asks again for the next', async () => {
    const report = vi.fn();
    vi.stubGlobal('reportError', report);
    file.ask.mockRejectedValueOnce(new Error('Offline'));
    const row = await makeRow();
    const { unmount } = render(row);
    await waitFor(() => expect(report).toHaveBeenCalledOnce());
    expect(screen.getByText('Kapsalon')).toBeDefined();
    unmount();
    file.ask.mockResolvedValueOnce({ MovingRow: () => 'De rij beweegt' });
    render(row);
    expect(await screen.findByText('De rij beweegt')).toBeDefined();
});

it('keeps the still row for as long as the focus is in it', async () => {
    const { promise, resolve } =
        Promise.withResolvers<{ MovingRow: () => string }>();
    file.ask.mockReturnValueOnce(promise);
    render(await makeRow());
    const link = screen.getByRole('link', { name: 'Kapsalon' });
    act(() => link.focus());
    await act(async () => {
        resolve({ MovingRow: () => 'De rij beweegt' });
        await promise;
    });
    expect(document.activeElement).toBe(link);
    act(() => link.blur());
    expect(await screen.findByText('De rij beweegt')).toBeDefined();
});
