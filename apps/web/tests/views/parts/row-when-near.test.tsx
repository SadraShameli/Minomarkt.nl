import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import type * as OnDemandParts from '~/lib/on-demand';
import { RowWhenNear } from '~/views/parts/row-when-near';

const file = vi.hoisted(() => ({
    ask: vi.fn<() => Promise<{ MovingRow: () => string }>>(),
}));

vi.mock('motion/react', () => ({ useInView: () => true }));
vi.mock('~/lib/on-demand', async (load) => {
    const actual = await load<typeof OnDemandParts>();
    return { ...actual, onDemand: () => actual.onDemand(file.ask) };
});

function row() {
    return (
        <RowWhenNear
            heading={<h2>Populair</h2>}
            label="Populaire gerechten"
            names={{ next: 'Volgende', previous: 'Vorige' }}
        >
            <p>Kapsalon</p>
        </RowWhenNear>
    );
}

afterEach(() => {
    vi.unstubAllGlobals();
});

it('keeps the still row when its file fails, and asks again for the next', async () => {
    const report = vi.fn();
    vi.stubGlobal('reportError', report);
    file.ask.mockRejectedValueOnce(new Error('Offline'));
    const { unmount } = render(row());
    await waitFor(() => expect(report).toHaveBeenCalledOnce());
    expect(screen.getByText('Kapsalon')).toBeDefined();
    unmount();
    file.ask.mockResolvedValueOnce({ MovingRow: () => 'De rij beweegt' });
    render(row());
    expect(await screen.findByText('De rij beweegt')).toBeDefined();
});
