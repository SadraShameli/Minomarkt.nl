import { ProblemCode } from '@minomarkt/shared/problems';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ClaimOrders } from '~/features/account/overview/claim-orders';

const { refresh, showMessage, submitClaim } = vi.hoisted(() => ({
    refresh: vi.fn(),
    showMessage: vi.fn(),
    submitClaim: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
vi.mock('~/components/messages', () => ({
    MessageType: { Error: 'error', Info: 'info', Success: 'success' },
    showMessage,
}));
vi.mock('~/features/account/server/actions', () => ({ submitClaim }));

const reload = vi.fn();

function showClaim(isConfirmed: boolean): void {
    render(
        <>
            <h1 id="greeting" tabIndex={-1}>
                Hallo
            </h1>
            <ClaimOrders
                customerId="cus_1"
                focusAfter="greeting"
                isConfirmed={isConfirmed}
            />
        </>,
    );
}

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('adding earlier orders', () => {
    it('says what was added and moves to the greeting', async () => {
        submitClaim.mockResolvedValue({
            linkSent: false,
            orders: 2,
            pendingPoints: 0,
            points: 0,
        });
        showClaim(true);
        fireEvent.click(
            screen.getByRole('button', { name: 'Voeg toe aan mijn account' }),
        );
        await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
        expect(showMessage).toHaveBeenCalledWith({
            kind: 'success',
            text: '2 eerdere bestellingen zijn aan je account toegevoegd.',
        });
        expect(document.activeElement?.id).toBe('greeting');
        expect(submitClaim).toHaveBeenCalledExactlyOnceWith(
            { key: expect.any(String) as unknown },
            'cus_1',
        );
    });

    it('sends a link first when the address is not confirmed', async () => {
        submitClaim.mockResolvedValue({ linkSent: true });
        showClaim(false);
        fireEvent.click(screen.getByRole('button', { name: 'Stuur de link' }));
        await screen.findByText(/Klik op de link in de e\u2011mail/);
        expect(screen.queryByRole('button')).toBeNull();
        expect(refresh).not.toHaveBeenCalled();
    });

    it('loads the page again when the session is over', async () => {
        vi.stubGlobal('location', { reload });
        submitClaim.mockResolvedValue({
            code: ProblemCode.NotAllowed,
            values: {},
        });
        showClaim(true);
        fireEvent.click(screen.getByRole('button'));
        await waitFor(() => expect(reload).toHaveBeenCalledOnce());
        expect(showMessage).not.toHaveBeenCalled();
    });

    it('uses the same key again when the shop gave no answer', async () => {
        submitClaim.mockResolvedValue({ code: ProblemCode.Busy, values: {} });
        showClaim(true);
        const button = screen.getByRole('button');
        fireEvent.click(button);
        await waitFor(() => expect(showMessage).toHaveBeenCalledTimes(1));
        await waitFor(() =>
            expect(button.getAttribute('aria-disabled')).toBe('false'),
        );
        fireEvent.click(button);
        await waitFor(() => expect(submitClaim).toHaveBeenCalledTimes(2));
        const [[first], [second]] = submitClaim.mock.calls as [
            [{ key: string }],
            [{ key: string }],
        ];
        expect(second.key).toBe(first.key);
    });
});
