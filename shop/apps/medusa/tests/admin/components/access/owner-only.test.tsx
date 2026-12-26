import { Role } from '@minomarkt/shared/values/people';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OwnerOnly } from '../../../../src/admin/components/access/owner-only.tsx';

const PERSON = {
    email: 'invented@example.test',
    id: 'staff_invented',
    name: 'Invented Person',
    role: Role.Staff as Role,
    secondStepDone: true,
    telegramNumbers: [],
    userId: 'user_invented',
};
const ask = vi.fn();

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', ask);
});

describe('what only the owner sees', () => {
    it.each([
        [Role.Owner, 'secret'],
        [Role.Staff, 'instead'],
    ])('for %s is %s', async (role, text) => {
        ask.mockResolvedValue(Response.json({ ...PERSON, role }));
        render(
            <QueryClientProvider client={new QueryClient()}>
                <OwnerOnly instead="instead">secret</OwnerOnly>
            </QueryClientProvider>,
        );
        expect(await screen.findByText(text)).toBeTruthy();
    });
});
