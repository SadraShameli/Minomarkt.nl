import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { HeaderAccount } from '~/features/account/frame/header-account';

const { useVisitor } = vi.hoisted(() => ({ useVisitor: vi.fn() }));

vi.mock('~/features/menu', () => ({ useVisitor }));

it.each([
    [true, 'Account'],
    [false, 'Inloggen'],
])('has the right word when signed in is %s', (isSignedIn, word) => {
    useVisitor.mockReturnValue({ isSignedIn });
    const { container } = render(<HeaderAccount />);
    expect(container.textContent).toBe(word);
});
