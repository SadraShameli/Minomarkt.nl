import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import ConfirmEmailPage from '../../../../src/admin/routes/verify/page.tsx';

const { run } = vi.hoisted(() => ({ run: vi.fn() }));

vi.mock(
    '../../../../src/admin/components/access/use-confirmed-action.tsx',
    () => ({ useConfirmedAction: () => ({ isRunning: false, run }) }),
);

function open(address: string) {
    render(
        <MemoryRouter initialEntries={[address]}>
            <ConfirmEmailPage />
        </MemoryRouter>,
    );
}

afterEach(() => {
    cleanup();
    vi.resetAllMocks();
});

describe('a new address of a staff member', () => {
    it('counts only after the button', async () => {
        run.mockResolvedValue({ answer: { received: true }, isDone: true });
        open('/verify?code=invented-code');
        expect(run).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button'));
        expect(await screen.findByText('staff.confirmEmail.done')).toBeTruthy();
        expect(run.mock.calls[0]?.[0]).toMatchObject({
            address: '/admin/shop/staff/email/confirm',
            body: { code: 'invented-code' },
        });
    });

    it('cannot be confirmed without a code', () => {
        open('/verify');
        expect(screen.getByText('staff.confirmEmail.missing')).toBeTruthy();
        expect(screen.queryByRole('button')).toBeNull();
    });
});
