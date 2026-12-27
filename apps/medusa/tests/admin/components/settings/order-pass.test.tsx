import { showInDashboard } from '@minomarkt/medusa/tests/admin/components/orders/pretend-dashboard';
import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OrderPass } from '~/admin/components/settings/order-pass';

const { run, useOrderingState } = vi.hoisted(() => ({
    run: vi.fn(),
    useOrderingState: vi.fn(),
}));

vi.mock('~/admin/components/access/use-confirmed-action', () => ({
    useConfirmedAction: () => ({ isRunning: false, run }),
}));
vi.mock('~/admin/components/settings/ordering-switch', () => ({
    useOrderingState,
}));

beforeEach(() => {
    vi.resetAllMocks();
});

describe('one test order', () => {
    it('is not offered while ordering is on', () => {
        useOrderingState.mockReturnValue({ data: { isOrderingOn: true } });
        const { container } = showInDashboard(<OrderPass />);
        expect(container.textContent).toBe('');
    });

    it('shows the link after confirming', async () => {
        useOrderingState.mockReturnValue({ data: { isOrderingOn: false } });
        const address = 'https://example.test/afrekenen/testbestelling/?code=x';
        run.mockResolvedValue({
            answer: { address, until: '2030-01-09T13:00:00.000Z' },
            isDone: true,
        });
        showInDashboard(<OrderPass />);
        fireEvent.click(screen.getByRole('button'));
        expect((await screen.findByRole('link')).getAttribute('href')).toBe(
            address,
        );
    });
});
