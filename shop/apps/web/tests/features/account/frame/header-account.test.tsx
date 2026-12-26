import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { HeaderAccount } from '~/features/account/frame/header-account';

const { useVisitor } = vi.hoisted(() => ({ useVisitor: vi.fn() }));

vi.mock('~/features/menu', () => ({ useVisitor }));

it.each([
    [true, 'Account'],
    [false, 'Inloggen'],
])('names the link when signed in is %s', (isSignedIn, name) => {
    useVisitor.mockReturnValue({ isSignedIn });
    render(<HeaderAccount />);
    expect(screen.getByRole('link', { name }).getAttribute('href')).toBe(
        '/account/',
    );
});
