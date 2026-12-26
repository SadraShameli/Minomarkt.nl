import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import OldSignOutPage from '~/app/(site)/account/customer-logout/page';

const { endSession, signOut } = vi.hoisted(() => ({
    endSession: vi.fn(),
    signOut: vi.fn(),
}));

vi.mock('~/features/account/frame/actions', () => ({ endSession, signOut }));
vi.mock('~/features/account/frame/account-frame', () => ({
    AccountFrame: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('~/features/account/frame/signed-in', () => ({
    SignedIn: ({
        children,
    }: {
        children: (known: object) => ReactNode;
    }) => children({ account: { email: 'noor@example.test', points: null } }),
}));

afterEach(cleanup);

describe('the old address for signing out', () => {
    it('changes nothing until the button is pressed', () => {
        render(<OldSignOutPage />);
        expect(
            screen.getByRole('button', { name: 'Uitloggen' }),
        ).toBeTruthy();
        expect(screen.getByText(/noor@example\.test/)).toBeTruthy();
        expect(endSession).not.toHaveBeenCalled();
        expect(signOut).not.toHaveBeenCalled();
    });
});
